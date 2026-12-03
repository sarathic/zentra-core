import { createHash } from "node:crypto";
import { Inject, Injectable } from "@nestjs/common";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import {
  chunkText,
  DeterministicTestEmbeddingAdapter,
  hybridRankChunks,
  OpenAiEmbeddingAdapter,
  type EmbeddingAdapter,
  type RankedRetrievalResult,
  type RetrievableChunk,
} from "@zentra/retrieval";
import { type VerifiedHostContext } from "@zentra/shared-types";
import { DATABASE_TOKEN } from "../../db/database.module.js";
import { type ZentraDatabase } from "../../db/client.js";
import {
  knowledgeChunks,
  knowledgeDocuments,
  knowledgeSources,
  tools,
} from "../../db/schema.js";
import { AuditService } from "../audit/audit.service.js";
import { TenancyService } from "../tenancy/tenancy.service.js";
import { parseOpenApiDiscovery, type DiscoveredToolCandidate } from "./openapi-discovery.js";

export const IngestDocumentRequestSchema = z
  .object({
    tenantId: z.string().uuid(),
    environmentId: z.string().uuid(),
    sourceName: z.string().min(1).max(120),
    kind: z.enum(["manifest", "markdown", "openapi"]).default("markdown"),
    title: z.string().min(1).max(200),
    sourceUri: z.string().max(500).optional(),
    content: z.string().min(1).max(200_000),
    requiredPermissions: z.array(z.string().min(1).max(150)).default([]),
  })
  .strict();

export type IngestDocumentRequest = z.infer<typeof IngestDocumentRequestSchema>;

export const ImportOpenApiRequestSchema = z
  .object({
    tenantId: z.string().uuid(),
    environmentId: z.string().uuid(),
    sourceName: z.string().min(1).max(120).default("OpenAPI Spec"),
    spec: z.unknown(),
  })
  .strict();

export type ImportOpenApiRequest = z.infer<typeof ImportOpenApiRequestSchema>;

export const SearchKnowledgeRequestSchema = z
  .object({
    query: z.string().trim().min(1).max(500),
    topK: z.number().int().min(1).max(20).default(5),
  })
  .strict();

export type SearchKnowledgeRequest = z.infer<typeof SearchKnowledgeRequestSchema>;

@Injectable()
export class KnowledgeService {
  constructor(
    @Inject(DATABASE_TOKEN) private readonly db: ZentraDatabase,
    private readonly tenancy: TenancyService,
    private readonly audit: AuditService,
  ) {}

  private resolveEmbeddingAdapter(): EmbeddingAdapter {
    const apiKey = process.env.OPENAI_API_KEY;
    if (apiKey && !apiKey.startsWith("replace-with")) {
      return new OpenAiEmbeddingAdapter({
        apiKey,
        model: process.env.OPENAI_EMBEDDING_MODEL ?? "text-embedding-3-small",
      });
    }
    return new DeterministicTestEmbeddingAdapter();
  }

  async ingestDocument(
    input: IngestDocumentRequest,
  ): Promise<{ documentId: string; chunkCount: number }> {
    await this.tenancy.getEnvironmentForTenant(input.tenantId, input.environmentId);

    const [source] = await this.db
      .insert(knowledgeSources)
      .values({
        tenantId: input.tenantId,
        environmentId: input.environmentId,
        kind: input.kind,
        name: input.sourceName,
        status: "indexed",
      })
      .returning();

    if (!source) {
      throw new Error("Failed to create knowledge source");
    }

    const contentHash = createHash("sha256").update(input.content).digest("hex");
    const [doc] = await this.db
      .insert(knowledgeDocuments)
      .values({
        tenantId: input.tenantId,
        sourceId: source.id,
        title: input.title,
        sourceUri: input.sourceUri ?? null,
        contentHash,
        requiredPermissions: input.requiredPermissions,
      })
      .returning();

    if (!doc) {
      throw new Error("Failed to create knowledge document");
    }

    const chunks = chunkText(input.content);
    const embedder = this.resolveEmbeddingAdapter();
    const embeddings = await embedder.embed(chunks.map((c) => c.content));

    for (let i = 0; i < chunks.length; i += 1) {
      const chunk = chunks[i];
      if (!chunk) {
        continue;
      }
      await this.db.insert(knowledgeChunks).values({
        tenantId: input.tenantId,
        environmentId: input.environmentId,
        documentId: doc.id,
        chunkIndex: chunk.index,
        content: chunk.content,
        metadata: { title: input.title, charStart: chunk.charStart, charEnd: chunk.charEnd },
        embedding: embeddings[i] ?? null,
      });
    }

    await this.audit.record({
      tenantId: input.tenantId,
      environmentId: input.environmentId,
      actorType: "system",
      actorId: "knowledge-ingest",
      action: "knowledge.ingest",
      targetType: "knowledge_document",
      targetId: doc.id,
      outcome: "allowed",
      metadata: { chunkCount: chunks.length, kind: input.kind },
    });

    return { documentId: doc.id, chunkCount: chunks.length };
  }

