import { describe, expect, it } from "vitest";
import {
  AuditEventInputSchema,
  requiresConfirmationByDefault,
  VerifiedHostContextSchema,
} from "./index.js";

describe("shared-types", () => {
  it("validates a verified host context", () => {
    const parsed = VerifiedHostContextSchema.parse({
      tenantId: "11111111-1111-4111-8111-111111111111",
      applicationId: "22222222-2222-4222-8222-222222222222",
      environmentId: "33333333-3333-4333-8333-333333333333",
      hostUserId: "user_42",
      roles: ["sales_rep"],
      permissions: ["customer.read"],
    });

    expect(parsed.locale).toBe("en");
    expect(parsed.hostUserId).toBe("user_42");
  });

  it("rejects extra untrusted fields on strict host context", () => {
    expect(() =>
      VerifiedHostContextSchema.parse({
        tenantId: "11111111-1111-4111-8111-111111111111",
        applicationId: "22222222-2222-4222-8222-222222222222",
        environmentId: "33333333-3333-4333-8333-333333333333",
        hostUserId: "user_42",
        isSuperAdmin: true,
      }),
    ).toThrow();
  });

  it("enforces default confirmation policy for R2 and R3", () => {
    expect(requiresConfirmationByDefault("R0")).toBe(false);
    expect(requiresConfirmationByDefault("R1")).toBe(false);
    expect(requiresConfirmationByDefault("R2")).toBe(true);
    expect(requiresConfirmationByDefault("R3")).toBe(true);
  });

  it("validates audit event inputs", () => {
    const event = AuditEventInputSchema.parse({
      tenantId: "11111111-1111-4111-8111-111111111111",
      actorType: "host_user",
      actorId: "user_42",
      action: "customer.update",
      outcome: "denied",
      metadata: { reason: "missing_permission" },
    });

    expect(event.outcome).toBe("denied");
  });
});
