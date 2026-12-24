import { createHmac } from "node:crypto";
import path from "node:path";
import express from "express";
import { ConnectorExecuteRequestSchema, verifyConnectorSignature } from "@zentra/connector-contract";
import { createHrmsStore } from "./src/connector-handler.js";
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
const hrmsStore = createHrmsStore();

const ID_RE = /^[a-zA-Z0-9_-]{1,64}$/;
const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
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

function parseNumberInRange(val: unknown, min: number, max: number): number | null {
  if (typeof val !== "number" || !Number.isFinite(val)) return null;
  if (val < min || val > max) return null;
  return val;
}

interface HrmsPersona {
  hostUserId: string;
  name: string;
  roles: string[];
  permissions: string[];
}

const PERSONAS: Record<string, HrmsPersona> = {
  employee: {
    hostUserId: "emp-101",
    name: "Maya Patel",
    roles: ["employee"],
    permissions: ["attendance.read", "leave.submit", "expense.submit"],
  },
  manager: {
    hostUserId: "mgr-1",
    name: "Elena Vance",
    roles: ["manager"],
    permissions: ["attendance.read", "leave.submit", "leave.approve", "expense.submit", "expense.approve"],
  },
};

function resolvePersona(req: express.Request): HrmsPersona {
  const key = req.header("x-demo-persona") ?? "employee";
  return PERSONAS[key] ?? PERSONAS.employee!;
}

app.get("/api/attendance", (req, res) => {
  const persona = resolvePersona(req);
  if (!persona.permissions.includes("attendance.read")) {
    res.status(403).json({ error: "Missing attendance.read permission" });
    return;
  }
  res.json({ records: hrmsStore.listAttendanceForUser(persona.hostUserId) });
});

app.post("/api/attendance/check-in", (req, res) => {
  const persona = resolvePersona(req);
  if (!persona.permissions.includes("attendance.read")) {
    res.status(403).json({ error: "Missing attendance.read permission" });
    return;
  }
  const updated = hrmsStore.clockInToday(persona.hostUserId);
  res.json({ record: updated });
});

app.get("/api/directory", (req, res) => {
  const persona = resolvePersona(req);
  if (!persona.permissions.includes("attendance.read")) {
    res.status(403).json({ error: "Missing attendance.read permission" });
    return;
  }
  const query = typeof req.query.q === "string" ? req.query.q : "all";
  res.json({ employees: hrmsStore.searchDirectory(query) });
});

app.patch("/api/directory/:id", (req, res) => {
  const persona = resolvePersona(req);
  if (!persona.permissions.includes("leave.approve")) {
    res.status(403).json({ error: "Missing manager permission to update employee profile" });
    return;
  }
  if (!ID_RE.test(req.params.id) || !isSafePlainObject(req.body)) {
    res.status(400).json({ error: "Invalid employee ID or payload" });
    return;
  }
  const title = req.body.title === undefined ? undefined : parseSafeString(req.body.title, 100);
  const department = req.body.department === undefined ? undefined : parseSafeString(req.body.department, 80);
  const location = req.body.location === undefined ? undefined : parseSafeString(req.body.location, 80);
  const ptoRemainingDays =
    req.body.ptoRemainingDays === undefined ? undefined : parseNumberInRange(req.body.ptoRemainingDays, 0, 365);
  if (title === null || department === null || location === null || ptoRemainingDays === null) {
    res.status(400).json({ error: "Invalid employee profile fields" });
    return;
  }
  const updated = hrmsStore.updateEmployee(req.params.id, { title, department, location, ptoRemainingDays });
  if (!updated) {
    res.status(404).json({ error: "Employee not found" });
    return;
  }
  res.json({ employee: updated });
});

app.get("/api/leave", (req, res) => {
  const persona = resolvePersona(req);
  const canApprove = persona.permissions.includes("leave.approve");
  res.json({ leaveRequests: hrmsStore.listLeaveRequestsForUser(persona.hostUserId, canApprove) });
});

