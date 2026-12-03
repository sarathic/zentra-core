import { Inject, Injectable, NotFoundException } from "@nestjs/common";
import { and, asc, desc, eq } from "drizzle-orm";
import { z } from "zod";
import {
  HeuristicManifestAdapter,
  ManifestOrchestrator,
  OpenAiModelAdapter,
  type Citation,
  type NavigationAction,
} from "@zentra/ai-core";
import { ApplicationManifestSchema } from "@zentra/manifest";
import { type VerifiedHostContext } from "@zentra/shared-types";
import { DATABASE_TOKEN } from "../../db/database.module.js";
import { type ZentraDatabase } from "../../db/client.js";
import { conversations, manifestVersions, messages, usageEvents } from "../../db/schema.js";
import { AuditService } from "../audit/audit.service.js";

export const ChatRequestSchema = z
  .object({
    conversationId: z.string().uuid().optional(),
    message: z.string().trim().min(1).max(4000),
    pageContext: z
      .object({
        routePath: z.string().max(300).optional(),
        routeKey: z.string().max(64).optional(),
        recordType: z.string().max(64).optional(),
        recordId: z.string().max(128).optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

export type ChatRequest = z.infer<typeof ChatRequestSchema>;

export interface ChatResponse {
  conversationId: string;
  reply: string;
  citations: Citation[];
  navigationActions: NavigationAction[];
}

@Injectable()
export class ChatService {
  constructor(
    @Inject(DATABASE_TOKEN) private readonly db: ZentraDatabase,
    private readonly audit: AuditService,
  ) {}

  private resolveAdapter() {
    const apiKey = process.env.OPENAI_API_KEY;
    if (apiKey && !apiKey.startsWith("replace-with")) {
      return new OpenAiModelAdapter({ apiKey });
    }
    return new HeuristicManifestAdapter();
  }

  async chat(context: VerifiedHostContext, input: ChatRequest): Promise<ChatResponse> {
    const [activeManifestRow] = await this.db
      .select()
      .from(manifestVersions)
      .where(
        and(
          eq(manifestVersions.tenantId, context.tenantId),
          eq(manifestVersions.environmentId, context.environmentId),
          eq(manifestVersions.isActive, true),
        ),
      )
      .orderBy(desc(manifestVersions.createdAt))
      .limit(1);

    if (!activeManifestRow) {
      throw new NotFoundException("No active application manifest registered for environment");
    }

    const manifest = ApplicationManifestSchema.parse(activeManifestRow.payload);
    const conversationId = await this.resolveOrCreateConversation(context, input.conversationId);

    const priorRows = await this.db
      .select({ role: messages.role, content: messages.content })
      .from(messages)
      .where(
        and(eq(messages.tenantId, context.tenantId), eq(messages.conversationId, conversationId)),
      )
      .orderBy(asc(messages.createdAt))
      .limit(12);

    const history = priorRows
      .filter((r): r is { role: "user" | "assistant"; content: string } =>
        r.role === "user" || r.role === "assistant",
      );

    await this.db.insert(messages).values({
      tenantId: context.tenantId,
      conversationId,
      role: "user",
      content: input.message,
      citations: [],
    });

    const adapter = this.resolveAdapter();
    const orchestrator = new ManifestOrchestrator(adapter);
    const model = process.env.OPENAI_CHAT_MODEL ?? "gpt-4o-mini";

    const result = await orchestrator.run({
      manifest,
      context,
      userMessage: input.message,
      history,
      pageContext: input.pageContext,
      model,
    });

    await this.db.insert(messages).values({
      tenantId: context.tenantId,
      conversationId,
      role: "assistant",
      content: result.reply,
      citations: result.citations,
    });

    await this.db.insert(usageEvents).values({
      tenantId: context.tenantId,
      environmentId: context.environmentId,
      provider: adapter.providerName,
      model,
      inputTokens: result.usage.inputTokens,
      outputTokens: result.usage.outputTokens,
    });

    for (const toolAudit of result.toolAudits) {
      await this.audit.record({
        tenantId: context.tenantId,
        environmentId: context.environmentId,
        actorType: "host_user",
        actorId: context.hostUserId,
        action: `tool.${toolAudit.toolName}`,
        targetType: "conversation",
        targetId: conversationId,
        outcome: toolAudit.outcome,
        metadata: {},
      });
    }

    return {
      conversationId,
      reply: result.reply,
      citations: result.citations,
      navigationActions: result.navigationActions,
    };
  }

  async getConversationMessages(context: VerifiedHostContext, conversationId: string) {
    const [conv] = await this.db
      .select()
      .from(conversations)
      .where(
        and(
          eq(conversations.id, conversationId),
          eq(conversations.tenantId, context.tenantId),
          eq(conversations.hostUserId, context.hostUserId),
        ),
      )
      .limit(1);

    if (!conv) {
      throw new NotFoundException("Conversation not found");
    }

    return this.db
      .select({
        id: messages.id,
        role: messages.role,
        content: messages.content,
        citations: messages.citations,
        createdAt: messages.createdAt,
      })
      .from(messages)
      .where(
        and(eq(messages.tenantId, context.tenantId), eq(messages.conversationId, conversationId)),
      )
      .orderBy(asc(messages.createdAt));
  }

  private async resolveOrCreateConversation(
    context: VerifiedHostContext,
    conversationId?: string,
  ): Promise<string> {
    if (conversationId) {
      const [existing] = await this.db
        .select({ id: conversations.id })
        .from(conversations)
        .where(
          and(
            eq(conversations.id, conversationId),
            eq(conversations.tenantId, context.tenantId),
            eq(conversations.environmentId, context.environmentId),
            eq(conversations.hostUserId, context.hostUserId),
          ),
        )
        .limit(1);

      if (!existing) {
        throw new NotFoundException("Conversation not found");
      }
      return existing.id;
    }

    const [created] = await this.db
      .insert(conversations)
      .values({
        tenantId: context.tenantId,
        environmentId: context.environmentId,
        hostUserId: context.hostUserId,
      })
      .returning({ id: conversations.id });

    if (!created) {
      throw new Error("Failed to create conversation");
    }
    return created.id;
  }
}
