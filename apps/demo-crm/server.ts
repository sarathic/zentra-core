import { createHmac } from "node:crypto";
import path from "node:path";
import express from "express";
import { ConnectorExecuteRequestSchema, verifyConnectorSignature } from "@zentra/connector-contract";
import { createCrmStore } from "./src/connector-handler.js";
import { resolveHostServerPort, resolveStaticDir } from "./src/host-server-config.js";

const app = express();
app.disable("x-powered-by");
app.use(express.json({ limit: "100kb" }));
app.use((_req, res, next) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "DENY");
  res.setHeader("Referrer-Policy", "no-referrer");
  res.setHeader("Cross-Origin-Resource-Policy", "same-origin");
  next();
});
const crmStore = createCrmStore();

const ID_RE = /^[a-zA-Z0-9_-]{1,64}$/;
const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const UNSAFE_HTML_RE = /(<\s*script\b|javascript:|on(?:error|load|click|mouseover)\s*=)/i;

function isSafePlainObject(val: unknown): val is Record<string, unknown> {
  if (!val || typeof val !== "object" || Array.isArray(val)) return false;
  for (const key of Object.keys(val)) {
    if (key === "__proto__" || key === "constructor" || key === "prototype") return false;
  }
  return true;
}

function parseSafeString(val: unknown, maxLen: number): string | null {
  if (typeof val !== "string") return null;
  const cleaned = val.replace(/[\u0000-\u001F\u007F]/g, "").trim();
  if (!cleaned || cleaned.length > maxLen || UNSAFE_HTML_RE.test(cleaned)) return null;
  return cleaned;
}

function parsePositiveNumber(val: unknown, min: number, max: number): number | null {
  if (typeof val !== "number" || !Number.isFinite(val)) return null;
  if (val < min || val > max) return null;
  return val;
}

interface DemoPersona {
  hostUserId: string;
  roles: string[];
  permissions: string[];
}

// Simulated server-side session directory (authoritative host permissions)
const DEMO_PERSONAS: Record<string, DemoPersona> = {
  sales_rep: {
    hostUserId: "crm-rep-101",
    roles: ["sales_rep"],
    permissions: ["customer.read", "invoice.read"],
  },
  admin: {
    hostUserId: "crm-admin-001",
    roles: ["admin"],
    permissions: ["customer.read", "customer.write", "invoice.read", "billing.admin"],
  },
};

function resolvePersona(req: express.Request): DemoPersona {
  const key = req.header("x-demo-persona") ?? "sales_rep";
  return DEMO_PERSONAS[key] ?? DEMO_PERSONAS.sales_rep!;
}

function signHostAssertion(persona: DemoPersona, secret: string): string {
  const header = Buffer.from(JSON.stringify({ alg: "HS256", typ: "JWT" })).toString("base64url");
  const payload = Buffer.from(
    JSON.stringify({
      hostUserId: persona.hostUserId,
      roles: persona.roles,
      permissions: persona.permissions,
      locale: "en",
      exp: Math.floor(Date.now() / 1000) + 300,
    }),
  ).toString("base64url");
  const sig = createHmac("sha256", secret).update(`${header}.${payload}`).digest("base64url");
  return `${header}.${payload}.${sig}`;
}

app.get("/api/customers", (req, res) => {
  const persona = resolvePersona(req);
  if (!persona.permissions.includes("customer.read")) {
    res.status(403).json({ error: "Missing customer.read permission" });
    return;
  }
  res.json({ customers: crmStore.listCustomers() });
});

