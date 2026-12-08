import { z } from "zod";
import { RiskLevelSchema, type StudioRole } from "@zentra/shared-types";

export const StudioEnvironmentSchema = z.object({
  id: z.string(),
  applicationId: z.string(),
  name: z.string(),
  kind: z.string(),
});

export const StudioOverviewSchema = z.object({
  tenantId: z.string(),
  applicationsCount: z.number().int(),
  approvedToolsCount: z.number().int(),
  pendingToolsCount: z.number().int(),
  usage: z.object({
    inputTokens: z.number().int(),
    outputTokens: z.number().int(),
  }),
  applications: z.array(
    z.object({
      id: z.string(),
      appKey: z.string(),
      name: z.string(),
      environments: z.array(StudioEnvironmentSchema).default([]),
    }),
  ),
});
export type StudioOverview = z.infer<typeof StudioOverviewSchema>;

export const StudioToolSchema = z.object({
  id: z.string(),
  environmentId: z.string().nullable().optional(),
  name: z.string(),
  description: z.string(),
  target: z.string(),
  riskLevel: RiskLevelSchema,
  requiresConfirmation: z.boolean(),
  isApproved: z.boolean(),
});
export type StudioTool = z.infer<typeof StudioToolSchema>;

export const StudioKnowledgeSourceSchema = z.object({
  id: z.string(),
  environmentId: z.string().nullable().optional(),
  kind: z.string(),
  name: z.string(),
  status: z.string(),
  createdAt: z.string(),
});
export type StudioKnowledgeSource = z.infer<typeof StudioKnowledgeSourceSchema>;

export const StudioConversationSchema = z.object({
  id: z.string(),
  environmentId: z.string().nullable().optional(),
  hostUserId: z.string(),
  title: z.string().nullable(),
  createdAt: z.string(),
});
export type StudioConversation = z.infer<typeof StudioConversationSchema>;

export const StudioAuditEventSchema = z.object({
  id: z.string(),
  environmentId: z.string().nullable().optional(),
  actorType: z.string(),
  actorId: z.string(),
  action: z.string(),
  outcome: z.string(),
  createdAt: z.string(),
});
export type StudioAuditEvent = z.infer<typeof StudioAuditEventSchema>;

export const DevSessionResponseSchema = z.object({
  token: z.string(),
  tenantId: z.string(),
  role: z.string(),
});

export const StudioPlaygroundResponseSchema = z.object({
  conversationId: z.string().uuid(),
  reply: z.string(),
  citations: z.array(
    z.object({
      kind: z.string(),
      key: z.string(),
      label: z.string(),
      path: z.string().optional(),
    }),
  ),
  navigationActions: z.array(
    z.object({
      routeKey: z.string(),
      path: z.string(),
      label: z.string(),
    }),
  ),
  pendingConfirmations: z.array(
    z.object({
      confirmationId: z.string(),
      toolName: z.string(),
      riskLevel: z.string(),
      args: z.record(z.unknown()),
    }),
  ),
  structuredResults: z
    .array(
      z.object({
        title: z.string(),
        rows: z.array(z.record(z.unknown())),
      }),
    )
    .default([]),
  reasoningSteps: z
    .array(
      z.object({
        label: z.string(),
        status: z.enum(["allowed", "denied", "info"]),
      }),
    )
    .default([]),
});

export type StudioPlaygroundResponse = z.infer<typeof StudioPlaygroundResponseSchema>;

export class StudioApiClient {
  private readonly baseUrl: string;
  private readonly fetchImpl: typeof fetch;

  constructor(
    private readonly config: { baseUrl: string; bearerToken: string; fetchImpl?: typeof fetch },
  ) {
    this.baseUrl = config.baseUrl.replace(/\/$/, "");
    this.fetchImpl = config.fetchImpl ?? ((input, init) => globalThis.fetch(input, init));
  }

