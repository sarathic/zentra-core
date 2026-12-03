import { describe, expect, it } from "vitest";
import { VerifiedHostContextSchema } from "@zentra/shared-types";
import {
  computeCanonicalArgsHash,
  evaluateToolPolicy,
  redactSensitiveFields,
} from "./index.js";

const repContext = VerifiedHostContextSchema.parse({
  tenantId: "11111111-1111-4111-8111-111111111111",
  applicationId: "22222222-2222-4222-8222-222222222222",
  environmentId: "33333333-3333-4333-8333-333333333333",
  hostUserId: "rep-1",
  roles: ["sales_rep"],
  permissions: ["customer.read"],
});

describe("@zentra/policy-engine", () => {
  it("allows approved R0 tools when user holds required permissions", () => {
    const decision = evaluateToolPolicy(
      {
        name: "customer.search",
        riskLevel: "R0",
        requiredPermissions: ["customer.read"],
        isApproved: true,
      },
      repContext,
    );

    expect(decision).toEqual({ effect: "allow", requiresConfirmation: false });
  });

  it("denies unapproved tools, R3 tools by default, and missing permissions", () => {
    expect(
      evaluateToolPolicy(
        { name: "x", riskLevel: "R0", requiredPermissions: [], isApproved: false },
        repContext,
      ).effect,
    ).toBe("deny");

    expect(
      evaluateToolPolicy(
        { name: "x.delete", riskLevel: "R3", requiredPermissions: [], isApproved: true },
        repContext,
      ).effect,
    ).toBe("deny");

    expect(
      evaluateToolPolicy(
        { name: "customer.update", riskLevel: "R2", requiredPermissions: ["customer.write"], isApproved: true },
        repContext,
      ).effect,
    ).toBe("deny");
  });

  it("requires confirmation for R2 sensitive writes when authorized", () => {
    const adminContext = { ...repContext, permissions: ["customer.read", "customer.write"] };
    const decision = evaluateToolPolicy(
      {
        name: "customer.update",
        riskLevel: "R2",
        requiredPermissions: ["customer.write"],
        isApproved: true,
      },
      adminContext,
    );

    expect(decision).toEqual({ effect: "allow", requiresConfirmation: true });
  });

  it("computes stable canonical args hashes and redacts sensitive fields", () => {
    const h1 = computeCanonicalArgsHash({ b: 2, a: 1 });
    const h2 = computeCanonicalArgsHash({ a: 1, b: 2 });
    expect(h1).toBe(h2);

    const redacted = redactSensitiveFields(
      {
        name: "Acme",
        apiKey: "sk-secret",
        nested: { accessToken: "tok", ssn: "123-45-6789", customPin: "9999" },
      },
      ["customPin"],
    );
    expect(redacted).toEqual({
      name: "Acme",
      apiKey: "[REDACTED]",
      nested: { accessToken: "[REDACTED]", ssn: "[REDACTED]", customPin: "[REDACTED]" },
    });
  });
});