app.post("/api/customers", (req, res) => {
  const persona = resolvePersona(req);
  if (!persona.permissions.includes("customer.write")) {
    res.status(403).json({ error: "Missing customer.write permission" });
    return;
  }
  if (!isSafePlainObject(req.body)) {
    res.status(400).json({ error: "Invalid request payload" });
    return;
  }
  const name = parseSafeString(req.body.name, 120);
  const phone = parseSafeString(req.body.phone, 40);
  const billingCity = parseSafeString(req.body.billingCity, 80);
  const tier =
    req.body.tier === undefined
      ? "Growth"
      : req.body.tier === "Enterprise" || req.body.tier === "Growth"
        ? req.body.tier
        : null;
  if (!name || !phone || !billingCity || tier === null) {
    res.status(400).json({ error: "Valid name, phone, billingCity, and tier are required" });
    return;
  }
  const created = crmStore.addCustomer({ name, phone, billingCity, tier }, persona.hostUserId);
  res.status(201).json({ customer: created });
});

app.get("/api/customers/:id/brief", (req, res) => {
  const persona = resolvePersona(req);
  if (!persona.permissions.includes("customer.read")) {
    res.status(403).json({ error: "Missing customer.read permission" });
    return;
  }
  if (!ID_RE.test(req.params.id)) {
    res.status(400).json({ error: "Invalid customer ID" });
    return;
  }
  const brief = crmStore.getAccountBrief(req.params.id);
  if (!brief) {
    res.status(404).json({ error: "Customer not found" });
    return;
  }
  res.json({ brief });
});

app.post("/api/customers/:id/notes", (req, res) => {
  const persona = resolvePersona(req);
  if (!persona.permissions.includes("customer.write")) {
    res.status(403).json({ error: "Missing customer.write permission" });
    return;
  }
  if (!ID_RE.test(req.params.id) || !isSafePlainObject(req.body)) {
    res.status(400).json({ error: "Invalid customer ID or payload" });
    return;
  }
  const text = parseSafeString(req.body.text, 500);
  if (!text || text.length < 2) {
    res.status(400).json({ error: "Note text (2–500 chars) is required" });
    return;
  }
  const note = crmStore.addCustomerNote(req.params.id, text, persona.hostUserId);
  if (!note) {
    res.status(404).json({ error: "Customer not found" });
    return;
  }
  res.status(201).json({ note });
});

app.get("/api/analytics", (req, res) => {
  const persona = resolvePersona(req);
  if (!persona.permissions.includes("customer.read") || !persona.permissions.includes("invoice.read")) {
    res.status(403).json({ error: "Missing customer.read or invoice.read permission" });
    return;
  }
  res.json({ analytics: crmStore.getAnalyticsSummary("all") });
});

app.patch("/api/customers/:id", (req, res) => {
  const persona = resolvePersona(req);
  if (!persona.permissions.includes("customer.write")) {
    res.status(403).json({ error: "Missing customer.write permission" });
    return;
  }
  if (!ID_RE.test(req.params.id) || !isSafePlainObject(req.body)) {
    res.status(400).json({ error: "Invalid customer ID or payload" });
    return;
  }
  const phone = req.body.phone === undefined ? undefined : parseSafeString(req.body.phone, 40);
  const billingCity = req.body.billingCity === undefined ? undefined : parseSafeString(req.body.billingCity, 80);
  const tier =
    req.body.tier === undefined
      ? undefined
      : req.body.tier === "Enterprise" || req.body.tier === "Growth"
        ? req.body.tier
        : null;
  if (phone === null || billingCity === null || tier === null || (!phone && !billingCity && !tier)) {
    res.status(400).json({ error: "Valid field update (phone, billingCity, tier) is required" });
    return;
  }
  const updated = crmStore.updateCustomer(req.params.id, { phone, billingCity, tier }, persona.hostUserId);
  if (!updated) {
    res.status(404).json({ error: "Customer not found" });
    return;
  }
  res.json({ customer: updated });
});

app.get("/api/invoices", (req, res) => {
  const persona = resolvePersona(req);
  if (!persona.permissions.includes("invoice.read")) {
    res.status(403).json({ error: "Missing invoice.read permission" });
    return;
  }
  res.json({ invoices: crmStore.listInvoices() });
});

