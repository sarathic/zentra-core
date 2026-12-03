import { z } from "zod";

export const EnvironmentKindSchema = z.enum(["local", "development", "staging", "production"]);
export type EnvironmentKind = z.infer<typeof EnvironmentKindSchema>;

export const StudioRoleSchema = z.enum([
  "owner",
  "admin",
  "developer",
  "auditor",
  "support",
  "analyst",
]);
export type StudioRole = z.infer<typeof StudioRoleSchema>;

/**
 * R0: Read-only
 * R1: Low-risk write (confirmation configurable)
 * R2: Sensitive write (preview + explicit confirmation)
 * R3: High-impact (strong confirmation or disabled in initial release)
 */
export const RiskLevelSchema = z.enum(["R0", "R1", "R2", "R3"]);
export type RiskLevel = z.infer<typeof RiskLevelSchema>;

export const ToolTargetSchema = z.enum(["server", "client_navigation"]);
export type ToolTarget = z.infer<typeof ToolTargetSchema>;

export const VerifiedHostContextSchema = z
  .object({
    tenantId: z.string().uuid(),
    applicationId: z.string().uuid(),
    environmentId: z.string().uuid(),
    hostUserId: z.string().min(1).max(200),
    roles: z.array(z.string().min(1).max(100)).default([]),
    permissions: z.array(z.string().min(1).max(150)).default([]),
    locale: z.string().min(2).max(20).default("en"),
  })
  .strict();
export type VerifiedHostContext = z.infer<typeof VerifiedHostContextSchema>;

export const AuditOutcomeSchema = z.enum(["allowed", "denied", "error"]);
export type AuditOutcome = z.infer<typeof AuditOutcomeSchema>;

export const AuditEventInputSchema = z
  .object({
    tenantId: z.string().uuid(),
    environmentId: z.string().uuid().optional(),
    actorType: z.enum(["host_user", "studio_member", "system"]),
    actorId: z.string().min(1).max(200),
    action: z.string().min(1).max(150),
    targetType: z.string().min(1).max(100).optional(),
    targetId: z.string().min(1).max(200).optional(),
    outcome: AuditOutcomeSchema,
    metadata: z.record(z.unknown()).default({}),
  })
  .strict();
export type AuditEventInput = z.input<typeof AuditEventInputSchema>;

/**
 * Returns whether a given risk level requires explicit confirmation by default.
 */
export function requiresConfirmationByDefault(riskLevel: RiskLevel): boolean {
  return riskLevel === "R2" || riskLevel === "R3";
}
