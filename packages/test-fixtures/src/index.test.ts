import { describe, expect, it } from "vitest";
import { DEMO_CONTEXTS, DEMO_CRM_MANIFEST, DEMO_HRMS_MANIFEST } from "./index.js";

describe("@zentra/test-fixtures", () => {
  it("provides valid CRM and HRMS manifests and demo contexts", () => {
    expect(DEMO_CRM_MANIFEST.modules).toHaveLength(5);
    expect(DEMO_HRMS_MANIFEST.modules).toHaveLength(4);
    expect(DEMO_CONTEXTS.crmSalesRep?.permissions).not.toContain("customer.write");
    expect(DEMO_CONTEXTS.hrmsManager?.permissions).toContain("leave.approve");
    expect(DEMO_CONTEXTS.hrmsManager?.permissions).toContain("expense.approve");
  });
});