app.post("/api/invoices/:id/mark-paid", (req, res) => {
  const persona = resolvePersona(req);
  if (!persona.permissions.includes("billing.admin")) {
    res.status(403).json({ error: "Missing billing.admin permission" });
    return;
  }
  const updated = crmStore.markInvoicePaid(req.params.id, persona.hostUserId);
  if (!updated) {
    res.status(404).json({ error: "Invoice not found" });
    return;
  }
  res.json({ invoice: updated });
});

app.post("/api/invoices/:id/remind", (req, res) => {
  const persona = resolvePersona(req);
  if (!persona.permissions.includes("invoice.read")) {
    res.status(403).json({ error: "Missing invoice.read permission" });
    return;
  }
  const updated = crmStore.sendInvoiceReminder(req.params.id, persona.hostUserId);
  if (!updated) {
    res.status(404).json({ error: "Invoice not found" });
    return;
  }
  res.json({ invoice: updated });
});

app.post("/api/invoices/remind-overdue", (req, res) => {
  const persona = resolvePersona(req);
  if (!persona.permissions.includes("invoice.read")) {
    res.status(403).json({ error: "Missing invoice.read permission" });
    return;
  }
  const result = crmStore.remindAllOverdue(persona.hostUserId);
  res.json(result);
});

app.get("/api/deals", (req, res) => {
  const persona = resolvePersona(req);
  if (!persona.permissions.includes("customer.read")) {
    res.status(403).json({ error: "Missing customer.read permission" });
    return;
  }
  res.json({ deals: crmStore.listDeals() });
});

app.post("/api/deals", (req, res) => {
  const persona = resolvePersona(req);
  if (!persona.permissions.includes("customer.write")) {
    res.status(403).json({ error: "Missing customer.write permission" });
    return;
  }
  if (!isSafePlainObject(req.body)) {
    res.status(400).json({ error: "Invalid request payload" });
    return;
  }
  const customerId = typeof req.body.customerId === "string" && ID_RE.test(req.body.customerId) ? req.body.customerId : null;
  const title = parseSafeString(req.body.title, 160);
  const amountUsd = parsePositiveNumber(req.body.amountUsd, 1, 100_000_000);
  if (!customerId || !title || amountUsd === null) {
    res.status(400).json({ error: "Valid customerId, title, and positive amountUsd are required" });
    return;
  }
  const created = crmStore.addDeal({
    customerId,
    title,
    amountUsd,
    owner: persona.hostUserId,
  });
  res.status(201).json({ deal: created });
});

app.post("/api/deals/:id/advance", (req, res) => {
  const persona = resolvePersona(req);
  if (!persona.permissions.includes("customer.write")) {
    res.status(403).json({ error: "Missing customer.write permission" });
    return;
  }
  if (!ID_RE.test(req.params.id)) {
    res.status(400).json({ error: "Invalid deal ID" });
    return;
  }
  const updated = crmStore.advanceDealStage(req.params.id, persona.hostUserId);
  if (!updated) {
    res.status(404).json({ error: "Deal not found" });
    return;
  }
  res.json({ deal: updated });
});

