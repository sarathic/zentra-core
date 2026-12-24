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

  it("defines extended CRM agent tools with schema and risk validation", () => {
    const brief = CRM_REFERENCE_TOOLS.find((t) => t.name === "customer.account_brief");
    expect(brief?.riskLevel).toBe("R0");
    expect(validateToolArguments(brief!.inputSchema, { query: "Acme" }).valid).toBe(true);

    const analytics = CRM_REFERENCE_TOOLS.find((t) => t.name === "crm.analytics_summary");
    expect(analytics?.riskLevel).toBe("R0");
    expect(analytics?.requiredPermissions).toEqual(["customer.read", "invoice.read"]);

    const escalate = CRM_REFERENCE_TOOLS.find((t) => t.name === "ticket.escalate");
    expect(escalate?.riskLevel).toBe("R2");
    expect(escalate?.requiresConfirmation).toBe(true);
    expect(escalate?.requiredPermissions).toEqual(["customer.write"]);

    const dealCreate = CRM_REFERENCE_TOOLS.find((t) => t.name === "deal.create");
    expect(dealCreate?.riskLevel).toBe("R1");
    expect(
      validateToolArguments(dealCreate!.inputSchema, {
        customerId: "cust_acme",
        title: "AI Add-on",
        amountUsd: 18000,
      }).valid,
    ).toBe(true);

    const convertQuote = CRM_REFERENCE_TOOLS.find((t) => t.name === "quote.convert_to_invoice");
    expect(convertQuote?.riskLevel).toBe("R2");
    expect(convertQuote?.requiresConfirmation).toBe(true);
    expect(convertQuote?.requiredPermissions).toEqual(["billing.admin"]);

    const forecast = CRM_REFERENCE_TOOLS.find((t) => t.name === "crm.revenue_forecast");
    expect(forecast?.riskLevel).toBe("R0");
    expect(validateToolArguments(forecast!.inputSchema, {}).valid).toBe(true);
  });
});
