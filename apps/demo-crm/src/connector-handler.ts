import {
  ConnectorExecuteRequestSchema,
  type ConnectorExecuteResponse,
} from "@zentra/connector-contract";

export interface CrmCustomer {
  id: string;
  name: string;
  phone: string;
  billingCity: string;
  tier: "Enterprise" | "Growth";
}

export interface CrmInvoice {
  id: string;
  customerId: string;
  customerName: string;
  amountUsd: number;
  status: "open" | "overdue" | "paid";
  daysOverdue: number;
  lastRemindedAt?: string;
}

export type DealStage = "qualifying" | "proposal" | "negotiation" | "closed_won";

export interface CrmDeal {
  id: string;
  customerId: string;
  customerName: string;
  title: string;
  amountUsd: number;
  stage: DealStage;
  owner: string;
}

export interface CrmTicket {
  id: string;
  customerId: string;
  customerName: string;
  subject: string;
  priority: "low" | "medium" | "high";
  status: "open" | "escalated" | "resolved";
}

export interface CrmActivityItem {
  id: string;
  actor: string;
  summary: string;
  timestamp: string;
}

export interface CrmBillingPolicy {
  overdueAlertDays: number;
  autoReminders: boolean;
  financeEmail: string;
}

const STAGE_ORDER: DealStage[] = ["qualifying", "proposal", "negotiation", "closed_won"];

const initialCustomers = (): CrmCustomer[] => [
  { id: "cust_acme", name: "Acme Corp", phone: "+1-555-0100", billingCity: "Austin", tier: "Enterprise" },
  { id: "cust_globex", name: "Globex Ltd", phone: "+1-555-0122", billingCity: "Chicago", tier: "Enterprise" },
  { id: "cust_northstar", name: "Northstar Logistics", phone: "+1-555-0148", billingCity: "Seattle", tier: "Growth" },
  { id: "cust_bluefin", name: "Bluefin Retail", phone: "+1-555-0194", billingCity: "Boston", tier: "Growth" },
  { id: "cust_helios", name: "Helios Energy", phone: "+1-555-0211", billingCity: "Houston", tier: "Enterprise" },
  { id: "cust_aurora", name: "Aurora Biotech", phone: "+1-555-0238", billingCity: "San Diego", tier: "Enterprise" },
  { id: "cust_kestrel", name: "Kestrel Freight", phone: "+1-555-0265", billingCity: "Denver", tier: "Growth" },
  { id: "cust_solstice", name: "Solstice Media", phone: "+1-555-0299", billingCity: "New York", tier: "Growth" },
  { id: "cust_mariner", name: "Mariner Cloud", phone: "+1-555-0314", billingCity: "San Jose", tier: "Enterprise" },
  { id: "cust_veridian", name: "Veridian Foods", phone: "+1-555-0340", billingCity: "Portland", tier: "Growth" },
];

const initialInvoices = (): CrmInvoice[] => [
  { id: "INV-204", customerId: "cust_acme", customerName: "Acme Corp", amountUsd: 4200, status: "overdue", daysOverdue: 45 },
  { id: "INV-205", customerId: "cust_globex", customerName: "Globex Ltd", amountUsd: 1850, status: "paid", daysOverdue: 0 },
  { id: "INV-206", customerId: "cust_northstar", customerName: "Northstar Logistics", amountUsd: 6400, status: "overdue", daysOverdue: 34 },
  { id: "INV-207", customerId: "cust_bluefin", customerName: "Bluefin Retail", amountUsd: 1200, status: "open", daysOverdue: 0 },
  { id: "INV-208", customerId: "cust_acme", customerName: "Acme Corp", amountUsd: 950, status: "overdue", daysOverdue: 12 },
  { id: "INV-209", customerId: "cust_helios", customerName: "Helios Energy", amountUsd: 11800, status: "overdue", daysOverdue: 28 },
  { id: "INV-210", customerId: "cust_aurora", customerName: "Aurora Biotech", amountUsd: 7400, status: "open", daysOverdue: 0 },
  { id: "INV-211", customerId: "cust_kestrel", customerName: "Kestrel Freight", amountUsd: 3100, status: "paid", daysOverdue: 0 },
  { id: "INV-212", customerId: "cust_solstice", customerName: "Solstice Media", amountUsd: 2650, status: "overdue", daysOverdue: 19 },
  { id: "INV-213", customerId: "cust_mariner", customerName: "Mariner Cloud", amountUsd: 9800, status: "open", daysOverdue: 0 },
];

