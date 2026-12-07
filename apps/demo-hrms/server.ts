import { createHmac } from "node:crypto";
import express from "express";
import { verifyConnectorSignature } from "@zentra/connector-contract";
import { createHrmsStore } from "./src/connector-handler.js";

const app = express();
app.use(express.json());
const hrmsStore = createHrmsStore();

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
  const body = req.body as { title?: string; department?: string; location?: string; ptoRemainingDays?: number };
  const updated = hrmsStore.updateEmployee(req.params.id, body);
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
  const body = req.body as { startDate?: string; endDate?: string; reason?: string };
  if (!body.startDate || !body.endDate || !body.reason?.trim()) {
    res.status(400).json({ error: "startDate, endDate, and reason are required" });
    return;
  }
  const created = hrmsStore.submitLeave({
    employeeId: persona.hostUserId,
    employeeName: persona.name,
    startDate: body.startDate,
    endDate: body.endDate,
    reason: body.reason.trim(),
  });
  res.status(201).json({ leaveRequest: created });
});

app.post("/api/leave/:id/approve", (req, res) => {
  const persona = resolvePersona(req);
  if (!persona.permissions.includes("leave.approve")) {
    res.status(403).json({ error: "Missing leave.approve permission (manager role required)" });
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
  const body = req.body as { note?: string };
  const updated = hrmsStore.rejectLeave(req.params.id, persona.hostUserId, body.note);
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
  const body = req.body as { category?: "Travel" | "Software" | "Meals" | "Equipment"; amountUsd?: number; description?: string };
  if (!body.description?.trim() || typeof body.amountUsd !== "number") {
    res.status(400).json({ error: "category, amountUsd, and description are required" });
    return;
  }
  const created = hrmsStore.submitExpense({
    employeeId: persona.hostUserId,
    employeeName: persona.name,
    category: body.category ?? "Travel",
    amountUsd: body.amountUsd,
    description: body.description.trim(),
  });
  res.status(201).json({ expenseClaim: created });
});

app.post("/api/expenses/:id/approve", (req, res) => {
  const persona = resolvePersona(req);
  if (!persona.permissions.includes("expense.approve")) {
    res.status(403).json({ error: "Missing expense.approve permission (manager role required)" });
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
  const body = req.body as { amountUsd?: number; description?: string; status?: "pending" | "approved" | "rejected" };
  if (body.status && !persona.permissions.includes("expense.approve")) {
    res.status(403).json({ error: "Missing expense.approve permission" });
    return;
  }
  const updated = hrmsStore.updateExpense(req.params.id, body, persona.hostUserId);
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

  const result = hrmsStore.execute(req.body);
  res.status(result.ok ? 200 : 403).json(result);
});

const port = Number(process.env.HRMS_SERVER_PORT ?? 5176);
app.listen(port, () => {
  console.log(`Acme HRMS host server listening on http://localhost:${port}`);
});
