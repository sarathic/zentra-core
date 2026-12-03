import { z } from "zod";
import { type RiskLevel } from "@zentra/shared-types";

const OpenApiOperationSchema = z.object({
  operationId: z.string().min(1).optional(),
  summary: z.string().optional(),
  description: z.string().optional(),
  tags: z.array(z.string()).optional(),
});

const OpenApiSpecSchema = z.object({
  openapi: z.string().startsWith("3."),
  info: z.object({
    title: z.string().min(1),
    version: z.string().min(1),
    description: z.string().optional(),
  }),
  paths: z.record(
    z.record(OpenApiOperationSchema),
  ),
});

export interface DiscoveredToolCandidate {
  name: string;
  method: string;
  path: string;
  description: string;
  suggestedRiskLevel: RiskLevel;
  requiresConfirmation: boolean;
  isApproved: false;
}

const HTTP_METHODS = new Set(["get", "post", "put", "patch", "delete"]);

function suggestRiskLevel(method: string): RiskLevel {
  const lower = method.toLowerCase();
  if (lower === "get") {
    return "R0";
  }
  if (lower === "delete") {
    return "R3";
  }
  return "R2";
}

function normalizeCandidateName(method: string, path: string, operationId?: string): string {
  if (operationId) {
    return operationId
      .replace(/[^a-zA-Z0-9._-]/g, "_")
      .toLowerCase()
      .slice(0, 64);
  }
  const cleanPath = path
    .replace(/[{}]/g, "")
    .replace(/[^a-zA-Z0-9]+/g, ".")
    .replace(/^\.+|\.+$/g, "")
    .toLowerCase();
  return `${method.toLowerCase()}.${cleanPath || "root"}`.slice(0, 64);
}

/**
 * Parses an OpenAPI 3.x document into assistive candidate tools and markdown docs.
 * All discovered tools default to `isApproved: false` and require admin review.
 */
export function parseOpenApiDiscovery(rawSpec: unknown): {
  title: string;
  version: string;
  candidates: DiscoveredToolCandidate[];
  docText: string;
} {
  const spec = OpenApiSpecSchema.parse(rawSpec);
  const candidates: DiscoveredToolCandidate[] = [];
  const docLines: string[] = [`# ${spec.info.title} (${spec.info.version})`];

  if (spec.info.description) {
    docLines.push(spec.info.description);
  }

  for (const [pathKey, pathItem] of Object.entries(spec.paths)) {
    for (const [methodKey, op] of Object.entries(pathItem)) {
      if (!HTTP_METHODS.has(methodKey.toLowerCase())) {
        continue;
      }

      const risk = suggestRiskLevel(methodKey);
      const description =
        op.summary ?? op.description ?? `${methodKey.toUpperCase()} ${pathKey}`;
      const name = normalizeCandidateName(methodKey, pathKey, op.operationId);

      candidates.push({
        name,
        method: methodKey.toUpperCase(),
        path: pathKey,
        description,
        suggestedRiskLevel: risk,
        requiresConfirmation: risk === "R2" || risk === "R3",
        isApproved: false,
      });

      docLines.push(`## ${methodKey.toUpperCase()} ${pathKey}`);
      docLines.push(`Tool candidate: ${name} — ${description}`);
      if (op.description && op.description !== op.summary) {
        docLines.push(op.description);
      }
    }
  }

  return {
    title: spec.info.title,
    version: spec.info.version,
    candidates,
    docText: docLines.join("\n\n"),
  };
}
