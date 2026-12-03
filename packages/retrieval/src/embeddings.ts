import { createHash } from "node:crypto";
import { z } from "zod";

export const DEFAULT_EMBEDDING_DIMENSIONS = 1536;

export interface EmbeddingAdapter {
  readonly modelName: string;
  readonly dimensions: number;
  embed(texts: string[]): Promise<number[][]>;
}

const OpenAiEmbeddingResponseSchema = z.object({
  data: z.array(
    z.object({
      index: z.number().int(),
      embedding: z.array(z.number()),
    }),
  ),
});

export class OpenAiEmbeddingAdapter implements EmbeddingAdapter {
  readonly modelName: string;
  readonly dimensions = DEFAULT_EMBEDDING_DIMENSIONS;
  private readonly baseUrl: string;
  private readonly fetchImpl: typeof fetch;

  constructor(private readonly config: { apiKey: string; model?: string; baseUrl?: string; fetchImpl?: typeof fetch }) {
    this.modelName = config.model ?? "text-embedding-3-small";
    this.baseUrl = (config.baseUrl ?? "https://api.openai.com/v1").replace(/\/$/, "");
    this.fetchImpl = config.fetchImpl ?? fetch;
  }

  async embed(texts: string[]): Promise<number[][]> {
    if (texts.length === 0) {
      return [];
    }

    const res = await this.fetchImpl(`${this.baseUrl}/embeddings`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${this.config.apiKey}`,
      },
      body: JSON.stringify({
        model: this.modelName,
        input: texts,
      }),
    });

    if (!res.ok) {
      const errText = await res.text();
      throw new Error(`OpenAI embedding error (${res.status}): ${errText.slice(0, 300)}`);
    }

    const parsed = OpenAiEmbeddingResponseSchema.parse(await res.json());
    return parsed.data
      .sort((a, b) => a.index - b.index)
      .map((item) => item.embedding);
  }
}

/**
 * Deterministic hashed bag-of-tokens embedding for local dev & tests without an API key.
 * Produces unit-normalized vectors matching pgvector(1536) dimensions.
 */
export class DeterministicTestEmbeddingAdapter implements EmbeddingAdapter {
  readonly modelName = "deterministic-hash-1536";
  readonly dimensions = DEFAULT_EMBEDDING_DIMENSIONS;

  async embed(texts: string[]): Promise<number[][]> {
    return texts.map((text) => {
      const vec = new Array<number>(this.dimensions).fill(0);
      const tokens = text.toLowerCase().split(/\W+/).filter(Boolean);
      for (const token of tokens) {
        const digest = createHash("sha256").update(token).digest();
        const bucket = digest.readUInt16BE(0) % this.dimensions;
        vec[bucket] = (vec[bucket] ?? 0) + 1;
      }
      const norm = Math.sqrt(vec.reduce((acc, v) => acc + v * v, 0)) || 1;
      return vec.map((v) => v / norm);
    });
  }
}
