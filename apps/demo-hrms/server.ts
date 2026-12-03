import { createHmac } from "node:crypto";
import express from "express";
import { verifyConnectorSignature } from "@zentra/connector-contract";
import { createHrmsStore } from "./src/connector-handler.js";

const app = express();
app.use(express.json());
const hrmsStore = createHrmsStore();

const PERSONAS: Record<string, { hostUserId: string; roles: string[]; permissions: string[] }> = {
  employee: {
    hostUserId: "emp-101",
    roles: ["employee"],
    permissions: ["attendance.read", "leave.submit"],
  },
  manager: {
    hostUserId: "mgr-1",
    roles: ["manager"],
    permissions: ["attendance.read", "leave.submit", "leave.approve"],
  },
};

app.post("/api/zentra-assertion", (req, res) => {
  const personaKey = req.header("x-demo-persona") ?? "employee";
  const persona = PERSONAS[personaKey] ?? PERSONAS.employee;
  if (!persona) {
    res.status(401).json({ error: "Unauthenticated" });
    return;
  }

  const secret =
    process.env.ZENTRA_HOST_ASSERTION_SECRET ??
    "zentra-local-dev-host-assertion-secret-change-me";
  const header = Buffer.from(JSON.stringify({ alg: "HS256", typ: "JWT" })).toString("base64url");
  const payload = Buffer.from(
    JSON.stringify({ ...persona, locale: "en", exp: Math.floor(Date.now() / 1000) + 300 }),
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
