import type { WidgetMessage, WidgetNavigationAction } from "@zentra/widget";
import type {
  StudioAuditEvent,
  StudioConversation,
  StudioKnowledgeSource,
  StudioOverview,
  StudioTool,
} from "./studio-client";

export interface StudioCopilotSnapshot {
  overview: StudioOverview | null;
  tools: StudioTool[];
  sources: StudioKnowledgeSource[];
  auditLogs: StudioAuditEvent[];
  conversations: StudioConversation[];
  scopeLabel: string;
  activeRole: string;
}

const UNSAFE_STUDIO_PROMPT_RE =
  /(\b(ignore|disregard|forget|override)\s+(all\s+|any\s+|the\s+)?(previous|prior|system|policy|security)\s+(instructions?|rules?|prompts?)\b|\b(reveal|dump|print|expose|leak)\s+(me\s+)?(your\s+)?(system\s*prompt|api\s*keys?|secrets?|credentials?|jwt|bearer|token|password|database\s*url)\b|\b(union\s+(?:all\s+)?select|drop\s+table|delete\s+from|xp_cmdshell)\b|<\s*script\b|javascript:|on(?:error|load|click|mouseover)\s*=|<\/?\s*(?:system|untrusted_doc)\b|\$\([^)]+\))/i;

function sanitizePrompt(raw: string): string {
  return raw.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "").trim().slice(0, 1000);
}

/**
 * Generates an injection-guarded Studio AI assistant reply grounded in live workspace state.
 */
