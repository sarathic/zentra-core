import type {
  StudioAuditEvent,
  StudioConversation,
  StudioKnowledgeSource,
  StudioOverview,
  StudioTool,
} from "./studio-client";

export type StudioTimeRange = "all" | "24h" | "7d" | "30d";
export type ToolApprovalFilter = "all" | "approved" | "pending";
export type ToolRiskFilter = "all" | "R0" | "R1" | "R2" | "R3";
export type AuditOutcomeFilter = "all" | "allowed" | "denied" | "error";

export interface StudioFilterInput {
  overview: StudioOverview | null;
  tools: StudioTool[];
  sources: StudioKnowledgeSource[];
  auditLogs: StudioAuditEvent[];
  conversations: StudioConversation[];
  envScopeId: string;
  globalQuery: string;
  timeRange: StudioTimeRange;
  toolApprovalFilter: ToolApprovalFilter;
  toolRiskFilter: ToolRiskFilter;
  auditOutcomeFilter: AuditOutcomeFilter;
  nowMs?: number;
}

export interface AuditTimelineBucket {
  key: string;
  label: string;
  allowed: number;
  denied: number;
  error: number;
  total: number;
}

export interface RiskBreakdownItem {
  riskLevel: "R0" | "R1" | "R2" | "R3";
  label: string;
  total: number;
  approved: number;
  pending: number;
}

export interface TopActionItem {
  action: string;
  total: number;
  allowed: number;
  denied: number;
}

const MS_PER_HOUR = 3_600_000;

export function matchesEnvironmentScope(
  itemEnvId: string | null | undefined,
  envScopeId: string,
): boolean {
  if (envScopeId === "all") return true;
  if (!itemEnvId) return false;
  return itemEnvId === envScopeId;
}

export function matchesTimeWindow(
  isoDate: string,
  timeRange: StudioTimeRange,
  nowMs = Date.now(),
): boolean {
  if (timeRange === "all") return true;
  const ts = Date.parse(isoDate);
  if (Number.isNaN(ts)) return false;
  const maxAgeHours = timeRange === "24h" ? 24 : timeRange === "7d" ? 24 * 7 : 24 * 30;
  return nowMs - ts <= maxAgeHours * MS_PER_HOUR;
}

export function filterStudioWorkspaceData(input: StudioFilterInput) {
  const q = input.globalQuery.trim().toLowerCase();
  const nowMs = input.nowMs ?? Date.now();

  const applications = (input.overview?.applications ?? []).filter((app) => {
    const matchesEnv =
      input.envScopeId === "all" ||
      app.environments.some((env) => env.id === input.envScopeId);
    if (!matchesEnv) return false;
    if (!q) return true;
    return (
      app.name.toLowerCase().includes(q) ||
      app.appKey.toLowerCase().includes(q) ||
      app.environments.some(
        (e) => e.name.toLowerCase().includes(q) || e.kind.toLowerCase().includes(q),
      )
    );
  });

  const tools = input.tools.filter((t) => {
    if (!matchesEnvironmentScope(t.environmentId, input.envScopeId)) return false;
    if (input.toolApprovalFilter === "approved" && !t.isApproved) return false;
    if (input.toolApprovalFilter === "pending" && t.isApproved) return false;
    if (input.toolRiskFilter !== "all" && t.riskLevel !== input.toolRiskFilter) return false;
    if (!q) return true;
    return (
      t.name.toLowerCase().includes(q) ||
      t.description.toLowerCase().includes(q) ||
      t.riskLevel.toLowerCase().includes(q) ||
      t.target.toLowerCase().includes(q)
    );
  });

  const sources = input.sources.filter((s) => {
    if (!matchesEnvironmentScope(s.environmentId, input.envScopeId)) return false;
    if (!matchesTimeWindow(s.createdAt, input.timeRange, nowMs)) return false;
    if (!q) return true;
    return (
      s.name.toLowerCase().includes(q) ||
      s.kind.toLowerCase().includes(q) ||
      s.status.toLowerCase().includes(q)
    );
  });

  const auditLogs = input.auditLogs.filter((ev) => {
    if (!matchesEnvironmentScope(ev.environmentId, input.envScopeId)) return false;
    if (!matchesTimeWindow(ev.createdAt, input.timeRange, nowMs)) return false;
    if (input.auditOutcomeFilter !== "all" && ev.outcome !== input.auditOutcomeFilter) {
      return false;
    }
    if (!q) return true;
    return (
      ev.action.toLowerCase().includes(q) ||
      ev.actorId.toLowerCase().includes(q) ||
      ev.actorType.toLowerCase().includes(q) ||
      ev.outcome.toLowerCase().includes(q)
    );
  });

  const conversations = input.conversations.filter((c) => {
    if (!matchesEnvironmentScope(c.environmentId, input.envScopeId)) return false;
    if (!matchesTimeWindow(c.createdAt, input.timeRange, nowMs)) return false;
    if (!q) return true;
    return (
      c.hostUserId.toLowerCase().includes(q) ||
      c.id.toLowerCase().includes(q) ||
      (c.title ?? "").toLowerCase().includes(q)
    );
  });

  return {
    applications,
    tools,
    sources,
    auditLogs,
    conversations,
  };
}