const initialDeals = (): CrmDeal[] => [
  { id: "DEAL-301", customerId: "cust_acme", customerName: "Acme Corp", title: "Enterprise Renewal FY27", amountUsd: 48000, stage: "negotiation", owner: "crm-rep-101" },
  { id: "DEAL-302", customerId: "cust_globex", customerName: "Globex Ltd", title: "Multi-Region Analytics Add-On", amountUsd: 26500, stage: "proposal", owner: "crm-rep-101" },
  { id: "DEAL-303", customerId: "cust_northstar", customerName: "Northstar Logistics", title: "Warehouse API Tier Upgrade", amountUsd: 14000, stage: "qualifying", owner: "crm-rep-101" },
  { id: "DEAL-304", customerId: "cust_bluefin", customerName: "Bluefin Retail", title: "POS Billing Connector", amountUsd: 19200, stage: "closed_won", owner: "crm-admin-001" },
  { id: "DEAL-305", customerId: "cust_helios", customerName: "Helios Energy", title: "Telemetry Fleet Copilot", amountUsd: 62000, stage: "negotiation", owner: "crm-admin-001" },
  { id: "DEAL-306", customerId: "cust_aurora", customerName: "Aurora Biotech", title: "Compliance Audit Workspace", amountUsd: 34500, stage: "proposal", owner: "crm-rep-101" },
  { id: "DEAL-307", customerId: "cust_mariner", customerName: "Mariner Cloud", title: "SSO & RBAC Enterprise Pack", amountUsd: 29000, stage: "closed_won", owner: "crm-admin-001" },
  { id: "DEAL-308", customerId: "cust_kestrel", customerName: "Kestrel Freight", title: "Dispatch Automation Pilot", amountUsd: 11500, stage: "qualifying", owner: "crm-rep-101" },
];

const initialTickets = (): CrmTicket[] => [
  { id: "TCK-91", customerId: "cust_acme", customerName: "Acme Corp", subject: "SSO metadata certificate rotation", priority: "high", status: "escalated" },
  { id: "TCK-92", customerId: "cust_northstar", customerName: "Northstar Logistics", subject: "Webhook retry delay on batch export", priority: "medium", status: "open" },
  { id: "TCK-93", customerId: "cust_globex", customerName: "Globex Ltd", subject: "Clarify quarterly invoice line items", priority: "low", status: "resolved" },
  { id: "TCK-94", customerId: "cust_helios", customerName: "Helios Energy", subject: "Rate limit burst during SCADA sync", priority: "high", status: "escalated" },
  { id: "TCK-95", customerId: "cust_aurora", customerName: "Aurora Biotech", subject: "Export SOC2 audit CSV package", priority: "medium", status: "open" },
  { id: "TCK-96", customerId: "cust_solstice", customerName: "Solstice Media", subject: "Update billing contact email alias", priority: "low", status: "open" },
  { id: "TCK-97", customerId: "cust_mariner", customerName: "Mariner Cloud", subject: "Configure custom SAML attribute map", priority: "medium", status: "resolved" },
];

