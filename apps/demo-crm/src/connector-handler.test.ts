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

  it("supports account briefs, analytics summary, notes, dunning reminders, deal/ticket creation, and escalation with RBAC", () => {
    const store = createCrmStore();

    const briefRes = store.execute({
      ...baseReq,
      toolName: "customer.account_brief",
      args: { query: "Acme" },
      verifiedUser: {
        hostUserId: "rep-1",
        roles: ["sales_rep"],
        permissions: ["customer.read"],
      },
    });
    expect(briefRes.ok).toBe(true);
    const brief = (briefRes.data as { accountBrief: { health: string; overdueTotalUsd: number } }).accountBrief;
    expect(brief.health).toBe("at_risk");
    expect(brief.overdueTotalUsd).toBe(5150);

    const analyticsRes = store.execute({
      ...baseReq,
      toolName: "crm.analytics_summary",
      args: { focus: "all" },
      verifiedUser: {
        hostUserId: "rep-1",
        roles: ["sales_rep"],
        permissions: ["customer.read", "invoice.read"],
      },
    });
    expect(analyticsRes.ok).toBe(true);
    expect(
      (analyticsRes.data as { analytics: { atRiskAccounts: unknown[] } }).analytics.atRiskAccounts.length,
    ).toBeGreaterThan(0);

    const deniedNote = store.execute({
      ...baseReq,
      toolName: "customer.add_note",
      args: { customerId: "cust_acme", note: "Attempted unauthorized note" },
      verifiedUser: {
        hostUserId: "rep-1",
        roles: ["sales_rep"],
        permissions: ["customer.read"],
      },
    });
    expect(deniedNote.ok).toBe(false);
    expect(deniedNote.error?.code).toBe("FORBIDDEN");

    const allowedNote = store.execute({
      ...baseReq,
      toolName: "customer.add_note",
      args: { customerId: "cust_acme", note: "Approved Q1 security addendum" },
      verifiedUser: {
        hostUserId: "admin-1",
        roles: ["admin"],
        permissions: ["customer.write"],
      },
    });
    expect(allowedNote.ok).toBe(true);

    const remindRes = store.execute({
      ...baseReq,
      toolName: "invoice.send_reminder",
      args: { invoiceId: "INV-204" },
      verifiedUser: {
        hostUserId: "rep-1",
        roles: ["sales_rep"],
        permissions: ["invoice.read"],
      },
    });
    expect(remindRes.ok).toBe(true);
    expect((remindRes.data as { invoice: { lastRemindedAt?: string } }).invoice.lastRemindedAt).toBeDefined();

    const newTicketRes = store.execute({
      ...baseReq,
      toolName: "ticket.create",
      args: { customerId: "cust_globex", subject: "Need SAML metadata refresh", priority: "medium" },
      verifiedUser: {
        hostUserId: "rep-1",
        roles: ["sales_rep"],
        permissions: ["customer.read"],
      },
    });
    expect(newTicketRes.ok).toBe(true);

    const deniedEscalate = store.execute({
      ...baseReq,
      toolName: "ticket.escalate",
      args: { ticketId: "TCK-92", reason: "Customer SLA breach" },
      verifiedUser: {
        hostUserId: "rep-1",
        roles: ["sales_rep"],
        permissions: ["customer.read"],
      },
    });
    expect(deniedEscalate.ok).toBe(false);
    expect(deniedEscalate.error?.code).toBe("FORBIDDEN");

    const allowedEscalate = store.execute({
      ...baseReq,
      toolName: "ticket.escalate",
      args: { ticketId: "TCK-92", reason: "Customer SLA breach" },
      verifiedUser: {
        hostUserId: "admin-1",
        roles: ["admin"],
        permissions: ["customer.write"],
      },
    });
    expect(allowedEscalate.ok).toBe(true);
    expect((allowedEscalate.data as { ticket: { status: string; priority: string } }).ticket).toEqual(
      expect.objectContaining({ status: "escalated", priority: "high" }),
    );
  });

  it("supports follow-up tasks, commercial quotes, billing.admin quote-to-invoice conversion, and revenue forecasting", () => {
    const store = createCrmStore();

    const taskCreate = store.execute({
      ...baseReq,
      toolName: "task.create",
      args: {
        customerId: "cust_acme",
        title: "Review annual seat expansion with VP Ops",
        dueDate: "2026-12-18",
        priority: "high",
      },
      verifiedUser: {
        hostUserId: "rep-1",
        roles: ["sales_rep"],
        permissions: ["customer.read"],
      },
    });
    expect(taskCreate.ok).toBe(true);
    const createdTaskId = (taskCreate.data as { task: { id: string } }).task.id;

    const taskComplete = store.execute({
      ...baseReq,
      toolName: "task.complete",
      args: { taskId: createdTaskId },
      verifiedUser: {
        hostUserId: "rep-1",
        roles: ["sales_rep"],
        permissions: ["customer.read"],
      },
    });
    expect(taskComplete.ok).toBe(true);
    expect((taskComplete.data as { task: { status: string } }).task.status).toBe("completed");

    const deniedQuoteCreate = store.execute({
      ...baseReq,
      toolName: "quote.create",
      args: { customerId: "cust_acme", title: "Unauthorized Quote", amountUsd: 10000, discountPct: 5 },
      verifiedUser: {
        hostUserId: "rep-1",
        roles: ["sales_rep"],
        permissions: ["customer.read"],
      },
    });
    expect(deniedQuoteCreate.ok).toBe(false);
    expect(deniedQuoteCreate.error?.code).toBe("FORBIDDEN");

    const quoteCreate = store.execute({
      ...baseReq,
      toolName: "quote.create",
      args: { customerId: "cust_globex", title: "Enterprise Security Add-on", amountUsd: 20000, discountPct: 10 },
      verifiedUser: {
        hostUserId: "admin-1",
        roles: ["admin"],
        permissions: ["customer.write"],
      },
    });
    expect(quoteCreate.ok).toBe(true);
    const createdQuote = (quoteCreate.data as { quote: { id: string; totalUsd: number } }).quote;
    expect(createdQuote.totalUsd).toBe(18000);

    const deniedConvert = store.execute({
      ...baseReq,
      toolName: "quote.convert_to_invoice",
      args: { quoteId: createdQuote.id },
      verifiedUser: {
        hostUserId: "rep-1",
        roles: ["sales_rep"],
        permissions: ["customer.read", "customer.write"],
      },
    });
    expect(deniedConvert.ok).toBe(false);
    expect(deniedConvert.error?.code).toBe("FORBIDDEN");

    const allowedConvert = store.execute({
      ...baseReq,
      toolName: "quote.convert_to_invoice",
      args: { quoteId: createdQuote.id },
      verifiedUser: {
        hostUserId: "admin-1",
        roles: ["admin"],
        permissions: ["billing.admin"],
      },
    });
    expect(allowedConvert.ok).toBe(true);
    expect(
      (allowedConvert.data as { convertedInvoice: { invoice: { amountUsd: number; status: string } } }).convertedInvoice
        .invoice,
    ).toEqual(expect.objectContaining({ amountUsd: 18000, status: "open" }));

    const forecastRes = store.execute({
      ...baseReq,
      toolName: "crm.revenue_forecast",
      args: {},
      verifiedUser: {
        hostUserId: "rep-1",
        roles: ["sales_rep"],
        permissions: ["customer.read"],
      },
    });
    expect(forecastRes.ok).toBe(true);
    const forecast = (forecastRes.data as { forecast: { weightedPipelineUsd: number; openPipelineUsd: number } })
      .forecast;
    expect(forecast.weightedPipelineUsd).toBeGreaterThan(0);
    expect(forecast.weightedPipelineUsd).toBeLessThanOrEqual(forecast.openPipelineUsd);
  });
});
