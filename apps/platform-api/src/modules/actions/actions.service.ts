import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { and, desc, eq } from "drizzle-orm";
import { z } from "zod";
import { type HostConnectorClient } from "@zentra/connector-contract";
import {
  computeCanonicalArgsHash,
  evaluateToolPolicy,
  redactSensitiveFields,
} from "@zentra/policy-engine";
import { type RiskLevel, type VerifiedHostContext } from "@zentra/shared-types";
import { validateToolArguments } from "@zentra/tool-registry";
import { DATABASE_TOKEN } from "../../db/database.module.js";
import { type ZentraDatabase } from "../../db/client.js";
import {
  actionConfirmations,
  connectors,
  toolInvocations,
  toolPermissions,
  tools,
  toolVersions,
} from "../../db/schema.js";
import { AuditService } from "../audit/audit.service.js";

export const HOST_CONNECTOR_TOKEN = Symbol("ZENTRA_HOST_CONNECTOR");

export const ExecuteActionRequestSchema = z
  .object({
    conversationId: z.string().uuid(),
    toolName: z.string().min(1).max(64),
    args: z.record(z.unknown()).default({}),
    idempotencyKey: z.string().min(4).max(128).optional(),
  })
  .strict();

export type ExecuteActionRequest = z.infer<typeof ExecuteActionRequestSchema>;

export const ConfirmActionRequestSchema = z
  .object({
    confirmationId: z.string().uuid(),
    decision: z.enum(["confirm", "reject"]),
  })
  .strict();

export type ConfirmActionRequest = z.infer<typeof ConfirmActionRequestSchema>;

interface LoadedTool {
  id: string;
  name: string;
  version: string;
  riskLevel: RiskLevel;
  requiresConfirmation: boolean;
  isApproved: boolean;
  requiredPermissions: string[];
  inputSchema: Record<string, unknown>;
  timeoutMs: number;
  connectorBaseUrl: string;
}

@Injectable()
export class ActionsService {
  constructor(
    @Inject(DATABASE_TOKEN) private readonly db: ZentraDatabase,
    @Inject(HOST_CONNECTOR_TOKEN) private readonly connector: HostConnectorClient,
    private readonly audit: AuditService,
  ) {}

  async proposeOrExecute(
    context: VerifiedHostContext,
    input: ExecuteActionRequest,
  ): Promise<
    | { status: "executed"; invocationId: string; data: unknown }
    | { status: "idempotent_replay"; invocationId: string }
    | {
        status: "confirmation_required";
        confirmationId: string;
        preview: { toolName: string; riskLevel: RiskLevel; args: Record<string, unknown> };
      }
  > {
    if (input.idempotencyKey) {
      const [existing] = await this.db
        .select({ id: toolInvocations.id, outcome: toolInvocations.outcome })
        .from(toolInvocations)
        .where(
          and(
            eq(toolInvocations.tenantId, context.tenantId),
            eq(toolInvocations.idempotencyKey, input.idempotencyKey),
          ),
        )
        .limit(1);

      if (existing) {
        if (existing.outcome === "succeeded") {
          return { status: "idempotent_replay", invocationId: existing.id };
        }
        throw new ConflictException("Duplicate idempotency key is already in progress or failed");
      }
    }

    const tool = await this.loadToolForEnvironment(context, input.toolName);
    if (!tool) {
      await this.audit.record({
        tenantId: context.tenantId,
        environmentId: context.environmentId,
        actorType: "host_user",
        actorId: context.hostUserId,
        action: `tool.${input.toolName}`,
        outcome: "denied",
        metadata: { reason: "unregistered_tool" },
      });
      throw new ForbiddenException(`Tool '${input.toolName}' is not registered`);
    }

    const argCheck = validateToolArguments(tool.inputSchema, input.args);
    if (!argCheck.valid) {
      await this.audit.record({
        tenantId: context.tenantId,
        environmentId: context.environmentId,
        actorType: "host_user",
        actorId: context.hostUserId,
        action: `tool.${tool.name}`,
        outcome: "denied",
        metadata: { reason: "schema_validation_failed", errors: argCheck.errors },
      });
      throw new BadRequestException({ message: "Invalid tool arguments", errors: argCheck.errors });
    }

    const policy = evaluateToolPolicy(tool, context);
    if (policy.effect === "deny") {
      await this.db.insert(toolInvocations).values({
        tenantId: context.tenantId,
        conversationId: input.conversationId,
        toolName: tool.name,
        hostUserId: context.hostUserId,
        idempotencyKey: input.idempotencyKey ?? null,
        args: input.args,
        outcome: "denied",
      });
      await this.audit.record({
        tenantId: context.tenantId,
        environmentId: context.environmentId,
        actorType: "host_user",
        actorId: context.hostUserId,
        action: `tool.${tool.name}`,
        outcome: "denied",
        metadata: { reason: policy.reason },
      });
      throw new ForbiddenException(policy.reason);
    }

    if (policy.requiresConfirmation) {
      const argsHash = computeCanonicalArgsHash(input.args);
      const [invocation] = await this.db
        .insert(toolInvocations)
        .values({
          tenantId: context.tenantId,
          conversationId: input.conversationId,
          toolName: tool.name,
          hostUserId: context.hostUserId,
          idempotencyKey: input.idempotencyKey ?? null,
          args: input.args,
          outcome: "pending_confirmation",
        })
        .returning({ id: toolInvocations.id });

      if (!invocation) {
        throw new Error("Failed to record pending invocation");
      }

      const [confirmation] = await this.db
        .insert(actionConfirmations)
        .values({
          tenantId: context.tenantId,
          invocationId: invocation.id,
          hostUserId: context.hostUserId,
          previewPayload: {
            toolName: tool.name,
            riskLevel: tool.riskLevel,
            args: input.args,
            argsHash,
          },
          status: "pending",
          expiresAt: new Date(Date.now() + 5 * 60 * 1000),
        })
        .returning({ id: actionConfirmations.id });

      if (!confirmation) {
        throw new Error("Failed to create confirmation record");
      }

      await this.audit.record({
        tenantId: context.tenantId,
        environmentId: context.environmentId,
        actorType: "host_user",
        actorId: context.hostUserId,
        action: `action.prepare.${tool.name}`,
        targetType: "action_confirmation",
        targetId: confirmation.id,
        outcome: "allowed",
        metadata: { riskLevel: tool.riskLevel },
      });

      return {
        status: "confirmation_required",
        confirmationId: confirmation.id,
        preview: { toolName: tool.name, riskLevel: tool.riskLevel, args: input.args },
      };
    }

    return this.executeNow(context, tool, input.conversationId, input.args, input.idempotencyKey);
  }

