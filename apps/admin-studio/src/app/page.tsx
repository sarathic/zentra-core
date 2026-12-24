"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { type StudioRole } from "@zentra/shared-types";
import type {
  WidgetMessage,
  WidgetNavigationAction,
  WidgetThemeMode,
  ZentraWidgetElement,
} from "@zentra/widget";
import { SettingsMenu } from "../components/SettingsMenu";
import { StudioMetricsPanel } from "../components/StudioMetricsPanel";
import { ZentraLogo } from "../components/ZentraLogo";
import {
  buildAuditTimeline,
  buildRiskBreakdown,
  buildTopActions,
  filterStudioWorkspaceData,
  type AuditOutcomeFilter,
  type StudioTimeRange,
  type ToolRiskFilter,
} from "../lib/studio-analytics";
import { buildStudioAssistantMessage, type StudioCopilotSnapshot } from "../lib/studio-copilot";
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
type ThemeMode = "light" | "dark" | "system";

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
  const [lanHost, setLanHost] = useState("localhost");
  const marketingUrl = process.env.NEXT_PUBLIC_ZENTRA_MARKETING_URL ?? `http://${lanHost}:3200`;
  const crmUrl = process.env.NEXT_PUBLIC_ZENTRA_CRM_URL ?? `http://${lanHost}:5183`;
  const hrmsUrl = process.env.NEXT_PUBLIC_ZENTRA_HRMS_URL ?? `http://${lanHost}:5175`;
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
  const [toolRiskFilter, setToolRiskFilter] = useState<ToolRiskFilter>("all");
  const [auditOutcomeFilter, setAuditOutcomeFilter] = useState<AuditOutcomeFilter>("all");
  const [envScopeId, setEnvScopeId] = useState<string>("all");
  const [globalQuery, setGlobalQuery] = useState("");
  const [timeRange, setTimeRange] = useState<StudioTimeRange>("all");
  const [toolQuery, setToolQuery] = useState("");
  const [playgroundPreset, setPlaygroundPreset] = useState("crm_sales_rep");
  const [playgroundPerms, setPlaygroundPerms] = useState("customer.read, invoice.read");
  const [playgroundPrompt, setPlaygroundPrompt] = useState("Show overdue invoices");
  const [playgroundResult, setPlaygroundResult] = useState<StudioPlaygroundResponse | null>(null);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [statusTone, setStatusTone] = useState<"info" | "success" | "error">("info");
  const [showStatusBanner, setShowStatusBanner] = useState(true);
  const [copiedLabel, setCopiedLabel] = useState("");
  const [themeMode, setThemeMode] = useState<ThemeMode>("light");
  const widgetRef = useRef<ZentraWidgetElement | null>(null);
  const copilotSnapshotRef = useRef<StudioCopilotSnapshot>({
    overview: null,
    tools: [],
    sources: [],
    auditLogs: [],
    conversations: [],
    scopeLabel: "All Apps & Environments",
    activeRole: "not connected",
  });

  useEffect(() => {
    const host = window.location.hostname;
    setLanHost(host);
    const isPrivateHost =
      host === "localhost" ||
      host === "127.0.0.1" ||
      /^192\.168\.\d{1,3}\.\d{1,3}$/.test(host) ||
      /^10\.\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(host) ||
      /^172\.(1[6-9]|2\d|3[01])\.\d{1,3}\.\d{1,3}$/.test(host);
    if (!process.env.NEXT_PUBLIC_ZENTRA_API_URL && isPrivateHost && host !== "localhost") {
      setApiUrl(`http://${host}:4100`);
      setDomainOrigin(`http://${host}:5183`);
      setNewAppConnectorUrl(`http://${host}:5190`);
    }
    try {
      const saved = window.localStorage.getItem("zentra:studio:theme");
      if (saved === "light" || saved === "dark" || saved === "system") {
        setThemeMode(saved);
      }
    } catch {
      // ignore storage failure
    }
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      window.localStorage.setItem("zentra:studio:theme", themeMode);
    } catch {
      // ignore storage failure
    }
    const mq = window.matchMedia?.("(prefers-color-scheme: dark)");
    const apply = () => {
      const resolved = themeMode === "system" ? (mq?.matches ? "dark" : "light") : themeMode;
      document.documentElement.dataset.theme = resolved;
    };
    apply();
    if (widgetRef.current) {
      widgetRef.current.themeMode = themeMode;
    }
    if (mq) {
      mq.addEventListener("change", apply);
      return () => mq.removeEventListener("change", apply);
    }
    return undefined;
  }, [themeMode]);

  useEffect(() => {
    let active = true;
    let mountedEl: ZentraWidgetElement | null = null;
    const allowedTabs = new Set<StudioTab>([
      "overview",
      "tools",
      "playground",
      "knowledge",
      "audit",
      "security",
    ]);

    const handleSend = (event: Event) => {
      if (!mountedEl) return;
      const custom = event as CustomEvent<{ message: string }>;
      const userMsg: WidgetMessage = {
        id: `studio_u_${Date.now()}`,
        role: "user",
        content: custom.detail.message,
      };
      mountedEl.messages = [...mountedEl.messages, userMsg];
      mountedEl.loading = true;
      window.setTimeout(() => {
        if (!mountedEl) return;
        const assistantMsg = buildStudioAssistantMessage(
          custom.detail.message,
          copilotSnapshotRef.current,
        );
        mountedEl.messages = [...mountedEl.messages, assistantMsg];
        mountedEl.loading = false;
      }, 220);
    };

    const handleNavigate = (event: Event) => {
      const custom = event as CustomEvent<WidgetNavigationAction>;
      const key = custom.detail.routeKey;
      if (key.startsWith("tab:")) {
        const nextTab = key.slice(4) as StudioTab;
        if (allowedTabs.has(nextTab)) {
          setTab(nextTab);
        }
        return;
      }
      if (key === "scope:all") {
        setEnvScopeId("all");
        return;
      }
      if (key.startsWith("scope:")) {
        const nextEnvId = key.slice(6);
        const valid =
          copilotSnapshotRef.current.overview?.applications.some((a) =>
            a.environments.some((e) => e.id === nextEnvId),
          ) ?? false;
        if (valid) {
          setEnvScopeId(nextEnvId);
          setSelectedEnvId(nextEnvId);
        }
      }
    };

    const handleReset = () => {
      if (!mountedEl) return;
      mountedEl.messages = [];
      mountedEl.errorText = "";
    };

    const handleTheme = (event: Event) => {
      const custom = event as CustomEvent<{ mode: WidgetThemeMode }>;
      setThemeMode(custom.detail.mode);
    };

    void import("@zentra/widget").then(({ defineZentraWidget }) => {
      if (!active) return;
      defineZentraWidget();
      const el = document.createElement("zentra-widget") as ZentraWidgetElement;
      el.titleText = "ZENTRA Studio AI";
      el.themeMode = themeMode;
      el.style.setProperty("--zentra-accent", "#ec166e");
      el.style.setProperty("--zentra-accent-text", "#ffffff");
      el.welcomeMessage =
        "Ask about workspace metrics, pending or R2/R3 tools, denied audit alerts, RAG sources, or switch tabs and environment scope directly from chat.";
      el.suggestedPrompts = [
        "Summarize overview metrics and policy blocks",
        "Which tools are pending review or R2/R3?",
        "Show denied audit events and recent conversations",
        "List indexed knowledge sources",
      ];
      el.quickCommands = [
        { command: "/overview", label: "Summarize KPIs & Graphs", prompt: "Summarize overview metrics and policy blocks" },
        { command: "/tools", label: "Review Pending & Sensitive Tools", prompt: "Which tools are pending review or R2/R3?" },
        { command: "/audit", label: "Inspect Audit & Denied Events", prompt: "Show denied audit events and recent conversations" },
        { command: "/knowledge", label: "Inspect Indexed Knowledge", prompt: "List indexed knowledge sources" },
        { command: "/security", label: "Check Access & Domain Security", prompt: "Check RBAC and origin security controls" },
        { command: "/clear", label: "Start a fresh conversation", action: "reset" },
      ];
      el.addEventListener("zentra-send", handleSend);
      el.addEventListener("zentra-navigate", handleNavigate);
      el.addEventListener("zentra-reset", handleReset);
      el.addEventListener("zentra-theme-change", handleTheme);
      document.body.appendChild(el);
      mountedEl = el;
      widgetRef.current = el;
    });

    return () => {
      active = false;
      if (mountedEl) {
        mountedEl.removeEventListener("zentra-send", handleSend);
        mountedEl.removeEventListener("zentra-navigate", handleNavigate);
        mountedEl.removeEventListener("zentra-reset", handleReset);
        mountedEl.removeEventListener("zentra-theme-change", handleTheme);
        mountedEl.remove();
      }
      widgetRef.current = null;
    };
  }, []);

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
        setStatusTone("success");
        setShowStatusBanner(true);
        setStatusMessage(`Connected to tenant ${ov.tenantId}`);
      } catch (err) {
        setStatusTone("error");
        setShowStatusBanner(true);
        setStatusMessage(err instanceof Error ? err.message : "Failed to load Studio data");
      } finally {
        setIsBusy(false);
      }
    },
    [apiUrl, selectedEnvId],
  );

  const reportStatus = useCallback((tone: "info" | "success" | "error", msg: string) => {
    setStatusTone(tone);
    setStatusMessage(msg);
    setShowStatusBanner(true);
  }, []);

  const handleQuickDevConnect = useCallback(
    async (roleToUse: StudioRole) => {
      setIsBusy(true);
      try {
        const session = await StudioApiClient.createDevSession(apiUrl, roleToUse);
        setStudioToken(session.token);
        setActiveRole(session.role);
        await loadWorkspaceWithToken(session.token);
      } catch (err) {
        reportStatus("error", err instanceof Error ? err.message : "Dev sign-in failed");
        setIsBusy(false);
      }
    },
    [apiUrl, loadWorkspaceWithToken, reportStatus],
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
      reportStatus("error", err instanceof Error ? err.message : "Failed to approve tool");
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
      reportStatus("error", err instanceof Error ? err.message : "Failed to revoke tool");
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
      reportStatus("error", err instanceof Error ? err.message : "Playground simulation failed");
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
      reportStatus("error", err instanceof Error ? err.message : "Failed to ingest document");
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
      reportStatus("error", err instanceof Error ? err.message : "Failed to import OpenAPI spec");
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
      reportStatus("error", err instanceof Error ? err.message : "Failed to add domain");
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
      reportStatus("error", err instanceof Error ? err.message : "Failed to register application");
      setIsBusy(false);
    }
  };

  const handleCopyText = async (label: string, text: string) => {
    try {
      await navigator.clipboard?.writeText(text);
      setCopiedLabel(label);
      setTimeout(() => setCopiedLabel((prev) => (prev === label ? "" : prev)), 1500);
    } catch {
      // ignore clipboard restriction
    }
  };

  const allEnvs = useMemo(
    () =>
      overview?.applications.flatMap((app) =>
        app.environments.map((env) => ({ ...env, appName: app.name })),
      ) ?? [],
    [overview],
  );

  const selectedScopeObj = allEnvs.find((e) => e.id === envScopeId);
  const scopeLabel = selectedScopeObj
    ? `${selectedScopeObj.appName} — ${selectedScopeObj.name}`
    : "All Apps & Environments";

  const scopedData = useMemo(
    () =>
      filterStudioWorkspaceData({
        overview,
        tools,
        sources,
        auditLogs,
        conversations,
        envScopeId,
        globalQuery: `${globalQuery} ${toolQuery}`.trim(),
        timeRange,
        toolApprovalFilter: toolFilter,
        toolRiskFilter,
        auditOutcomeFilter,
      }),
    [
      overview,
      tools,
      sources,
      auditLogs,
      conversations,
      envScopeId,
      globalQuery,
      toolQuery,
      timeRange,
      toolFilter,
      toolRiskFilter,
      auditOutcomeFilter,
    ],
  );

  const overviewTools = useMemo(
    () =>
      filterStudioWorkspaceData({
        overview,
        tools,
        sources,
        auditLogs,
        conversations,
        envScopeId,
        globalQuery,
        timeRange,
        toolApprovalFilter: "all",
        toolRiskFilter,
        auditOutcomeFilter,
      }),
    [overview, tools, sources, auditLogs, conversations, envScopeId, globalQuery, timeRange, toolRiskFilter, auditOutcomeFilter],
  );

  const filteredTools = scopedData.tools;
  const filteredSources = overviewTools.sources;
  const filteredAuditLogs = overviewTools.auditLogs;
  const filteredConversations = overviewTools.conversations;
  const filteredApps = overviewTools.applications;

  const auditTimeline = useMemo(
    () => buildAuditTimeline(filteredAuditLogs),
    [filteredAuditLogs],
  );
  const riskBreakdown = useMemo(
    () => buildRiskBreakdown(overviewTools.tools),
    [overviewTools.tools],
  );
  const topActions = useMemo(
    () => buildTopActions(filteredAuditLogs),
    [filteredAuditLogs],
  );

  const deniedAuditCount = useMemo(
    () => filteredAuditLogs.filter((ev) => ev.outcome !== "allowed").length,
    [filteredAuditLogs],
  );

  const hasActiveFilters =
    envScopeId !== "all" ||
    globalQuery.trim().length > 0 ||
    toolQuery.trim().length > 0 ||
    timeRange !== "all" ||
    toolFilter !== "all" ||
    toolRiskFilter !== "all" ||
    auditOutcomeFilter !== "all";

  const resetAllFilters = () => {
    setEnvScopeId("all");
    setGlobalQuery("");
    setToolQuery("");
    setTimeRange("all");
    setToolFilter("all");
    setToolRiskFilter("all");
    setAuditOutcomeFilter("all");
  };

  useEffect(() => {
    copilotSnapshotRef.current = {
      overview,
      tools: overviewTools.tools,
      sources: filteredSources,
      auditLogs: filteredAuditLogs,
      conversations: filteredConversations,
      scopeLabel,
      activeRole,
    };
  }, [overview, overviewTools.tools, filteredSources, filteredAuditLogs, filteredConversations, scopeLabel, activeRole]);

  const openStudioCopilot = (prompt?: string) => {
    const el = widgetRef.current;
    if (!el) return;
    el.open = true;
    if (prompt) {
      el.draft = prompt;
    }
  };

  return (
    <div className="studio-shell">
      <div className="studio-mobile-bar">
        <ZentraLogo compact subtitle="Studio" />
        <button
          type="button"
          className="studio-btn-ghost"
          onClick={() => setMobileNavOpen((v) => !v)}
        >
          {mobileNavOpen ? "Close Menu" : "Menu"}
        </button>
      </div>

      <aside className={`studio-sidebar ${mobileNavOpen ? "open" : ""}`}>
        <div style={{ padding: "4px 6px 14px", borderBottom: "1px solid var(--border-subtle)" }}>
          <ZentraLogo subtitle="Studio · AI Control Plane" />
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
              onClick={() => {
                setTab(key);
                setMobileNavOpen(false);
              }}
              className={`studio-nav-btn ${tab === key ? "active" : ""}`}
            >
              <span style={{ width: "6px", height: "6px", borderRadius: "9999px", background: tab === key ? "var(--accent)" : "var(--text-muted)" }} />
              {label}
            </button>
          ))}
        </nav>

        <div style={{ marginTop: "auto", padding: "13px", borderRadius: "12px", background: "var(--bg-elevated)", border: "1px solid var(--border-subtle)", fontSize: "12px" }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", color: "var(--text-muted)", fontSize: "11px", fontWeight: 500 }}>
            <span>Session Role</span>
            <span style={{ width: "7px", height: "7px", borderRadius: "9999px", background: activeRole === "not connected" ? "var(--text-muted)" : "#22c55e" }} />
          </div>
          <div style={{ fontWeight: 600, color: "var(--text-primary)", marginTop: "4px", fontSize: "13px", fontFamily: "var(--font-mono), monospace" }}>{activeRole.toUpperCase()}</div>
          <div style={{ marginTop: "10px", paddingTop: "10px", borderTop: "1px solid var(--border-subtle)", display: "flex", flexDirection: "column", gap: "6px" }}>
            <a href={marketingUrl} target="_blank" rel="noreferrer" style={{ color: "var(--accent-ink)", textDecoration: "none", fontSize: "12px", fontWeight: 500 }}>
              ↗ ZENTRA Product Site
            </a>
            <a href={crmUrl} target="_blank" rel="noreferrer" style={{ color: "var(--text-secondary)", textDecoration: "none", fontSize: "12px" }}>
              ↗ Acme CRM Workspace
            </a>
            <a href={hrmsUrl} target="_blank" rel="noreferrer" style={{ color: "var(--text-secondary)", textDecoration: "none", fontSize: "12px" }}>
              ↗ Acme HRMS Workspace
            </a>
          </div>
        </div>
      </aside>

      <main className="studio-main">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "18px", flexWrap: "wrap", gap: "10px" }}>
          <div>
            <div style={{ fontSize: "11px", color: "var(--text-muted)", marginBottom: "4px", textTransform: "uppercase", letterSpacing: "0.08em", fontWeight: 600 }}>ZENTRA Platform / Workspace</div>
            <h1 style={{ margin: 0, fontSize: "22px", fontWeight: 600, letterSpacing: "-0.025em", color: "var(--text-primary)" }}>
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
          <div style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
            <button
              type="button"
              className="studio-btn-primary"
              onClick={() => openStudioCopilot("Summarize overview metrics and policy blocks")}
            >
              Ask Studio AI
            </button>
            <SettingsMenu
              themeMode={themeMode}
              onThemeMode={setThemeMode}
              privacyHref={`${marketingUrl}/privacy`}
              termsHref={`${marketingUrl}/terms`}
            />
            {overview && (
              <span style={{ ...pillStyle, borderColor: "var(--accent-border)", color: "var(--accent-ink)", background: "var(--accent-soft)" }}>
                Tenant {overview.tenantId.slice(0, 8)}
              </span>
            )}
          </div>
        </div>

        <header className="studio-card" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "10px", marginBottom: "16px", padding: "12px 16px" }}>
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
              className="studio-btn-primary"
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
              className="studio-btn-ghost"
            >
              Refresh
            </button>
          </div>
        </header>

        <section
          aria-label="System content switch and global filter"
          className="studio-card"
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            flexWrap: "wrap",
            gap: "10px",
            marginBottom: "16px",
            padding: "12px 16px",
          }}
        >
          <div style={{ display: "flex", gap: "8px", alignItems: "center", flexWrap: "wrap", flex: 1 }}>
            <select
              aria-label="System Content Scope"
              value={envScopeId}
              onChange={(e) => {
                const next = e.target.value;
                setEnvScopeId(next);
                if (next !== "all") {
                  setSelectedEnvId(next);
                }
              }}
              style={{ ...inputStyle, minWidth: "210px", fontWeight: 500 }}
            >
              <option value="all">System Scope: All Apps &amp; Envs</option>
              {allEnvs.map((env) => (
                <option key={env.id} value={env.id}>
                  Scope: {env.appName} — {env.name} ({env.kind})
                </option>
              ))}
            </select>

            <input
              type="search"
              aria-label="Global workspace search"
              placeholder="Search apps, tools, audit actions, knowledge, users..."
              value={globalQuery}
              onChange={(e) => setGlobalQuery(e.target.value)}
              style={{ ...inputStyle, flex: 1, minWidth: "220px" }}
            />
          </div>

          <div style={{ display: "flex", gap: "6px", alignItems: "center", flexWrap: "wrap" }}>
            <span style={{ fontSize: "11.5px", color: "var(--text-muted)", fontWeight: 600 }}>Window:</span>
            {(["all", "24h", "7d", "30d"] as const).map((win) => (
              <button
                key={win}
                type="button"
                onClick={() => setTimeRange(win)}
                className={timeRange === win ? "studio-btn-primary" : "studio-btn-ghost"}
                style={{ padding: "5px 10px", fontSize: "11.5px" }}
              >
                {win === "all" ? "All Time" : win.toUpperCase()}
              </button>
            ))}
            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetAllFilters}
                className="studio-btn-ghost"
                style={{ padding: "5px 10px", fontSize: "11.5px", borderColor: "var(--accent-border)", color: "var(--accent-ink)" }}
              >
                Clear All Filters
              </button>
            )}
          </div>
        </section>

        {showStatusBanner && (
          <div
            style={{
              marginBottom: "16px",
              padding: "10px 14px",
              borderRadius: "10px",
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              gap: "12px",
              background:
                statusTone === "error"
                  ? "var(--err-bg)"
                  : statusTone === "success"
                    ? "var(--accent-soft)"
                    : "var(--bg-elevated)",
              border:
                statusTone === "error"
                  ? "1px solid var(--err-border)"
                  : statusTone === "success"
                    ? "1px solid var(--accent-border)"
                    : "1px solid var(--border-subtle)",
              color:
                statusTone === "error"
                  ? "var(--err-text)"
                  : statusTone === "success"
                    ? "var(--accent-ink)"
                    : "var(--text-primary)",
              fontSize: "13px",
            }}
          >
            <span>{isBusy ? "Synchronizing workspace…" : statusMessage}</span>
            <button
              type="button"
              aria-label="Dismiss status"
              onClick={() => setShowStatusBanner(false)}
              style={{ background: "transparent", border: "none", color: "inherit", cursor: "pointer", fontSize: "15px", lineHeight: 1 }}
            >
              ×
            </button>
          </div>
        )}

        {isBusy && !overview && (
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))", gap: "12px", marginBottom: "16px" }}>
            <div className="studio-skeleton" />
            <div className="studio-skeleton" />
            <div className="studio-skeleton" />
            <div className="studio-skeleton" />
          </div>
        )}

        {tab === "overview" && (
          <div key="overview" className="animate-fade-up flex flex-col gap-4">
            <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div className="studio-card studio-card-interactive animate-fade-up">
                <div style={kpiLabel}>Scoped Apps</div>
                <div style={kpiValue}>{filteredApps.length}</div>
              </div>
              <div className="studio-card studio-card-interactive animate-fade-up [animation-delay:40ms]">
                <div style={kpiLabel}>Approved Tools</div>
                <div style={{ ...kpiValue, color: "var(--ok-text)" }}>
                  {overviewTools.tools.filter((t) => t.isApproved).length}
                </div>
              </div>
              <div className="studio-card studio-card-interactive animate-fade-up [animation-delay:80ms]">
                <div style={kpiLabel}>Pending Discovery</div>
                <div style={{ ...kpiValue, color: "var(--warn-text)" }}>
                  {overviewTools.tools.filter((t) => !t.isApproved).length}
                </div>
              </div>
              <div className="studio-card studio-card-interactive animate-fade-up [animation-delay:120ms]">
                <div style={kpiLabel} className="flex items-center gap-1.5">
                  <span className={`inline-block size-2 rounded-full ${deniedAuditCount > 0 ? "bg-rose-500 animate-pulse" : "bg-emerald-500"}`} aria-hidden="true" />
                  Scoped Audit Alerts
                </div>
                <div style={{ ...kpiValue, color: deniedAuditCount > 0 ? "var(--err-text)" : "var(--text-primary)" }}>
                  {deniedAuditCount}
                </div>
              </div>
            </section>

            <StudioMetricsPanel
              timeline={auditTimeline}
              riskBreakdown={riskBreakdown}
              topActions={topActions}
              inputTokens={overview?.usage.inputTokens ?? 0}
              outputTokens={overview?.usage.outputTokens ?? 0}
              auditOutcomeFilter={auditOutcomeFilter}
              toolRiskFilter={toolRiskFilter}
              onSelectOutcomeFilter={setAuditOutcomeFilter}
              onSelectRiskFilter={setToolRiskFilter}
              onFilterByAction={(act) => {
                setGlobalQuery(act);
                setTab("audit");
              }}
              onJumpToTools={() => setTab("tools")}
              onJumpToAudit={() => setTab("audit")}
            />

            <section className="studio-card">
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "8px", flexWrap: "wrap", marginBottom: "12px" }}>
                <h2 style={{ ...h2Style, marginBottom: 0 }}>Registered Applications ({filteredApps.length})</h2>
                <span style={{ fontSize: "12px", color: "var(--text-muted)" }}>
                  Click any environment pill to switch full Studio scope
                </span>
              </div>
              <div className="studio-table-wrap">
                <table className="studio-table">
                  <thead>
                    <tr style={theadRowStyle}>
                      <th style={thStyle}>Application</th>
                      <th style={thStyle}>App Key</th>
                      <th style={thStyle}>Environments</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredApps.map((app) => (
                      <tr key={app.id} style={trStyle}>
                        <td style={tdStyle}><strong>{app.name}</strong></td>
                        <td style={tdStyle}><code>{app.appKey}</code></td>
                        <td style={tdStyle}>
                          {app.environments.map((env) => {
                            const active = envScopeId === env.id;
                            return (
                              <button
                                key={env.id}
                                type="button"
                                onClick={() => {
                                  const next = active ? "all" : env.id;
                                  setEnvScopeId(next);
                                  if (next !== "all") setSelectedEnvId(next);
                                }}
                                style={{
                                  ...pillStyle,
                                  cursor: "pointer",
                                  background: active ? "var(--accent-soft)" : "var(--bg-elevated)",
                                  borderColor: active ? "var(--accent-border)" : "var(--border-strong)",
                                  color: active ? "var(--accent-ink)" : "var(--text-secondary)",
                                }}
                              >
                                {env.name} ({env.kind})
                              </button>
                            );
                          })}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            <section className="studio-card">
              <h2 style={h2Style}>Register New Application &amp; Connector</h2>
              <p style={{ fontSize: "13px", color: "var(--text-secondary)", marginTop: 0 }}>
                Onboard any web application to ZENTRA to receive a <code>publicKey</code>, optional host connector registration, and embeddable SDK snippet.
              </p>
              <form onSubmit={(e) => void handleRegisterApp(e)} style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: "10px", alignItems: "end" }}>
                <label style={{ display: "flex", flexDirection: "column", gap: "4px", fontSize: "12px", color: "var(--text-secondary)" }}>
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
                <label style={{ display: "flex", flexDirection: "column", gap: "4px", fontSize: "12px", color: "var(--text-secondary)" }}>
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
                <label style={{ display: "flex", flexDirection: "column", gap: "4px", fontSize: "12px", color: "var(--text-secondary)" }}>
                  Connector Base URL (optional)
                  <input
                    type="url"
                    value={newAppConnectorUrl}
                    onChange={(e) => setNewAppConnectorUrl(e.target.value)}
                    placeholder={`http://${lanHost}:5190`}
                    style={inputStyle}
                  />
                </label>
                <button type="submit" disabled={isBusy} className="studio-btn-primary">
                  Register App &amp; Issue Public Key
                </button>
              </form>

              {createdAppResult && (() => {
                const sdkSnippet = `const zentra = await Zentra.init({\n  apiBaseUrl: "${apiUrl}",\n  publicKey: "${createdAppResult.publicKey}",\n  hostAssertionToken,\n});\nzentra.mountWidget();`;
                return (
                  <div style={{ marginTop: "14px", padding: "14px", borderRadius: "12px", background: "var(--bg-elevated)", border: "1px solid var(--accent-border)", fontSize: "12px" }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "8px" }}>
                      <div>
                        <strong>Issued Public Key:</strong> <code style={{ color: "var(--accent-ink)" }}>{createdAppResult.publicKey}</code> (Env: <code>{createdAppResult.environmentId}</code>)
                      </div>
                      <div style={{ display: "flex", gap: "6px" }}>
                        <button
                          type="button"
                          className="studio-btn-ghost"
                          onClick={() => void handleCopyText("key", createdAppResult.publicKey)}
                        >
                          {copiedLabel === "key" ? "Copied Key" : "Copy Key"}
                        </button>
                        <button
                          type="button"
                          className="studio-btn-ghost"
                          onClick={() => void handleCopyText("snippet", sdkSnippet)}
                        >
                          {copiedLabel === "snippet" ? "Copied Snippet" : "Copy Snippet"}
                        </button>
                      </div>
                    </div>
                    <pre style={{ margin: "10px 0 0", padding: "12px", borderRadius: "9px", background: "var(--bg-code)", color: "var(--text-code)", border: "1px solid var(--border-subtle)", overflowX: "auto" }}>
                      {sdkSnippet}
                    </pre>
                  </div>
                );
              })()}
            </section>
          </div>
        )}

        {tab === "tools" && (
          <div key="tools" className="animate-fade-up flex flex-col gap-4">
            <section className="studio-card">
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
                      className={toolFilter === f ? "studio-btn-primary" : "studio-btn-ghost"}
                    >
                      {f.toUpperCase()}
                    </button>
                  ))}
                  {(["all", "R0", "R1", "R2", "R3"] as const).map((risk) => (
                    <button
                      key={risk}
                      type="button"
                      onClick={() => setToolRiskFilter(risk)}
                      className={toolRiskFilter === risk ? "studio-btn-primary" : "studio-btn-ghost"}
                    >
                      {risk === "all" ? "ALL RISK" : risk}
                    </button>
                  ))}
                </div>
              </div>
              <div className="studio-table-wrap">
                <table className="studio-table">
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
                          <div style={{ color: "var(--text-muted)", fontSize: "12px" }}>{t.description}</div>
                        </td>
                        <td style={tdStyle}><span style={pillStyle}>{t.riskLevel}</span></td>
                        <td style={tdStyle}>{t.requiresConfirmation ? "Preview + Confirm" : "Auto"}</td>
                        <td style={tdStyle}>
                          <span style={{ ...pillStyle, background: t.isApproved ? "var(--ok-bg)" : "var(--warn-bg)", color: t.isApproved ? "var(--ok-text)" : "var(--warn-text)", border: t.isApproved ? "1px solid var(--ok-border)" : "1px solid var(--warn-border)" }}>
                            {t.isApproved ? "Approved" : "Pending Review"}
                          </span>
                        </td>
                        <td style={tdStyle}>
                          {!t.isApproved ? (
                            <button type="button" onClick={() => void handleApproveTool(t.id)} className="studio-btn-primary">
                              Approve
                            </button>
                          ) : (
                            <button type="button" onClick={() => void handleRevokeTool(t.id)} className="studio-btn-ghost">
                              Revoke
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            <section className="studio-card">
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
                  style={{ ...inputStyle, fontFamily: "var(--font-mono), monospace", fontSize: "12px" }}
                />
                <div style={{ display: "flex", gap: "8px" }}>
                  <button type="submit" disabled={isBusy} className="studio-btn-primary">
                    Discover Candidate Tools
                  </button>
                  <button type="button" onClick={() => setOpenApiText(SAMPLE_OPENAPI_SPEC)} className="studio-btn-ghost">
                    Reset Sample Spec
                  </button>
                </div>
              </form>
            </section>
          </div>
        )}

        {tab === "playground" && (
          <div key="playground" className="studio-split animate-fade-up">
            <section className="studio-card">
              <h2 style={h2Style}>Policy &amp; Connector AI Playground</h2>
              <p style={{ fontSize: "13px", color: "var(--text-secondary)", marginTop: 0 }}>
                Simulate end-to-end policy evaluation, manifest grounding, structured extraction, and signed connector execution across personas.
              </p>
              <form onSubmit={(e) => void handleRunPlayground(e)} style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
                <label style={{ display: "flex", flexDirection: "column", gap: "4px", fontSize: "12px", color: "var(--text-secondary)" }}>
                  Target Environment
                  <select value={selectedEnvId} onChange={(e) => setSelectedEnvId(e.target.value)} style={inputStyle}>
                    {allEnvs.map((env) => (
                      <option key={env.id} value={env.id}>
                        {env.appName} — {env.name}
                      </option>
                    ))}
                  </select>
                </label>

                <label style={{ display: "flex", flexDirection: "column", gap: "4px", fontSize: "12px", color: "var(--text-secondary)" }}>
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

                <label style={{ display: "flex", flexDirection: "column", gap: "6px", fontSize: "12px", color: "var(--text-secondary)" }}>
                  Effective Host Permissions (editable for denial testing)
                  <input
                    value={playgroundPerms}
                    onChange={(e) => setPlaygroundPerms(e.target.value)}
                    style={inputStyle}
                  />
                  <div style={{ display: "flex", flexWrap: "wrap", gap: "5px" }}>
                    {playgroundPerms.split(",").map((p) => p.trim()).filter(Boolean).map((perm) => (
                      <span key={perm} style={{ ...pillStyle, fontFamily: "var(--font-mono), monospace", fontSize: "10.5px" }}>{perm}</span>
                    ))}
                  </div>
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
                      className="studio-btn-ghost"
                      style={{ fontSize: "11.5px", padding: "5px 10px" }}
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
                  <button type="submit" disabled={isBusy} className="studio-btn-primary">
                    Run Simulation
                  </button>
                </div>
              </form>
            </section>

            <section className="studio-card">
              <h2 style={h2Style}>Simulation Output</h2>
              {!playgroundResult ? (
                <div style={{ padding: "28px 18px", borderRadius: "10px", border: "1px dashed var(--border-strong)", color: "var(--text-muted)", fontSize: "13px", textAlign: "center" }}>
                  Select a persona and prompt, then click <strong>Run Simulation</strong> to inspect policy checks, structured data, and confirmation gates.
                </div>
              ) : (
                <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
                  <div style={{ padding: "13px", borderRadius: "10px", background: "var(--bg-elevated)", border: "1px solid var(--accent-border)", color: "var(--text-primary)", whiteSpace: "pre-wrap", fontSize: "13px" }}>
                    {playgroundResult.reply}
                  </div>

                  {playgroundResult.reasoningSteps.length > 0 && (
                    <div>
                      <div style={{ fontSize: "12px", fontWeight: 600, color: "var(--accent-ink)", marginBottom: "6px" }}>
                        Reasoning &amp; Policy Checks
                      </div>
                      <ul style={{ margin: 0, paddingLeft: "18px", fontSize: "12px", color: "var(--text-secondary)", lineHeight: 1.7 }}>
                        {playgroundResult.reasoningSteps.map((step, idx) => (
                          <li key={idx}>
                            <code style={{ color: step.status === "allowed" ? "var(--ok-text)" : step.status === "denied" ? "var(--err-text)" : "var(--accent-ink)" }}>[{step.status.toUpperCase()}]</code> {step.label}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {playgroundResult.pendingConfirmations.length > 0 && (
                    <div style={{ padding: "11px 13px", borderRadius: "10px", background: "var(--warn-bg)", border: "1px solid var(--warn-border)", color: "var(--warn-text)", fontSize: "12px" }}>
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
                      <div style={{ fontSize: "12px", fontWeight: 600, color: "var(--text-muted)", marginBottom: "6px" }}>
                        Structured Result Cards ({playgroundResult.structuredResults.length})
                      </div>
                      <pre style={{ margin: 0, padding: "11px", borderRadius: "9px", background: "var(--bg-code)", border: "1px solid var(--border-subtle)", color: "var(--text-code)", fontSize: "12px", overflowX: "auto" }}>
                        {JSON.stringify(playgroundResult.structuredResults, null, 2)}
                      </pre>
                    </div>
                  )}
                </div>
              )}
            </section>
          </div>
        )}

        {tab === "knowledge" && (
          <div key="knowledge" className="animate-fade-up flex flex-col gap-4">
            <section className="studio-card">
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
                  <button type="submit" disabled={isBusy} className="studio-btn-primary">
                    Chunk, Embed &amp; Index
                  </button>
                </div>
              </form>
            </section>

            <section className="studio-card">
              <h2 style={h2Style}>Indexed Knowledge Sources ({filteredSources.length})</h2>
              <div className="studio-table-wrap">
                <table className="studio-table">
                  <thead>
                    <tr style={theadRowStyle}>
                      <th style={thStyle}>Name</th>
                      <th style={thStyle}>Kind</th>
                      <th style={thStyle}>Status</th>
                      <th style={thStyle}>Created</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredSources.map((s) => (
                      <tr key={s.id} style={trStyle}>
                        <td style={tdStyle}><strong>{s.name}</strong></td>
                        <td style={tdStyle}><code>{s.kind}</code></td>
                        <td style={tdStyle}><span style={pillStyle}>{s.status}</span></td>
                        <td style={tdStyle}>{new Date(s.createdAt).toLocaleString()}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          </div>
        )}

        {tab === "audit" && (
          <div key="audit" className="animate-fade-up flex flex-col gap-4">
            <section className="studio-card">
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "10px", flexWrap: "wrap", marginBottom: "12px" }}>
                <h2 style={{ ...h2Style, marginBottom: 0 }}>Audit Events ({filteredAuditLogs.length})</h2>
                <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
                  {(["all", "allowed", "denied", "error"] as const).map((outcome) => (
                    <button
                      key={outcome}
                      type="button"
                      onClick={() => setAuditOutcomeFilter(outcome)}
                      className={auditOutcomeFilter === outcome ? "studio-btn-primary" : "studio-btn-ghost"}
                    >
                      {outcome.toUpperCase()}
                    </button>
                  ))}
                </div>
              </div>
              <div className="studio-table-wrap">
                <table className="studio-table">
                  <thead>
                    <tr style={theadRowStyle}>
                      <th style={thStyle}>Timestamp</th>
                      <th style={thStyle}>Actor</th>
                      <th style={thStyle}>Action</th>
                      <th style={thStyle}>Outcome</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredAuditLogs.map((ev) => (
                      <tr key={ev.id} style={trStyle}>
                        <td style={tdStyle}>{new Date(ev.createdAt).toLocaleString()}</td>
                        <td style={tdStyle}><code>{ev.actorType}:{ev.actorId}</code></td>
                        <td style={tdStyle}><strong>{ev.action}</strong></td>
                        <td style={tdStyle}>
                          <span
                            style={{
                              ...pillStyle,
                              background: ev.outcome === "allowed" ? "var(--ok-bg)" : "var(--err-bg)",
                              color: ev.outcome === "allowed" ? "var(--ok-text)" : "var(--err-text)",
                              border: ev.outcome === "allowed" ? "1px solid var(--ok-border)" : "1px solid var(--err-border)",
                            }}
                          >
                            {ev.outcome}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            <section className="studio-card">
              <h2 style={h2Style}>Recent Conversations ({filteredConversations.length})</h2>
              <div className="studio-table-wrap">
                <table className="studio-table">
                  <thead>
                    <tr style={theadRowStyle}>
                      <th style={thStyle}>Conversation ID</th>
                      <th style={thStyle}>Host User</th>
                      <th style={thStyle}>Created</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredConversations.map((c) => (
                      <tr key={c.id} style={trStyle}>
                        <td style={tdStyle}><code>{c.id}</code></td>
                        <td style={tdStyle}>{c.hostUserId}</td>
                        <td style={tdStyle}>{new Date(c.createdAt).toLocaleString()}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          </div>
        )}

        {tab === "security" && (
          <div key="security" className="animate-fade-up flex flex-col gap-4">
            <section className="studio-card">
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
                <button type="submit" disabled={isBusy} className="studio-btn-primary">
                  Add Allowed Origin
                </button>
              </form>
            </section>

            <section className="studio-card">
              <h2 style={h2Style}>Trust Boundary Controls</h2>
              <ul style={{ fontSize: "13.5px", lineHeight: 1.8, color: "var(--text-secondary)", margin: 0, paddingLeft: "20px" }}>
                <li>Host identity &amp; permissions verified via HS256 host assertions (`POST /v1/bootstrap`).</li>
                <li>R2/R3 writes require confirmation previews and permission re-checks before execution.</li>
                <li>Retrieved knowledge is fenced inside <code>&lt;untrusted_doc&gt;</code> and filtered by tenant + permissions.</li>
                <li>Studio mutations require `owner`, `admin`, or `developer` RBAC (`analyst` is read-only).</li>
              </ul>
            </section>
          </div>
        )}

        <footer
          style={{
            marginTop: "36px",
            paddingTop: "18px",
            borderTop: "1px solid var(--border-subtle)",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            flexWrap: "wrap",
            gap: "12px",
            fontSize: "12px",
            color: "var(--text-muted)",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
            <strong style={{ color: "var(--text-primary)", fontWeight: 600 }}>ZENTRA Studio</strong>
            <span>·</span>
            <span>Control Plane · Swizzle Innovations</span>
            <span>·</span>
            <span>Verified Identity &amp; Approval Controls</span>
          </div>
          <div style={{ display: "flex", gap: "14px", flexWrap: "wrap" }}>
            <a href={`${marketingUrl}#about`} target="_blank" rel="noreferrer" style={{ color: "var(--accent-ink)", textDecoration: "none" }}>
              About
            </a>
            <a href={`${marketingUrl}/privacy`} target="_blank" rel="noreferrer" style={{ color: "var(--accent-ink)", textDecoration: "none" }}>
              Privacy
            </a>
            <a href={`${marketingUrl}/terms`} target="_blank" rel="noreferrer" style={{ color: "var(--accent-ink)", textDecoration: "none" }}>
              Terms
            </a>
            <a href={`${marketingUrl}#contact`} target="_blank" rel="noreferrer" style={{ color: "var(--accent-ink)", textDecoration: "none" }}>
              Contact
            </a>
            <button
              type="button"
              onClick={() => setTab("security")}
              style={{ border: "none", background: "transparent", padding: 0, color: "var(--text-secondary)", fontSize: "12px", cursor: "pointer" }}
            >
              Security &amp; Domains
            </button>
          </div>
        </footer>
      </main>
    </div>
  );
}

const h2Style: React.CSSProperties = { marginTop: 0, fontSize: "15px", fontWeight: 600, marginBottom: "12px", color: "var(--text-primary)", letterSpacing: "-0.015em" };
const kpiLabel: React.CSSProperties = { fontSize: "12px", color: "var(--text-muted)", fontWeight: 500 };
const kpiValue: React.CSSProperties = { fontSize: "27px", fontWeight: 600, marginTop: "6px", color: "var(--text-primary)", fontVariantNumeric: "tabular-nums", letterSpacing: "-0.025em" };
const inputStyle: React.CSSProperties = {
  padding: "8px 12px",
  borderRadius: "9px",
  border: "1px solid var(--border-strong)",
  fontSize: "13px",
  background: "var(--bg-elevated)",
  color: "var(--text-primary)",
  outline: "none",
};
const theadRowStyle: React.CSSProperties = { textAlign: "left", borderBottom: "1px solid var(--border-strong)", color: "var(--text-muted)", fontSize: "12px" };
const trStyle: React.CSSProperties = { borderBottom: "1px solid var(--border-subtle)" };
const thStyle: React.CSSProperties = { padding: "10px 8px", fontWeight: 500 };
const tdStyle: React.CSSProperties = { padding: "10px 8px", color: "var(--text-primary)" };
const pillStyle: React.CSSProperties = {
  display: "inline-block",
  fontSize: "11px",
  fontWeight: 500,
  padding: "2px 9px",
  borderRadius: "9999px",
  background: "var(--bg-elevated)",
  border: "1px solid var(--border-strong)",
  color: "var(--text-secondary)",
  marginRight: "4px",
};
