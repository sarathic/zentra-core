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

  it("routes approved external tools through onExecuteExternalTool and collects confirmation previews", async () => {
    const adapter: ModelProviderAdapter = {
      providerName: "test",
      complete: async (req) => {
        if (req.messages.at(-1)?.role === "user") {
          return {
            content: "",
            toolCalls: [
              {
                id: "call_update",
                name: "customer.update",
                argumentsJson: JSON.stringify({ customerId: "cust_acme", phone: "+1-555-9999" }),
              },
            ],
            usage: { inputTokens: 10, outputTokens: 10 },
          };
        }
        return {
          content: "Please confirm updating Acme Corp's phone number.",
          toolCalls: [],
          usage: { inputTokens: 10, outputTokens: 10 },
        };
      },
    };

    const orchestrator = new ManifestOrchestrator(adapter);
    const result = await orchestrator.run({
      manifest,
      context: salesUserContext,
      userMessage: "Change Acme phone to +1-555-9999",
      externalTools: [
        {
          name: "customer.update",
          description: "Update customer phone",
          parameters: { type: "object" },
        },
      ],
      onExecuteExternalTool: async (toolName, args) => ({
        status: "confirmation_required",
        confirmationId: "conf_1",
        preview: { toolName, riskLevel: "R2", args },
      }),
    });

    expect(result.pendingConfirmations).toEqual([
      {
        confirmationId: "conf_1",
        toolName: "customer.update",
        riskLevel: "R2",
        args: { customerId: "cust_acme", phone: "+1-555-9999" },
      },
    ]);
    expect(result.toolAudits).toEqual([{ toolName: "customer.update", outcome: "allowed" }]);
    expect(
      result.reasoningSteps.some((s) => s.label.includes("customer.update") && s.status === "info"),
    ).toBe(true);
  });

  it("extracts structuredResults cards and captures reasoningSteps for allowed and denied tools", async () => {
    const adapter: ModelProviderAdapter = {
      providerName: "test",
      complete: async (req) => {
        if (req.messages.at(-1)?.role === "user") {
          return {
            content: "",
            toolCalls: [
              {
                id: "call_search",
                name: "customer.search",
                argumentsJson: JSON.stringify({ query: "Acme" }),
              },
              {
                id: "call_secret",
                name: "admin.export_secrets",
                argumentsJson: JSON.stringify({}),
              },
            ],
            usage: { inputTokens: 12, outputTokens: 14 },
          };
        }
        return {
          content: "Found 1 matching customer.",
          toolCalls: [],
          usage: { inputTokens: 15, outputTokens: 10 },
        };
      },
    };

    const orchestrator = new ManifestOrchestrator(adapter);
    const result = await orchestrator.run({
      manifest,
      context: salesUserContext,
      userMessage: "Search Acme customers",
      externalTools: [
        {
          name: "customer.search",
          description: "Search customers",
          parameters: { type: "object" },
        },
      ],
      onExecuteExternalTool: async () => ({
        status: "executed",
        data: {
          customers: [
            {
              id: "cust_acme",
              name: "Acme Corp",
              email: "ops@acme.test",
              tier: "Enterprise",
              phone: "+1-555-0100",
            },
          ],
        },
      }),
    });

    expect(result.structuredResults).toHaveLength(1);
    expect(result.structuredResults[0]?.title).toContain("customer.search");
    expect(result.structuredResults[0]?.rows[0]).toEqual(
      expect.objectContaining({ name: "Acme Corp", tier: "Enterprise" }),
    );
    expect(result.reasoningSteps).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ status: "allowed" }),
        expect.objectContaining({ status: "denied" }),
      ]),
    );
  });

  it("routes deal.search and employee.search_directory prompts via HeuristicManifestAdapter", async () => {
    const orchestrator = new ManifestOrchestrator(new HeuristicManifestAdapter());

    const crmRes = await orchestrator.run({
      manifest,
      context: salesUserContext,
      userMessage: "Show deals in negotiation",
      externalTools: [
        {
          name: "deal.search",
          description: "Search CRM deals by stage",
          parameters: { type: "object" },
        },
      ],
      onExecuteExternalTool: async (_toolName, args) => ({
        status: "executed",
        data: {
          deals: [
            {
              id: "DEAL-301",
              title: "Enterprise Renewal FY27",
              customerName: "Acme Corp",
              amountUsd: 48000,
              stage: String(args.stage),
            },
          ],
        },
      }),
    });

    expect(crmRes.reply).toContain("DEAL-301");
    expect(crmRes.structuredResults[0]?.title).toContain("deal.search");

    const hrmsRes = await orchestrator.run({
      manifest,
      context: salesUserContext,
      userMessage: "Find employees in Engineering",
      externalTools: [
        {
          name: "employee.search_directory",
          description: "Search company directory",
          parameters: { type: "object" },
        },
      ],
      onExecuteExternalTool: async () => ({
        status: "executed",
        data: {
          employees: [
            {
              id: "emp-101",
              name: "Maya Patel",
              title: "Senior Platform Engineer",
              department: "Engineering",
              location: "San Francisco",
            },
          ],
        },
      }),
    });

    expect(hrmsRes.reply).toContain("Maya Patel");
    expect(hrmsRes.structuredResults[0]?.title).toContain("employee.search_directory");
  });

  it("routes customer.account_brief, crm.analytics_summary, and ticket.escalate via HeuristicManifestAdapter", async () => {
    const orchestrator = new ManifestOrchestrator(new HeuristicManifestAdapter());

    const briefRes = await orchestrator.run({
      manifest,
      context: salesUserContext,
      userMessage: "Give me an account brief for Acme",
      externalTools: [
        {
          name: "customer.account_brief",
          description: "Get 360 account brief",
          parameters: { type: "object" },
        },
      ],
      onExecuteExternalTool: async (_toolName, args) => ({
        status: "executed",
        data: {
          accountBrief: {
            customer: { id: "cust_acme", name: String(args.query), tier: "Enterprise", billingCity: "Austin" },
            health: "at_risk",
            overdueTotalUsd: 5150,
            openPipelineUsd: 48000,
            escalatedTickets: 1,
            notesCount: 2,
          },
        },
      }),
    });

    expect(briefRes.reply).toContain("Account Brief");
    expect(briefRes.reply).toContain("AT_RISK");

    const analyticsRes = await orchestrator.run({
      manifest,
      context: salesUserContext,
      userMessage: "Show CRM executive summary",
      externalTools: [
        {
          name: "crm.analytics_summary",
          description: "Executive CRM analytics",
          parameters: { type: "object" },
        },
      ],
      onExecuteExternalTool: async () => ({
        status: "executed",
        data: {
          analytics: {
            totalCustomers: 10,
            overdueTotalUsd: 25950,
            openPipelineUsd: 195500,
            closedWonUsd: 48200,
            escalatedTickets: 2,
            atRiskAccounts: [{ customerName: "Acme Corp", overdueTotalUsd: 5150, escalatedTickets: 1 }],
          },
        },
      }),
    });

    expect(analyticsRes.reply).toContain("CRM Executive Summary");
    expect(analyticsRes.reply).toContain("Acme Corp");

    const escalateRes = await orchestrator.run({
      manifest,
      context: salesUserContext,
      userMessage: "Escalate ticket TCK-92 due to SLA breach",
      externalTools: [
        {
          name: "ticket.escalate",
          description: "Escalate ticket",
          parameters: { type: "object" },
        },
      ],
      onExecuteExternalTool: async (toolName, args) => ({
        status: "confirmation_required",
        confirmationId: "99999999-9999-4999-8999-999999999999",
        preview: { toolName, riskLevel: "R2", args },
      }),
    });

    expect(escalateRes.pendingConfirmations[0]?.toolName).toBe("ticket.escalate");
    expect(escalateRes.pendingConfirmations[0]?.args).toEqual(
      expect.objectContaining({ ticketId: "TCK-92" }),
    );

    const forecastRes = await orchestrator.run({
      manifest,
      context: salesUserContext,
      userMessage: "Show CRM revenue forecast",
      externalTools: [
        {
          name: "crm.revenue_forecast",
          description: "Compute weighted revenue forecast",
          parameters: { type: "object" },
        },
      ],
      onExecuteExternalTool: async () => ({
        status: "executed",
        data: {
          forecast: {
            openPipelineUsd: 196500,
            weightedPipelineUsd: 119000,
            closedWonUsd: 48200,
            byStage: [{ stage: "negotiation", dealCount: 2, unweightedUsd: 110000, weightedUsd: 82500 }],
          },
        },
      }),
    });

    expect(forecastRes.reply).toContain("Weighted Pipeline Forecast");
    expect(forecastRes.reply).toContain("$119,000");

    const convertRes = await orchestrator.run({
      manifest,
      context: salesUserContext,
      userMessage: "Convert quote QUO-401 to invoice",
      externalTools: [
        {
          name: "quote.convert_to_invoice",
          description: "Convert quote to invoice",
          parameters: { type: "object" },
        },
      ],
      onExecuteExternalTool: async (toolName, args) => ({
        status: "confirmation_required",
        confirmationId: "88888888-8888-4888-8888-888888888888",
        preview: { toolName, riskLevel: "R2", args },
      }),
    });

    expect(convertRes.pendingConfirmations[0]?.toolName).toBe("quote.convert_to_invoice");
    expect(convertRes.pendingConfirmations[0]?.args).toEqual({ quoteId: "QUO-401" });
  });
});