app.patch("/api/deals/:id", (req, res) => {
  const persona = resolvePersona(req);
  if (!persona.permissions.includes("customer.write")) {
    res.status(403).json({ error: "Missing customer.write permission" });
    return;
  }
  if (!ID_RE.test(req.params.id) || !isSafePlainObject(req.body)) {
    res.status(400).json({ error: "Invalid deal ID or payload" });
    return;
  }
  const allowedStages = new Set(["qualifying", "proposal", "negotiation", "closed_won"]);
  const stage =
    req.body.stage === undefined
      ? undefined
      : typeof req.body.stage === "string" && allowedStages.has(req.body.stage)
        ? (req.body.stage as "qualifying" | "proposal" | "negotiation" | "closed_won")
        : null;
  const title = req.body.title === undefined ? undefined : parseSafeString(req.body.title, 160);
  const amountUsd = req.body.amountUsd === undefined ? undefined : parsePositiveNumber(req.body.amountUsd, 1, 100_000_000);
  const probabilityPct =
    req.body.probabilityPct === undefined ? undefined : parsePositiveNumber(req.body.probabilityPct, 0, 100);
  const expectedCloseDate =
    req.body.expectedCloseDate === undefined
      ? undefined
      : typeof req.body.expectedCloseDate === "string" && ISO_DATE_RE.test(req.body.expectedCloseDate.trim())
        ? req.body.expectedCloseDate.trim()
        : null;
  if (stage === null || title === null || amountUsd === null || probabilityPct === null || expectedCloseDate === null) {
    res.status(400).json({ error: "Invalid deal update fields" });
    return;
  }
  const updated = crmStore.updateDeal(
    req.params.id,
    { stage, title, amountUsd, probabilityPct, expectedCloseDate },
    persona.hostUserId,
  );
  if (!updated) {
    res.status(404).json({ error: "Deal not found" });
    return;
  }
  res.json({ deal: updated });
});

app.get("/api/tickets", (req, res) => {
  const persona = resolvePersona(req);
  if (!persona.permissions.includes("customer.read")) {
    res.status(403).json({ error: "Missing customer.read permission" });
    return;
  }
  res.json({ tickets: crmStore.listTickets() });
});

app.post("/api/tickets", (req, res) => {
  const persona = resolvePersona(req);
  if (!persona.permissions.includes("customer.read")) {
    res.status(403).json({ error: "Missing permission to log support tickets" });
    return;
  }
  if (!isSafePlainObject(req.body)) {
    res.status(400).json({ error: "Invalid request payload" });
    return;
  }
  const customerId = typeof req.body.customerId === "string" && ID_RE.test(req.body.customerId) ? req.body.customerId : null;
  const subject = parseSafeString(req.body.subject, 200);
  const priority =
    req.body.priority === undefined
      ? "medium"
      : req.body.priority === "low" || req.body.priority === "medium" || req.body.priority === "high"
        ? req.body.priority
        : null;
  if (!customerId || !subject || !priority) {
    res.status(400).json({ error: "Valid customerId, subject, and priority are required" });
    return;
  }
  const created = crmStore.addTicket({ customerId, subject, priority }, persona.hostUserId);
  res.status(201).json({ ticket: created });
});

app.post("/api/tickets/:id/resolve", (req, res) => {
  const persona = resolvePersona(req);
  if (!persona.permissions.includes("customer.write")) {
    res.status(403).json({ error: "Missing customer.write permission" });
    return;
  }
  if (!ID_RE.test(req.params.id)) {
    res.status(400).json({ error: "Invalid ticket ID" });
    return;
  }
  const updated = crmStore.resolveTicket(req.params.id, persona.hostUserId);
  if (!updated) {
    res.status(404).json({ error: "Ticket not found" });
    return;
  }
  res.json({ ticket: updated });
});

app.post("/api/tickets/:id/escalate", (req, res) => {
  const persona = resolvePersona(req);
  if (!persona.permissions.includes("customer.write")) {
    res.status(403).json({ error: "Missing customer.write permission" });
    return;
  }
  if (!ID_RE.test(req.params.id)) {
    res.status(400).json({ error: "Invalid ticket ID" });
    return;
  }
  const reason =
    isSafePlainObject(req.body) && req.body.reason !== undefined
      ? parseSafeString(req.body.reason, 200)
      : undefined;
  if (reason === null) {
    res.status(400).json({ error: "Invalid escalation reason" });
    return;
  }
  const updated = crmStore.escalateTicket(req.params.id, reason, persona.hostUserId);
  if (!updated) {
    res.status(404).json({ error: "Ticket not found" });
    return;
  }
  res.json({ ticket: updated });
});

