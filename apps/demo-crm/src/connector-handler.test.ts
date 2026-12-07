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

  it("supports customer.create, deal.search, and billing.admin-gated invoice.mark_paid", () => {
    const store = createCrmStore();

    const dealsRes = store.execute({
      ...baseReq,
      toolName: "deal.search",
      args: { stage: "negotiation" },
      verifiedUser: {
        hostUserId: "rep-1",
        roles: ["sales_rep"],
        permissions: ["customer.read"],
      },
    });
    expect(dealsRes.ok).toBe(true);

    const deniedCreate = store.execute({
      ...baseReq,
      toolName: "customer.create",
      args: { name: "Vega Robotics", phone: "+1-555-0177", billingCity: "Denver" },
      verifiedUser: {
        hostUserId: "rep-1",
        roles: ["sales_rep"],
        permissions: ["customer.read"],
      },
    });
    expect(deniedCreate.ok).toBe(false);
    expect(deniedCreate.error?.code).toBe("FORBIDDEN");

    const allowedCreate = store.execute({
      ...baseReq,
      toolName: "customer.create",
      args: { name: "Vega Robotics", phone: "+1-555-0177", billingCity: "Denver" },
      verifiedUser: {
        hostUserId: "admin-1",
        roles: ["admin"],
        permissions: ["customer.write"],
      },
    });
    expect(allowedCreate.ok).toBe(true);

    const deniedPay = store.execute({
      ...baseReq,
      toolName: "invoice.mark_paid",
      args: { invoiceId: "INV-204" },
      verifiedUser: {
        hostUserId: "rep-1",
        roles: ["sales_rep"],
        permissions: ["invoice.read"],
      },
    });
    expect(deniedPay.ok).toBe(false);

    const allowedPay = store.execute({
      ...baseReq,
      toolName: "invoice.mark_paid",
      args: { invoiceId: "INV-204" },
      verifiedUser: {
        hostUserId: "admin-1",
        roles: ["admin"],
        permissions: ["billing.admin"],
      },
    });
    expect(allowedPay.ok).toBe(true);
  });

  it("supports deal.advance, ticket.search, ticket.resolve, and mock batch reset", () => {
    const store = createCrmStore();

    expect(store.listCustomers().length).toBeGreaterThanOrEqual(10);

    const tckSearch = store.execute({
      ...baseReq,
      toolName: "ticket.search",
      args: { status: "escalated" },
      verifiedUser: {
        hostUserId: "rep-1",
        roles: ["sales_rep"],
        permissions: ["customer.read"],
      },
    });
    expect(tckSearch.ok).toBe(true);

    const deniedAdvance = store.execute({
      ...baseReq,
      toolName: "deal.advance",
      args: { dealId: "DEAL-301" },
      verifiedUser: {
        hostUserId: "rep-1",
        roles: ["sales_rep"],
        permissions: ["customer.read"],
      },
    });
    expect(deniedAdvance.ok).toBe(false);

    const allowedAdvance = store.execute({
      ...baseReq,
      toolName: "deal.advance",
      args: { dealId: "DEAL-301" },
      verifiedUser: {
        hostUserId: "admin-1",
        roles: ["admin"],
        permissions: ["customer.write"],
      },
    });
    expect(allowedAdvance.ok).toBe(true);
    expect((allowedAdvance.data as { deal: { stage: string } }).deal.stage).toBe("closed_won");

    const allowedResolve = store.execute({
      ...baseReq,
      toolName: "ticket.resolve",
      args: { ticketId: "TCK-91" },
      verifiedUser: {
        hostUserId: "admin-1",
        roles: ["admin"],
        permissions: ["customer.write"],
      },
    });
    expect(allowedResolve.ok).toBe(true);
    expect((allowedResolve.data as { ticket: { status: string } }).ticket.status).toBe("resolved");

    store.generateMockBatch("tester");
    expect(store.listCustomers().length).toBeGreaterThanOrEqual(12);
    store.resetDemoData("tester");
    expect(store.listCustomers()).toHaveLength(10);
  });
});
