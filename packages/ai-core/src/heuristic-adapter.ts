import {
  type ModelCompletionRequest,
  type ModelCompletionResponse,
  type ModelProviderAdapter,
} from "./provider.js";

/**
 * Deterministic local fallback adapter used in offline development or when
 * OPENAI_API_KEY is not configured. Exercises the exact same tool-calling
 * pipeline (app.search_modules -> app.open_route -> grounded response).
 */
export class HeuristicManifestAdapter implements ModelProviderAdapter {
  readonly providerName = "heuristic-local";

  async complete(request: ModelCompletionRequest): Promise<ModelCompletionResponse> {
    const lastMessage = request.messages[request.messages.length - 1];
    const userMessage = [...request.messages].reverse().find((m) => m.role === "user");

    if (lastMessage?.role === "user") {
      return {
        content: "",
        toolCalls: [
          {
            id: "call_search_1",
            name: "app.search_modules",
            argumentsJson: JSON.stringify({ query: userMessage?.content ?? "" }),
          },
        ],
        usage: { inputTokens: 40, outputTokens: 15 },
      };
    }

    if (lastMessage?.role === "tool") {
      const parsed = JSON.parse(lastMessage.content) as {
        matches?: Array<{
          moduleName: string;
          description: string;
          routes: Array<{ key: string; label: string; path: string }>;
        }>;
        preparedNavigation?: { routeKey: string; path: string; label: string };
        error?: string;
      };

      if (parsed.matches && parsed.matches.length > 0) {
        const firstModule = parsed.matches[0];
        const firstRoute = firstModule?.routes[0];
        if (firstRoute) {
          return {
            content: "",
            toolCalls: [
              {
                id: "call_nav_1",
                name: "app.open_route",
                argumentsJson: JSON.stringify({ routeKey: firstRoute.key }),
              },
            ],
            usage: { inputTokens: 60, outputTokens: 15 },
          };
        }

        return {
          content: `You can find this in **${firstModule?.moduleName}**: ${firstModule?.description}`,
          toolCalls: [],
          usage: { inputTokens: 60, outputTokens: 25 },
        };
      }

      if (parsed.preparedNavigation) {
        return {
          content: `You can manage this in **${parsed.preparedNavigation.label}** (\`${parsed.preparedNavigation.path}\`). Use the button below to open it.`,
          toolCalls: [],
          usage: { inputTokens: 50, outputTokens: 25 },
        };
      }

      if (parsed.error) {
        return {
          content: `I cannot open that page: ${parsed.error}`,
          toolCalls: [],
          usage: { inputTokens: 50, outputTokens: 20 },
        };
      }
    }

    return {
      content: "No matching modules or routes were found in the registered application manifest.",
      toolCalls: [],
      usage: { inputTokens: 40, outputTokens: 20 },
    };
  }
}