app.post("/api/leave", (req, res) => {
  const persona = resolvePersona(req);
  if (!persona.permissions.includes("leave.submit")) {
    res.status(403).json({ error: "Missing leave.submit permission" });
    return;
  }
  if (!isSafePlainObject(req.body)) {
    res.status(400).json({ error: "Invalid request payload" });
    return;
  }
  const startDate = typeof req.body.startDate === "string" && ISO_DATE_RE.test(req.body.startDate) ? req.body.startDate : null;
  const endDate = typeof req.body.endDate === "string" && ISO_DATE_RE.test(req.body.endDate) ? req.body.endDate : null;
  const reason = parseSafeString(req.body.reason, 200);
  if (!startDate || !endDate || !reason) {
    res.status(400).json({ error: "Valid YYYY-MM-DD startDate, endDate, and safe reason are required" });
    return;
  }
  const created = hrmsStore.submitLeave({
    employeeId: persona.hostUserId,
    employeeName: persona.name,
    startDate,
    endDate,
    reason,
  });
  res.status(201).json({ leaveRequest: created });
});

app.post("/api/leave/:id/approve", (req, res) => {
  const persona = resolvePersona(req);
  if (!persona.permissions.includes("leave.approve")) {
    res.status(403).json({ error: "Missing leave.approve permission (manager role required)" });
    return;
  }
  if (!ID_RE.test(req.params.id)) {
    res.status(400).json({ error: "Invalid leave request ID" });
    return;
  }
  const updated = hrmsStore.approveLeave(req.params.id, persona.hostUserId);
  if (!updated) {
    res.status(404).json({ error: "Leave request not found" });
    return;
  }
  res.json({ leaveRequest: updated });
});

app.post("/api/leave/:id/reject", (req, res) => {
  const persona = resolvePersona(req);
  if (!persona.permissions.includes("leave.approve")) {
    res.status(403).json({ error: "Missing leave.approve permission (manager role required)" });
    return;
  }
  if (!ID_RE.test(req.params.id) || (req.body !== undefined && !isSafePlainObject(req.body))) {
    res.status(400).json({ error: "Invalid leave request ID or payload" });
    return;
  }
  const note = isSafePlainObject(req.body) && req.body.note !== undefined ? parseSafeString(req.body.note, 200) : undefined;
  if (note === null) {
    res.status(400).json({ error: "Invalid review note" });
    return;
  }
  const updated = hrmsStore.rejectLeave(req.params.id, persona.hostUserId, note);
  if (!updated) {
    res.status(404).json({ error: "Leave request not found" });
    return;
  }
  res.json({ leaveRequest: updated });
});

app.get("/api/expenses", (req, res) => {
  const persona = resolvePersona(req);
  const canApprove = persona.permissions.includes("expense.approve");
  res.json({ expenses: hrmsStore.listExpensesForUser(persona.hostUserId, canApprove) });
});

app.post("/api/expenses", (req, res) => {
  const persona = resolvePersona(req);
  if (!persona.permissions.includes("expense.submit")) {
    res.status(403).json({ error: "Missing expense.submit permission" });
    return;
  }
  if (!isSafePlainObject(req.body)) {
    res.status(400).json({ error: "Invalid request payload" });
    return;
  }
  const allowedCats = new Set(["Travel", "Software", "Meals", "Equipment"]);
  const category =
    req.body.category === undefined
      ? "Travel"
      : typeof req.body.category === "string" && allowedCats.has(req.body.category)
        ? (req.body.category as "Travel" | "Software" | "Meals" | "Equipment")
        : null;
  const amountUsd = parseNumberInRange(req.body.amountUsd, 1, 50000);
  const description = parseSafeString(req.body.description, 200);
  if (!category || amountUsd === null || !description) {
    res.status(400).json({ error: "Valid category, positive amountUsd (1..50000), and description are required" });
    return;
  }
  const created = hrmsStore.submitExpense({
    employeeId: persona.hostUserId,
    employeeName: persona.name,
    category,
    amountUsd,
    description,
  });
  res.status(201).json({ expenseClaim: created });
});