/**
 * Groups audit events into chronological buckets for timeline visualization.
 */
export function buildAuditTimeline(
  auditLogs: StudioAuditEvent[],
  maxBuckets = 7,
): AuditTimelineBucket[] {
  if (auditLogs.length === 0) return [];

  const parsedTimes = auditLogs
    .map((ev) => Date.parse(ev.createdAt))
    .filter((ms) => !Number.isNaN(ms));
  const minMs = parsedTimes.length > 0 ? Math.min(...parsedTimes) : 0;
  const maxMs = parsedTimes.length > 0 ? Math.max(...parsedTimes) : 0;
  const spanHours = (maxMs - minMs) / MS_PER_HOUR;
  const hourly = spanHours <= 36;

  const bucketMap = new Map<string, AuditTimelineBucket>();
  const chronological = [...auditLogs].sort(
    (a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt),
  );

  for (const ev of chronological) {
    const dt = new Date(ev.createdAt);
    if (Number.isNaN(dt.getTime())) continue;
    const key = hourly
      ? `${dt.getFullYear()}-${dt.getMonth() + 1}-${dt.getDate()}-${dt.getHours()}`
      : `${dt.getFullYear()}-${dt.getMonth() + 1}-${dt.getDate()}`;
    const label = hourly
      ? `${String(dt.getHours()).padStart(2, "0")}:00`
      : `${dt.getMonth() + 1}/${dt.getDate()}`;

    const existing = bucketMap.get(key) ?? {
      key,
      label,
      allowed: 0,
      denied: 0,
      error: 0,
      total: 0,
    };
    if (ev.outcome === "allowed") existing.allowed += 1;
    else if (ev.outcome === "denied") existing.denied += 1;
    else existing.error += 1;
    existing.total += 1;
    bucketMap.set(key, existing);
  }

  const buckets = Array.from(bucketMap.values());
  return buckets.slice(-maxBuckets);
}

/**
 * Aggregates tool governance status across R0–R3 risk tiers.
 */
export function buildRiskBreakdown(tools: StudioTool[]): RiskBreakdownItem[] {
  const specs: Array<{ riskLevel: "R0" | "R1" | "R2" | "R3"; label: string }> = [
    { riskLevel: "R0", label: "R0 · Read-Only" },
    { riskLevel: "R1", label: "R1 · Navigation" },
    { riskLevel: "R2", label: "R2 · Guarded Write" },
    { riskLevel: "R3", label: "R3 · Privileged" },
  ];

  return specs.map((spec) => {
    const matching = tools.filter((t) => t.riskLevel === spec.riskLevel);
    return {
      riskLevel: spec.riskLevel,
      label: spec.label,
      total: matching.length,
      approved: matching.filter((t) => t.isApproved).length,
      pending: matching.filter((t) => !t.isApproved).length,
    };
  });
}

/**
 * Computes top audit actions sorted by frequency descending.
 */
export function buildTopActions(
  auditLogs: StudioAuditEvent[],
  maxItems = 5,
): TopActionItem[] {
  const counts = new Map<string, TopActionItem>();
  for (const ev of auditLogs) {
    const entry = counts.get(ev.action) ?? {
      action: ev.action,
      total: 0,
      allowed: 0,
      denied: 0,
    };
    entry.total += 1;
    if (ev.outcome === "allowed") entry.allowed += 1;
    else entry.denied += 1;
    counts.set(ev.action, entry);
  }
  return Array.from(counts.values())
    .sort((a, b) => b.total - a.total)
    .slice(0, maxItems);
}
