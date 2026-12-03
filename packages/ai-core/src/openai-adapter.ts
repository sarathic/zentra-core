import { z } from "zod";
import {
  type ModelCompletionRequest,
  type ModelCompletionResponse,
  type ModelProviderAdapter,
} from "./provider.js";

const OpenAiResponseSchema = z.object({
  choices: z
    .array(
      z.object({
        message: z.object({
          content: z.string().nullable().optional(),
          tool_calls: z
            .array(
              z.object({
                id: z.string(),
                type: z.literal("function"),
                function: z.object({
                  name: z.string(),
                  arguments: z.string(),
                }),
              }),
            )
            .optional(),
        }),
      }),
    )
    .min(1),
  usage: z
    .object({
      prompt_tokens: z.number().int().nonnegative().default(0),
      completion_tokens: z.number().int().nonnegative().default(0),
    })
    .optional(),
});

export interface OpenAiAdapterConfig {
  apiKey: string;
  baseUrl?: string;
  timeoutMs?: number;
  fetchImpl?: typeof fetch;
}

/**
 * OpenAI chat-completions adapter behind the ModelProviderAdapter contract.
 * Uses native fetch and Zod response validation to avoid unpinned SDK sprawl.
 */
export class OpenAiModelAdapter implements ModelProviderAdapter {
  readonly providerName = "openai";
  private readonly baseUrl: string;
  private readonly timeoutMs: number;
  private readonly fetchImpl: typeof fetch;

  constructor(private readonly config: OpenAiAdapterConfig) {
    this.baseUrl = (config.baseUrl ?? "https://api.openai.com/v1").replace(/\/$/, "");
    this.timeoutMs = config.timeoutMs ?? 20000;
    this.fetchImpl = config.fetchImpl ?? fetch;
  }

  async complete(request: ModelCompletionRequest): Promise<ModelCompletionResponse> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);

    try {
      const response = await this.fetchImpl(`${this.baseUrl}/chat/completions`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${this.config.apiKey}`,
        },
        signal: controller.signal,
        body: JSON.stringify({
          model: request.model,
          temperature: request.temperature ?? 0.2,
          max_tokens: request.maxTokens ?? 800,
          messages: request.messages.map((msg) => ({
            role: msg.role,
            content: msg.content,
            ...(msg.toolCallId ? { tool_call_id: msg.toolCallId } : {}),
            ...(msg.toolCalls
              ? {
                  tool_calls: msg.toolCalls.map((tc) => ({
                    id: tc.id,
                    type: "function",
                    function: { name: tc.name, arguments: tc.argumentsJson },
                  })),
                }
              : {}),
          })),
          ...(request.tools.length > 0
            ? {
                tools: request.tools.map((tool) => ({
                  type: "function",
                  function: {
                    name: tool.name,
                    description: tool.description,
                    parameters: tool.parameters,
                  },
                })),
                tool_choice: "auto",
              }
            : {}),
        }),
      });

      if (!response.ok) {
        const body = await response.text();
        throw new Error(`OpenAI provider error (${response.status}): ${body.slice(0, 300)}`);
      }

      const rawJson: unknown = await response.json();
      const parsed = OpenAiResponseSchema.parse(rawJson);
      const firstChoice = parsed.choices[0];
      if (!firstChoice) {
        throw new Error("OpenAI response contained no choices");
      }

      return {
        content: firstChoice.message.content ?? "",
        toolCalls: (firstChoice.message.tool_calls ?? []).map((tc) => ({
          id: tc.id,
          name: tc.function.name,
          argumentsJson: tc.function.arguments,
        })),
        usage: {
          inputTokens: parsed.usage?.prompt_tokens ?? 0,
          outputTokens: parsed.usage?.completion_tokens ?? 0,
        },
      };
    } finally {
      clearTimeout(timer);
    }
  }
}
