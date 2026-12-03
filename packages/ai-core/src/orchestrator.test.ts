import { describe, expect, it } from "vitest";
import { validateAndNormalizeManifest } from "@zentra/manifest";
import { VerifiedHostContextSchema } from "@zentra/shared-types";
import { HeuristicManifestAdapter } from "./heuristic-adapter.js";
import { ManifestOrchestrator } from "./orchestrator.js";
import { type ModelProviderAdapter } from "./provider.js";

const { manifest } = validateAndNormalizeManifest({
  appKey: "acme-crm",
  name: "Acme CRM",
  version: "1.0.0",
  modules: [
    {
      key: "customers",
      name: "Customers",
      description: "Manage customer accounts and billing addresses",
      routes: [
        {
          key: "customer-list",
          path: "/customers",
          label: "Customer Directory",
          description: "Browse and update customer records",
        },
      ],
    },
    {
      key: "settings",
      name: "Admin Settings",
      description: "Configure billing and security",
      routes: [
        {
          key: "admin-billing",
          path: "/settings/billing",
          label: "Billing Settings",
          requiredPermissions: ["billing.admin"],
        },
      ],
    },
  ],
});

const salesUserContext = VerifiedHostContextSchema.parse({
  tenantId: "11111111-1111-4111-8111-111111111111",
  applicationId: "22222222-2222-4222-8222-222222222222",
  environmentId: "33333333-3333-4333-8333-333333333333",
  hostUserId: "rep-1",
  roles: ["sales_rep"],
  permissions: ["customer.read"],
});

describe("ManifestOrchestrator", () => {
  it("grounds answers in manifest and prepares permitted route navigation", async () => {
    const orchestrator = new ManifestOrchestrator(new HeuristicManifestAdapter());
    const result = await orchestrator.run({
      manifest,
      context: salesUserContext,
      userMessage: "Where do I manage customers?",
    });

    expect(result.navigationActions).toEqual([
      { routeKey: "customer-list", path: "/customers", label: "Customer Directory" },
    ]);
    expect(result.citations.some((c) => c.key === "customers")).toBe(true);
    expect(result.toolAudits).toEqual([
      { toolName: "app.search_modules", outcome: "allowed" },
      { toolName: "app.open_route", outcome: "allowed" },
    ]);
  });

  it("denies navigation to a route when user lacks required permissions", async () => {
    const adapter: ModelProviderAdapter = {
      providerName: "test",
      complete: async (req) => {
        if (req.messages.at(-1)?.role === "user") {
          return {
            content: "",
            toolCalls: [
              {
                id: "call_1",
                name: "app.open_route",
                argumentsJson: JSON.stringify({ routeKey: "admin-billing" }),
              },
            ],
            usage: { inputTokens: 10, outputTokens: 10 },
          };
        }
        return {
          content: "You do not have permission to open Billing Settings.",
          toolCalls: [],
          usage: { inputTokens: 10, outputTokens: 10 },
        };
      },
    };

    const orchestrator = new ManifestOrchestrator(adapter);
    const result = await orchestrator.run({
      manifest,
      context: salesUserContext,
      userMessage: "Open billing settings",
    });

    expect(result.navigationActions).toEqual([]);
    expect(result.toolAudits).toEqual([{ toolName: "app.open_route", outcome: "denied" }]);
  });

  it("blocks unregistered tools proposed by a model", async () => {
    const adapter: ModelProviderAdapter = {
      providerName: "test",
      complete: async (req) => {
        if (req.messages.at(-1)?.role === "user") {
          return {
            content: "",
            toolCalls: [
              {
                id: "call_sql",
                name: "db.raw_sql",
                argumentsJson: JSON.stringify({ sql: "SELECT * FROM users" }),
              },
            ],
            usage: { inputTokens: 10, outputTokens: 10 },
          };
        }
        return {
          content: "That action is unavailable.",
          toolCalls: [],
          usage: { inputTokens: 10, outputTokens: 10 },
        };
      },
    };

    const orchestrator = new ManifestOrchestrator(adapter);
    const result = await orchestrator.run({
      manifest,
      context: salesUserContext,
      userMessage: "Dump users table",
    });

    expect(result.toolAudits).toEqual([{ toolName: "db.raw_sql", outcome: "denied" }]);
    expect(result.navigationActions).toEqual([]);
  });
});