app.patch("/api/tickets/:id", (req, res) => {
  const persona = resolvePersona(req);
  if (!persona.permissions.includes("customer.write")) {
    res.status(403).json({ error: "Missing customer.write permission" });
    return;
  }
  if (!ID_RE.test(req.params.id) || !isSafePlainObject(req.body)) {
    res.status(400).json({ error: "Invalid ticket ID or payload" });
    return;
  }
  const status =
    req.body.status === undefined
      ? undefined
      : req.body.status === "open" || req.body.status === "escalated" || req.body.status === "resolved"
        ? req.body.status
        : null;
  const priority =
    req.body.priority === undefined
      ? undefined
      : req.body.priority === "low" || req.body.priority === "medium" || req.body.priority === "high"
        ? req.body.priority
        : null;
  if (status === null || priority === null) {
    res.status(400).json({ error: "Invalid ticket status or priority" });
    return;
  }
  const updated = crmStore.updateTicket(req.params.id, { status, priority }, persona.hostUserId);
  if (!updated) {
    res.status(404).json({ error: "Ticket not found" });
    return;
  }
  res.json({ ticket: updated });
});

app.get("/api/tasks", (req, res) => {
  const persona = resolvePersona(req);
  if (!persona.permissions.includes("customer.read")) {
    res.status(403).json({ error: "Missing customer.read permission" });
    return;
  }
  res.json({ tasks: crmStore.listTasks() });
});

app.post("/api/tasks", (req, res) => {
  const persona = resolvePersona(req);
  if (!persona.permissions.includes("customer.read")) {
    res.status(403).json({ error: "Missing customer.read permission" });
    return;
  }
  if (!isSafePlainObject(req.body)) {
    res.status(400).json({ error: "Invalid request payload" });
    return;
  }
  const customerId = typeof req.body.customerId === "string" && ID_RE.test(req.body.customerId) ? req.body.customerId : null;
  const title = parseSafeString(req.body.title, 180);
  const dueDate = typeof req.body.dueDate === "string" && ISO_DATE_RE.test(req.body.dueDate.trim()) ? req.body.dueDate.trim() : null;
  const priority =
    req.body.priority === undefined
      ? "medium"
      : req.body.priority === "low" || req.body.priority === "medium" || req.body.priority === "high"
        ? req.body.priority
        : null;
  const linkedEntity =
    req.body.linkedEntity === undefined ? undefined : parseSafeString(req.body.linkedEntity, 40);
  if (!customerId || !title || title.length < 3 || !dueDate || !priority || linkedEntity === null) {
    res.status(400).json({ error: "Valid customerId, title, dueDate (YYYY-MM-DD), and priority are required" });
    return;
  }
  const created = crmStore.addTask({ customerId, title, dueDate, priority, linkedEntity }, persona.hostUserId);
  if (!created) {
    res.status(404).json({ error: "Customer not found" });
    return;
  }
  res.status(201).json({ task: created });
});

app.post("/api/tasks/:id/complete", (req, res) => {
  const persona = resolvePersona(req);
  if (!persona.permissions.includes("customer.read")) {
    res.status(403).json({ error: "Missing customer.read permission" });
    return;
  }
  if (!ID_RE.test(req.params.id)) {
    res.status(400).json({ error: "Invalid task ID" });
    return;
  }
  const updated = crmStore.completeTask(req.params.id, persona.hostUserId);
  if (!updated) {
    res.status(404).json({ error: "Task not found" });
    return;
  }
  res.json({ task: updated });
});

app.post("/api/tasks/:id/reopen", (req, res) => {
  const persona = resolvePersona(req);
  if (!persona.permissions.includes("customer.read")) {
    res.status(403).json({ error: "Missing customer.read permission" });
    return;
  }
  if (!ID_RE.test(req.params.id)) {
    res.status(400).json({ error: "Invalid task ID" });
    return;
  }
  const updated = crmStore.reopenTask(req.params.id, persona.hostUserId);
  if (!updated) {
    res.status(404).json({ error: "Task not found" });
    return;
  }
  res.json({ task: updated });
});

