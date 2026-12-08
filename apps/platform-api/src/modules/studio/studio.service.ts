import { createHash, randomBytes } from "node:crypto";
import {
  BadRequestException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
  Optional,
} from "@nestjs/common";
import { and, desc, eq, sql } from "drizzle-orm";
import { z } from "zod";
import { assertSafeConnectorUrl } from "@zentra/connector-contract";
import { EnvironmentKindSchema, type StudioRole } from "@zentra/shared-types";
import { DATABASE_TOKEN } from "../../db/database.module.js";
import { type ZentraDatabase } from "../../db/client.js";
import {
  applicationDomains,
  applicationEnvironments,
  applications,
  auditEvents,
  connectors,
  conversations,
  knowledgeSources,
  sdkCredentials,
  tools,
  usageEvents,
} from "../../db/schema.js";
import { AuditService } from "../audit/audit.service.js";
import { type VerifiedStudioMember } from "../auth/token.util.js";
import { ChatService } from "../chat/chat.service.js";

export const AddDomainSchema = z
  .object({
    environmentId: z.string().uuid(),
    origin: z
      .string()
      .url()
      .max(300)
      .refine((val) => {
        try {
          const parsed = new URL(val);
          return (
            (parsed.protocol === "https:" || parsed.protocol === "http:") &&
            !parsed.username &&
            !parsed.password
          );
        } catch {
          return false;
        }
      }, "Origin must be a clean http(s) URL without credentials"),
  })
  .strict();

export const RegisterStudioAppSchema = z
  .object({
    appKey: z.string().regex(/^[a-z0-9][a-z0-9._-]{1,63}$/),
    name: z.string().min(2).max(120),
    description: z.string().max(1000).default(""),
    environmentName: z.string().min(1).max(64).default("development"),
    environmentKind: EnvironmentKindSchema.default("development"),
    connectorBaseUrl: z.string().url().max(300).optional(),
  })
  .strict();

export const SimulatePlaygroundSchema = z
  .object({
    environmentId: z.string().uuid(),
    hostUserId: z.string().min(1).max(120).default("studio-preview-user"),
    roles: z.array(z.string().min(1)).default(["sales_rep"]),
    permissions: z.array(z.string().min(1)).default(["customer.read", "invoice.read"]),
    message: z.string().min(1).max(2000),
    routePath: z.string().max(300).optional(),
  })
  .strict();

const ADMIN_WRITE_ROLES = new Set<StudioRole>(["owner", "admin", "developer"]);
const AUDIT_READ_ROLES = new Set<StudioRole>(["owner", "admin", "auditor", "support", "analyst"]);

@Injectable()
export class StudioService {
  constructor(
    @Inject(DATABASE_TOKEN) private readonly db: ZentraDatabase,
    private readonly audit: AuditService,
    @Optional() private readonly chatService?: ChatService,
  ) {}

  async getOverview(member: VerifiedStudioMember) {
    const apps = await this.db
      .select({ id: applications.id, appKey: applications.appKey, name: applications.name })
      .from(applications)
      .where(eq(applications.tenantId, member.tenantId));

    const envs = await this.db
      .select({
        id: applicationEnvironments.id,
        applicationId: applicationEnvironments.applicationId,
        name: applicationEnvironments.name,
        kind: applicationEnvironments.kind,
      })
      .from(applicationEnvironments)
      .where(eq(applicationEnvironments.tenantId, member.tenantId));

    const toolRows = await this.db
      .select({ id: tools.id, isApproved: tools.isApproved })
      .from(tools)
      .where(eq(tools.tenantId, member.tenantId));

    const [usageAgg] = await this.db
      .select({
        inputTokens: sql<number>`coalesce(sum(${usageEvents.inputTokens}), 0)::int`,
        outputTokens: sql<number>`coalesce(sum(${usageEvents.outputTokens}), 0)::int`,
      })
      .from(usageEvents)
      .where(eq(usageEvents.tenantId, member.tenantId));

    return {
      tenantId: member.tenantId,
      applicationsCount: apps.length,
      approvedToolsCount: toolRows.filter((t) => t.isApproved).length,
      pendingToolsCount: toolRows.filter((t) => !t.isApproved).length,
      usage: {
        inputTokens: usageAgg?.inputTokens ?? 0,
        outputTokens: usageAgg?.outputTokens ?? 0,
      },
      applications: apps.map((app) => ({
        ...app,
        environments: envs.filter((e) => e.applicationId === app.id),
      })),
    };
  }

