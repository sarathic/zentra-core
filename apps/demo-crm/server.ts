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

app.post("/api/zentra-assertion", (req, res) => {
  // In production, resolve identity from verified host session cookie/OIDC token.
  const personaKey = req.header("x-demo-persona") ?? "sales_rep";
  const persona = DEMO_PERSONAS[personaKey] ?? DEMO_PERSONAS.sales_rep;
  if (!persona) {
    res.status(401).json({ error: "Unauthenticated" });
    return;
  }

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
