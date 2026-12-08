import { describe, expect, it } from "vitest";
import {
  buildAuditTimeline,
  buildRiskBreakdown,
  buildTopActions,
  filterStudioWorkspaceData,
} from "./studio-analytics";
import type { StudioOverview, StudioTool, StudioAuditEvent } from "./studio-client";

const sampleOverview: StudioOverview = {
  tenantId: "tenant-1",
  applicationsCount: 2,
  approvedToolsCount: 2,
  pendingToolsCount: 1,
  usage: { inputTokens: 1200, outputTokens: 450 },
  applications: [
    {
      id: "app-crm",
      appKey: "acme-crm",
      name: "Acme CRM",
      environments: [{ id: "env-crm", applicationId: "app-crm", name: "Local", kind: "local" }],
    },
    {
      id: "app-hrms",
      appKey: "acme-hrms",
      name: "Acme HRMS",
      environments: [{ id: "env-hrms", applicationId: "app-hrms", name: "Local", kind: "local" }],
    },
  ],
};

const sampleTools: StudioTool[] = [
  {
    id: "t1",
    environmentId: "env-crm",
    name: "customer.search",
    description: "Find CRM accounts",
    target: "server",
    riskLevel: "R0",
    requiresConfirmation: false,
    isApproved: true,
  },
  {
    id: "t2",
    environmentId: "env-crm",
    name: "invoice.mark_paid",
    description: "Mark invoice paid",
    target: "server",
    riskLevel: "R2",
    requiresConfirmation: true,
    isApproved: false,
  },
  {
    id: "t3",
    environmentId: "env-hrms",
    name: "leave.approve",
    description: "Approve employee leave",
    target: "server",
    riskLevel: "R2",
    requiresConfirmation: true,
    isApproved: true,
  },
];

const nowMs = Date.parse("2026-12-08T12:00:00Z");
const sampleAudit: StudioAuditEvent[] = [
  {
    id: "a1",
    environmentId: "env-crm",
    actorType: "host_user",
    actorId: "crm-rep-1",
    action: "chat.turn",
    outcome: "allowed",
    createdAt: "2026-12-08T11:00:00Z",
  },
  {
    id: "a2",
    environmentId: "env-crm",
    actorType: "host_user",
    actorId: "crm-rep-1",
    action: "tool.execute",
    outcome: "denied",
    createdAt: "2026-12-08T10:00:00Z",
  },
  {
    id: "a3",
    environmentId: "env-hrms",
    actorType: "studio_member",
    actorId: "admin-1",
    action: "studio.tool.approve",
    outcome: "allowed",
    createdAt: "2026-11-20T09:00:00Z",
  },
];

describe("studio analytics and global filtering", () => {
  it("filters apps, tools, audit logs, and time windows consistently", () => {
    const crmOnly = filterStudioWorkspaceData({
      overview: sampleOverview,
      tools: sampleTools,
      sources: [],
      auditLogs: sampleAudit,
      conversations: [],
      envScopeId: "env-crm",
      globalQuery: "",
      timeRange: "24h",
      toolApprovalFilter: "all",
      toolRiskFilter: "all",
      auditOutcomeFilter: "all",
      nowMs,
    });

    expect(crmOnly.applications.map((a) => a.appKey)).toEqual(["acme-crm"]);
    expect(crmOnly.tools.map((t) => t.name)).toEqual(["customer.search", "invoice.mark_paid"]);
    expect(crmOnly.auditLogs.map((e) => e.id)).toEqual(["a1", "a2"]);
  });

  it("filters by risk tier and audit outcome", () => {
    const r2Only = filterStudioWorkspaceData({
      overview: sampleOverview,
      tools: sampleTools,
      sources: [],
      auditLogs: sampleAudit,
      conversations: [],
      envScopeId: "all",
      globalQuery: "",
      timeRange: "all",
      toolApprovalFilter: "all",
      toolRiskFilter: "R2",
      auditOutcomeFilter: "denied",
      nowMs,
    });

    expect(r2Only.tools.map((t) => t.name)).toEqual(["invoice.mark_paid", "leave.approve"]);
    expect(r2Only.auditLogs.map((e) => e.id)).toEqual(["a2"]);
  });

  it("builds timeline buckets, risk breakdown, and top actions", () => {
    const buckets = buildAuditTimeline(sampleAudit);
    expect(buckets.length).toBeGreaterThanOrEqual(2);

    const risks = buildRiskBreakdown(sampleTools);
    const r2 = risks.find((r) => r.riskLevel === "R2");
    expect(r2).toMatchObject({ total: 2, approved: 1, pending: 1 });

    const top = buildTopActions(sampleAudit);
    expect(top.length).toBe(3);
  });
});