  async listTools(member: VerifiedStudioMember) {
    return this.db
      .select({
        id: tools.id,
        environmentId: tools.environmentId,
        name: tools.name,
        description: tools.description,
        target: tools.target,
        riskLevel: tools.riskLevel,
        requiresConfirmation: tools.requiresConfirmation,
        isApproved: tools.isApproved,
        createdAt: tools.createdAt,
      })
      .from(tools)
      .where(eq(tools.tenantId, member.tenantId))
      .orderBy(desc(tools.createdAt));
  }

  private async setToolApproval(
    member: VerifiedStudioMember,
    toolId: string,
    isApproved: boolean,
  ) {
    const action = isApproved ? "studio.tool.approve" : "studio.tool.revoke";
    if (!ADMIN_WRITE_ROLES.has(member.role)) {
      await this.audit.record({
        tenantId: member.tenantId,
        actorType: "studio_member",
        actorId: member.studioMemberId,
        action,
        targetType: "tool",
        targetId: toolId,
        outcome: "denied",
        metadata: { role: member.role },
      });
      throw new ForbiddenException("Studio role is not permitted to modify tool approval");
    }

    const [updated] = await this.db
      .update(tools)
      .set({ isApproved })
      .where(and(eq(tools.id, toolId), eq(tools.tenantId, member.tenantId)))
      .returning({ id: tools.id, name: tools.name, isApproved: tools.isApproved });

    if (!updated) {
      throw new NotFoundException("Tool not found for tenant");
    }

    await this.audit.record({
      tenantId: member.tenantId,
      actorType: "studio_member",
      actorId: member.studioMemberId,
      action,
      targetType: "tool",
      targetId: updated.id,
      outcome: "allowed",
      metadata: { toolName: updated.name, isApproved },
    });

    return updated;
  }

  async approveTool(member: VerifiedStudioMember, toolId: string) {
    return this.setToolApproval(member, toolId, true);
  }

  async revokeTool(member: VerifiedStudioMember, toolId: string) {
    return this.setToolApproval(member, toolId, false);
  }

  async listKnowledgeSources(member: VerifiedStudioMember) {
    return this.db
      .select({
        id: knowledgeSources.id,
        environmentId: knowledgeSources.environmentId,
        kind: knowledgeSources.kind,
        name: knowledgeSources.name,
        status: knowledgeSources.status,
        createdAt: knowledgeSources.createdAt,
      })
      .from(knowledgeSources)
      .where(eq(knowledgeSources.tenantId, member.tenantId))
      .orderBy(desc(knowledgeSources.createdAt));
  }

  async listAuditLogs(member: VerifiedStudioMember, limit = 50) {
    if (!AUDIT_READ_ROLES.has(member.role)) {
      throw new ForbiddenException("Studio role is not permitted to read audit logs");
    }

    return this.db
      .select()
      .from(auditEvents)
      .where(eq(auditEvents.tenantId, member.tenantId))
      .orderBy(desc(auditEvents.createdAt))
      .limit(Math.min(limit, 200));
  }

  async listConversations(member: VerifiedStudioMember, limit = 50) {
    return this.db
      .select({
        id: conversations.id,
        environmentId: conversations.environmentId,
        hostUserId: conversations.hostUserId,
        title: conversations.title,
        createdAt: conversations.createdAt,
      })
      .from(conversations)
      .where(eq(conversations.tenantId, member.tenantId))
      .orderBy(desc(conversations.createdAt))
      .limit(Math.min(limit, 200));
  }

  async addAllowedDomain(
    member: VerifiedStudioMember,
    input: z.infer<typeof AddDomainSchema>,
  ) {
    if (!ADMIN_WRITE_ROLES.has(member.role)) {
      throw new ForbiddenException("Studio role is not permitted to configure domains");
    }

    const [env] = await this.db
      .select({ id: applicationEnvironments.id })
      .from(applicationEnvironments)
      .where(
        and(
          eq(applicationEnvironments.id, input.environmentId),
          eq(applicationEnvironments.tenantId, member.tenantId),
        ),
      )
      .limit(1);

    if (!env) {
      throw new NotFoundException("Environment not found for tenant");
    }

    const parsedOriginUrl = new URL(input.origin);
    if (
      (parsedOriginUrl.protocol !== "https:" && parsedOriginUrl.protocol !== "http:") ||
      parsedOriginUrl.origin === "null"
    ) {
      throw new BadRequestException("Allowed domain origin must use http or https");
    }
    const normalizedOrigin = parsedOriginUrl.origin;
    const [created] = await this.db
      .insert(applicationDomains)
      .values({
        tenantId: member.tenantId,
        environmentId: env.id,
        origin: normalizedOrigin,
      })
      .returning();

    await this.audit.record({
      tenantId: member.tenantId,
      environmentId: env.id,
      actorType: "studio_member",
      actorId: member.studioMemberId,
      action: "studio.domain.add",
      targetType: "application_domain",
      targetId: created?.id,
      outcome: "allowed",
      metadata: { origin: normalizedOrigin },
    });

    return created;
  }

