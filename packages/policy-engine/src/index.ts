import { createHash } from "node:crypto";
import {
  requiresConfirmationByDefault,
  type RiskLevel,
  type VerifiedHostContext,
} from "@zentra/shared-types";

export interface ToolPolicySpec {
  name: string;
  riskLevel: RiskLevel;
  requiredPermissions: string[];
  requiresConfirmation?: boolean;
  isApproved: boolean;
  allowR3Execution?: boolean;
}

export type PolicyDecision =
  | { effect: "allow"; requiresConfirmation: boolean }
  | { effect: "deny"; reason: string };

const DEFAULT_SENSITIVE_KEYS = new Set([
  "password",
  "secret",
  "token",
  "accesstoken",
  "refreshtoken",
  "apikey",
  "secretkey",
  "ssn",
  "authorization",
]);

/**
 * Deterministic policy evaluation for tool execution.
 * Model proposals never override approval, permission, or risk-tier rules.
 */
export function evaluateToolPolicy(
  tool: ToolPolicySpec,
  context: VerifiedHostContext,
): PolicyDecision {
  if (!tool.isApproved) {
    return { effect: "deny", reason: `Tool '${tool.name}' is not approved for execution` };
  }

  if (tool.riskLevel === "R3" && !tool.allowR3Execution) {
    return {
      effect: "deny",
      reason: `High-impact R3 tool '${tool.name}' is disabled by environment policy`,
    };
  }

  const granted = new Set(context.permissions);
  const missing = tool.requiredPermissions.filter((perm) => !granted.has(perm));
  if (missing.length > 0) {
    return {
      effect: "deny",
      reason: `Missing required permission(s): ${missing.join(", ")}`,
    };
  }

  const requiresConfirmation =
    tool.requiresConfirmation ?? requiresConfirmationByDefault(tool.riskLevel);

  return {
    effect: "allow",
    requiresConfirmation,
  };
}

/**
 * Produces a deterministic SHA-256 hash of canonicalized tool arguments
 * so confirmation approvals cannot be replayed with modified arguments.
 */
export function computeCanonicalArgsHash(args: Record<string, unknown>): string {
  const canonical = canonicalize(args);
  return createHash("sha256").update(JSON.stringify(canonical)).digest("hex");
}

function canonicalize(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map(canonicalize);
  }
  if (value !== null && typeof value === "object") {
    const entries = Object.entries(value as Record<string, unknown>).sort(([a], [b]) =>
      a.localeCompare(b),
    );
    const out: Record<string, unknown> = {};
    for (const [k, v] of entries) {
      out[k] = canonicalize(v);
    }
    return out;
  }
  return value;
}

/**
 * Recursively redacts sensitive fields before passing tool outputs to model context or logs.
 */
export function redactSensitiveFields<T>(
  value: T,
  extraSensitiveKeys: string[] = [],
): T {
  const extraSet = new Set(extraSensitiveKeys.map((k) => k.toLowerCase()));

  const walk = (node: unknown): unknown => {
    if (Array.isArray(node)) {
      return node.map(walk);
    }
    if (node !== null && typeof node === "object") {
      const out: Record<string, unknown> = {};
      for (const [key, val] of Object.entries(node as Record<string, unknown>)) {
        const lower = key.toLowerCase();
        if (DEFAULT_SENSITIVE_KEYS.has(lower) || extraSet.has(lower)) {
          out[key] = "[REDACTED]";
        } else {
          out[key] = walk(val);
        }
      }
      return out;
    }
    return node;
  };

  return walk(value) as T;
}
