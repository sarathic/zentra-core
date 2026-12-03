import { z } from "zod";

export const ProviderToolDefinitionSchema = z
  .object({
    name: z.string().min(1),
    description: z.string().min(1),
    parameters: z.record(z.unknown()),
  })
  .strict();
export type ProviderToolDefinition = z.infer<typeof ProviderToolDefinitionSchema>;

export const ProposedToolCallSchema = z
  .object({
    id: z.string().min(1),
    name: z.string().min(1),
    argumentsJson: z.string(),
  })
  .strict();
export type ProposedToolCall = z.infer<typeof ProposedToolCallSchema>;

export interface ModelMessage {
  role: "system" | "user" | "assistant" | "tool";
  content: string;
  toolCallId?: string;
  toolCalls?: ProposedToolCall[];
}

export interface ModelCompletionRequest {
  model: string;
  messages: ModelMessage[];
  tools: ProviderToolDefinition[];
  maxTokens?: number;
  temperature?: number;
}

export interface ModelCompletionResponse {
  content: string;
  toolCalls: ProposedToolCall[];
  usage: {
    inputTokens: number;
    outputTokens: number;
  };
}

export interface ModelProviderAdapter {
  readonly providerName: string;
  complete(request: ModelCompletionRequest): Promise<ModelCompletionResponse>;
}