app.get("/api/quotes", (req, res) => {
  const persona = resolvePersona(req);
  if (!persona.permissions.includes("customer.read")) {
    res.status(403).json({ error: "Missing customer.read permission" });
    return;
  }
  res.json({ quotes: crmStore.listQuotes() });
});

app.post("/api/quotes", (req, res) => {
  const persona = resolvePersona(req);
  if (!persona.permissions.includes("customer.write")) {
    res.status(403).json({ error: "Missing customer.write permission" });
    return;
  }
  if (!isSafePlainObject(req.body)) {
    res.status(400).json({ error: "Invalid request payload" });
    return;
  }
  const customerId = typeof req.body.customerId === "string" && ID_RE.test(req.body.customerId) ? req.body.customerId : null;
  const title = parseSafeString(req.body.title, 160);
  const amountUsd = parsePositiveNumber(req.body.amountUsd, 100, 100_000_000);
  const discountPct = req.body.discountPct === undefined ? 0 : parsePositiveNumber(req.body.discountPct, 0, 50);
  const validUntil =
    req.body.validUntil === undefined
      ? undefined
      : typeof req.body.validUntil === "string" && ISO_DATE_RE.test(req.body.validUntil.trim())
        ? req.body.validUntil.trim()
        : null;
  if (!customerId || !title || title.length < 3 || amountUsd === null || discountPct === null || validUntil === null) {
    res.status(400).json({ error: "Valid customerId, title, amountUsd, and discountPct (0–50) are required" });
    return;
  }
  const created = crmStore.createQuote({ customerId, title, amountUsd, discountPct, validUntil }, persona.hostUserId);
  if (!created) {
    res.status(404).json({ error: "Customer not found" });
    return;
  }
  res.status(201).json({ quote: created });
});

app.post("/api/quotes/:id/send", (req, res) => {
  const persona = resolvePersona(req);
  if (!persona.permissions.includes("customer.write")) {
    res.status(403).json({ error: "Missing customer.write permission" });
    return;
  }
  if (!ID_RE.test(req.params.id)) {
    res.status(400).json({ error: "Invalid quote ID" });
    return;
  }
  const updated = crmStore.sendQuote(req.params.id, persona.hostUserId);
  if (!updated) {
    res.status(404).json({ error: "Quote not found" });
    return;
  }
  res.json({ quote: updated });
});

app.post("/api/quotes/:id/accept", (req, res) => {
  const persona = resolvePersona(req);
  if (!persona.permissions.includes("customer.write")) {
    res.status(403).json({ error: "Missing customer.write permission" });
    return;
  }
  if (!ID_RE.test(req.params.id)) {
    res.status(400).json({ error: "Invalid quote ID" });
    return;
  }
  const updated = crmStore.acceptQuote(req.params.id, persona.hostUserId);
  if (!updated) {
    res.status(404).json({ error: "Quote not found" });
    return;
  }
  res.json({ quote: updated });
});

app.post("/api/quotes/:id/convert-invoice", (req, res) => {
  const persona = resolvePersona(req);
  if (!persona.permissions.includes("billing.admin")) {
    res.status(403).json({ error: "Missing billing.admin permission" });
    return;
  }
  if (!ID_RE.test(req.params.id)) {
    res.status(400).json({ error: "Invalid quote ID" });
    return;
  }
  const converted = crmStore.convertQuoteToInvoice(req.params.id, persona.hostUserId);
  if (!converted) {
    res.status(404).json({ error: "Quote not found" });
    return;
  }
  res.json(converted);
});

app.get("/api/forecast", (req, res) => {
  const persona = resolvePersona(req);
  if (!persona.permissions.includes("customer.read")) {
    res.status(403).json({ error: "Missing customer.read permission" });
    return;
  }
  res.json({ forecast: crmStore.getRevenueForecast() });
});

app.post("/api/mock/seed", (req, res) => {
  const persona = resolvePersona(req);
  const summary = crmStore.generateMockBatch(persona.hostUserId);
  res.status(201).json(summary);
});