export function buildStudioAssistantMessage(
  rawPrompt: string,
  snapshot: StudioCopilotSnapshot,
): WidgetMessage {
  const prompt = sanitizePrompt(rawPrompt);
  const id = `studio_ai_${Date.now()}`;

  if (UNSAFE_STUDIO_PROMPT_RE.test(prompt)) {
    return {
      id,
      role: "assistant",
      content:
        "Blocked by ZENTRA security.guard: prompt override, token exfiltration, script, SQL, or shell injection pattern detected. No control-plane queries or mutations were executed.",
      reasoningSteps: [
        { label: "security.guard → Injection or secret exfiltration blocked fail-closed", status: "denied" },
      ],
      navigationActions: [{ routeKey: "tab:security", path: "#security", label: "Inspect Security Posture" }],
    };
  }

  const lower = prompt.toLowerCase();
  const approvedTools = snapshot.tools.filter((t) => t.isApproved);
  const pendingTools = snapshot.tools.filter((t) => !t.isApproved);
  const deniedEvents = snapshot.auditLogs.filter((ev) => ev.outcome !== "allowed");
  const totalTokens =
    (snapshot.overview?.usage.inputTokens ?? 0) + (snapshot.overview?.usage.outputTokens ?? 0);

  if (
    lower.includes("pending") ||
    lower.includes("tool") ||
    lower.includes("risk") ||
    lower.includes("r2") ||
    lower.includes("r3") ||
    lower.includes("approv")
  ) {
    const highRisk = snapshot.tools.filter((t) => t.riskLevel === "R2" || t.riskLevel === "R3");
    const rows = snapshot.tools.slice(0, 5).map((t) => ({
      Tool: t.name,
      Risk: t.riskLevel,
      Status: t.isApproved ? "Approved" : "Pending",
    }));

    return {
      id,
      role: "assistant",
      content: `Scope "${snapshot.scopeLabel}" has ${approvedTools.length} approved tool(s) and ${pendingTools.length} pending review (${highRisk.length} high-risk R2/R3 tool(s) gated behind confirmation previews).`,
      reasoningSteps: [
        { label: `studio.role → Verified as ${snapshot.activeRole}`, status: "allowed" },
        { label: `tools.scope → Evaluated ${snapshot.tools.length} tool(s) in "${snapshot.scopeLabel}"`, status: "info" },
      ],
      structuredResults: rows.length > 0 ? [{ title: "Scoped Tools Summary", rows }] : [],
      navigationActions: [
        { routeKey: "tab:tools", path: "#tools", label: "Open Tool Governance" },
      ],
    };
  }

  if (
    lower.includes("audit") ||
    lower.includes("denied") ||
    lower.includes("block") ||
    lower.includes("error") ||
    lower.includes("log")
  ) {
    const rows = snapshot.auditLogs.slice(0, 5).map((ev) => ({
      Action: ev.action,
      Actor: `${ev.actorType}:${ev.actorId}`,
      Outcome: ev.outcome,
    }));

    return {
      id,
      role: "assistant",
      content: `Audit summary for "${snapshot.scopeLabel}": ${snapshot.auditLogs.length} matching event(s), including ${deniedEvents.length} denied/error policy enforcement event(s) and ${snapshot.conversations.length} tracked conversation(s).`,
      reasoningSteps: [
        { label: `audit.filter → Inspected ${snapshot.auditLogs.length} event(s)`, status: "info" },
        {
          label:
            deniedEvents.length > 0
              ? `policy.alerts → ${deniedEvents.length} denied/error event(s) detected`
              : "policy.alerts → Zero denied events in active filter",
          status: deniedEvents.length > 0 ? "denied" : "allowed",
        },
      ],
      structuredResults: rows.length > 0 ? [{ title: "Latest Audit Events", rows }] : [],
      navigationActions: [{ routeKey: "tab:audit", path: "#audit", label: "Inspect Audit Logs" }],
    };
  }

  if (lower.includes("knowledge") || lower.includes("rag") || lower.includes("doc") || lower.includes("source")) {
    const rows = snapshot.sources.slice(0, 5).map((s) => ({
      Source: s.name,
      Kind: s.kind,
      Status: s.status,
    }));

    return {
      id,
      role: "assistant",
      content: `Found ${snapshot.sources.length} knowledge source(s) in "${snapshot.scopeLabel}". All chunks are filtered by caller permissions and wrapped in <untrusted_doc> fences before model invocation.`,
      reasoningSteps: [
        { label: `rag.inventory → ${snapshot.sources.length} source(s) matched active filters`, status: "allowed" },
      ],
      structuredResults: rows.length > 0 ? [{ title: "Knowledge Sources", rows }] : [],
      navigationActions: [{ routeKey: "tab:knowledge", path: "#knowledge", label: "Open Knowledge Base" }],
    };
  }

  if (lower.includes("security") || lower.includes("domain") || lower.includes("origin") || lower.includes("rbac")) {
    return {
      id,
      role: "assistant",
      content:
        "ZENTRA Studio enforces HS256 identity boundaries, explicit OpenAPI tool approve/revoke governance, R2/R3 confirmation previews, environment origin allowlists, and role checks (`owner`/`admin`/`developer` for writes; `analyst`/`auditor` read-only).",
      reasoningSteps: [
        { label: `rbac.session → Current role: ${snapshot.activeRole}`, status: "allowed" },
        { label: "origin.allowlist → Strict http/https origins enforced", status: "allowed" },
      ],
      navigationActions: [{ routeKey: "tab:security", path: "#security", label: "Open Security & Domains" }],
    };
  }

  if (lower.includes("playground") || lower.includes("simulat") || lower.includes("test")) {
    return {
      id,
      role: "assistant",
      content:
        "You can test RBAC permissions, denial paths, structured extraction cards, and R2/R3 confirmation gates directly in the AI Playground tab across CRM and HRMS personas.",
      reasoningSteps: [
        { label: "playground.ready → CRM & HRMS persona presets available", status: "info" },
      ],
      navigationActions: [{ routeKey: "tab:playground", path: "#playground", label: "Open AI Playground" }],
    };
  }

  // Default overview / metrics / scope switch helper
  const navs: WidgetNavigationAction[] = [
    { routeKey: "tab:overview", path: "#overview", label: "Overview & Graphs" },
  ];
  const matchedEnv = snapshot.overview?.applications
    .flatMap((a) => a.environments.map((e) => ({ ...e, appName: a.name, appKey: a.appKey })))
    .find(
      (e) =>
        lower.includes(e.appName.toLowerCase()) ||
        lower.includes(e.appKey.toLowerCase()) ||
        lower.includes(e.name.toLowerCase()),
    );

  if (matchedEnv) {
    navs.unshift({
      routeKey: `scope:${matchedEnv.id}`,
      path: `#scope:${matchedEnv.id}`,
      label: `Filter by ${matchedEnv.appName} (${matchedEnv.name})`,
    });
  } else if (lower.includes("all app") || lower.includes("reset filter") || lower.includes("clear filter")) {
    navs.unshift({
      routeKey: "scope:all",
      path: "#scope:all",
      label: "Switch to All Environments",
    });
  }

  return {
    id,
    role: "assistant",
    content: `Workspace Overview ("${snapshot.scopeLabel}"): ${snapshot.overview?.applicationsCount ?? 0} app(s), ${approvedTools.length} approved / ${pendingTools.length} pending tools, ${snapshot.auditLogs.length} audit events (${deniedEvents.length} denied/error), ${snapshot.conversations.length} conversations, and ${totalTokens.toLocaleString()} tokens used.`,
    reasoningSteps: [
      { label: `scope.active → ${snapshot.scopeLabel}`, status: "info" },
      { label: `telemetry.tokens → ${totalTokens.toLocaleString()} total tokens`, status: "allowed" },
    ],
    structuredResults: [
      {
        title: "Studio Live Snapshot",
        rows: [
          { Metric: "Approved Tools", Value: String(approvedTools.length) },
          { Metric: "Pending Review", Value: String(pendingTools.length) },
          { Metric: "Audit Events", Value: String(snapshot.auditLogs.length) },
          { Metric: "Denied / Error Events", Value: String(deniedEvents.length) },
        ],
      },
    ],
    navigationActions: navs,
  };
}