  async registerApplication(
    member: VerifiedStudioMember,
    input: z.infer<typeof RegisterStudioAppSchema>,
  ) {
    if (!ADMIN_WRITE_ROLES.has(member.role)) {
      throw new ForbiddenException("Studio role is not permitted to register applications");
    }

    if (input.connectorBaseUrl) {
      try {
        assertSafeConnectorUrl(input.connectorBaseUrl, process.env.NODE_ENV !== "production");
      } catch (err) {
        throw new BadRequestException(
          err instanceof Error ? err.message : "Unsafe connector base URL",
        );
      }
    }

    const [app] = await this.db
      .insert(applications)
      .values({
        tenantId: member.tenantId,
        appKey: input.appKey,
        name: input.name,
        description: input.description,
      })
      .returning();

    if (!app) {
      throw new Error("Failed to create application");
    }

    const [env] = await this.db
      .insert(applicationEnvironments)
      .values({
        tenantId: member.tenantId,
        applicationId: app.id,
        name: input.environmentName,
        kind: input.environmentKind,
      })
      .returning();

    if (!env) {
      throw new Error("Failed to create application environment");
    }

    const publicKey = `pk_${input.environmentKind}_${randomBytes(12).toString("hex")}`;
    const secretHash = createHash("sha256").update(randomBytes(24).toString("hex")).digest("hex");
    await this.db.insert(sdkCredentials).values({
      tenantId: member.tenantId,
      environmentId: env.id,
      publicKey,
      secretHash,
    });

    if (input.connectorBaseUrl) {
      await this.db.insert(connectors).values({
        tenantId: member.tenantId,
        environmentId: env.id,
        name: `${input.appKey}-connector`,
        kind: "host_sdk",
        baseUrl: input.connectorBaseUrl,
      });
    }

    await this.audit.record({
      tenantId: member.tenantId,
      environmentId: env.id,
      actorType: "studio_member",
      actorId: member.studioMemberId,
      action: "studio.application.register",
      targetType: "application",
      targetId: app.id,
      outcome: "allowed",
      metadata: { appKey: app.appKey, environment: env.name },
    });

    return {
      applicationId: app.id,
      environmentId: env.id,
      appKey: app.appKey,
      publicKey,
    };
  }

  async simulatePlayground(
    member: VerifiedStudioMember,
    input: z.infer<typeof SimulatePlaygroundSchema>,
  ) {
    if (!ADMIN_WRITE_ROLES.has(member.role)) {
      await this.audit.record({
        tenantId: member.tenantId,
        actorType: "studio_member",
        actorId: member.studioMemberId,
        action: "studio.playground.simulate",
        targetType: "environment",
        targetId: input.environmentId,
        outcome: "denied",
        metadata: { role: member.role },
      });
      throw new ForbiddenException("Studio role is not permitted to run playground simulations");
    }

    if (!this.chatService) {
      throw new BadRequestException("Chat service is not available");
    }

    const [env] = await this.db
      .select({
        id: applicationEnvironments.id,
        applicationId: applicationEnvironments.applicationId,
      })
      .from(applicationEnvironments)
      .where(
        and(
          eq(applicationEnvironments.id, input.environmentId),
          eq(applicationEnvironments.tenantId, member.tenantId),
        ),
      )
      .limit(1);

    if (!env) {
      throw new NotFoundException("Environment not found for tenant");
    }

    const response = await this.chatService.chat(
      {
        tenantId: member.tenantId,
        applicationId: env.applicationId,
        environmentId: env.id,
        hostUserId: input.hostUserId,
        roles: input.roles,
        permissions: input.permissions,
        locale: "en",
      },
      {
        message: input.message,
        pageContext: input.routePath ? { routePath: input.routePath } : undefined,
      },
    );

    await this.audit.record({
      tenantId: member.tenantId,
      environmentId: env.id,
      actorType: "studio_member",
      actorId: member.studioMemberId,
      action: "studio.playground.simulate",
      targetType: "conversation",
      targetId: response.conversationId,
      outcome: "allowed",
      metadata: {
        simulatedUser: input.hostUserId,
        roles: input.roles,
        permissionsCount: input.permissions.length,
      },
    });

    return response;
  }
}