export function createCrmStore() {
  let customers: CrmCustomer[] = initialCustomers();
  let invoices: CrmInvoice[] = initialInvoices();
  let deals: CrmDeal[] = initialDeals();
  let tickets: CrmTicket[] = initialTickets();
  let mockCounter = 1;
  let activity: CrmActivityItem[] = [
    { id: "act-1", actor: "crm-admin-001", summary: "Closed DEAL-307 (Mariner Cloud) for $29,000", timestamp: new Date(Date.now() - 5400_000).toISOString() },
    { id: "act-2", actor: "crm-admin-001", summary: "Marked DEAL-304 (Bluefin Retail) Closed Won ($19,200)", timestamp: new Date(Date.now() - 3600_000).toISOString() },
    { id: "act-3", actor: "system", summary: "Flagged INV-204, INV-206 & INV-209 as >25 days overdue", timestamp: new Date(Date.now() - 1800_000).toISOString() },
    { id: "act-4", actor: "crm-rep-101", summary: "Escalated TCK-94 (Helios Energy) rate-limit incident", timestamp: new Date(Date.now() - 900_000).toISOString() },
  ];
  let billingPolicy: CrmBillingPolicy = {
    overdueAlertDays: 15,
    autoReminders: true,
    financeEmail: "ar@acme-crm.test",
  };

  const recordActivity = (actor: string, summary: string) => {
    activity.unshift({
      id: `act-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
      actor,
      summary,
      timestamp: new Date().toISOString(),
    });
    if (activity.length > 35) {
      activity.pop();
    }
  };

  return {
    listCustomers(): CrmCustomer[] {
      return customers;
    },
    listInvoices(): CrmInvoice[] {
      return invoices;
    },
    listDeals(): CrmDeal[] {
      return deals;
    },
    listTickets(): CrmTicket[] {
      return tickets;
    },
    listActivity(): CrmActivityItem[] {
      return activity;
    },
    getBillingPolicy(): CrmBillingPolicy {
      return billingPolicy;
    },
    updateBillingPolicy(input: Partial<CrmBillingPolicy>, actor = "admin"): CrmBillingPolicy {
      billingPolicy = {
        overdueAlertDays: typeof input.overdueAlertDays === "number" ? input.overdueAlertDays : billingPolicy.overdueAlertDays,
        autoReminders: typeof input.autoReminders === "boolean" ? input.autoReminders : billingPolicy.autoReminders,
        financeEmail: input.financeEmail?.trim() || billingPolicy.financeEmail,
      };
      recordActivity(actor, `Updated billing policy (alert at ${billingPolicy.overdueAlertDays}d, reminders ${billingPolicy.autoReminders ? "ON" : "OFF"})`);
      return billingPolicy;
    },
    addCustomer(input: { name: string; phone: string; billingCity: string; tier?: "Enterprise" | "Growth" }, actor = "host"): CrmCustomer {
      const created: CrmCustomer = {
        id: `cust_${Date.now().toString(36)}_${mockCounter++}`,
        name: input.name,
        phone: input.phone,
        billingCity: input.billingCity,
        tier: input.tier ?? "Growth",
      };
      customers.unshift(created);
      recordActivity(actor, `Added customer ${created.name} (${created.billingCity})`);
      return created;
    },
    updateCustomer(
      customerId: string,
      updates: { phone?: string; billingCity?: string; tier?: "Enterprise" | "Growth" },
      actor = "host",
    ): CrmCustomer | null {
      const target = customers.find((c) => c.id === customerId);
      if (!target) {
        return null;
      }
      if (updates.phone?.trim()) target.phone = updates.phone.trim();
      if (updates.billingCity?.trim()) target.billingCity = updates.billingCity.trim();
      if (updates.tier) target.tier = updates.tier;
      recordActivity(actor, `Updated customer ${target.name} (${target.phone} · ${target.billingCity} · ${target.tier})`);
      return target;
    },
    updateCustomerPhone(customerId: string, phone: string, actor = "host"): CrmCustomer | null {
      return this.updateCustomer(customerId, { phone }, actor);
    },
    markInvoicePaid(invoiceId: string, actor = "admin"): CrmInvoice | null {
      const inv = invoices.find((i) => i.id.toLowerCase() === invoiceId.toLowerCase());
      if (!inv) {
        return null;
      }
      inv.status = "paid";
      inv.daysOverdue = 0;
      recordActivity(actor, `Marked invoice ${inv.id} ($${inv.amountUsd.toLocaleString()}) as paid`);
      return inv;
    },
    sendInvoiceReminder(invoiceId: string, actor = "host"): CrmInvoice | null {
      const inv = invoices.find((i) => i.id.toLowerCase() === invoiceId.toLowerCase());
      if (!inv) return null;
      inv.lastRemindedAt = new Date().toISOString();
      recordActivity(actor, `Sent dunning reminder for ${inv.id} (${inv.customerName})`);
      return inv;
    },
    addDeal(input: { customerId: string; title: string; amountUsd: number; owner?: string }): CrmDeal | null {
      const cust = customers.find((c) => c.id === input.customerId) ?? customers[0];
      if (!cust) return null;
      const created: CrmDeal = {
        id: `DEAL-${300 + deals.length + 1}`,
        customerId: cust.id,
        customerName: cust.name,
        title: input.title,
        amountUsd: input.amountUsd,
        stage: "qualifying",
        owner: input.owner ?? "crm-rep-101",
      };
      deals.unshift(created);
      recordActivity(created.owner, `Created deal ${created.id}: ${created.title} ($${created.amountUsd.toLocaleString()})`);
      return created;
    },
    updateDeal(
      dealId: string,
      updates: { stage?: DealStage; amountUsd?: number; title?: string },
      actor = "host",
    ): CrmDeal | null {
      const target = deals.find((d) => d.id.toLowerCase() === dealId.toLowerCase());
      if (!target) return null;
      if (updates.stage && STAGE_ORDER.includes(updates.stage)) target.stage = updates.stage;
      if (typeof updates.amountUsd === "number" && updates.amountUsd > 0) target.amountUsd = updates.amountUsd;
      if (updates.title?.trim()) target.title = updates.title.trim();
      recordActivity(actor, `Updated ${target.id} (${target.stage}, $${target.amountUsd.toLocaleString()})`);
      return target;
    },
    advanceDealStage(dealId: string, actor = "host"): CrmDeal | null {
      const target = deals.find((d) => d.id.toLowerCase() === dealId.toLowerCase());
      if (!target) return null;
      const idx = STAGE_ORDER.indexOf(target.stage);
      if (idx >= 0 && idx < STAGE_ORDER.length - 1) {
        target.stage = STAGE_ORDER[idx + 1]!;
        recordActivity(actor, `Advanced ${target.id} (${target.title}) to ${target.stage}`);
      }
      return target;
    },
    addTicket(input: { customerId: string; subject: string; priority: "low" | "medium" | "high" }, actor = "host"): CrmTicket | null {
      const cust = customers.find((c) => c.id === input.customerId) ?? customers[0];
      if (!cust) return null;
      const created: CrmTicket = {
        id: `TCK-${91 + tickets.length}`,
        customerId: cust.id,
        customerName: cust.name,
        subject: input.subject,
        priority: input.priority,
        status: input.priority === "high" ? "escalated" : "open",
      };
      tickets.unshift(created);
      recordActivity(actor, `Logged ${created.priority} ticket ${created.id} for ${cust.name}`);
      return created;
    },
    updateTicket(
      ticketId: string,
      updates: { status?: CrmTicket["status"]; priority?: CrmTicket["priority"] },
      actor = "host",
    ): CrmTicket | null {
      const target = tickets.find((t) => t.id.toLowerCase() === ticketId.toLowerCase());
      if (!target) return null;
      if (updates.status) target.status = updates.status;
      if (updates.priority) target.priority = updates.priority;
      recordActivity(actor, `Updated ticket ${target.id} → ${target.status} (${target.priority})`);
      return target;
    },
    resolveTicket(ticketId: string, actor = "host"): CrmTicket | null {
      return this.updateTicket(ticketId, { status: "resolved" }, actor);
    },
    generateMockBatch(actor = "mock-generator"): { addedCustomers: number; addedDeals: number; addedInvoices: number; addedTickets: number } {
      const n = mockCounter++;
      const c1 = this.addCustomer(
        { name: `Nimbus AI #${n}`, phone: `+1-555-04${String(n).padStart(2, "0")}`, billingCity: "Atlanta", tier: "Enterprise" },
        actor,
      );
      const c2 = this.addCustomer(
        { name: `Polaris Health #${n}`, phone: `+1-555-05${String(n).padStart(2, "0")}`, billingCity: "Miami", tier: "Growth" },
        actor,
      );
      invoices.unshift(
        { id: `INV-${220 + n * 2}`, customerId: c1.id, customerName: c1.name, amountUsd: 5400, status: "overdue", daysOverdue: 21 },
        { id: `INV-${221 + n * 2}`, customerId: c2.id, customerName: c2.name, amountUsd: 2950, status: "open", daysOverdue: 0 },
      );
      this.addDeal({ customerId: c1.id, title: `Q1 Expansion Pack #${n}`, amountUsd: 38000, owner: actor });
      this.addDeal({ customerId: c2.id, title: `Platform Starter #${n}`, amountUsd: 16500, owner: actor });
      this.addTicket({ customerId: c1.id, subject: `Sandbox SSO verification #${n}`, priority: "high" }, actor);
      this.addTicket({ customerId: c2.id, subject: `Invoice PDF branding inquiry #${n}`, priority: "low" }, actor);
      return { addedCustomers: 2, addedDeals: 2, addedInvoices: 2, addedTickets: 2 };
    },
    resetDemoData(actor = "mock-reset"): void {
      customers = initialCustomers();
      invoices = initialInvoices();
      deals = initialDeals();
      tickets = initialTickets();
      mockCounter = 1;
      activity = [];
      recordActivity(actor, "Reset CRM dataset to baseline (10 customers, 10 invoices, 8 deals, 7 tickets)");
    },
    execute(rawRequest: unknown): ConnectorExecuteResponse {
      const parsed = ConnectorExecuteRequestSchema.safeParse(rawRequest);
      if (!parsed.success) {
        return { ok: false, error: { code: "BAD_REQUEST", message: "Invalid connector payload" } };
      }

      const { toolName, args, verifiedUser } = parsed.data;
      const perms = new Set(verifiedUser.permissions);

      if (toolName === "customer.search") {
        if (!perms.has("customer.read")) {
          return { ok: false, error: { code: "FORBIDDEN", message: "Missing customer.read" } };
        }
        const q = String(args.query ?? "").toLowerCase();
        const matches = customers.filter(
          (c) =>
            q === "all" ||
            c.name.toLowerCase().includes(q) ||
            c.billingCity.toLowerCase().includes(q) ||
            c.tier.toLowerCase().includes(q),
        );
        return { ok: true, data: { customers: matches } };
      }

      if (toolName === "invoice.search") {
        if (!perms.has("invoice.read")) {
          return { ok: false, error: { code: "FORBIDDEN", message: "Missing invoice.read" } };
        }
        const status = String(args.status ?? "all");
        const matches =
          status === "all" ? invoices : invoices.filter((inv) => inv.status === status);
        return { ok: true, data: { invoices: matches } };
      }

      if (toolName === "deal.search") {
        if (!perms.has("customer.read")) {
          return { ok: false, error: { code: "FORBIDDEN", message: "Missing customer.read" } };
        }
        const stage = String(args.stage ?? "all");
        const matches = stage === "all" ? deals : deals.filter((d) => d.stage === stage);
        return { ok: true, data: { deals: matches } };
      }

      if (toolName === "ticket.search") {
        if (!perms.has("customer.read")) {
          return { ok: false, error: { code: "FORBIDDEN", message: "Missing customer.read" } };
        }
        const status = String(args.status ?? "all");
        const matches = status === "all" ? tickets : tickets.filter((t) => t.status === status);
        return { ok: true, data: { tickets: matches } };
      }

      if (toolName === "customer.update") {
        if (!perms.has("customer.write")) {
          return { ok: false, error: { code: "FORBIDDEN", message: "Missing customer.write" } };
        }
        const updated = this.updateCustomerPhone(
          String(args.customerId),
          String(args.phone),
          verifiedUser.hostUserId,
        );
        if (!updated) {
          return { ok: false, error: { code: "NOT_FOUND", message: "Customer not found" } };
        }
        return { ok: true, data: { customer: updated } };
      }

      if (toolName === "customer.create") {
        if (!perms.has("customer.write")) {
          return { ok: false, error: { code: "FORBIDDEN", message: "Missing customer.write" } };
        }
        const tier = args.tier === "Enterprise" ? "Enterprise" : "Growth";
        const created = this.addCustomer(
          {
            name: String(args.name),
            phone: String(args.phone),
            billingCity: String(args.billingCity),
            tier,
          },
          verifiedUser.hostUserId,
        );
        return { ok: true, data: { customer: created } };
      }

      if (toolName === "invoice.mark_paid") {
        if (!perms.has("billing.admin")) {
          return { ok: false, error: { code: "FORBIDDEN", message: "Missing billing.admin" } };
        }
        const updated = this.markInvoicePaid(String(args.invoiceId), verifiedUser.hostUserId);
        if (!updated) {
          return { ok: false, error: { code: "NOT_FOUND", message: "Invoice not found" } };
        }
        return { ok: true, data: { invoice: updated } };
      }

      if (toolName === "deal.advance") {
        if (!perms.has("customer.write")) {
          return { ok: false, error: { code: "FORBIDDEN", message: "Missing customer.write" } };
        }
        const updated = this.advanceDealStage(String(args.dealId), verifiedUser.hostUserId);
        if (!updated) {
          return { ok: false, error: { code: "NOT_FOUND", message: "Deal not found" } };
        }
        return { ok: true, data: { deal: updated } };
      }

      if (toolName === "ticket.resolve") {
        if (!perms.has("customer.write")) {
          return { ok: false, error: { code: "FORBIDDEN", message: "Missing customer.write" } };
        }
        const updated = this.resolveTicket(String(args.ticketId), verifiedUser.hostUserId);
        if (!updated) {
          return { ok: false, error: { code: "NOT_FOUND", message: "Ticket not found" } };
        }
        return { ok: true, data: { ticket: updated } };
      }

      return { ok: false, error: { code: "UNKNOWN_TOOL", message: `Unknown tool: ${toolName}` } };
    },
  };
}
