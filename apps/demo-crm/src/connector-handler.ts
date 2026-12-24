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
  probabilityPct: number;
  expectedCloseDate: string;
  owner: string;
}

export interface CrmTask {
  id: string;
  customerId: string;
  customerName: string;
  title: string;
  dueDate: string;
  priority: "low" | "medium" | "high";
  status: "open" | "completed";
  assignee: string;
  linkedEntity?: string;
}

export interface CrmQuote {
  id: string;
  customerId: string;
  customerName: string;
  title: string;
  amountUsd: number;
  discountPct: number;
  totalUsd: number;
  status: "draft" | "sent" | "accepted" | "converted";
  validUntil: string;
  convertedInvoiceId?: string;
}

export interface CrmRevenueForecast {
  openPipelineUsd: number;
  weightedPipelineUsd: number;
  closedWonUsd: number;
  byStage: Array<{
    stage: DealStage;
    dealCount: number;
    unweightedUsd: number;
    weightedUsd: number;
  }>;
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

export interface CrmCustomerNote {
  id: string;
  customerId: string;
  author: string;
  text: string;
  timestamp: string;
}

export type AccountHealth = "healthy" | "attention" | "at_risk";

export interface CrmAccountBrief {
  customer: CrmCustomer;
  health: AccountHealth;
  overdueTotalUsd: number;
  openPipelineUsd: number;
  closedWonUsd: number;
  escalatedTickets: number;
  openTickets: number;
  notesCount: number;
  invoices: CrmInvoice[];
  deals: CrmDeal[];
  tickets: CrmTicket[];
  notes: CrmCustomerNote[];
  tasks: CrmTask[];
  quotes: CrmQuote[];
}

export interface CrmAnalyticsSummary {
  focus: "all" | "pipeline" | "collections" | "support";
  totalCustomers: number;
  enterpriseCount: number;
  growthCount: number;
  overdueTotalUsd: number;
  openInvoiceUsd: number;
  paidInvoiceUsd: number;
  openPipelineUsd: number;
  weightedPipelineUsd: number;
  closedWonUsd: number;
  escalatedTickets: number;
  openTickets: number;
  openTasksCount: number;
  openQuotesTotalUsd: number;
  stageBreakdown: Array<{ stage: DealStage; count: number; amountUsd: number; weightedUsd: number }>;
  atRiskAccounts: Array<{
    customerId: string;
    customerName: string;
    tier: "Enterprise" | "Growth";
    overdueTotalUsd: number;
    escalatedTickets: number;
    openPipelineUsd: number;
  }>;
}

const STAGE_ORDER: DealStage[] = ["qualifying", "proposal", "negotiation", "closed_won"];

const STAGE_PROBABILITY: Record<DealStage, number> = {
  qualifying: 25,
  proposal: 50,
  negotiation: 75,
  closed_won: 100,
};

const initialTasks = (): CrmTask[] => [
  {
    id: "TSK-501",
    customerId: "cust_acme",
    customerName: "Acme Corp",
    title: "Confirm Net-30 consolidated billing schedule with CFO",
    dueDate: "2026-12-12",
    priority: "high",
    status: "open",
    assignee: "crm-rep-101",
    linkedEntity: "DEAL-301",
  },
  {
    id: "TSK-502",
    customerId: "cust_helios",
    customerName: "Helios Energy",
    title: "Verify SCADA rate-limit patch with solutions engineering",
    dueDate: "2026-12-11",
    priority: "high",
    status: "open",
    assignee: "crm-admin-001",
    linkedEntity: "TCK-94",
  },
  {
    id: "TSK-503",
    customerId: "cust_northstar",
    customerName: "Northstar Logistics",
    title: "Follow up on overdue INV-206 wire confirmation",
    dueDate: "2026-12-13",
    priority: "medium",
    status: "open",
    assignee: "crm-rep-101",
    linkedEntity: "INV-206",
  },
  {
    id: "TSK-504",
    customerId: "cust_aurora",
    customerName: "Aurora Biotech",
    title: "Send SOC2 Type II compliance addendum draft",
    dueDate: "2026-12-16",
    priority: "medium",
    status: "open",
    assignee: "crm-rep-101",
    linkedEntity: "DEAL-306",
  },
  {
    id: "TSK-505",
    customerId: "cust_mariner",
    customerName: "Mariner Cloud",
    title: "Complete post-close SSO handoff checklist",
    dueDate: "2026-12-08",
    priority: "low",
    status: "completed",
    assignee: "crm-admin-001",
    linkedEntity: "DEAL-307",
  },
];

const initialQuotes = (): CrmQuote[] => [
  {
    id: "QUO-401",
    customerId: "cust_acme",
    customerName: "Acme Corp",
    title: "FY27 Enterprise Multi-Workspace Renewal",
    amountUsd: 52000,
    discountPct: 8,
    totalUsd: 47840,
    status: "accepted",
    validUntil: "2026-12-31",
  },
  {
    id: "QUO-402",
    customerId: "cust_helios",
    customerName: "Helios Energy",
    title: "Telemetry Fleet AI Copilot Annual Pack",
    amountUsd: 65000,
    discountPct: 5,
    totalUsd: 61750,
    status: "sent",
    validUntil: "2026-12-28",
  },
  {
    id: "QUO-403",
    customerId: "cust_globex",
    customerName: "Globex Ltd",
    title: "Multi-Region Analytics Module",
    amountUsd: 28000,
    discountPct: 5,
    totalUsd: 26600,
    status: "draft",
    validUntil: "2027-01-15",
  },
];

const initialNotes = (): CrmCustomerNote[] => [
  {
    id: "note-1",
    customerId: "cust_acme",
    author: "crm-rep-101",
    text: "CFO requested consolidated Net-30 billing schedule before FY27 Enterprise Renewal sign-off.",
    timestamp: new Date(Date.now() - 7200_000).toISOString(),
  },
  {
    id: "note-2",
    customerId: "cust_helios",
    author: "crm-admin-001",
    text: "Telemetry SCADA burst fix scheduled with solutions engineering; prioritize TCK-94.",
    timestamp: new Date(Date.now() - 3600_000).toISOString(),
  },
  {
    id: "note-3",
    customerId: "cust_northstar",
    author: "crm-rep-101",
    text: "Waiting on warehouse API staging credentials for batch export retry verification.",
    timestamp: new Date(Date.now() - 2400_000).toISOString(),
  },
];

function computeAccountHealth(overdueTotalUsd: number, escalatedTickets: number): AccountHealth {
  if (overdueTotalUsd >= 5000 || escalatedTickets > 0) return "at_risk";
  if (overdueTotalUsd > 0) return "attention";
  return "healthy";
}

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
  { id: "DEAL-301", customerId: "cust_acme", customerName: "Acme Corp", title: "Enterprise Renewal FY27", amountUsd: 48000, stage: "negotiation", probabilityPct: 75, expectedCloseDate: "2026-12-22", owner: "crm-rep-101" },
  { id: "DEAL-302", customerId: "cust_globex", customerName: "Globex Ltd", title: "Multi-Region Analytics Add-On", amountUsd: 26500, stage: "proposal", probabilityPct: 50, expectedCloseDate: "2027-01-10", owner: "crm-rep-101" },
  { id: "DEAL-303", customerId: "cust_northstar", customerName: "Northstar Logistics", title: "Warehouse API Tier Upgrade", amountUsd: 14000, stage: "qualifying", probabilityPct: 25, expectedCloseDate: "2027-01-24", owner: "crm-rep-101" },
  { id: "DEAL-304", customerId: "cust_bluefin", customerName: "Bluefin Retail", title: "POS Billing Connector", amountUsd: 19200, stage: "closed_won", probabilityPct: 100, expectedCloseDate: "2026-12-03", owner: "crm-admin-001" },
  { id: "DEAL-305", customerId: "cust_helios", customerName: "Helios Energy", title: "Telemetry Fleet Copilot", amountUsd: 62000, stage: "negotiation", probabilityPct: 75, expectedCloseDate: "2026-12-28", owner: "crm-admin-001" },
  { id: "DEAL-306", customerId: "cust_aurora", customerName: "Aurora Biotech", title: "Compliance Audit Workspace", amountUsd: 34500, stage: "proposal", probabilityPct: 50, expectedCloseDate: "2027-01-18", owner: "crm-rep-101" },
  { id: "DEAL-307", customerId: "cust_mariner", customerName: "Mariner Cloud", title: "SSO & RBAC Enterprise Pack", amountUsd: 29000, stage: "closed_won", probabilityPct: 100, expectedCloseDate: "2026-12-01", owner: "crm-admin-001" },
  { id: "DEAL-308", customerId: "cust_kestrel", customerName: "Kestrel Freight", title: "Dispatch Automation Pilot", amountUsd: 11500, stage: "qualifying", probabilityPct: 25, expectedCloseDate: "2027-02-02", owner: "crm-rep-101" },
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
  let notes: CrmCustomerNote[] = initialNotes();
  let tasks: CrmTask[] = initialTasks();
  let quotes: CrmQuote[] = initialQuotes();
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
    listTasks(): CrmTask[] {
      return tasks;
    },
    listQuotes(): CrmQuote[] {
      return quotes;
    },
    addTask(
      input: {
        customerId: string;
        title: string;
        dueDate: string;
        priority: "low" | "medium" | "high";
        linkedEntity?: string;
      },
      actor = "host",
    ): CrmTask | null {
      const cust = customers.find((c) => c.id === input.customerId);
      const cleanTitle = input.title.trim();
      if (!cust || cleanTitle.length < 3) return null;
      const created: CrmTask = {
        id: `TSK-${501 + tasks.length}`,
        customerId: cust.id,
        customerName: cust.name,
        title: cleanTitle.slice(0, 180),
        dueDate: input.dueDate,
        priority: input.priority,
        status: "open",
        assignee: actor,
        ...(input.linkedEntity?.trim() ? { linkedEntity: input.linkedEntity.trim() } : {}),
      };
      tasks.unshift(created);
      recordActivity(actor, `Created ${created.priority} task ${created.id} for ${cust.name}: "${created.title}"`);
      return created;
    },
    completeTask(taskId: string, actor = "host"): CrmTask | null {
      const target = tasks.find((t) => t.id.toLowerCase() === taskId.toLowerCase());
      if (!target) return null;
      target.status = "completed";
      recordActivity(actor, `Completed task ${target.id} (${target.customerName})`);
      return target;
    },
    reopenTask(taskId: string, actor = "host"): CrmTask | null {
      const target = tasks.find((t) => t.id.toLowerCase() === taskId.toLowerCase());
      if (!target) return null;
      target.status = "open";
      recordActivity(actor, `Reopened task ${target.id} (${target.customerName})`);
      return target;
    },
    createQuote(
      input: {
        customerId: string;
        title: string;
        amountUsd: number;
        discountPct?: number;
        validUntil?: string;
      },
      actor = "host",
    ): CrmQuote | null {
      const cust = customers.find((c) => c.id === input.customerId);
      const cleanTitle = input.title.trim();
      if (!cust || cleanTitle.length < 3 || !Number.isFinite(input.amountUsd) || input.amountUsd <= 0) {
        return null;
      }
      const discountPct = Math.max(0, Math.min(50, Math.round(input.discountPct ?? 0)));
      const totalUsd = Math.round(input.amountUsd * (1 - discountPct / 100));
      const created: CrmQuote = {
        id: `QUO-${401 + quotes.length}`,
        customerId: cust.id,
        customerName: cust.name,
        title: cleanTitle.slice(0, 160),
        amountUsd: Math.round(input.amountUsd),
        discountPct,
        totalUsd,
        status: "draft",
        validUntil: input.validUntil ?? "2027-01-31",
      };
      quotes.unshift(created);
      recordActivity(actor, `Generated quote ${created.id} for ${cust.name} ($${created.totalUsd.toLocaleString()})`);
      return created;
    },
    sendQuote(quoteId: string, actor = "host"): CrmQuote | null {
      const target = quotes.find((q) => q.id.toLowerCase() === quoteId.toLowerCase());
      if (!target) return null;
      if (target.status === "draft") {
        target.status = "sent";
      }
      recordActivity(actor, `Sent quote ${target.id} to ${target.customerName} ($${target.totalUsd.toLocaleString()})`);
      return target;
    },
    acceptQuote(quoteId: string, actor = "host"): CrmQuote | null {
      const target = quotes.find((q) => q.id.toLowerCase() === quoteId.toLowerCase());
      if (!target) return null;
      if (target.status !== "converted") {
        target.status = "accepted";
      }
      recordActivity(actor, `Marked quote ${target.id} accepted by ${target.customerName}`);
      return target;
    },
    convertQuoteToInvoice(
      quoteId: string,
      actor = "admin",
    ): { quoteId: string; quote: CrmQuote; invoice: CrmInvoice } | null {
      const target = quotes.find((q) => q.id.toLowerCase() === quoteId.toLowerCase());
      if (!target) return null;
      if (target.convertedInvoiceId) {
        const existingInv = invoices.find((i) => i.id === target.convertedInvoiceId);
        if (existingInv) {
          return { quoteId: target.id, quote: target, invoice: existingInv };
        }
      }
      const createdInvoice: CrmInvoice = {
        id: `INV-${204 + invoices.length + 10}`,
        customerId: target.customerId,
        customerName: target.customerName,
        amountUsd: target.totalUsd,
        status: "open",
        daysOverdue: 0,
      };
      invoices.unshift(createdInvoice);
      target.status = "converted";
      target.convertedInvoiceId = createdInvoice.id;
      recordActivity(actor, `Converted quote ${target.id} into invoice ${createdInvoice.id} ($${createdInvoice.amountUsd.toLocaleString()})`);
      return { quoteId: target.id, quote: target, invoice: createdInvoice };
    },
    getRevenueForecast(): CrmRevenueForecast {
      const openPipelineUsd = deals
        .filter((d) => d.stage !== "closed_won")
        .reduce((sum, d) => sum + d.amountUsd, 0);
      const weightedPipelineUsd = deals
        .filter((d) => d.stage !== "closed_won")
        .reduce((sum, d) => sum + Math.round((d.amountUsd * d.probabilityPct) / 100), 0);
      const closedWonUsd = deals
        .filter((d) => d.stage === "closed_won")
        .reduce((sum, d) => sum + d.amountUsd, 0);
      const byStage = STAGE_ORDER.map((stage) => {
        const matched = deals.filter((d) => d.stage === stage);
        const unweightedUsd = matched.reduce((sum, d) => sum + d.amountUsd, 0);
        const weightedUsd = matched.reduce(
          (sum, d) => sum + Math.round((d.amountUsd * d.probabilityPct) / 100),
          0,
        );
        return {
          stage,
          dealCount: matched.length,
          unweightedUsd,
          weightedUsd,
        };
      });
      return { openPipelineUsd, weightedPipelineUsd, closedWonUsd, byStage };
    },
    listCustomerNotes(customerId: string): CrmCustomerNote[] {
      return notes.filter((n) => n.customerId === customerId);
    },
    addCustomerNote(customerId: string, text: string, actor = "host"): CrmCustomerNote | null {
      const target = customers.find((c) => c.id === customerId);
      const clean = text.trim();
      if (!target || !clean) return null;
      const created: CrmCustomerNote = {
        id: `note-${Date.now().toString(36)}-${mockCounter++}`,
        customerId: target.id,
        author: actor,
        text: clean.slice(0, 500),
        timestamp: new Date().toISOString(),
      };
      notes.unshift(created);
      recordActivity(actor, `Added note to ${target.name}: "${created.text.slice(0, 60)}"`);
      return created;
    },
    getAccountBrief(query: string): CrmAccountBrief | null {
      const q = query.trim().toLowerCase();
      if (!q) return null;
      const customer =
        customers.find((c) => c.id.toLowerCase() === q) ??
        customers.find((c) => c.name.toLowerCase().includes(q));
      if (!customer) return null;

      const custInvoices = invoices.filter((i) => i.customerId === customer.id);
      const custDeals = deals.filter((d) => d.customerId === customer.id);
      const custTickets = tickets.filter((t) => t.customerId === customer.id);
      const custNotes = notes.filter((n) => n.customerId === customer.id);
      const custTasks = tasks.filter((t) => t.customerId === customer.id);
      const custQuotes = quotes.filter((q) => q.customerId === customer.id);

      const overdueTotalUsd = custInvoices
        .filter((i) => i.status === "overdue")
        .reduce((sum, i) => sum + i.amountUsd, 0);
      const openPipelineUsd = custDeals
        .filter((d) => d.stage !== "closed_won")
        .reduce((sum, d) => sum + d.amountUsd, 0);
      const closedWonUsd = custDeals
        .filter((d) => d.stage === "closed_won")
        .reduce((sum, d) => sum + d.amountUsd, 0);
      const escalatedTickets = custTickets.filter((t) => t.status === "escalated").length;
      const openTickets = custTickets.filter((t) => t.status !== "resolved").length;

      return {
        customer,
        health: computeAccountHealth(overdueTotalUsd, escalatedTickets),
        overdueTotalUsd,
        openPipelineUsd,
        closedWonUsd,
        escalatedTickets,
        openTickets,
        notesCount: custNotes.length,
        invoices: custInvoices,
        deals: custDeals,
        tickets: custTickets,
        notes: custNotes,
        tasks: custTasks,
        quotes: custQuotes,
      };
    },
    getAnalyticsSummary(focus: "all" | "pipeline" | "collections" | "support" = "all"): CrmAnalyticsSummary {
      const enterpriseCount = customers.filter((c) => c.tier === "Enterprise").length;
      const growthCount = customers.length - enterpriseCount;
      const overdueTotalUsd = invoices
        .filter((i) => i.status === "overdue")
        .reduce((sum, i) => sum + i.amountUsd, 0);
      const openInvoiceUsd = invoices
        .filter((i) => i.status === "open")
        .reduce((sum, i) => sum + i.amountUsd, 0);
      const paidInvoiceUsd = invoices
        .filter((i) => i.status === "paid")
        .reduce((sum, i) => sum + i.amountUsd, 0);
      const forecast = this.getRevenueForecast();
      const escalatedTickets = tickets.filter((t) => t.status === "escalated").length;
      const openTickets = tickets.filter((t) => t.status !== "resolved").length;
      const openTasksCount = tasks.filter((t) => t.status === "open").length;
      const openQuotesTotalUsd = quotes
        .filter((q) => q.status !== "converted")
        .reduce((sum, q) => sum + q.totalUsd, 0);

      const stageBreakdown = forecast.byStage.map((s) => ({
        stage: s.stage,
        count: s.dealCount,
        amountUsd: s.unweightedUsd,
        weightedUsd: s.weightedUsd,
      }));

      const atRiskAccounts = customers
        .map((c) => {
          const overdue = invoices
            .filter((i) => i.customerId === c.id && i.status === "overdue")
            .reduce((sum, i) => sum + i.amountUsd, 0);
          const escalated = tickets.filter((t) => t.customerId === c.id && t.status === "escalated").length;
          const pipeline = deals
            .filter((d) => d.customerId === c.id && d.stage !== "closed_won")
            .reduce((sum, d) => sum + d.amountUsd, 0);
          return {
            customerId: c.id,
            customerName: c.name,
            tier: c.tier,
            overdueTotalUsd: overdue,
            escalatedTickets: escalated,
            openPipelineUsd: pipeline,
          };
        })
        .filter((item) => item.overdueTotalUsd > 0 || item.escalatedTickets > 0)
        .sort((a, b) => b.overdueTotalUsd + b.escalatedTickets * 5000 - (a.overdueTotalUsd + a.escalatedTickets * 5000));

      return {
        focus,
        totalCustomers: customers.length,
        enterpriseCount,
        growthCount,
        overdueTotalUsd,
        openInvoiceUsd,
        paidInvoiceUsd,
        openPipelineUsd: forecast.openPipelineUsd,
        weightedPipelineUsd: forecast.weightedPipelineUsd,
        closedWonUsd: forecast.closedWonUsd,
        escalatedTickets,
        openTickets,
        openTasksCount,
        openQuotesTotalUsd,
        stageBreakdown,
        atRiskAccounts,
      };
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
    remindAllOverdue(actor = "host"): { remindedCount: number; invoiceIds: string[] } {
      const now = new Date().toISOString();
      const overdue = invoices.filter((i) => i.status === "overdue");
      for (const inv of overdue) {
        inv.lastRemindedAt = now;
      }
      if (overdue.length > 0) {
        recordActivity(actor, `Sent batch dunning reminders for ${overdue.length} overdue invoice(s)`);
      }
      return {
        remindedCount: overdue.length,
        invoiceIds: overdue.map((i) => i.id),
      };
    },
    addDeal(input: { customerId: string; title: string; amountUsd: number; owner?: string; expectedCloseDate?: string }): CrmDeal | null {
      const cust = customers.find((c) => c.id === input.customerId) ?? customers[0];
      if (!cust) return null;
      const created: CrmDeal = {
        id: `DEAL-${300 + deals.length + 1}`,
        customerId: cust.id,
        customerName: cust.name,
        title: input.title,
        amountUsd: input.amountUsd,
        stage: "qualifying",
        probabilityPct: STAGE_PROBABILITY.qualifying,
        expectedCloseDate: input.expectedCloseDate ?? "2027-01-30",
        owner: input.owner ?? "crm-rep-101",
      };
      deals.unshift(created);
      recordActivity(created.owner, `Created deal ${created.id}: ${created.title} ($${created.amountUsd.toLocaleString()})`);
      return created;
    },
    updateDeal(
      dealId: string,
      updates: { stage?: DealStage; amountUsd?: number; title?: string; probabilityPct?: number; expectedCloseDate?: string },
      actor = "host",
    ): CrmDeal | null {
      const target = deals.find((d) => d.id.toLowerCase() === dealId.toLowerCase());
      if (!target) return null;
      if (updates.stage && STAGE_ORDER.includes(updates.stage)) {
        target.stage = updates.stage;
        if (updates.probabilityPct === undefined) {
          target.probabilityPct = STAGE_PROBABILITY[updates.stage];
        }
      }
      if (typeof updates.probabilityPct === "number" && updates.probabilityPct >= 0 && updates.probabilityPct <= 100) {
        target.probabilityPct = Math.round(updates.probabilityPct);
      }
      if (updates.expectedCloseDate?.trim()) target.expectedCloseDate = updates.expectedCloseDate.trim();
      if (typeof updates.amountUsd === "number" && updates.amountUsd > 0) target.amountUsd = updates.amountUsd;
      if (updates.title?.trim()) target.title = updates.title.trim();
      recordActivity(actor, `Updated ${target.id} (${target.stage}, ${target.probabilityPct}%, $${target.amountUsd.toLocaleString()})`);
      return target;
    },
    advanceDealStage(dealId: string, actor = "host"): CrmDeal | null {
      const target = deals.find((d) => d.id.toLowerCase() === dealId.toLowerCase());
      if (!target) return null;
      const idx = STAGE_ORDER.indexOf(target.stage);
      if (idx >= 0 && idx < STAGE_ORDER.length - 1) {
        const nextStage = STAGE_ORDER[idx + 1]!;
        target.stage = nextStage;
        target.probabilityPct = STAGE_PROBABILITY[nextStage];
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
    escalateTicket(ticketId: string, reason?: string, actor = "host"): CrmTicket | null {
      const target = tickets.find((t) => t.id.toLowerCase() === ticketId.toLowerCase());
      if (!target) return null;
      target.status = "escalated";
      target.priority = "high";
      const suffix = reason?.trim() ? ` — ${reason.trim()}` : "";
      recordActivity(actor, `Escalated ticket ${target.id} to high priority${suffix}`);
      return target;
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
      notes = initialNotes();
      tasks = initialTasks();
      quotes = initialQuotes();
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

      if (toolName === "customer.account_brief") {
        if (!perms.has("customer.read")) {
          return { ok: false, error: { code: "FORBIDDEN", message: "Missing customer.read" } };
        }
        const brief = this.getAccountBrief(String(args.query ?? ""));
        if (!brief) {
          return { ok: false, error: { code: "NOT_FOUND", message: "Customer account not found" } };
        }
        return { ok: true, data: { accountBrief: brief } };
      }

      if (toolName === "crm.analytics_summary") {
        if (!perms.has("customer.read") || !perms.has("invoice.read")) {
          return {
            ok: false,
            error: { code: "FORBIDDEN", message: "Missing customer.read or invoice.read" },
          };
        }
        const rawFocus = String(args.focus ?? "all");
        const focus =
          rawFocus === "pipeline" || rawFocus === "collections" || rawFocus === "support"
            ? rawFocus
            : "all";
        return { ok: true, data: { analytics: this.getAnalyticsSummary(focus) } };
      }

      if (toolName === "customer.add_note") {
        if (!perms.has("customer.write")) {
          return { ok: false, error: { code: "FORBIDDEN", message: "Missing customer.write" } };
        }
        const noteText = String(args.note ?? "").trim();
        if (noteText.length < 2) {
          return { ok: false, error: { code: "BAD_REQUEST", message: "Note must be at least 2 characters" } };
        }
        const created = this.addCustomerNote(
          String(args.customerId ?? ""),
          noteText,
          verifiedUser.hostUserId,
        );
        if (!created) {
          return { ok: false, error: { code: "NOT_FOUND", message: "Customer not found" } };
        }
        return { ok: true, data: { note: created } };
      }

      if (toolName === "invoice.send_reminder") {
        if (!perms.has("invoice.read")) {
          return { ok: false, error: { code: "FORBIDDEN", message: "Missing invoice.read" } };
        }
        const updated = this.sendInvoiceReminder(String(args.invoiceId ?? ""), verifiedUser.hostUserId);
        if (!updated) {
          return { ok: false, error: { code: "NOT_FOUND", message: "Invoice not found" } };
        }
        return { ok: true, data: { invoice: updated } };
      }

      if (toolName === "deal.create") {
        if (!perms.has("customer.write")) {
          return { ok: false, error: { code: "FORBIDDEN", message: "Missing customer.write" } };
        }
        const amount = Number(args.amountUsd);
        const title = String(args.title ?? "").trim();
        if (!title || !Number.isFinite(amount) || amount <= 0) {
          return { ok: false, error: { code: "BAD_REQUEST", message: "Valid deal title and positive amountUsd are required" } };
        }
        const created = this.addDeal({
          customerId: String(args.customerId ?? ""),
          title,
          amountUsd: amount,
          owner: verifiedUser.hostUserId,
        });
        if (!created) {
          return { ok: false, error: { code: "NOT_FOUND", message: "Customer not found" } };
        }
        return { ok: true, data: { deal: created } };
      }

      if (toolName === "ticket.create") {
        if (!perms.has("customer.read")) {
          return { ok: false, error: { code: "FORBIDDEN", message: "Missing customer.read" } };
        }
        const subject = String(args.subject ?? "").trim();
        const priority =
          args.priority === "high" || args.priority === "low" ? args.priority : "medium";
        if (subject.length < 3) {
          return { ok: false, error: { code: "BAD_REQUEST", message: "Ticket subject is required" } };
        }
        const created = this.addTicket(
          { customerId: String(args.customerId ?? ""), subject, priority },
          verifiedUser.hostUserId,
        );
        if (!created) {
          return { ok: false, error: { code: "NOT_FOUND", message: "Customer not found" } };
        }
        return { ok: true, data: { ticket: created } };
      }

      if (toolName === "ticket.escalate") {
        if (!perms.has("customer.write")) {
          return { ok: false, error: { code: "FORBIDDEN", message: "Missing customer.write" } };
        }
        const reason = typeof args.reason === "string" ? args.reason : undefined;
        const updated = this.escalateTicket(
          String(args.ticketId ?? ""),
          reason,
          verifiedUser.hostUserId,
        );
        if (!updated) {
          return { ok: false, error: { code: "NOT_FOUND", message: "Ticket not found" } };
        }
        return { ok: true, data: { ticket: updated } };
      }

      if (toolName === "task.search") {
        if (!perms.has("customer.read")) {
          return { ok: false, error: { code: "FORBIDDEN", message: "Missing customer.read" } };
        }
        const status = String(args.status ?? "all");
        const matches = status === "all" ? tasks : tasks.filter((t) => t.status === status);
        return { ok: true, data: { tasks: matches } };
      }

      if (toolName === "task.create") {
        if (!perms.has("customer.read")) {
          return { ok: false, error: { code: "FORBIDDEN", message: "Missing customer.read" } };
        }
        const title = String(args.title ?? "").trim();
        const dueDate = String(args.dueDate ?? "").trim();
        const priority = args.priority === "high" || args.priority === "low" ? args.priority : "medium";
        if (title.length < 3 || !/^\d{4}-\d{2}-\d{2}$/.test(dueDate)) {
          return { ok: false, error: { code: "BAD_REQUEST", message: "Valid task title and YYYY-MM-DD dueDate required" } };
        }
        const created = this.addTask(
          { customerId: String(args.customerId ?? ""), title, dueDate, priority },
          verifiedUser.hostUserId,
        );
        if (!created) {
          return { ok: false, error: { code: "NOT_FOUND", message: "Customer not found" } };
        }
        return { ok: true, data: { task: created } };
      }

      if (toolName === "task.complete") {
        if (!perms.has("customer.read")) {
          return { ok: false, error: { code: "FORBIDDEN", message: "Missing customer.read" } };
        }
        const updated = this.completeTask(String(args.taskId ?? ""), verifiedUser.hostUserId);
        if (!updated) {
          return { ok: false, error: { code: "NOT_FOUND", message: "Task not found" } };
        }
        return { ok: true, data: { task: updated } };
      }

      if (toolName === "quote.search") {
        if (!perms.has("customer.read")) {
          return { ok: false, error: { code: "FORBIDDEN", message: "Missing customer.read" } };
        }
        const status = String(args.status ?? "all");
        const matches = status === "all" ? quotes : quotes.filter((q) => q.status === status);
        return { ok: true, data: { quotes: matches } };
      }

      if (toolName === "quote.create") {
        if (!perms.has("customer.write")) {
          return { ok: false, error: { code: "FORBIDDEN", message: "Missing customer.write" } };
        }
        const amountUsd = Number(args.amountUsd);
        const discountPct = args.discountPct !== undefined ? Number(args.discountPct) : 0;
        const title = String(args.title ?? "").trim();
        if (title.length < 3 || !Number.isFinite(amountUsd) || amountUsd < 100) {
          return { ok: false, error: { code: "BAD_REQUEST", message: "Valid quote title and amountUsd >= 100 required" } };
        }
        const created = this.createQuote(
          { customerId: String(args.customerId ?? ""), title, amountUsd, discountPct },
          verifiedUser.hostUserId,
        );
        if (!created) {
          return { ok: false, error: { code: "NOT_FOUND", message: "Customer not found" } };
        }
        return { ok: true, data: { quote: created } };
      }

      if (toolName === "quote.convert_to_invoice") {
        if (!perms.has("billing.admin")) {
          return { ok: false, error: { code: "FORBIDDEN", message: "Missing billing.admin" } };
        }
        const converted = this.convertQuoteToInvoice(String(args.quoteId ?? ""), verifiedUser.hostUserId);
        if (!converted) {
          return { ok: false, error: { code: "NOT_FOUND", message: "Quote not found" } };
        }
        return { ok: true, data: { convertedInvoice: converted } };
      }

      if (toolName === "crm.revenue_forecast") {
        if (!perms.has("customer.read")) {
          return { ok: false, error: { code: "FORBIDDEN", message: "Missing customer.read" } };
        }
        return { ok: true, data: { forecast: this.getRevenueForecast() } };
      }

      return { ok: false, error: { code: "UNKNOWN_TOOL", message: `Unknown tool: ${toolName}` } };
    },
  };
}