  async importOpenApi(input: ImportOpenApiRequest): Promise<{
    discoveredTools: DiscoveredToolCandidate[];
    documentId: string;
    chunkCount: number;
  }> {
    await this.tenancy.getEnvironmentForTenant(input.tenantId, input.environmentId);
    const discovered = parseOpenApiDiscovery(input.spec);

    for (const candidate of discovered.candidates) {
      await this.db
        .insert(tools)
        .values({
          tenantId: input.tenantId,
          environmentId: input.environmentId,
          name: candidate.name,
          description: candidate.description,
          target: "server",
          riskLevel: candidate.suggestedRiskLevel,
          requiresConfirmation: candidate.requiresConfirmation,
          isApproved: false,
        })
        .onConflictDoNothing();
    }

    const indexed = await this.ingestDocument({
      tenantId: input.tenantId,
      environmentId: input.environmentId,
      sourceName: input.sourceName,
      kind: "openapi",
      title: `${discovered.title} (${discovered.version})`,
      content: discovered.docText,
      requiredPermissions: [],
    });

    await this.audit.record({
      tenantId: input.tenantId,
      environmentId: input.environmentId,
      actorType: "system",
      actorId: "openapi-discovery",
      action: "discovery.openapi_import",
      targetType: "knowledge_document",
      targetId: indexed.documentId,
      outcome: "allowed",
      metadata: { candidateCount: discovered.candidates.length },
    });

    return {
      discoveredTools: discovered.candidates,
      documentId: indexed.documentId,
      chunkCount: indexed.chunkCount,
    };
  }

  async searchKnowledge(
    context: VerifiedHostContext,
    input: SearchKnowledgeRequest,
  ): Promise<RankedRetrievalResult[]> {
    const rows = await this.db
      .select({
        id: knowledgeChunks.id,
        tenantId: knowledgeChunks.tenantId,
        environmentId: knowledgeChunks.environmentId,
        documentId: knowledgeChunks.documentId,
        content: knowledgeChunks.content,
        embedding: knowledgeChunks.embedding,
        title: knowledgeDocuments.title,
        sourceUri: knowledgeDocuments.sourceUri,
        requiredPermissions: knowledgeDocuments.requiredPermissions,
      })
      .from(knowledgeChunks)
      .innerJoin(knowledgeDocuments, eq(knowledgeChunks.documentId, knowledgeDocuments.id))
      .where(
        and(
          eq(knowledgeChunks.tenantId, context.tenantId),
          eq(knowledgeChunks.environmentId, context.environmentId),
        ),
      );

    const retrievable: RetrievableChunk[] = rows.map((row) => ({
      id: row.id,
      tenantId: row.tenantId,
      environmentId: row.environmentId,
      documentId: row.documentId,
      title: row.title,
      sourceUri: row.sourceUri ?? undefined,
      content: row.content,
      requiredPermissions: row.requiredPermissions,
      embedding: row.embedding,
    }));

    const embedder = this.resolveEmbeddingAdapter();
    const [queryEmbedding] = await embedder.embed([input.query]);

    return hybridRankChunks(retrievable, context, input.query, queryEmbedding, input.topK);
  }
}
