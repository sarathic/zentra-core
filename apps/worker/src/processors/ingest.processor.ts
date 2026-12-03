import { z } from "zod";
import {
  chunkText,
  DeterministicTestEmbeddingAdapter,
  OpenAiEmbeddingAdapter,
  type EmbeddingAdapter,
} from "@zentra/retrieval";

export const INGEST_QUEUE_NAME = "zentra-knowledge-ingest";

export const IngestJobPayloadSchema = z
  .object({
    tenantId: z.string().uuid(),
    environmentId: z.string().uuid(),
    documentId: z.string().uuid(),
    title: z.string().min(1).max(200),
    content: z.string().min(1).max(200_000),
  })
  .strict();

export type IngestJobPayload = z.infer<typeof IngestJobPayloadSchema>;

export interface ProcessedChunk {
  index: number;
  content: string;
  embedding: number[];
}

export async function processIngestJob(
  rawData: unknown,
  embedder?: EmbeddingAdapter,
): Promise<{ documentId: string; chunks: ProcessedChunk[] }> {
  const payload = IngestJobPayloadSchema.parse(rawData);
  const chunks = chunkText(payload.content);

  const apiKey = process.env.OPENAI_API_KEY;
  const resolvedEmbedder =
    embedder ??
    (apiKey && !apiKey.startsWith("replace-with")
      ? new OpenAiEmbeddingAdapter({ apiKey })
      : new DeterministicTestEmbeddingAdapter());

  const vectors = await resolvedEmbedder.embed(chunks.map((c) => c.content));

  return {
    documentId: payload.documentId,
    chunks: chunks.map((chunk, i) => ({
      index: chunk.index,
      content: chunk.content,
      embedding: vectors[i] ?? [],
    })),
  };
}