app.post("/api/mock/reset", (req, res) => {
  const persona = resolvePersona(req);
  crmStore.resetDemoData(persona.hostUserId);
  res.json({ reset: true });
});

app.get("/api/activity", (req, res) => {
  const persona = resolvePersona(req);
  if (!persona.permissions.includes("customer.read")) {
    res.status(403).json({ error: "Missing customer.read permission" });
    return;
  }
  res.json({ activity: crmStore.listActivity() });
});

app.get("/api/billing-policy", (req, res) => {
  const persona = resolvePersona(req);
  if (!persona.permissions.includes("invoice.read")) {
    res.status(403).json({ error: "Missing invoice.read permission" });
    return;
  }
  res.json({ policy: crmStore.getBillingPolicy() });
});

app.patch("/api/billing-policy", (req, res) => {
  const persona = resolvePersona(req);
  if (!persona.permissions.includes("billing.admin")) {
    res.status(403).json({ error: "Missing billing.admin permission" });
    return;
  }
  if (!isSafePlainObject(req.body)) {
    res.status(400).json({ error: "Invalid request payload" });
    return;
  }
  const overdueAlertDays =
    req.body.overdueAlertDays === undefined ? undefined : parsePositiveNumber(req.body.overdueAlertDays, 1, 90);
  const autoReminders =
    req.body.autoReminders === undefined
      ? undefined
      : typeof req.body.autoReminders === "boolean"
        ? req.body.autoReminders
        : null;
  const financeEmail =
    req.body.financeEmail === undefined
      ? undefined
      : typeof req.body.financeEmail === "string" && EMAIL_RE.test(req.body.financeEmail.trim()) && req.body.financeEmail.length <= 160
        ? req.body.financeEmail.trim()
        : null;
  if (overdueAlertDays === null || autoReminders === null || financeEmail === null) {
    res.status(400).json({ error: "Invalid billing policy parameters" });
    return;
  }
  const updated = crmStore.updateBillingPolicy({ overdueAlertDays, autoReminders, financeEmail }, persona.hostUserId);
  res.json({ policy: updated });
});

app.post("/api/zentra-assertion", (req, res) => {
  const persona = resolvePersona(req);
  const secret =
    process.env.ZENTRA_HOST_ASSERTION_SECRET ??
    "zentra-local-dev-host-assertion-secret-change-me";
  const hostAssertion = signHostAssertion(persona, secret);
  res.json({ hostAssertion });
});

app.post("/api/zentra-connector/execute", (req, res) => {
  const sig = req.header("x-zentra-signature") ?? "";
  const secret =
    process.env.ZENTRA_CONNECTOR_SECRET ?? "zentra-local-dev-connector-secret-change-me";
  const rawBody = JSON.stringify(req.body);
  if (!verifyConnectorSignature(rawBody, sig, secret)) {
    res.status(401).json({ ok: false, error: { code: "UNAUTHORIZED", message: "Invalid signature" } });
    return;
  }
  const parsed = ConnectorExecuteRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ ok: false, error: { code: "BAD_REQUEST", message: "Invalid connector payload" } });
    return;
  }

  const result = crmStore.execute(parsed.data);
  res.status(result.ok ? 200 : 403).json(result);
});

const staticDir = resolveStaticDir(process.env, "CRM_STATIC_DIR");
if (staticDir) {
  const resolvedStaticDir = path.resolve(staticDir);
  app.use(express.static(resolvedStaticDir));
  app.get("*", (req, res, next) => {
    if (req.path.startsWith("/api")) {
      next();
      return;
    }
    res.sendFile(path.join(resolvedStaticDir, "index.html"));
  });
}

const port = resolveHostServerPort(process.env, 5174, "CRM_SERVER_PORT");
app.listen(port, "0.0.0.0", () => {
  console.log(`Acme CRM host server listening on http://0.0.0.0:${port}`);
});