  async confirmAndExecute(
    context: VerifiedHostContext,
    input: ConfirmActionRequest,
  ): Promise<{ status: "executed" | "rejected"; data?: unknown }> {
    const rows = await this.db
      .select({
        confirmationId: actionConfirmations.id,
        invocationId: actionConfirmations.invocationId,
        status: actionConfirmations.status,
        expiresAt: actionConfirmations.expiresAt,
        previewPayload: actionConfirmations.previewPayload,
        conversationId: toolInvocations.conversationId,
        toolName: toolInvocations.toolName,
      })
      .from(actionConfirmations)
      .innerJoin(toolInvocations, eq(actionConfirmations.invocationId, toolInvocations.id))
      .where(
        and(
          eq(actionConfirmations.id, input.confirmationId),
          eq(actionConfirmations.tenantId, context.tenantId),
          eq(actionConfirmations.hostUserId, context.hostUserId),
        ),
      )
      .limit(1);

    const record = rows[0];
    if (!record) {
      throw new NotFoundException("Confirmation not found");
    }

    if (record.status !== "pending") {
      throw new ConflictException(`Confirmation already ${record.status}`);
    }

    if (record.expiresAt.getTime() <= Date.now()) {
      await this.db
        .update(actionConfirmations)
        .set({ status: "expired", decidedAt: new Date() })
        .where(eq(actionConfirmations.id, record.confirmationId));
      throw new ConflictException("Confirmation has expired");
    }

    if (input.decision === "reject") {
      await this.db
        .update(actionConfirmations)
        .set({ status: "rejected", decidedAt: new Date() })
        .where(eq(actionConfirmations.id, record.confirmationId));
      await this.audit.record({
        tenantId: context.tenantId,
        environmentId: context.environmentId,
        actorType: "host_user",
        actorId: context.hostUserId,
        action: `action.reject.${record.toolName}`,
        targetType: "action_confirmation",
        targetId: record.confirmationId,
        outcome: "denied",
        metadata: {},
      });
      return { status: "rejected" };
    }

    // Re-check authorization immediately before write execution
    const tool = await this.loadToolForEnvironment(context, record.toolName);
    if (!tool) {
      throw new ForbiddenException("Tool is no longer available");
    }

    const policy = evaluateToolPolicy(tool, context);
    if (policy.effect === "deny") {
      await this.audit.record({
        tenantId: context.tenantId,
        environmentId: context.environmentId,
        actorType: "host_user",
        actorId: context.hostUserId,
        action: `action.confirm.${tool.name}`,
        targetType: "action_confirmation",
        targetId: record.confirmationId,
        outcome: "denied",
        metadata: { reason: policy.reason },
      });
      throw new ForbiddenException(policy.reason);
    }

    const preview = record.previewPayload as {
      args: Record<string, unknown>;
      argsHash: string;
    };
    if (computeCanonicalArgsHash(preview.args) !== preview.argsHash) {
      throw new ForbiddenException("Confirmation payload integrity check failed");
    }

    const start = Date.now();
    const res = await this.connector.execute(
      tool.connectorBaseUrl,
      {
        tenantId: context.tenantId,
        environmentId: context.environmentId,
        toolName: tool.name,
        toolVersion: tool.version,
        args: preview.args,
        idempotencyKey: `confirm:${record.confirmationId}`,
        verifiedUser: {
          hostUserId: context.hostUserId,
          roles: context.roles,
          permissions: context.permissions,
        },
      },
      { timeoutMs: tool.timeoutMs },
    );

    const latencyMs = Date.now() - start;
    if (!res.ok) {
      await this.db
        .update(toolInvocations)
        .set({ outcome: "failed", latencyMs })
        .where(eq(toolInvocations.id, record.invocationId));
      throw new BadRequestException(res.error?.message ?? "Host execution failed");
    }

    await this.db
      .update(actionConfirmations)
      .set({ status: "executed", decidedAt: new Date() })
      .where(eq(actionConfirmations.id, record.confirmationId));
    await this.db
      .update(toolInvocations)
      .set({ outcome: "succeeded", latencyMs })
      .where(eq(toolInvocations.id, record.invocationId));

    const redacted = redactSensitiveFields(res.data);
    await this.audit.record({
      tenantId: context.tenantId,
      environmentId: context.environmentId,
      actorType: "host_user",
      actorId: context.hostUserId,
      action: `tool.${tool.name}`,
      targetType: "action_confirmation",
      targetId: record.confirmationId,
      outcome: "allowed",
      metadata: { latencyMs },
    });

    return { status: "executed", data: redacted };
  }

