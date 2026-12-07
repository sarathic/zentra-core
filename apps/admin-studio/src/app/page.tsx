"use client";

import { useCallback, useEffect, useState } from "react";
import { type StudioRole } from "@zentra/shared-types";
import {
  StudioApiClient,
  type StudioAuditEvent,
  type StudioConversation,
  type StudioKnowledgeSource,
  type StudioOverview,
  type StudioPlaygroundResponse,
  type StudioTool,
} from "../lib/studio-client";

type StudioTab = "overview" | "tools" | "playground" | "knowledge" | "audit" | "security";

const PLAYGROUND_PRESETS: Record<string, { label: string; hostUserId: string; roles: string[]; permissions: string[] }> = {
  crm_sales_rep: {
    label: "CRM Sales Rep (read-only)",
    hostUserId: "crm-rep-101",
    roles: ["sales_rep"],
    permissions: ["customer.read", "invoice.read"],
  },
  crm_admin: {
    label: "CRM Admin (full write)",
    hostUserId: "crm-admin-001",
    roles: ["admin"],
    permissions: ["customer.read", "customer.write", "invoice.read", "billing.admin"],
  },
  hrms_employee: {
    label: "HRMS Employee (Maya)",
    hostUserId: "emp-101",
    roles: ["employee"],
    permissions: ["attendance.read", "leave.submit", "expense.submit"],
  },
  hrms_manager: {
    label: "HRMS Manager (Elena)",
    hostUserId: "mgr-1",
    roles: ["manager"],
    permissions: ["attendance.read", "leave.submit", "leave.approve", "expense.submit", "expense.approve"],
  },
};

const SAMPLE_OPENAPI_SPEC = JSON.stringify(
  {
    openapi: "3.0.3",
    info: { title: "Helpdesk Integration API", version: "1.0.0" },
    paths: {
      "/tickets": {
        get: { operationId: "ticket.list", summary: "List support tickets" },
        post: { operationId: "ticket.escalate", summary: "Escalate ticket priority" },
      },
    },
  },
  null,
  2,
);

