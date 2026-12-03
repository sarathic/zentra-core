import { describe, expect, it } from "vitest";
import { CRM_REFERENCE_TOOLS, HRMS_REFERENCE_TOOLS, validateToolArguments } from "./index.js";

describe("@zentra/tool-registry", () => {
  it("validates valid CRM arguments and rejects unknown properties", () => {
    const customerSearch = CRM_REFERENCE_TOOLS.find((t) => t.name === "customer.search");
    expect(customerSearch).toBeDefined();

    const ok = validateToolArguments(customerSearch!.inputSchema, { query: "Acme" });
    expect(ok.valid).toBe(true);

    const extra = validateToolArguments(customerSearch!.inputSchema, {
      query: "Acme",
      sql: "DROP TABLE customers",
    });
    expect(extra.valid).toBe(false);
    expect(extra.errors).toContain("Unexpected argument: sql");
  });

  it("defines HRMS tools with R2 confirmation on leave.approve", () => {
    const approve = HRMS_REFERENCE_TOOLS.find((t) => t.name === "leave.approve");
    expect(approve?.riskLevel).toBe("R2");
    expect(approve?.requiresConfirmation).toBe(true);
    expect(approve?.requiredPermissions).toEqual(["leave.approve"]);
  });
});