  private async executeNow(
    context: VerifiedHostContext,
    tool: LoadedTool,
    conversationId: string,
    args: Record<string, unknown>,
    idempotencyKey?: string,
  ): Promise<{ status: "executed"; invocationId: string; data: unknown }> {
    const start = Date.now();
    const res = await this.connector.execute(
      tool.connectorBaseUrl,
      {
        tenantId: context.tenantId,
        environmentId: context.environmentId,
        toolName: tool.name,
        toolVersion: tool.version,
        args,
        ...(idempotencyKey ? { idempotencyKey } : {}),
        verifiedUser: {
          hostUserId: context.hostUserId,
          roles: context.roles,
          permissions: context.permissions,
        },
      },
      { timeoutMs: tool.timeoutMs },
    );
    const latencyMs = Date.now() - start;

    const [invocation] = await this.db
      .insert(toolInvocations)
      .values({
        tenantId: context.tenantId,
        conversationId,
        toolName: tool.name,
        hostUserId: context.hostUserId,
        idempotencyKey: idempotencyKey ?? null,
        args,
        outcome: res.ok ? "succeeded" : "failed",
        latencyMs,
      })
      .returning({ id: toolInvocations.id });

    await this.audit.record({
      tenantId: context.tenantId,
      environmentId: context.environmentId,
      actorType: "host_user",
      actorId: context.hostUserId,
      action: `tool.${tool.name}`,
      targetType: "tool_invocation",
      targetId: invocation?.id,
      outcome: res.ok ? "allowed" : "error",
      metadata: { latencyMs },
    });

    if (!res.ok) {
      throw new BadRequestException(res.error?.message ?? "Host execution failed");
    }

    return {
      status: "executed",
      invocationId: invocation?.id ?? "",
      data: redactSensitiveFields(res.data),
    };
  }

  private async loadToolForEnvironment(
    context: VerifiedHostContext,
    toolName: string,
  ): Promise<LoadedTool | null> {
    const toolRows = await this.db
      .select({
        id: tools.id,
        name: tools.name,
        riskLevel: tools.riskLevel,
        requiresConfirmation: tools.requiresConfirmation,
        isApproved: tools.isApproved,
        connectorId: tools.connectorId,
      })
      .from(tools)
      .where(
        and(
          eq(tools.tenantId, context.tenantId),
          eq(tools.environmentId, context.environmentId),
          eq(tools.name, toolName),
        ),
      )
      .limit(1);

    const toolRow = toolRows[0];
    if (!toolRow || !toolRow.connectorId) {
      return null;
    }

    const [connectorRow] = await this.db
      .select({ baseUrl: connectors.baseUrl })
      .from(connectors)
      .where(and(eq(connectors.id, toolRow.connectorId), eq(connectors.tenantId, context.tenantId)))
      .limit(1);

    if (!connectorRow?.baseUrl) {
      return null;
    }

    const [verRow] = await this.db
      .select()
      .from(toolVersions)
      .where(and(eq(toolVersions.toolId, toolRow.id), eq(toolVersions.tenantId, context.tenantId)))
      .orderBy(desc(toolVersions.createdAt))
      .limit(1);

    const permRows = await this.db
      .select({ permissionKey: toolPermissions.permissionKey })
      .from(toolPermissions)
      .where(
        and(eq(toolPermissions.toolId, toolRow.id), eq(toolPermissions.tenantId, context.tenantId)),
      );

    return {
      id: toolRow.id,
      name: toolRow.name,
      version: verRow?.version ?? "1.0.0",
      riskLevel: toolRow.riskLevel,
      requiresConfirmation: toolRow.requiresConfirmation,
      isApproved: toolRow.isApproved,
      requiredPermissions: permRows.map((p) => p.permissionKey),
      inputSchema: (verRow?.inputSchema as Record<string, unknown> | undefined) ?? {
        type: "object",
      },
      timeoutMs: verRow?.timeoutMs ?? 10000,
      connectorBaseUrl: connectorRow.baseUrl,
    };
  }
}