export default function StudioHomePage() {
  const [tab, setTab] = useState<StudioTab>("overview");
  const [apiUrl, setApiUrl] = useState(
    process.env.NEXT_PUBLIC_ZENTRA_API_URL ?? "http://localhost:4100",
  );
  const [devRole, setDevRole] = useState<StudioRole>("admin");
  const [studioToken, setStudioToken] = useState("");
  const [activeRole, setActiveRole] = useState<string>("not connected");
  const [overview, setOverview] = useState<StudioOverview | null>(null);
  const [tools, setTools] = useState<StudioTool[]>([]);
  const [sources, setSources] = useState<StudioKnowledgeSource[]>([]);
  const [conversations, setConversations] = useState<StudioConversation[]>([]);
  const [auditLogs, setAuditLogs] = useState<StudioAuditEvent[]>([]);
  const [selectedEnvId, setSelectedEnvId] = useState("");
  const [statusMessage, setStatusMessage] = useState("Click Quick Dev Connect or paste a Studio JWT.");
  const [isBusy, setIsBusy] = useState(false);

  // Forms
  const [docTitle, setDocTitle] = useState("Customer Billing Address Guide");
  const [docContent, setDocContent] = useState(
    "To update a customer's billing address or phone number, open Customer Directory (/customers) and click Edit Phone.",
  );
  const [docPerm, setDocPerm] = useState("customer.read");
  const [openApiText, setOpenApiText] = useState(SAMPLE_OPENAPI_SPEC);
  const [domainOrigin, setDomainOrigin] = useState("http://localhost:5183");
  const [newAppKey, setNewAppKey] = useState("erp-billing");
  const [newAppName, setNewAppName] = useState("Acme ERP & Billing");
  const [newAppConnectorUrl, setNewAppConnectorUrl] = useState("http://localhost:5190");
  const [createdAppResult, setCreatedAppResult] = useState<{
    applicationId: string;
    environmentId: string;
    appKey: string;
    publicKey: string;
  } | null>(null);
  const [toolFilter, setToolFilter] = useState<"all" | "approved" | "pending">("all");
  const [toolQuery, setToolQuery] = useState("");
  const [playgroundPreset, setPlaygroundPreset] = useState("crm_sales_rep");
  const [playgroundPerms, setPlaygroundPerms] = useState("customer.read, invoice.read");
  const [playgroundPrompt, setPlaygroundPrompt] = useState("Show overdue invoices");
  const [playgroundResult, setPlaygroundResult] = useState<StudioPlaygroundResponse | null>(null);

  const loadWorkspaceWithToken = useCallback(
    async (token: string) => {
      if (!token.trim()) {
        setStatusMessage("Studio bearer token is required.");
        return;
      }
      setIsBusy(true);
      try {
        const client = new StudioApiClient({ baseUrl: apiUrl, bearerToken: token });
        const [ov, toolList, sourceList, convList, logs] = await Promise.all([
          client.getOverview(),
          client.listTools(),
          client.listKnowledgeSources(),
          client.listConversations(30),
          client.listAuditLogs(50),
        ]);
        setOverview(ov);
        setTools(toolList);
        setSources(sourceList);
        setConversations(convList);
        setAuditLogs(logs);
        if (!selectedEnvId) {
          const firstEnv = ov.applications[0]?.environments[0]?.id;
          if (firstEnv) {
            setSelectedEnvId(firstEnv);
          }
        }
        setStatusMessage(`Connected to tenant ${ov.tenantId}`);
      } catch (err) {
        setStatusMessage(err instanceof Error ? err.message : "Failed to load Studio data");
      } finally {
        setIsBusy(false);
      }
    },
    [apiUrl, selectedEnvId],
  );

  const handleQuickDevConnect = useCallback(
    async (roleToUse: StudioRole) => {
      setIsBusy(true);
      try {
        const session = await StudioApiClient.createDevSession(apiUrl, roleToUse);
        setStudioToken(session.token);
        setActiveRole(session.role);
        await loadWorkspaceWithToken(session.token);
      } catch (err) {
        setStatusMessage(err instanceof Error ? err.message : "Dev sign-in failed");
        setIsBusy(false);
      }
    },
    [apiUrl, loadWorkspaceWithToken],
  );

  useEffect(() => {
    void handleQuickDevConnect("admin");
  }, []);

  const getClient = () => new StudioApiClient({ baseUrl: apiUrl, bearerToken: studioToken });

  const handleApproveTool = async (toolId: string) => {
    setIsBusy(true);
    try {
      const updated = await getClient().approveTool(toolId);
      setStatusMessage(`Approved tool "${updated.name}".`);
      await loadWorkspaceWithToken(studioToken);
    } catch (err) {
      setStatusMessage(err instanceof Error ? err.message : "Failed to approve tool");
      setIsBusy(false);
    }
  };

  const handleRevokeTool = async (toolId: string) => {
    setIsBusy(true);
    try {
      const updated = await getClient().revokeTool(toolId);
      setStatusMessage(`Revoked tool "${updated.name}".`);
      await loadWorkspaceWithToken(studioToken);
    } catch (err) {
      setStatusMessage(err instanceof Error ? err.message : "Failed to revoke tool");
      setIsBusy(false);
    }
  };

  const handleRunPlayground = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedEnvId) {
      setStatusMessage("Select a target environment first.");
      return;
    }
    const preset = PLAYGROUND_PRESETS[playgroundPreset] ?? PLAYGROUND_PRESETS.crm_sales_rep!;
    const permissions = playgroundPerms
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    setIsBusy(true);
    try {
      const res = await getClient().simulatePlayground({
        environmentId: selectedEnvId,
        hostUserId: preset.hostUserId,
        roles: preset.roles,
        permissions,
        message: playgroundPrompt,
      });
      setPlaygroundResult(res);
      setStatusMessage(`Playground simulation complete (conversation ${res.conversationId.slice(0, 8)}…).`);
      await loadWorkspaceWithToken(studioToken);
    } catch (err) {
      setStatusMessage(err instanceof Error ? err.message : "Playground simulation failed");
      setIsBusy(false);
    }
  };

  const handleIngestDoc = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!overview || !selectedEnvId) {
      setStatusMessage("Connect to a tenant and select an environment first.");
      return;
    }
    setIsBusy(true);
    try {
      const res = await getClient().ingestMarkdown({
        tenantId: overview.tenantId,
        environmentId: selectedEnvId,
        sourceName: "Studio Manual Upload",
        title: docTitle,
        content: docContent,
        requiredPermissions: docPerm
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean),
      });
      setStatusMessage(`Ingested "${docTitle}" (${res.chunkCount} chunk(s)).`);
      await loadWorkspaceWithToken(studioToken);
    } catch (err) {
      setStatusMessage(err instanceof Error ? err.message : "Failed to ingest document");
      setIsBusy(false);
    }
  };

  const handleImportOpenApi = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!overview || !selectedEnvId) {
      setStatusMessage("Connect to a tenant and select an environment first.");
      return;
    }
    setIsBusy(true);
    try {
      const parsedSpec: unknown = JSON.parse(openApiText);
      const res = await getClient().importOpenApi({
        tenantId: overview.tenantId,
        environmentId: selectedEnvId,
        sourceName: "OpenAPI Studio Import",
        spec: parsedSpec,
      });
      setStatusMessage(
        `Discovered ${res.discoveredTools.length} candidate tool(s) as Pending Review.`,
      );
      await loadWorkspaceWithToken(studioToken);
    } catch (err) {
      setStatusMessage(err instanceof Error ? err.message : "Failed to import OpenAPI spec");
      setIsBusy(false);
    }
  };

  const handleAddDomain = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedEnvId) {
      setStatusMessage("Select an environment first.");
      return;
    }
    setIsBusy(true);
    try {
      const added = await getClient().addAllowedDomain(selectedEnvId, domainOrigin);
      setStatusMessage(`Added allowed origin: ${added.origin}`);
      await loadWorkspaceWithToken(studioToken);
    } catch (err) {
      setStatusMessage(err instanceof Error ? err.message : "Failed to add domain");
      setIsBusy(false);
    }
  };

  const handleRegisterApp = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsBusy(true);
    try {
      const created = await getClient().registerApplication({
        appKey: newAppKey.trim(),
        name: newAppName.trim(),
        connectorBaseUrl: newAppConnectorUrl.trim() || undefined,
      });
      setCreatedAppResult(created);
      setStatusMessage(`Registered ${created.appKey} (${created.publicKey})`);
      await loadWorkspaceWithToken(studioToken);
    } catch (err) {
      setStatusMessage(err instanceof Error ? err.message : "Failed to register application");
      setIsBusy(false);
    }
  };

  const allEnvs = overview?.applications.flatMap((app) =>
    app.environments.map((env) => ({ ...env, appName: app.name })),
  ) ?? [];

  const filteredTools = tools.filter((t) => {
    if (toolFilter === "approved" && !t.isApproved) return false;
    if (toolFilter === "pending" && t.isApproved) return false;
    if (toolQuery.trim()) {
      const q = toolQuery.trim().toLowerCase();
      return t.name.toLowerCase().includes(q) || t.description.toLowerCase().includes(q);
    }
    return true;
  });

  return (
    <div className="studio-shell">
      <aside className="studio-sidebar">
        <div style={{ display: "flex", alignItems: "center", gap: "10px", padding: "4px 6px 14px", borderBottom: "1px solid rgba(255, 255, 255, 0.08)" }}>
          <div style={{ width: "30px", height: "30px", borderRadius: "8px", background: "#ffffff", color: "#09090b", display: "grid", placeItems: "center", fontWeight: 700, fontSize: "15px" }}>Z</div>
          <div>
            <div style={{ fontSize: "14px", fontWeight: 600, color: "#fafafa", letterSpacing: "-0.01em" }}>ZENTRA Studio</div>
            <div style={{ fontSize: "11px", color: "#71717a" }}>Platform Control Plane</div>
          </div>
        </div>

        <nav style={{ display: "flex", flexDirection: "column", gap: "3px" }}>
          {([
            ["overview", "Overview & Apps"],
            ["tools", "Discovery & Tools"],
            ["playground", "AI Playground"],
            ["knowledge", "Knowledge Base"],
            ["audit", "Audit & Conversations"],
            ["security", "Security & Domains"],
          ] as Array<[StudioTab, string]>).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setTab(key)}
              className={`studio-nav-btn ${tab === key ? "active" : ""}`}
            >
              <span style={{ width: "6px", height: "6px", borderRadius: "9999px", background: tab === key ? "#3b82f6" : "#52525b" }} />
              {label}
            </button>
          ))}
        </nav>

        <div style={{ marginTop: "auto", padding: "12px", borderRadius: "10px", background: "#121216", border: "1px solid rgba(255, 255, 255, 0.08)", fontSize: "12px" }}>
          <div style={{ color: "#71717a", fontSize: "11px", fontWeight: 500 }}>Session Role</div>
          <div style={{ fontWeight: 600, color: "#fafafa", marginTop: "2px", fontSize: "13px" }}>{activeRole.toUpperCase()}</div>
          <div style={{ marginTop: "10px", paddingTop: "10px", borderTop: "1px solid rgba(255, 255, 255, 0.07)", display: "flex", flexDirection: "column", gap: "6px" }}>
            <a href="http://localhost:5183" target="_blank" rel="noreferrer" style={{ color: "#93c5fd", textDecoration: "none", fontSize: "12px" }}>
              ↗ Acme CRM Workspace
            </a>
            <a href="http://localhost:5175" target="_blank" rel="noreferrer" style={{ color: "#6ee7b7", textDecoration: "none", fontSize: "12px" }}>
              ↗ Acme HRMS Workspace
            </a>
          </div>
        </div>
      </aside>

      <main className="studio-main">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "18px", flexWrap: "wrap", gap: "8px" }}>
          <div>
            <div style={{ fontSize: "12px", color: "#71717a", marginBottom: "2px" }}>ZENTRA Platform / Workspace</div>
            <h1 style={{ margin: 0, fontSize: "20px", fontWeight: 600, letterSpacing: "-0.02em", color: "#fafafa" }}>
              {tab === "overview"
                ? "Overview & Applications"
                : tab === "tools"
                  ? "Tool Discovery & Governance"
                  : tab === "playground"
                    ? "Policy & Connector Playground"
                    : tab === "knowledge"
                      ? "Knowledge Base"
                      : tab === "audit"
                        ? "Audit Events & Conversations"
                        : "Security & Allowed Origins"}
            </h1>
          </div>
        </div>

        <header style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "10px", marginBottom: "16px", padding: "12px 14px", background: "#121216", borderRadius: "10px", border: "1px solid rgba(255, 255, 255, 0.08)" }}>
          <div style={{ display: "flex", gap: "8px", alignItems: "center", flexWrap: "wrap" }}>
            <input
              type="url"
              aria-label="Platform API URL"
              value={apiUrl}
              onChange={(e) => setApiUrl(e.target.value)}
              style={inputStyle}
            />
            <select
              aria-label="Dev Role"
              value={devRole}
              onChange={(e) => setDevRole(e.target.value as StudioRole)}
              style={inputStyle}
            >
              <option value="admin">Dev Role: admin</option>
              <option value="analyst">Dev Role: analyst (read-only)</option>
              <option value="auditor">Dev Role: auditor (read-only)</option>
            </select>
            <button
              type="button"
              disabled={isBusy}
              onClick={() => void handleQuickDevConnect(devRole)}
              style={primaryBtnStyle}
            >
              Quick Dev Connect
            </button>
          </div>

          <div style={{ display: "flex", gap: "8px", alignItems: "center" }}>
            <input
              type="password"
              aria-label="Studio Bearer Token"
              placeholder="Or paste Studio JWT"
              value={studioToken}
              onChange={(e) => setStudioToken(e.target.value)}
              style={{ ...inputStyle, width: "170px" }}
            />
            <button
              type="button"
              disabled={isBusy}
              onClick={() => void loadWorkspaceWithToken(studioToken)}
              style={ghostBtnStyle}
            >
              Refresh
            </button>
          </div>
        </header>

        <div style={{ marginBottom: "16px", padding: "9px 14px", borderRadius: "8px", background: "rgba(59, 130, 246, 0.08)", border: "1px solid rgba(59, 130, 246, 0.25)", color: "#bfdbfe", fontSize: "13px" }}>
          {isBusy ? "Synchronizing..." : statusMessage}
        </div>

        {tab === "overview" && (
          <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
            <section style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))", gap: "12px" }}>
              <div style={cardStyle}>
                <div style={kpiLabel}>Connected Apps</div>
                <div style={kpiValue}>{overview?.applicationsCount ?? 0}</div>
              </div>
              <div style={cardStyle}>
                <div style={kpiLabel}>Approved Tools</div>
                <div style={{ ...kpiValue, color: "#34d399" }}>{overview?.approvedToolsCount ?? 0}</div>
              </div>
              <div style={cardStyle}>
                <div style={kpiLabel}>Pending Discovery</div>
                <div style={{ ...kpiValue, color: "#fbbf24" }}>{overview?.pendingToolsCount ?? 0}</div>
              </div>
              <div style={cardStyle}>
                <div style={kpiLabel}>Token Usage</div>
                <div style={kpiValue}>
                  {((overview?.usage.inputTokens ?? 0) + (overview?.usage.outputTokens ?? 0)).toLocaleString()}
                </div>
              </div>
            </section>

            <section style={cardStyle}>
              <h2 style={h2Style}>Registered Applications</h2>
              <table style={tableStyle}>
                <thead>
                  <tr style={theadRowStyle}>
                    <th style={thStyle}>Application</th>
                    <th style={thStyle}>App Key</th>
                    <th style={thStyle}>Environments</th>
                  </tr>
                </thead>
                <tbody>
                  {(overview?.applications ?? []).map((app) => (
                    <tr key={app.id} style={trStyle}>
                      <td style={tdStyle}><strong>{app.name}</strong></td>
                      <td style={tdStyle}><code>{app.appKey}</code></td>
                      <td style={tdStyle}>
                        {app.environments.map((env) => (
                          <span key={env.id} style={pillStyle}>
                            {env.name} ({env.kind})
                          </span>
                        ))}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>

            <section style={cardStyle}>
              <h2 style={h2Style}>Register New Application &amp; Connector</h2>
              <p style={{ fontSize: "13px", color: "#94a3b8", marginTop: 0 }}>
                Onboard any web application to ZENTRA to receive a <code>publicKey</code>, optional host connector registration, and embeddable SDK snippet.
              </p>
              <form onSubmit={(e) => void handleRegisterApp(e)} style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: "10px", alignItems: "end" }}>
                <label style={{ display: "flex", flexDirection: "column", gap: "4px", fontSize: "12px", color: "#94a3b8" }}>
                  App Key
                  <input
                    type="text"
                    required
                    value={newAppKey}
                    onChange={(e) => setNewAppKey(e.target.value)}
                    placeholder="e.g. erp-billing"
                    style={inputStyle}
                  />
                </label>
                <label style={{ display: "flex", flexDirection: "column", gap: "4px", fontSize: "12px", color: "#94a3b8" }}>
                  Application Name
                  <input
                    type="text"
                    required
                    value={newAppName}
                    onChange={(e) => setNewAppName(e.target.value)}
                    placeholder="Acme ERP"
                    style={inputStyle}
                  />
                </label>
                <label style={{ display: "flex", flexDirection: "column", gap: "4px", fontSize: "12px", color: "#94a3b8" }}>
                  Connector Base URL (optional)
                  <input
                    type="url"
                    value={newAppConnectorUrl}
                    onChange={(e) => setNewAppConnectorUrl(e.target.value)}
                    placeholder="http://localhost:5190"
                    style={inputStyle}
                  />
                </label>
                <button type="submit" disabled={isBusy} style={primaryBtnStyle}>
                  Register App &amp; Issue Public Key
                </button>
              </form>

              {createdAppResult && (
                <div style={{ marginTop: "14px", padding: "12px", borderRadius: "10px", background: "rgba(7, 11, 24, 0.85)", border: "1px solid rgba(56, 189, 248, 0.3)", fontSize: "12px" }}>
                  <div>
                    <strong>Issued Public Key:</strong> <code style={{ color: "#67e8f9" }}>{createdAppResult.publicKey}</code> (Env: <code>{createdAppResult.environmentId}</code>)
                  </div>
                  <pre style={{ margin: "8px 0 0", padding: "10px", borderRadius: "8px", background: "#030612", color: "#e2e8f0", border: "1px solid rgba(148, 163, 184, 0.18)", overflowX: "auto" }}>
{`const zentra = await Zentra.init({
  apiBaseUrl: "${apiUrl}",
  publicKey: "${createdAppResult.publicKey}",
  hostAssertionToken,
});
zentra.mountWidget();`}
                  </pre>
                </div>
              )}
            </section>
          </div>
        )}

        {tab === "tools" && (
          <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
            <section style={cardStyle}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "10px", flexWrap: "wrap", marginBottom: "12px" }}>
                <h2 style={{ ...h2Style, marginBottom: 0 }}>Tools &amp; Discovery Approval Queue ({filteredTools.length})</h2>
                <div style={{ display: "flex", gap: "8px", flexWrap: "wrap", alignItems: "center" }}>
                  <input
                    type="search"
                    placeholder="Filter tools..."
                    value={toolQuery}
                    onChange={(e) => setToolQuery(e.target.value)}
                    style={inputStyle}
                  />
                  {(["all", "approved", "pending"] as const).map((f) => (
                    <button
                      key={f}
                      type="button"
                      onClick={() => setToolFilter(f)}
                      style={{
                        ...ghostBtnStyle,
                        background: toolFilter === f ? "linear-gradient(135deg, #2563eb, #06b6d4)" : "rgba(15, 23, 42, 0.75)",
                        color: toolFilter === f ? "#ffffff" : "#cbd5e1",
                        borderColor: toolFilter === f ? "rgba(56, 189, 248, 0.6)" : "rgba(148, 163, 184, 0.25)",
                      }}
                    >
                      {f.toUpperCase()}
                    </button>
                  ))}
                </div>
              </div>
              <table style={tableStyle}>
                <thead>
                  <tr style={theadRowStyle}>
                    <th style={thStyle}>Tool</th>
                    <th style={thStyle}>Risk</th>
                    <th style={thStyle}>Confirmation</th>
                    <th style={thStyle}>Status</th>
                    <th style={thStyle}>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredTools.map((t) => (
                    <tr key={t.id} style={trStyle}>
                      <td style={tdStyle}>
                        <strong>{t.name}</strong>
                        <div style={{ color: "#94a3b8", fontSize: "12px" }}>{t.description}</div>
                      </td>
                      <td style={tdStyle}><span style={pillStyle}>{t.riskLevel}</span></td>
                      <td style={tdStyle}>{t.requiresConfirmation ? "Preview + Confirm" : "Auto"}</td>
                      <td style={tdStyle}>
                        <span style={{ ...pillStyle, background: t.isApproved ? "rgba(16, 185, 129, 0.18)" : "rgba(245, 158, 11, 0.18)", color: t.isApproved ? "#6ee7b7" : "#fcd34d", border: t.isApproved ? "1px solid rgba(16, 185, 129, 0.35)" : "1px solid rgba(245, 158, 11, 0.35)" }}>
                          {t.isApproved ? "Approved" : "Pending Review"}
                        </span>
                      </td>
                      <td style={tdStyle}>
                        {!t.isApproved ? (
                          <button type="button" onClick={() => void handleApproveTool(t.id)} style={primaryBtnStyle}>
                            Approve
                          </button>
                        ) : (
                          <button type="button" onClick={() => void handleRevokeTool(t.id)} style={ghostBtnStyle}>
                            Revoke
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>

            <section style={cardStyle}>
              <h2 style={h2Style}>Import OpenAPI 3.x Spec (Assistive Discovery)</h2>
              <form onSubmit={(e) => void handleImportOpenApi(e)} style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
                <select value={selectedEnvId} onChange={(e) => setSelectedEnvId(e.target.value)} style={inputStyle}>
                  {allEnvs.map((env) => (
                    <option key={env.id} value={env.id}>
                      {env.appName} — {env.name}
                    </option>
                  ))}
                </select>
                <textarea
                  rows={8}
                  value={openApiText}
                  onChange={(e) => setOpenApiText(e.target.value)}
                  style={{ ...inputStyle, fontFamily: "ui-monospace, monospace", fontSize: "12px" }}
                />
                <div style={{ display: "flex", gap: "8px" }}>
                  <button type="submit" disabled={isBusy} style={primaryBtnStyle}>
                    Discover Candidate Tools
                  </button>
                  <button type="button" onClick={() => setOpenApiText(SAMPLE_OPENAPI_SPEC)} style={ghostBtnStyle}>
                    Reset Sample Spec
                  </button>
                </div>
              </form>
            </section>
          </div>
        )}

        {tab === "playground" && (
          <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
            <section style={cardStyle}>
              <h2 style={h2Style}>Policy &amp; Connector AI Playground</h2>
              <p style={{ fontSize: "13px", color: "#94a3b8", marginTop: 0 }}>
                Simulate ZENTRA&apos;s end-to-end policy evaluation, manifest grounding, structured extraction, and signed connector execution across personas without switching browser tabs.
              </p>
              <form onSubmit={(e) => void handleRunPlayground(e)} style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: "10px" }}>
                  <label style={{ display: "flex", flexDirection: "column", gap: "4px", fontSize: "12px", color: "#94a3b8" }}>
                    Target Environment
                    <select value={selectedEnvId} onChange={(e) => setSelectedEnvId(e.target.value)} style={inputStyle}>
                      {allEnvs.map((env) => (
                        <option key={env.id} value={env.id}>
                          {env.appName} — {env.name}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label style={{ display: "flex", flexDirection: "column", gap: "4px", fontSize: "12px", color: "#94a3b8" }}>
                    Simulated Persona
                    <select
                      value={playgroundPreset}
                      onChange={(e) => {
                        const key = e.target.value;
                        setPlaygroundPreset(key);
                        const preset = PLAYGROUND_PRESETS[key];
                        if (preset) {
                          setPlaygroundPerms(preset.permissions.join(", "));
                        }
                      }}
                      style={inputStyle}
                    >
                      {Object.entries(PLAYGROUND_PRESETS).map(([k, p]) => (
                        <option key={k} value={k}>{p.label}</option>
                      ))}
                    </select>
                  </label>
                </div>

                <label style={{ display: "flex", flexDirection: "column", gap: "4px", fontSize: "12px", color: "#94a3b8" }}>
                  Effective Host Permissions (editable for denial testing)
                  <input
                    value={playgroundPerms}
                    onChange={(e) => setPlaygroundPerms(e.target.value)}
                    style={inputStyle}
                  />
                </label>

                <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
                  {[
                    "Show overdue invoices",
                    "Show deals in negotiation",
                    "Mark invoice INV-204 as paid",
                    "Show my attendance",
                    "Find employees in Engineering",
                    "Reject leave request lr-2",
                  ].map((q) => (
                    <button
                      key={q}
                      type="button"
                      onClick={() => setPlaygroundPrompt(q)}
                      style={{ ...ghostBtnStyle, fontSize: "12px", padding: "4px 10px" }}
                    >
                      {q}
                    </button>
                  ))}
                </div>

                <div style={{ display: "flex", gap: "8px" }}>
                  <input
                    required
                    value={playgroundPrompt}
                    onChange={(e) => setPlaygroundPrompt(e.target.value)}
                    placeholder="Ask ZENTRA a prompt as the simulated user..."
                    style={{ ...inputStyle, flex: 1 }}
                  />
                  <button type="submit" disabled={isBusy} style={primaryBtnStyle}>
                    Run Simulation
                  </button>
                </div>
              </form>
            </section>

            {playgroundResult && (
              <section style={cardStyle}>
                <h2 style={h2Style}>Simulation Output</h2>
                <div style={{ padding: "12px", borderRadius: "10px", background: "rgba(7, 11, 24, 0.85)", border: "1px solid rgba(56, 189, 248, 0.25)", color: "#f8fafc", whiteSpace: "pre-wrap", fontSize: "13px", marginBottom: "12px" }}>
                  {playgroundResult.reply}
                </div>

                {playgroundResult.reasoningSteps.length > 0 && (
                  <div style={{ marginBottom: "12px" }}>
                    <div style={{ fontSize: "12px", fontWeight: 700, color: "#67e8f9", marginBottom: "6px" }}>
                      Reasoning &amp; Policy Checks
                    </div>
                    <ul style={{ margin: 0, paddingLeft: "18px", fontSize: "12px", color: "#cbd5e1", lineHeight: 1.7 }}>
                      {playgroundResult.reasoningSteps.map((step, idx) => (
                        <li key={idx}>
                          <code style={{ color: step.status === "allowed" ? "#4ade80" : step.status === "denied" ? "#f87171" : "#38bdf8" }}>[{step.status.toUpperCase()}]</code> {step.label}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {playgroundResult.pendingConfirmations.length > 0 && (
                  <div style={{ padding: "10px 12px", borderRadius: "10px", background: "rgba(69, 26, 3, 0.45)", border: "1px solid rgba(251, 191, 36, 0.5)", color: "#fde68a", fontSize: "12px", marginBottom: "12px" }}>
                    <strong>Confirmation Gate Triggered:</strong>
                    {playgroundResult.pendingConfirmations.map((c) => (
                      <div key={c.confirmationId} style={{ marginTop: "4px" }}>
                        <code>{c.riskLevel}</code> · <strong>{c.toolName}</strong> — <code>{JSON.stringify(c.args)}</code>
                      </div>
                    ))}
                  </div>
                )}

                {playgroundResult.structuredResults.length > 0 && (
                  <div>
                    <div style={{ fontSize: "12px", fontWeight: 700, color: "#475569", marginBottom: "6px" }}>
                      Structured Result Cards ({playgroundResult.structuredResults.length})
                    </div>
                    <pre style={{ margin: 0, padding: "10px", borderRadius: "8px", background: "#0f172a", color: "#e2e8f0", fontSize: "12px", overflowX: "auto" }}>
                      {JSON.stringify(playgroundResult.structuredResults, null, 2)}
                    </pre>
                  </div>
                )}
              </section>
            )}
          </div>
        )}

        {tab === "knowledge" && (
          <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
            <section style={cardStyle}>
              <h2 style={h2Style}>Ingest Knowledge Document</h2>
              <form onSubmit={(e) => void handleIngestDoc(e)} style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
                <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                  <select value={selectedEnvId} onChange={(e) => setSelectedEnvId(e.target.value)} style={inputStyle}>
                    {allEnvs.map((env) => (
                      <option key={env.id} value={env.id}>
                        {env.appName} — {env.name}
                      </option>
                    ))}
                  </select>
                  <input
                    required
                    placeholder="Document title"
                    value={docTitle}
                    onChange={(e) => setDocTitle(e.target.value)}
                    style={{ ...inputStyle, flex: 1 }}
                  />
                  <input
                    placeholder="Required permissions (comma-separated)"
                    value={docPerm}
                    onChange={(e) => setDocPerm(e.target.value)}
                    style={{ ...inputStyle, width: "220px" }}
                  />
                </div>
                <textarea
                  required
                  rows={4}
                  value={docContent}
                  onChange={(e) => setDocContent(e.target.value)}
                  style={inputStyle}
                />
                <div>
                  <button type="submit" disabled={isBusy} style={primaryBtnStyle}>
                    Chunk, Embed &amp; Index
                  </button>
                </div>
              </form>
            </section>

            <section style={cardStyle}>
              <h2 style={h2Style}>Indexed Knowledge Sources</h2>
              <table style={tableStyle}>
                <thead>
                  <tr style={theadRowStyle}>
                    <th style={thStyle}>Name</th>
                    <th style={thStyle}>Kind</th>
                    <th style={thStyle}>Status</th>
                    <th style={thStyle}>Created</th>
                  </tr>
                </thead>
                <tbody>
                  {sources.map((s) => (
                    <tr key={s.id} style={trStyle}>
                      <td style={tdStyle}><strong>{s.name}</strong></td>
                      <td style={tdStyle}><code>{s.kind}</code></td>
                      <td style={tdStyle}><span style={pillStyle}>{s.status}</span></td>
                      <td style={tdStyle}>{new Date(s.createdAt).toLocaleString()}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
          </div>
        )}

        {tab === "audit" && (
          <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
            <section style={cardStyle}>
              <h2 style={h2Style}>Audit Events</h2>
              <table style={tableStyle}>
                <thead>
                  <tr style={theadRowStyle}>
                    <th style={thStyle}>Timestamp</th>
                    <th style={thStyle}>Actor</th>
                    <th style={thStyle}>Action</th>
                    <th style={thStyle}>Outcome</th>
                  </tr>
                </thead>
                <tbody>
                  {auditLogs.map((ev) => (
                    <tr key={ev.id} style={trStyle}>
                      <td style={tdStyle}>{new Date(ev.createdAt).toLocaleString()}</td>
                      <td style={tdStyle}><code>{ev.actorType}:{ev.actorId}</code></td>
                      <td style={tdStyle}><strong>{ev.action}</strong></td>
                      <td style={tdStyle}>
                        <span
                          style={{
                            ...pillStyle,
                            background: ev.outcome === "allowed" ? "rgba(16, 185, 129, 0.18)" : "rgba(239, 68, 68, 0.2)",
                            color: ev.outcome === "allowed" ? "#6ee7b7" : "#fca5a5",
                            border: ev.outcome === "allowed" ? "1px solid rgba(16, 185, 129, 0.35)" : "1px solid rgba(239, 68, 68, 0.35)",
                          }}
                        >
                          {ev.outcome}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>

            <section style={cardStyle}>
              <h2 style={h2Style}>Recent Conversations</h2>
              <table style={tableStyle}>
                <thead>
                  <tr style={theadRowStyle}>
                    <th style={thStyle}>Conversation ID</th>
                    <th style={thStyle}>Host User</th>
                    <th style={thStyle}>Created</th>
                  </tr>
                </thead>
                <tbody>
                  {conversations.map((c) => (
                    <tr key={c.id} style={trStyle}>
                      <td style={tdStyle}><code>{c.id}</code></td>
                      <td style={tdStyle}>{c.hostUserId}</td>
                      <td style={tdStyle}>{new Date(c.createdAt).toLocaleString()}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
          </div>
        )}

        {tab === "security" && (
          <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
            <section style={cardStyle}>
              <h2 style={h2Style}>Environment Domain Allowlist</h2>
              <form onSubmit={(e) => void handleAddDomain(e)} style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                <select value={selectedEnvId} onChange={(e) => setSelectedEnvId(e.target.value)} style={inputStyle}>
                  {allEnvs.map((env) => (
                    <option key={env.id} value={env.id}>
                      {env.appName} — {env.name}
                    </option>
                  ))}
                </select>
                <input
                  type="url"
                  required
                  value={domainOrigin}
                  onChange={(e) => setDomainOrigin(e.target.value)}
                  style={{ ...inputStyle, minWidth: "240px" }}
                />
                <button type="submit" disabled={isBusy} style={primaryBtnStyle}>
                  Add Allowed Origin
                </button>
              </form>
            </section>

            <section style={cardStyle}>
              <h2 style={h2Style}>Trust Boundary Controls</h2>
              <ul style={{ fontSize: "14px", lineHeight: 1.8, color: "#cbd5e1", margin: 0, paddingLeft: "20px" }}>
                <li>Host identity &amp; permissions verified via HS256 host assertions (`POST /v1/bootstrap`).</li>
                <li>R2/R3 writes require confirmation previews and permission re-checks before execution.</li>
                <li>Retrieved knowledge is fenced inside <code>&lt;untrusted_doc&gt;</code> and filtered by tenant + permissions.</li>
                <li>Studio mutations require `owner`, `admin`, or `developer` RBAC (`analyst` is read-only).</li>
              </ul>
            </section>
          </div>
        )}
      </main>
    </div>
  );
}

const cardStyle: React.CSSProperties = {
  background: "#121216",
  border: "1px solid rgba(255, 255, 255, 0.08)",
  borderRadius: "10px",
  padding: "20px",
  boxShadow: "0 1px 2px rgba(0, 0, 0, 0.3)",
};
const h2Style: React.CSSProperties = { marginTop: 0, fontSize: "15px", fontWeight: 600, marginBottom: "12px", color: "#fafafa", letterSpacing: "-0.01em" };
const kpiLabel: React.CSSProperties = { fontSize: "12px", color: "#a1a1aa", fontWeight: 500 };
const kpiValue: React.CSSProperties = { fontSize: "26px", fontWeight: 600, marginTop: "6px", color: "#fafafa", fontVariantNumeric: "tabular-nums", letterSpacing: "-0.02em" };
const inputStyle: React.CSSProperties = {
  padding: "8px 11px",
  borderRadius: "7px",
  border: "1px solid rgba(255, 255, 255, 0.12)",
  fontSize: "13px",
  background: "#09090b",
  color: "#fafafa",
  outline: "none",
};
const primaryBtnStyle: React.CSSProperties = {
  padding: "8px 14px",
  borderRadius: "7px",
  border: "1px solid rgba(255, 255, 255, 0.1)",
  background: "#2563eb",
  color: "#ffffff",
  fontWeight: 500,
  fontSize: "13px",
  cursor: "pointer",
};
const ghostBtnStyle: React.CSSProperties = {
  padding: "7px 12px",
  borderRadius: "7px",
  border: "1px solid rgba(255, 255, 255, 0.12)",
  background: "#18181d",
  color: "#e4e4e7",
  fontSize: "13px",
  fontWeight: 500,
  cursor: "pointer",
};
const tableStyle: React.CSSProperties = { width: "100%", borderCollapse: "collapse", fontSize: "13px" };
const theadRowStyle: React.CSSProperties = { textAlign: "left", borderBottom: "1px solid rgba(255, 255, 255, 0.1)", color: "#a1a1aa", fontSize: "12px" };
const trStyle: React.CSSProperties = { borderBottom: "1px solid rgba(255, 255, 255, 0.06)" };
const thStyle: React.CSSProperties = { padding: "10px 8px", fontWeight: 500 };
const tdStyle: React.CSSProperties = { padding: "10px 8px", color: "#e4e4e7" };
const pillStyle: React.CSSProperties = {
  display: "inline-block",
  fontSize: "11px",
  fontWeight: 500,
  padding: "2px 8px",
  borderRadius: "9999px",
  background: "rgba(255, 255, 255, 0.06)",
  border: "1px solid rgba(255, 255, 255, 0.1)",
  color: "#d4d4d8",
  marginRight: "4px",
};
