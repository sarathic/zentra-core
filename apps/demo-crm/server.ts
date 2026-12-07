import { createHmac } from "node:crypto";
import express from "express";
import { verifyConnectorSignature } from "@zentra/connector-contract";
import { createCrmStore } from "./src/connector-handler.js";

const app = express();
app.use(express.json());
const crmStore = createCrmStore();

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
  const body = req.body as { name?: string; phone?: string; billingCity?: string };
  if (!body.name?.trim() || !body.phone?.trim() || !body.billingCity?.trim()) {
    res.status(400).json({ error: "Name, phone, and billingCity are required" });
    return;
  }
  const created = crmStore.addCustomer({
    name: body.name.trim(),
    phone: body.phone.trim(),
    billingCity: body.billingCity.trim(),
  });
  res.status(201).json({ customer: created });
});

app.patch("/api/customers/:id", (req, res) => {
  const persona = resolvePersona(req);
  if (!persona.permissions.includes("customer.write")) {
    res.status(403).json({ error: "Missing customer.write permission" });
    return;
  }
  const body = req.body as { phone?: string; billingCity?: string; tier?: "Enterprise" | "Growth" };
  if (!body.phone?.trim() && !body.billingCity?.trim() && !body.tier) {
    res.status(400).json({ error: "At least one field (phone, billingCity, tier) is required" });
    return;
  }
  const updated = crmStore.updateCustomer(req.params.id, body, persona.hostUserId);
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
  const body = req.body as { customerId?: string; title?: string; amountUsd?: number };
  if (!body.customerId || !body.title?.trim() || typeof body.amountUsd !== "number") {
    res.status(400).json({ error: "customerId, title, and amountUsd are required" });
    return;
  }
  const created = crmStore.addDeal({
    customerId: body.customerId,
    title: body.title.trim(),
    amountUsd: body.amountUsd,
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
  const body = req.body as { stage?: "qualifying" | "proposal" | "negotiation" | "closed_won"; amountUsd?: number; title?: string };
  const updated = crmStore.updateDeal(req.params.id, body, persona.hostUserId);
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
  const body = req.body as { customerId?: string; subject?: string; priority?: "low" | "medium" | "high" };
  if (!body.customerId || !body.subject?.trim()) {
    res.status(400).json({ error: "customerId and subject are required" });
    return;
  }
  const created = crmStore.addTicket(
    {
      customerId: body.customerId,
      subject: body.subject.trim(),
      priority: body.priority ?? "medium",
    },
    persona.hostUserId,
  );
  res.status(201).json({ ticket: created });
});

app.post("/api/tickets/:id/resolve", (req, res) => {
  const persona = resolvePersona(req);
  if (!persona.permissions.includes("customer.write")) {
    res.status(403).json({ error: "Missing customer.write permission" });
    return;
  }
  const updated = crmStore.resolveTicket(req.params.id, persona.hostUserId);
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
  const body = req.body as { status?: "open" | "escalated" | "resolved"; priority?: "low" | "medium" | "high" };
  const updated = crmStore.updateTicket(req.params.id, body, persona.hostUserId);
  if (!updated) {
    res.status(404).json({ error: "Ticket not found" });
    return;
  }
  res.json({ ticket: updated });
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

app.get("/api/activity", (_req, res) => {
  res.json({ activity: crmStore.listActivity() });
});

app.get("/api/billing-policy", (_req, res) => {
  res.json({ policy: crmStore.getBillingPolicy() });
});

app.patch("/api/billing-policy", (req, res) => {
  const persona = resolvePersona(req);
  if (!persona.permissions.includes("billing.admin")) {
    res.status(403).json({ error: "Missing billing.admin permission" });
    return;
  }
  const body = req.body as { overdueAlertDays?: number; autoReminders?: boolean; financeEmail?: string };
  const updated = crmStore.updateBillingPolicy(body, persona.hostUserId);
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

  const result = crmStore.execute(req.body);
  res.status(result.ok ? 200 : 403).json(result);
});

const port = Number(process.env.CRM_SERVER_PORT ?? 5174);
app.listen(port, () => {
  console.log(`Acme CRM host server listening on http://localhost:${port}`);
});
