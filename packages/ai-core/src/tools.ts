import { z } from "zod";
import { type ApplicationManifest } from "@zentra/manifest";
import { type VerifiedHostContext } from "@zentra/shared-types";
import { type ProviderToolDefinition } from "./provider.js";

export const SearchModulesArgsSchema = z
  .object({
    query: z.string().min(1).max(120),
  })
  .strict();

export const OpenRouteArgsSchema = z
  .object({
    routeKey: z.string().min(1).max(64),
  })
  .strict();

export interface Citation {
  kind: "manifest_module" | "manifest_route";
  key: string;
  label: string;
  path?: string;
}

export interface NavigationAction {
  routeKey: string;
  path: string;
  label: string;
}

export const BUILTIN_MANIFEST_TOOLS: ProviderToolDefinition[] = [
  {
    name: "app.search_modules",
    description:
      "Search the connected application's registered modules and routes to answer where features live.",
    parameters: {
      type: "object",
      properties: {
        query: { type: "string", description: "Feature or module keyword to search for" },
      },
      required: ["query"],
      additionalProperties: false,
    },
  },
  {
    name: "app.open_route",
    description:
      "Prepare a navigation suggestion to open an explicitly registered route in the host application.",
    parameters: {
      type: "object",
      properties: {
        routeKey: { type: "string", description: "Exact route key from the application manifest" },
      },
      required: ["routeKey"],
      additionalProperties: false,
    },
  },
];

function userHasPermissions(required: string[], userPermissions: string[]): boolean {
  if (required.length === 0) {
    return true;
  }
  const granted = new Set(userPermissions);
  return required.every((perm) => granted.has(perm));
}

export function executeSearchModules(
  manifest: ApplicationManifest,
  context: VerifiedHostContext,
  args: z.infer<typeof SearchModulesArgsSchema>,
): {
  matches: Array<{
    moduleKey: string;
    moduleName: string;
    description: string;
    routes: Array<{ key: string; path: string; label: string; description: string }>;
  }>;
  citations: Citation[];
} {
  const terms = args.query
    .toLowerCase()
    .split(/\s+/)
    .filter((t) => t.length > 1);

  const matches: Array<{
    moduleKey: string;
    moduleName: string;
    description: string;
    routes: Array<{ key: string; path: string; label: string; description: string }>;
  }> = [];
  const citations: Citation[] = [];

  for (const mod of manifest.modules) {
    const allowedRoutes = mod.routes.filter((r) =>
      userHasPermissions(r.requiredPermissions, context.permissions),
    );
    const haystack = [
      mod.key,
      mod.name,
      mod.description,
      ...mod.glossaryTerms,
      ...allowedRoutes.flatMap((r) => [r.key, r.label, r.description, r.path]),
    ]
      .join(" ")
      .toLowerCase();

    const isMatch =
      terms.length === 0 || terms.some((term) => haystack.includes(term));

    if (!isMatch) {
      continue;
    }

    matches.push({
      moduleKey: mod.key,
      moduleName: mod.name,
      description: mod.description,
      routes: allowedRoutes.map((r) => ({
        key: r.key,
        path: r.path,
        label: r.label,
        description: r.description,
      })),
    });

    citations.push({
      kind: "manifest_module",
      key: mod.key,
      label: mod.name,
    });
    for (const r of allowedRoutes) {
      citations.push({
        kind: "manifest_route",
        key: r.key,
        label: r.label,
        path: r.path,
      });
    }
  }

  return { matches, citations };
}

export function executeOpenRoute(
  manifest: ApplicationManifest,
  context: VerifiedHostContext,
  args: z.infer<typeof OpenRouteArgsSchema>,
):
  | { allowed: true; navigationAction: NavigationAction; citation: Citation }
  | { allowed: false; reason: string } {
  for (const mod of manifest.modules) {
    const route = mod.routes.find((r) => r.key === args.routeKey);
    if (!route) {
      continue;
    }

    if (!userHasPermissions(route.requiredPermissions, context.permissions)) {
      return {
        allowed: false,
        reason: `Permission denied for route '${route.key}'`,
      };
    }

    return {
      allowed: true,
      navigationAction: {
        routeKey: route.key,
        path: route.path,
        label: route.label,
      },
      citation: {
        kind: "manifest_route",
        key: route.key,
        label: route.label,
        path: route.path,
      },
    };
  }

  return {
    allowed: false,
    reason: `Route '${args.routeKey}' is not registered in the manifest`,
  };
}