app.post("/api/expenses/:id/approve", (req, res) => {
  const persona = resolvePersona(req);
  if (!persona.permissions.includes("expense.approve")) {
    res.status(403).json({ error: "Missing expense.approve permission (manager role required)" });
    return;
  }
  if (!ID_RE.test(req.params.id)) {
    res.status(400).json({ error: "Invalid expense ID" });
    return;
  }
  const updated = hrmsStore.approveExpense(req.params.id, persona.hostUserId);
  if (!updated) {
    res.status(404).json({ error: "Expense claim not found" });
    return;
  }
  res.json({ expenseClaim: updated });
});

app.patch("/api/expenses/:id", (req, res) => {
  const persona = resolvePersona(req);
  const canApprove = persona.permissions.includes("expense.approve");
  if (!persona.permissions.includes("expense.submit") && !canApprove) {
    res.status(403).json({ error: "Missing expense permission" });
    return;
  }
  if (!ID_RE.test(req.params.id) || !isSafePlainObject(req.body)) {
    res.status(400).json({ error: "Invalid expense ID or payload" });
    return;
  }
  const existing = hrmsStore.listExpensesForUser(persona.hostUserId, canApprove).find((e) => e.id === req.params.id);
  if (!existing) {
    res.status(404).json({ error: "Expense claim not found or not accessible" });
    return;
  }
  if (req.body.status !== undefined && !canApprove) {
    res.status(403).json({ error: "Missing expense.approve permission" });
    return;
  }
  const amountUsd = req.body.amountUsd === undefined ? undefined : parseNumberInRange(req.body.amountUsd, 1, 50000);
  const description = req.body.description === undefined ? undefined : parseSafeString(req.body.description, 200);
  const status =
    req.body.status === undefined
      ? undefined
      : req.body.status === "pending" || req.body.status === "approved" || req.body.status === "rejected"
        ? req.body.status
        : null;
  if (amountUsd === null || description === null || status === null) {
    res.status(400).json({ error: "Invalid expense update values" });
    return;
  }
  const updated = hrmsStore.updateExpense(req.params.id, { amountUsd, description, status }, persona.hostUserId);
  if (!updated) {
    res.status(404).json({ error: "Expense claim not found" });
    return;
  }
  res.json({ expenseClaim: updated });
});

app.post("/api/mock/seed", (_req, res) => {
  const summary = hrmsStore.generateMockBatch();
  res.status(201).json(summary);
});

app.post("/api/mock/reset", (_req, res) => {
  hrmsStore.resetDemoData();
  res.json({ reset: true });
});

app.post("/api/zentra-assertion", (req, res) => {
  const persona = resolvePersona(req);
  const secret =
    process.env.ZENTRA_HOST_ASSERTION_SECRET ??
    "zentra-local-dev-host-assertion-secret-change-me";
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
  res.json({ hostAssertion: `${header}.${payload}.${sig}` });
});

app.post("/api/zentra-connector/execute", (req, res) => {
  const sig = req.header("x-zentra-signature") ?? "";
  const secret =
    process.env.ZENTRA_CONNECTOR_SECRET ?? "zentra-local-dev-connector-secret-change-me";
  if (!verifyConnectorSignature(JSON.stringify(req.body), sig, secret)) {
    res.status(401).json({ ok: false, error: { code: "UNAUTHORIZED", message: "Invalid signature" } });
    return;
  }
  const parsed = ConnectorExecuteRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ ok: false, error: { code: "BAD_REQUEST", message: "Invalid connector payload" } });
    return;
  }

  const result = hrmsStore.execute(parsed.data);
  res.status(result.ok ? 200 : 403).json(result);
});

const staticDir = resolveStaticDir(process.env, "HRMS_STATIC_DIR");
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

const port = resolveHostServerPort(process.env, 5176, "HRMS_SERVER_PORT");
app.listen(port, "0.0.0.0", () => {
  console.log(`Acme HRMS host server listening on http://0.0.0.0:${port}`);
});
