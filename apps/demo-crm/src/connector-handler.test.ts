import { describe, expect, it } from "vitest";
import { createCrmStore } from "./connector-handler.js";

describe("demo-crm host connector handler", () => {
  const baseReq = {
    tenantId: "11111111-1111-4111-8111-111111111111",
    environmentId: "33333333-3333-4333-8333-333333333333",
    toolVersion: "1.0.0",
  };

  it("allows customer.search for sales_rep and enforces customer.write on customer.update", () => {
    const store = createCrmStore();

    const searchRes = store.execute({
      ...baseReq,
      toolName: "customer.search",
      args: { query: "Acme" },
      verifiedUser: {
        hostUserId: "rep-1",
        roles: ["sales_rep"],
        permissions: ["customer.read"],
      },
    });
    expect(searchRes.ok).toBe(true);

    const deniedWrite = store.execute({
      ...baseReq,
      toolName: "customer.update",
      args: { customerId: "cust_acme", phone: "+1-555-9999" },
      verifiedUser: {
        hostUserId: "rep-1",
        roles: ["sales_rep"],
        permissions: ["customer.read"],
      },
    });
    expect(deniedWrite.ok).toBe(false);
    expect(deniedWrite.error?.code).toBe("FORBIDDEN");

    const allowedWrite = store.execute({
      ...baseReq,
      toolName: "customer.update",
      args: { customerId: "cust_acme", phone: "+1-555-9999" },
      verifiedUser: {
        hostUserId: "admin-1",
        roles: ["admin"],
        permissions: ["customer.read", "customer.write"],
      },
    });
    expect(allowedWrite.ok).toBe(true);
  });
});
