import { z } from "zod";
import {
  EnvironmentKindSchema,
  RiskLevelSchema,
  ToolTargetSchema,
  requiresConfirmationByDefault,
} from "@zentra/shared-types";

export const SDK_COMPATIBILITY_VERSION = "0.1.0";

const KeyPattern = /^[a-z0-9][a-z0-9._-]{0,63}$/;

export const RouteManifestSchema = z
  .object({
    key: z.string().regex(KeyPattern, "Route key must be lowercase alphanumeric with ._-"),
    path: z.string().startsWith("/", "Route path must start with '/'").max(300),
    label: z.string().min(1).max(120),
    description: z.string().max(500).default(""),
    requiredPermissions: z.array(z.string().min(1).max(150)).default([]),
  })
  .strict();
export type RouteManifest = z.infer<typeof RouteManifestSchema>;

export const ModuleManifestSchema = z
  .object({
    key: z.string().regex(KeyPattern, "Module key must be lowercase alphanumeric with ._-"),
    name: z.string().min(1).max(120),
    description: z.string().min(1).max(1000),
    routes: z.array(RouteManifestSchema).default([]),
    glossaryTerms: z.array(z.string().min(1).max(100)).default([]),
  })
  .strict();
export type ModuleManifest = z.infer<typeof ModuleManifestSchema>;

export const ToolManifestSchema = z
  .object({
    name: z.string().regex(KeyPattern, "Tool name must be lowercase alphanumeric with ._-"),
    version: z.string().min(1).max(32).default("1.0.0"),
    description: z.string().min(1).max(1000),
    target: ToolTargetSchema.default("server"),
    riskLevel: RiskLevelSchema.default("R0"),
    requiresConfirmation: z.boolean().optional(),
    requiredPermissions: z.array(z.string().min(1).max(150)).default([]),
    inputSchema: z.record(z.unknown()),
    outputSchema: z.record(z.unknown()).default({ type: "object" }),
    timeoutMs: z.number().int().min(500).max(60000).default(10000),
  })
  .strict();
export type ToolManifest = z.infer<typeof ToolManifestSchema>;

export const ApplicationManifestSchema = z
  .object({
    appKey: z.string().regex(KeyPattern, "App key must be lowercase alphanumeric with ._-"),
    name: z.string().min(1).max(120),
    version: z.string().min(1).max(32),
    environment: EnvironmentKindSchema.default("development"),
    sdkVersion: z.string().min(1).max(32).default(SDK_COMPATIBILITY_VERSION),
    description: z.string().max(2000).default(""),
    supportedLocales: z.array(z.string().min(2).max(20)).default(["en"]),
    modules: z.array(ModuleManifestSchema).default([]),
    tools: z.array(ToolManifestSchema).default([]),
  })
  .strict();
export type ApplicationManifest = z.infer<typeof ApplicationManifestSchema>;

export interface NormalizedManifest {
  manifest: ApplicationManifest;
  issues: string[];
}

/**
 * Validates an application manifest and detects structural duplicates
 * (duplicate module keys, route keys, route paths, or tool names).
 */
export function validateAndNormalizeManifest(input: unknown): NormalizedManifest {
  const parsed = ApplicationManifestSchema.parse(input);
  const issues: string[] = [];

  const moduleKeys = new Set<string>();
  const routeKeys = new Set<string>();
  const routePaths = new Set<string>();
  const toolNames = new Set<string>();

  for (const mod of parsed.modules) {
    if (moduleKeys.has(mod.key)) {
      issues.push(`Duplicate module key: ${mod.key}`);
    }
    moduleKeys.add(mod.key);

    for (const route of mod.routes) {
      if (routeKeys.has(route.key)) {
        issues.push(`Duplicate route key: ${route.key}`);
      }
      if (routePaths.has(route.path)) {
        issues.push(`Duplicate route path: ${route.path}`);
      }
      routeKeys.add(route.key);
      routePaths.add(route.path);
    }
  }

  const normalizedTools = parsed.tools.map((tool) => {
    if (toolNames.has(tool.name)) {
      issues.push(`Duplicate tool name: ${tool.name}`);
    }
    toolNames.add(tool.name);

    return {
      ...tool,
      requiresConfirmation:
        tool.requiresConfirmation ?? requiresConfirmationByDefault(tool.riskLevel),
    };
  });

  return {
    manifest: {
      ...parsed,
      tools: normalizedTools,
    },
    issues,
  };
}