  static async createDevSession(
    baseUrl: string,
    role: StudioRole = "admin",
    fetchImpl: typeof fetch = (input, init) => globalThis.fetch(input, init),
  ): Promise<z.infer<typeof DevSessionResponseSchema>> {
    const cleanBase = baseUrl.replace(/\/$/, "");
    const res = await fetchImpl(`${cleanBase}/v1/studio/dev-session`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ role }),
    });
    if (!res.ok) {
      throw new Error(`Dev sign-in failed (${res.status})`);
    }
    return DevSessionResponseSchema.parse(await res.json());
  }

  private async request<T>(
    path: string,
    schema: z.ZodType<T, z.ZodTypeDef, unknown>,
    init?: RequestInit,
  ): Promise<T> {
    const res = await this.fetchImpl(`${this.baseUrl}${path}`, {
      ...init,
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${this.config.bearerToken}`,
        ...(init?.headers ?? {}),
      },
    });
    if (!res.ok) {
      let detail = "";
      try {
        const errBody = (await res.json()) as { message?: string };
        if (errBody.message) {
          detail = `: ${errBody.message}`;
        }
      } catch {
        // ignore JSON parse error
      }
      throw new Error(`Studio API error (${res.status}) on ${path}${detail}`);
    }
    return schema.parse(await res.json());
  }

  getOverview(): Promise<StudioOverview> {
    return this.request("/v1/studio/overview", StudioOverviewSchema);
  }

  listTools(): Promise<StudioTool[]> {
    return this.request("/v1/studio/tools", z.array(StudioToolSchema));
  }

  approveTool(toolId: string): Promise<{ id: string; name: string; isApproved: boolean }> {
    return this.request(
      `/v1/studio/tools/${encodeURIComponent(toolId)}/approve`,
      z.object({ id: z.string(), name: z.string(), isApproved: z.boolean() }),
      { method: "POST" },
    );
  }

  revokeTool(toolId: string): Promise<{ id: string; name: string; isApproved: boolean }> {
    return this.request(
      `/v1/studio/tools/${encodeURIComponent(toolId)}/revoke`,
      z.object({ id: z.string(), name: z.string(), isApproved: z.boolean() }),
      { method: "POST" },
    );
  }

  simulatePlayground(input: {
    environmentId: string;
    hostUserId: string;
    roles: string[];
    permissions: string[];
    message: string;
    routePath?: string;
  }): Promise<StudioPlaygroundResponse> {
    return this.request("/v1/studio/playground/simulate", StudioPlaygroundResponseSchema, {
      method: "POST",
      body: JSON.stringify(input),
    });
  }

  listKnowledgeSources(): Promise<StudioKnowledgeSource[]> {
    return this.request("/v1/studio/knowledge-sources", z.array(StudioKnowledgeSourceSchema));
  }

  listConversations(limit = 50): Promise<StudioConversation[]> {
    return this.request(`/v1/studio/conversations?limit=${limit}`, z.array(StudioConversationSchema));
  }

  listAuditLogs(limit = 50): Promise<StudioAuditEvent[]> {
    return this.request(`/v1/studio/audit-logs?limit=${limit}`, z.array(StudioAuditEventSchema));
  }

  addAllowedDomain(environmentId: string, origin: string) {
    return this.request(
      "/v1/studio/domains",
      z.object({ id: z.string(), origin: z.string() }),
      { method: "POST", body: JSON.stringify({ environmentId, origin }) },
    );
  }

  ingestMarkdown(input: {
    tenantId: string;
    environmentId: string;
    sourceName: string;
    title: string;
    content: string;
    requiredPermissions: string[];
  }) {
    return this.request(
      "/v1/knowledge/ingest",
      z.object({ documentId: z.string(), chunkCount: z.number().int() }),
      {
        method: "POST",
        body: JSON.stringify({ ...input, kind: "markdown" }),
      },
    );
  }

  importOpenApi(input: {
    tenantId: string;
    environmentId: string;
    sourceName: string;
    spec: unknown;
  }) {
    return this.request(
      "/v1/knowledge/openapi-import",
      z.object({
        documentId: z.string(),
        chunkCount: z.number().int(),
        discoveredTools: z.array(z.object({ name: z.string(), isApproved: z.boolean() })),
      }),
      {
        method: "POST",
        body: JSON.stringify(input),
      },
    );
  }

  registerApplication(input: {
    appKey: string;
    name: string;
    description?: string;
    environmentName?: string;
    environmentKind?: string;
    connectorBaseUrl?: string;
  }) {
    return this.request(
      "/v1/studio/applications",
      z.object({
        applicationId: z.string(),
        environmentId: z.string(),
        appKey: z.string(),
        publicKey: z.string(),
      }),
      {
        method: "POST",
        body: JSON.stringify(input),
      },
    );
  }
}
