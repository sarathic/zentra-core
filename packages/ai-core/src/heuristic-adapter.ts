import {
  type ModelCompletionRequest,
  type ModelCompletionResponse,
  type ModelProviderAdapter,
} from "./provider.js";

/**
 * Deterministic local fallback adapter used in offline development or when
 * OPENAI_API_KEY is not configured. Routes natural-language prompts through
 * built-in manifest/navigation tools and approved server tools.
 */
export class HeuristicManifestAdapter implements ModelProviderAdapter {
  readonly providerName = "heuristic-local";

  async complete(request: ModelCompletionRequest): Promise<ModelCompletionResponse> {
    const lastMessage = request.messages[request.messages.length - 1];
    const userMessage = [...request.messages].reverse().find((m) => m.role === "user");
    const availableTools = new Set(request.tools.map((t) => t.name));

    if (lastMessage?.role === "user") {
      const text = (userMessage?.content ?? "").trim();
      const lower = text.toLowerCase();

      // 1a. Live CRM write: customer.create
      if (
        availableTools.has("customer.create") &&
        (lower.includes("create") || lower.includes("add")) &&
        lower.includes("customer")
      ) {
        const phoneMatch = text.match(/(\+?\d[\d\s-]{5,}\d)/);
        const cityMatch = text.match(/\bin\s+([A-Z][a-zA-Z\s]{1,24}?)(?:\s+with|\s+phone|$)/);
        const nameMatch = text.match(/(?:customer)\s+([A-Z0-9][a-zA-Z0-9 &.-]{1,40}?)(?:\s+in\b|\s+with\b|$)/);
        return {
          content: "",
          toolCalls: [
            {
              id: "call_cust_create",
              name: "customer.create",
              argumentsJson: JSON.stringify({
                name: nameMatch?.[1]?.trim() ?? "Vega Robotics",
                phone: phoneMatch?.[1]?.trim() ?? "+1-555-0177",
                billingCity: cityMatch?.[1]?.trim() ?? "Denver",
                tier: lower.includes("enterprise") ? "Enterprise" : "Growth",
              }),
            },
          ],
          usage: { inputTokens: 48, outputTokens: 24 },
        };
      }

      // 1b0. Live CRM write: invoice.send_reminder
      if (
        availableTools.has("invoice.send_reminder") &&
        (lower.includes("remind") || lower.includes("dunning")) &&
        lower.includes("invoice")
      ) {
        const invMatch = text.match(/(INV-\d+)/i);
        return {
          content: "",
          toolCalls: [
            {
              id: "call_inv_remind",
              name: "invoice.send_reminder",
              argumentsJson: JSON.stringify({
                invoiceId: invMatch?.[1]?.toUpperCase() ?? "INV-204",
              }),
            },
          ],
          usage: { inputTokens: 45, outputTokens: 18 },
        };
      }

      // 1b. Live CRM write: invoice.mark_paid
      if (
        availableTools.has("invoice.mark_paid") &&
        (lower.includes("mark") || lower.includes("pay")) &&
        lower.includes("invoice")
      ) {
        const invMatch = text.match(/(INV-\d+)/i);
        return {
          content: "",
          toolCalls: [
            {
              id: "call_inv_mark_paid",
              name: "invoice.mark_paid",
              argumentsJson: JSON.stringify({
                invoiceId: invMatch?.[1]?.toUpperCase() ?? "INV-204",
              }),
            },
          ],
          usage: { inputTokens: 45, outputTokens: 18 },
        };
      }

      // 1b1. Live CRM write: deal.create
      if (
        availableTools.has("deal.create") &&
        (lower.includes("create") || lower.includes("add") || lower.includes("new")) &&
        lower.includes("deal")
      ) {
        const amountMatch = text.match(/\$?\s*(\d{3,9})/);
        const customerId = lower.includes("globex")
          ? "cust_globex"
          : lower.includes("helios")
            ? "cust_helios"
            : lower.includes("northstar")
              ? "cust_northstar"
              : "cust_acme";
        const titleMatch = text.match(/(?:deal)\s+(?:for\s+\w+\s+)?["']?([A-Za-z0-9 &_-]{3,60}?)["']?(?:\s+for\s+\$|\s+\$|$)/i);
        return {
          content: "",
          toolCalls: [
            {
              id: "call_deal_create",
              name: "deal.create",
              argumentsJson: JSON.stringify({
                customerId,
                title: titleMatch?.[1]?.trim() ?? "AI Copilot Expansion",
                amountUsd: amountMatch ? Number(amountMatch[1]) : 25000,
              }),
            },
          ],
          usage: { inputTokens: 48, outputTokens: 24 },
        };
      }

      // 1b2. Live CRM write: deal.advance
      if (
        availableTools.has("deal.advance") &&
        (lower.includes("advance") || lower.includes("move")) &&
        lower.includes("deal")
      ) {
        const dealMatch = text.match(/(DEAL-\d+)/i);
        return {
          content: "",
          toolCalls: [
            {
              id: "call_deal_advance",
              name: "deal.advance",
              argumentsJson: JSON.stringify({
                dealId: dealMatch?.[1]?.toUpperCase() ?? "DEAL-301",
              }),
            },
          ],
          usage: { inputTokens: 45, outputTokens: 18 },
        };
      }

      // 1b2b. Live CRM write: ticket.escalate
      if (
        availableTools.has("ticket.escalate") &&
        lower.includes("escalate") &&
        lower.includes("ticket")
      ) {
        const tckMatch = text.match(/(TCK-\d+)/i);
        const reasonMatch = text.match(/(?:because|reason|due to)\s+(.{3,120})/i);
        return {
          content: "",
          toolCalls: [
            {
              id: "call_tck_escalate",
              name: "ticket.escalate",
              argumentsJson: JSON.stringify({
                ticketId: tckMatch?.[1]?.toUpperCase() ?? "TCK-92",
                ...(reasonMatch?.[1] ? { reason: reasonMatch[1].trim() } : {}),
              }),
            },
          ],
          usage: { inputTokens: 45, outputTokens: 20 },
        };
      }

      // 1b2c. Live CRM write: ticket.create
      if (
        availableTools.has("ticket.create") &&
        (lower.includes("create") || lower.includes("log") || lower.includes("open")) &&
        lower.includes("ticket")
      ) {
        const customerId = lower.includes("globex")
          ? "cust_globex"
          : lower.includes("helios")
            ? "cust_helios"
            : lower.includes("northstar")
              ? "cust_northstar"
              : "cust_acme";
        const priority = lower.includes("high") ? "high" : lower.includes("low") ? "low" : "medium";
        const subjectMatch = text.match(/(?::|about|for\s+issue)\s+(.{4,140})/i);
        return {
          content: "",
          toolCalls: [
            {
              id: "call_tck_create",
              name: "ticket.create",
              argumentsJson: JSON.stringify({
                customerId,
                subject: subjectMatch?.[1]?.trim() ?? "Customer onboarding follow-up",
                priority,
              }),
            },
          ],
          usage: { inputTokens: 48, outputTokens: 24 },
        };
      }

      // 1b3. Live CRM write: ticket.resolve
      if (
        availableTools.has("ticket.resolve") &&
        (lower.includes("resolve") || lower.includes("close")) &&
        lower.includes("ticket")
      ) {
        const tckMatch = text.match(/(TCK-\d+)/i);
        return {
          content: "",
          toolCalls: [
            {
              id: "call_tck_resolve",
              name: "ticket.resolve",
              argumentsJson: JSON.stringify({
                ticketId: tckMatch?.[1]?.toUpperCase() ?? "TCK-91",
              }),
            },
          ],
          usage: { inputTokens: 45, outputTokens: 18 },
        };
      }

      // 1b4. Live CRM read: ticket.search
      if (
        availableTools.has("ticket.search") &&
        !lower.startsWith("where") &&
        lower.includes("ticket")
      ) {
        const status = lower.includes("escalat")
          ? "escalated"
          : lower.includes("resolved")
            ? "resolved"
            : lower.includes("open")
              ? "open"
              : "all";
        return {
          content: "",
          toolCalls: [
            {
              id: "call_tck_search",
              name: "ticket.search",
              argumentsJson: JSON.stringify({ status }),
            },
          ],
          usage: { inputTokens: 45, outputTokens: 18 },
        };
      }

      // 1b4b. Live CRM write: task.complete
      if (
        availableTools.has("task.complete") &&
        (lower.includes("complete") || lower.includes("finish") || lower.includes("done")) &&
        lower.includes("task")
      ) {
        const taskMatch = text.match(/(TSK-\d+)/i);
        return {
          content: "",
          toolCalls: [
            {
              id: "call_task_complete",
              name: "task.complete",
              argumentsJson: JSON.stringify({
                taskId: taskMatch?.[1]?.toUpperCase() ?? "TSK-501",
              }),
            },
          ],
          usage: { inputTokens: 45, outputTokens: 18 },
        };
      }

      // 1b4c. Live CRM write: task.create
      if (
        availableTools.has("task.create") &&
        (lower.includes("create") || lower.includes("add") || lower.includes("schedule")) &&
        lower.includes("task")
      ) {
        const customerId = lower.includes("globex")
          ? "cust_globex"
          : lower.includes("helios")
            ? "cust_helios"
            : lower.includes("northstar")
              ? "cust_northstar"
              : "cust_acme";
        const dateMatch = text.match(/(\d{4}-\d{2}-\d{2})/);
        const priority = lower.includes("high") ? "high" : lower.includes("low") ? "low" : "medium";
        const titleMatch = text.match(/(?::|to)\s+(.{4,140})$/i);
        return {
          content: "",
          toolCalls: [
            {
              id: "call_task_create",
              name: "task.create",
              argumentsJson: JSON.stringify({
                customerId,
                title: titleMatch?.[1]?.trim() ?? "Follow up with executive sponsor",
                dueDate: dateMatch?.[1] ?? "2026-12-15",
                priority,
              }),
            },
          ],
          usage: { inputTokens: 48, outputTokens: 24 },
        };
      }

      // 1b4d. Live CRM read: task.search
      if (
        availableTools.has("task.search") &&
        !lower.startsWith("where") &&
        lower.includes("task")
      ) {
        const status = lower.includes("completed")
          ? "completed"
          : lower.includes("open")
            ? "open"
            : "all";
        return {
          content: "",
          toolCalls: [
            {
              id: "call_task_search",
              name: "task.search",
              argumentsJson: JSON.stringify({ status }),
            },
          ],
          usage: { inputTokens: 45, outputTokens: 18 },
        };
      }

      // 1b4e. Live CRM write: quote.convert_to_invoice
      if (
        availableTools.has("quote.convert_to_invoice") &&
        lower.includes("convert") &&
        lower.includes("quote")
      ) {
        const quoteMatch = text.match(/(QUO-\d+)/i);
        return {
          content: "",
          toolCalls: [
            {
              id: "call_quote_convert",
              name: "quote.convert_to_invoice",
              argumentsJson: JSON.stringify({
                quoteId: quoteMatch?.[1]?.toUpperCase() ?? "QUO-401",
              }),
            },
          ],
          usage: { inputTokens: 45, outputTokens: 18 },
        };
      }

      // 1b4f. Live CRM write: quote.create
      if (
        availableTools.has("quote.create") &&
        (lower.includes("create") || lower.includes("generate") || lower.includes("new")) &&
        lower.includes("quote")
      ) {
        const amountMatch = text.match(/\$?\s*(\d{3,9})/);
        const discountMatch = text.match(/(\d{1,2})\s*%/);
        const customerId = lower.includes("globex")
          ? "cust_globex"
          : lower.includes("helios")
            ? "cust_helios"
            : lower.includes("northstar")
              ? "cust_northstar"
              : "cust_acme";
        return {
          content: "",
          toolCalls: [
            {
              id: "call_quote_create",
              name: "quote.create",
              argumentsJson: JSON.stringify({
                customerId,
                title: "Annual Enterprise License Proposal",
                amountUsd: amountMatch ? Number(amountMatch[1]) : 24000,
                discountPct: discountMatch ? Math.min(50, Number(discountMatch[1])) : 10,
              }),
            },
          ],
          usage: { inputTokens: 48, outputTokens: 24 },
        };
      }

      // 1b4g. Live CRM read: quote.search
      if (
        availableTools.has("quote.search") &&
        !lower.startsWith("where") &&
        lower.includes("quote")
      ) {
        const status = lower.includes("draft")
          ? "draft"
          : lower.includes("sent")
            ? "sent"
            : lower.includes("accepted")
              ? "accepted"
              : lower.includes("converted")
                ? "converted"
                : "all";
        return {
          content: "",
          toolCalls: [
            {
              id: "call_quote_search",
              name: "quote.search",
              argumentsJson: JSON.stringify({ status }),
            },
          ],
          usage: { inputTokens: 45, outputTokens: 18 },
        };
      }

      // 1b4h. Live CRM read: crm.revenue_forecast
      if (
        availableTools.has("crm.revenue_forecast") &&
        !lower.startsWith("where") &&
        (lower.includes("forecast") || lower.includes("weighted pipeline"))
      ) {
        return {
          content: "",
          toolCalls: [
            {
              id: "call_crm_forecast",
              name: "crm.revenue_forecast",
              argumentsJson: JSON.stringify({}),
            },
          ],
          usage: { inputTokens: 45, outputTokens: 16 },
        };
      }

      // 1b5. Live CRM write: customer.add_note
      if (
        availableTools.has("customer.add_note") &&
        (lower.includes("add note") || lower.includes("note for") || lower.includes("note on"))
      ) {
        const idMatch = text.match(/(cust_[a-z0-9_]+)/i);
        const customerId =
          idMatch?.[1] ??
          (lower.includes("globex")
            ? "cust_globex"
            : lower.includes("helios")
              ? "cust_helios"
              : lower.includes("northstar")
                ? "cust_northstar"
                : "cust_acme");
        const noteMatch = text.match(/(?::|-)\s*(.{3,300})$/);
        return {
          content: "",
          toolCalls: [
            {
              id: "call_cust_note",
              name: "customer.add_note",
              argumentsJson: JSON.stringify({
                customerId,
                note: noteMatch?.[1]?.trim() ?? text.slice(0, 200),
              }),
            },
          ],
          usage: { inputTokens: 45, outputTokens: 22 },
        };
      }

      // 1b6. Live CRM read: customer.account_brief
      if (
        availableTools.has("customer.account_brief") &&
        !lower.startsWith("where") &&
        (lower.includes("brief") || lower.includes("360") || lower.includes("account health"))
      ) {
        const idMatch = text.match(/(cust_[a-z0-9_]+)/i);
        const namedMatch = text.match(/(?:for|of|on)\s+([A-Z][a-zA-Z0-9 &.-]{1,40})/);
        const query =
          idMatch?.[1] ??
          namedMatch?.[1]?.trim() ??
          (lower.includes("globex")
            ? "Globex"
            : lower.includes("helios")
              ? "Helios"
              : lower.includes("northstar")
                ? "Northstar"
                : "Acme");
        return {
          content: "",
          toolCalls: [
            {
              id: "call_cust_brief",
              name: "customer.account_brief",
              argumentsJson: JSON.stringify({ query }),
            },
          ],
          usage: { inputTokens: 45, outputTokens: 18 },
        };
      }

      // 1b7. Live CRM read: crm.analytics_summary
      if (
        availableTools.has("crm.analytics_summary") &&
        !lower.startsWith("where") &&
        (lower.includes("analytics") ||
          lower.includes("crm summary") ||
          lower.includes("executive summary") ||
          lower.includes("at-risk") ||
          lower.includes("at risk"))
      ) {
        const focus = lower.includes("pipeline")
          ? "pipeline"
          : lower.includes("collection") || lower.includes("overdue")
            ? "collections"
            : lower.includes("support") || lower.includes("ticket")
              ? "support"
              : "all";
        return {
          content: "",
          toolCalls: [
            {
              id: "call_crm_analytics",
              name: "crm.analytics_summary",
              argumentsJson: JSON.stringify({ focus }),
            },
          ],
          usage: { inputTokens: 45, outputTokens: 18 },
        };
      }

      // 1c. Live CRM read: deal.search
      if (
        availableTools.has("deal.search") &&
        !lower.startsWith("where") &&
        (lower.includes("deal") || lower.includes("pipeline"))
      ) {
        const stage = lower.includes("negotiation")
          ? "negotiation"
          : lower.includes("proposal")
            ? "proposal"
            : lower.includes("qualifying")
              ? "qualifying"
              : lower.includes("won") || lower.includes("closed")
                ? "closed_won"
                : "all";
        return {
          content: "",
          toolCalls: [
            {
              id: "call_deal_search",
              name: "deal.search",
              argumentsJson: JSON.stringify({ stage }),
            },
          ],
          usage: { inputTokens: 45, outputTokens: 18 },
        };
      }

      // 1. Live CRM write: customer.update
      if (
        availableTools.has("customer.update") &&
        (lower.includes("update") || lower.includes("change")) &&
        (lower.includes("phone") || lower.includes("number"))
      ) {
        const phoneMatch = text.match(/(\+?\d[\d\s-]{5,}\d)/);
        const customerId = lower.includes("globex") ? "cust_globex" : "cust_acme";
        return {
          content: "",
          toolCalls: [
            {
              id: "call_cust_update",
              name: "customer.update",
              argumentsJson: JSON.stringify({
                customerId,
                phone: phoneMatch ? phoneMatch[1]!.trim() : "+1-555-8899",
              }),
            },
          ],
          usage: { inputTokens: 45, outputTokens: 20 },
        };
      }

      // 2. Live CRM read: invoice.search
      if (
        availableTools.has("invoice.search") &&
        !lower.startsWith("where") &&
        (lower.includes("invoice") || lower.includes("overdue"))
      ) {
        const status = lower.includes("overdue")
          ? "overdue"
          : lower.includes("paid")
            ? "paid"
            : lower.includes("open")
              ? "open"
              : "all";
        return {
          content: "",
          toolCalls: [
            {
              id: "call_inv_search",
              name: "invoice.search",
              argumentsJson: JSON.stringify({ status }),
            },
          ],
          usage: { inputTokens: 45, outputTokens: 18 },
        };
      }

      // 3. Live CRM read: customer.search
      if (
        availableTools.has("customer.search") &&
        !lower.startsWith("where") &&
        (lower.includes("find") || lower.includes("search") || lower.includes("show") || lower.includes("list")) &&
        lower.includes("customer")
      ) {
        const namedMatch = text.match(/(?:named|for|called)\s+([a-z0-9]+)/i);
        const query = namedMatch?.[1] ?? (lower.includes("globex") ? "Globex" : lower.includes("acme") ? "Acme" : "a");
        return {
          content: "",
          toolCalls: [
            {
              id: "call_cust_search",
              name: "customer.search",
              argumentsJson: JSON.stringify({ query }),
            },
          ],
          usage: { inputTokens: 45, outputTokens: 18 },
        };
      }

      // 4a. Live HRMS write: leave.reject
      if (
        availableTools.has("leave.reject") &&
        (lower.includes("reject") || lower.includes("decline")) &&
        lower.includes("leave")
      ) {
        const idMatch = text.match(/(lr-\d+)/i);
        return {
          content: "",
          toolCalls: [
            {
              id: "call_leave_reject",
              name: "leave.reject",
              argumentsJson: JSON.stringify({
                leaveRequestId: idMatch?.[1] ?? "lr-2",
                note: "Coverage adjustment needed",
              }),
            },
          ],
          usage: { inputTokens: 45, outputTokens: 18 },
        };
      }

      // 4b. Live HRMS write: expense.submit
      if (
        availableTools.has("expense.submit") &&
        (lower.includes("submit") || lower.includes("claim") || lower.includes("add")) &&
        lower.includes("expense")
      ) {
        const amountMatch = text.match(/\$?\s*(\d+(?:\.\d{1,2})?)/);
        const category = lower.includes("software")
          ? "Software"
          : lower.includes("meal") || lower.includes("dinner") || lower.includes("lunch")
            ? "Meals"
            : lower.includes("equipment") || lower.includes("laptop")
              ? "Equipment"
              : "Travel";
        const descMatch = text.match(/for\s+([a-z0-9 ,.-]{2,80})$/i);
        return {
          content: "",
          toolCalls: [
            {
              id: "call_exp_submit",
              name: "expense.submit",
              argumentsJson: JSON.stringify({
                category,
                amountUsd: amountMatch ? Number(amountMatch[1]) : 180,
                description: descMatch?.[1]?.trim() ?? "Client travel reimbursement",
              }),
            },
          ],
          usage: { inputTokens: 48, outputTokens: 22 },
        };
      }

      // 4b2. Live HRMS write: expense.approve
      if (
        availableTools.has("expense.approve") &&
        lower.includes("approve") &&
        lower.includes("expense")
      ) {
        const expMatch = text.match(/(exp-\d+)/i);
        return {
          content: "",
          toolCalls: [
            {
              id: "call_exp_approve",
              name: "expense.approve",
              argumentsJson: JSON.stringify({ expenseId: expMatch?.[1]?.toLowerCase() ?? "exp-2" }),
            },
          ],
          usage: { inputTokens: 45, outputTokens: 18 },
        };
      }

      // 4b3. Live HRMS read: leave.list
      if (
        availableTools.has("leave.list") &&
        !lower.startsWith("where") &&
        (lower.includes("show") || lower.includes("list") || lower.includes("pending") || lower.includes("check")) &&
        lower.includes("leave")
      ) {
        const status = lower.includes("pending")
          ? "pending"
          : lower.includes("approved")
            ? "approved"
            : lower.includes("rejected")
              ? "rejected"
              : "all";
        return {
          content: "",
          toolCalls: [
            {
              id: "call_leave_list",
              name: "leave.list",
              argumentsJson: JSON.stringify({ status }),
            },
          ],
          usage: { inputTokens: 45, outputTokens: 18 },
        };
      }

      // 4c. Live HRMS read: employee.search_directory
      if (
        availableTools.has("employee.search_directory") &&
        !lower.startsWith("where") &&
        (lower.includes("employee") || lower.includes("directory") || lower.includes("team"))
      ) {
        const deptMatch = text.match(/\bin\s+([a-z0-9 -]{2,30})/i);
        const query = deptMatch?.[1]?.trim() ?? (lower.includes("engineering") ? "Engineering" : "all");
        return {
          content: "",
          toolCalls: [
            {
              id: "call_emp_directory",
              name: "employee.search_directory",
              argumentsJson: JSON.stringify({ query }),
            },
          ],
          usage: { inputTokens: 45, outputTokens: 18 },
        };
      }

      // 4. Live HRMS write: leave.approve
      if (
        availableTools.has("leave.approve") &&
        lower.includes("approve") &&
        lower.includes("leave")
      ) {
        const idMatch = text.match(/(lr-\d+)/i);
        return {
          content: "",
          toolCalls: [
            {
              id: "call_leave_approve",
              name: "leave.approve",
              argumentsJson: JSON.stringify({ leaveRequestId: idMatch?.[1] ?? "lr-1" }),
            },
          ],
          usage: { inputTokens: 45, outputTokens: 18 },
        };
      }

      // 5. Live HRMS write: leave.submit
      if (
        availableTools.has("leave.submit") &&
        (lower.includes("submit") || lower.includes("request") || lower.includes("apply")) &&
        lower.includes("leave")
      ) {
        const dates = text.match(/\d{4}-\d{2}-\d{2}/g) ?? [];
        const reasonMatch = text.match(/for\s+([a-z0-9 ,.-]{2,60})$/i);
        return {
          content: "",
          toolCalls: [
            {
              id: "call_leave_submit",
              name: "leave.submit",
              argumentsJson: JSON.stringify({
                startDate: dates[0] ?? "2026-12-24",
                endDate: dates[1] ?? dates[0] ?? "2026-12-26",
                reason: reasonMatch?.[1]?.trim() ?? "Personal time off",
              }),
            },
          ],
          usage: { inputTokens: 45, outputTokens: 22 },
        };
      }

      // 6. Live HRMS read: employee.get_attendance
      if (
        availableTools.has("employee.get_attendance") &&
        !lower.startsWith("where") &&
        lower.includes("attendance")
      ) {
        const monthMatch = text.match(/\d{4}-\d{2}/);
        return {
          content: "",
          toolCalls: [
            {
              id: "call_att_read",
              name: "employee.get_attendance",
              argumentsJson: JSON.stringify({ month: monthMatch?.[0] ?? "2026-12" }),
            },
          ],
          usage: { inputTokens: 45, outputTokens: 18 },
        };
      }

      // 7. Default: manifest search & route navigation
      return {
        content: "",
        toolCalls: [
          {
            id: "call_search_1",
            name: "app.search_modules",
            argumentsJson: JSON.stringify({ query: text }),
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
        confirmationRequired?: boolean;
        confirmationId?: string;
        data?: {
          customer?: { id: string; name: string; phone: string; billingCity: string };
          customers?: Array<{ id: string; name: string; phone: string; billingCity: string }>;
          invoice?: { id: string; amountUsd: number; status: string };
          invoices?: Array<{ id: string; amountUsd: number; status: string; daysOverdue: number }>;
          deal?: { id: string; title: string; stage: string; amountUsd: number };
          deals?: Array<{ id: string; title: string; customerName: string; amountUsd: number; stage: string }>;
          ticket?: { id: string; subject: string; status: string; priority: string };
          tickets?: Array<{ id: string; subject: string; customerName: string; status: string; priority: string }>;
          employees?: Array<{ id: string; name: string; title: string; department: string; location: string }>;
          expenseClaim?: { id: string; category: string; amountUsd: number; description: string; status: string };
          records?: Array<{ employeeId: string; month: string; daysPresent: number; daysAbsent: number }>;
          leaveRequest?: { id: string; status: string; startDate: string; endDate: string; reason: string };
          leaveRequests?: Array<{ id: string; employeeName: string; startDate: string; endDate: string; status: string; reason: string }>;
          accountBrief?: {
            customer: { id: string; name: string; tier: string; billingCity: string };
            health: string;
            overdueTotalUsd: number;
            openPipelineUsd: number;
            escalatedTickets: number;
            notesCount: number;
          };
          analytics?: {
            totalCustomers: number;
            overdueTotalUsd: number;
            openPipelineUsd: number;
            closedWonUsd: number;
            escalatedTickets: number;
            atRiskAccounts: Array<{ customerName: string; overdueTotalUsd: number; escalatedTickets: number }>;
          };
          note?: { id: string; customerId: string; author: string; text: string };
          task?: { id: string; title: string; customerName: string; dueDate: string; status: string; priority: string };
          tasks?: Array<{ id: string; title: string; customerName: string; dueDate: string; status: string; priority: string }>;
          quote?: { id: string; title: string; customerName: string; totalUsd: number; status: string };
          quotes?: Array<{ id: string; title: string; customerName: string; totalUsd: number; status: string; validUntil: string }>;
          convertedInvoice?: { quoteId: string; invoice: { id: string; customerName: string; amountUsd: number; status: string } };
          forecast?: {
            openPipelineUsd: number;
            weightedPipelineUsd: number;
            closedWonUsd: number;
            byStage: Array<{ stage: string; dealCount: number; unweightedUsd: number; weightedUsd: number }>;
          };
        };
        error?: string;
      };

      if (parsed.confirmationRequired) {
        return {
          content: "I prepared a change preview below. Please review the details and confirm to execute.",
          toolCalls: [],
          usage: { inputTokens: 40, outputTokens: 20 },
        };
      }

      if (parsed.data) {
        if (parsed.data.customers) {
          const list = parsed.data.customers;
          if (list.length === 0) {
            return { content: "No matching customers were found.", toolCalls: [], usage: { inputTokens: 40, outputTokens: 12 } };
          }
          const summary = list
            .map((c) => `• ${c.name} (${c.id}) — ${c.phone} · ${c.billingCity}`)
            .join("\n");
          return {
            content: `Found ${list.length} customer record(s):\n${summary}`,
            toolCalls: [],
            usage: { inputTokens: 60, outputTokens: 35 },
          };
        }

        if (parsed.data.invoices) {
          const list = parsed.data.invoices;
          if (list.length === 0) {
            return { content: "No matching invoices were found.", toolCalls: [], usage: { inputTokens: 40, outputTokens: 12 } };
          }
          const summary = list
            .map(
              (inv) =>
                `• ${inv.id}: $${inv.amountUsd.toLocaleString()} (${inv.status}${inv.daysOverdue > 0 ? `, ${inv.daysOverdue}d overdue` : ""})`,
            )
            .join("\n");
          return {
            content: `Found ${list.length} invoice(s):\n${summary}`,
            toolCalls: [],
            usage: { inputTokens: 60, outputTokens: 35 },
          };
        }

        if (parsed.data.customer) {
          const c = parsed.data.customer;
          return {
            content: `Saved customer ${c.name} (${c.id}) in ${c.billingCity} — ${c.phone}.`,
            toolCalls: [],
            usage: { inputTokens: 50, outputTokens: 20 },
          };
        }

        if (parsed.data.invoice) {
          const inv = parsed.data.invoice;
          return {
            content: `Invoice ${inv.id} ($${inv.amountUsd.toLocaleString()}) is now ${inv.status}.`,
            toolCalls: [],
            usage: { inputTokens: 50, outputTokens: 20 },
          };
        }

        if (parsed.data.deal) {
          const d = parsed.data.deal;
          return {
            content: `Updated deal ${d.id} ("${d.title}") — stage is now ${d.stage} ($${d.amountUsd.toLocaleString()}).`,
            toolCalls: [],
            usage: { inputTokens: 50, outputTokens: 20 },
          };
        }

        if (parsed.data.ticket) {
          const t = parsed.data.ticket;
          return {
            content: `Ticket ${t.id} ("${t.subject}") is now ${t.status} (${t.priority} priority).`,
            toolCalls: [],
            usage: { inputTokens: 50, outputTokens: 20 },
          };
        }

        if (parsed.data.tickets) {
          const list = parsed.data.tickets;
          if (list.length === 0) {
            return { content: "No matching support tickets were found.", toolCalls: [], usage: { inputTokens: 40, outputTokens: 12 } };
          }
          const summary = list
            .map((t) => `• ${t.id} [${t.status}/${t.priority}]: ${t.subject} (${t.customerName})`)
            .join("\n");
          return {
            content: `Found ${list.length} support ticket(s):\n${summary}`,
            toolCalls: [],
            usage: { inputTokens: 60, outputTokens: 32 },
          };
        }

        if (parsed.data.leaveRequests) {
          const list = parsed.data.leaveRequests;
          if (list.length === 0) {
            return { content: "No matching leave requests found.", toolCalls: [], usage: { inputTokens: 40, outputTokens: 12 } };
          }
          const summary = list
            .map((lr) => `• ${lr.id}: ${lr.employeeName} (${lr.startDate} → ${lr.endDate}) — ${lr.reason} [${lr.status}]`)
            .join("\n");
          return {
            content: `Found ${list.length} leave request(s):\n${summary}`,
            toolCalls: [],
            usage: { inputTokens: 60, outputTokens: 32 },
          };
        }

        if (parsed.data.deals) {
          const list = parsed.data.deals;
          if (list.length === 0) {
            return { content: "No matching deals found in that pipeline stage.", toolCalls: [], usage: { inputTokens: 40, outputTokens: 14 } };
          }
          const summary = list
            .map((d) => `• ${d.id}: ${d.title} (${d.customerName}) — $${d.amountUsd.toLocaleString()} [${d.stage}]`)
            .join("\n");
          return {
            content: `Found ${list.length} deal(s):\n${summary}`,
            toolCalls: [],
            usage: { inputTokens: 60, outputTokens: 32 },
          };
        }

        if (parsed.data.employees) {
          const list = parsed.data.employees;
          if (list.length === 0) {
            return { content: "No matching employees found in the directory.", toolCalls: [], usage: { inputTokens: 40, outputTokens: 14 } };
          }
          const summary = list
            .map((e) => `• ${e.name} (${e.id}) — ${e.title}, ${e.department} (${e.location})`)
            .join("\n");
          return {
            content: `Found ${list.length} team member(s):\n${summary}`,
            toolCalls: [],
            usage: { inputTokens: 60, outputTokens: 32 },
          };
        }

        if (parsed.data.expenseClaim) {
          const exp = parsed.data.expenseClaim;
          return {
            content: `Submitted expense ${exp.id} (${exp.category}: $${exp.amountUsd.toLocaleString()} — "${exp.description}"), status: ${exp.status}.`,
            toolCalls: [],
            usage: { inputTokens: 55, outputTokens: 24 },
          };
        }

        if (parsed.data.records) {
          const list = parsed.data.records;
          if (list.length === 0) {
            return { content: "No attendance records found for your account in that month.", toolCalls: [], usage: { inputTokens: 40, outputTokens: 15 } };
          }
          const summary = list
            .map(
              (r) =>
                `• ${r.month} (${r.employeeId}): ${r.daysPresent} days present, ${r.daysAbsent} days absent`,
            )
            .join("\n");
          return {
            content: `Your attendance summary:\n${summary}`,
            toolCalls: [],
            usage: { inputTokens: 55, outputTokens: 25 },
          };
        }

        if (parsed.data.leaveRequest) {
          const lr = parsed.data.leaveRequest;
          return {
            content: `Leave request ${lr.id} (${lr.startDate} → ${lr.endDate}, "${lr.reason}") is now ${lr.status}.`,
            toolCalls: [],
            usage: { inputTokens: 55, outputTokens: 25 },
          };
        }

        if (parsed.data.accountBrief) {
          const b = parsed.data.accountBrief;
          return {
            content: [
              `Account Brief — **${b.customer.name}** (${b.customer.id}, ${b.customer.tier}, ${b.customer.billingCity})`,
              `• Health: ${b.health.toUpperCase()}`,
              `• Overdue Balance: $${b.overdueTotalUsd.toLocaleString()}`,
              `• Open Pipeline: $${b.openPipelineUsd.toLocaleString()}`,
              `• Escalated Tickets: ${b.escalatedTickets}`,
              `• Account Notes: ${b.notesCount}`,
            ].join("\n"),
            toolCalls: [],
            usage: { inputTokens: 65, outputTokens: 40 },
          };
        }

        if (parsed.data.analytics) {
          const a = parsed.data.analytics;
          const riskList =
            a.atRiskAccounts.length > 0
              ? a.atRiskAccounts
                  .slice(0, 4)
                  .map(
                    (r) =>
                      `  - ${r.customerName}: $${r.overdueTotalUsd.toLocaleString()} overdue, ${r.escalatedTickets} escalated ticket(s)`,
                  )
                  .join("\n")
              : "  - None";
          return {
            content: [
              `CRM Executive Summary (${a.totalCustomers} accounts):`,
              `• Open Pipeline: $${a.openPipelineUsd.toLocaleString()} (Closed Won: $${a.closedWonUsd.toLocaleString()})`,
              `• Overdue Balance: $${a.overdueTotalUsd.toLocaleString()}`,
              `• Escalated Tickets: ${a.escalatedTickets}`,
              `• At-Risk Accounts:\n${riskList}`,
            ].join("\n"),
            toolCalls: [],
            usage: { inputTokens: 70, outputTokens: 45 },
          };
        }

        if (parsed.data.note) {
          const n = parsed.data.note;
          return {
            content: `Added account note (${n.id}) to ${n.customerId} by ${n.author}: "${n.text}"`,
            toolCalls: [],
            usage: { inputTokens: 50, outputTokens: 22 },
          };
        }

        if (parsed.data.tasks) {
          const list = parsed.data.tasks;
          if (list.length === 0) {
            return { content: "No matching follow-up tasks found.", toolCalls: [], usage: { inputTokens: 40, outputTokens: 12 } };
          }
          const summary = list
            .map((t) => `• ${t.id} [${t.status}/${t.priority}] ${t.title} (${t.customerName}, due ${t.dueDate})`)
            .join("\n");
          return {
            content: `Found ${list.length} follow-up task(s):\n${summary}`,
            toolCalls: [],
            usage: { inputTokens: 60, outputTokens: 32 },
          };
        }

        if (parsed.data.task) {
          const t = parsed.data.task;
          return {
            content: `Task ${t.id} ("${t.title}" for ${t.customerName}, due ${t.dueDate}) is ${t.status}.`,
            toolCalls: [],
            usage: { inputTokens: 50, outputTokens: 22 },
          };
        }

        if (parsed.data.quotes) {
          const list = parsed.data.quotes;
          if (list.length === 0) {
            return { content: "No matching quotes found.", toolCalls: [], usage: { inputTokens: 40, outputTokens: 12 } };
          }
          const summary = list
            .map((q) => `• ${q.id}: ${q.title} (${q.customerName}) — $${q.totalUsd.toLocaleString()} [${q.status}, valid ${q.validUntil}]`)
            .join("\n");
          return {
            content: `Found ${list.length} commercial quote(s):\n${summary}`,
            toolCalls: [],
            usage: { inputTokens: 60, outputTokens: 32 },
          };
        }

        if (parsed.data.quote) {
          const q = parsed.data.quote;
          return {
            content: `Quote ${q.id} ("${q.title}" for ${q.customerName}) — $${q.totalUsd.toLocaleString()} [${q.status}].`,
            toolCalls: [],
            usage: { inputTokens: 50, outputTokens: 22 },
          };
        }

        if (parsed.data.convertedInvoice) {
          const c = parsed.data.convertedInvoice;
          return {
            content: `Converted quote ${c.quoteId} into invoice ${c.invoice.id} for ${c.invoice.customerName} ($${c.invoice.amountUsd.toLocaleString()}, ${c.invoice.status}).`,
            toolCalls: [],
            usage: { inputTokens: 55, outputTokens: 25 },
          };
        }

        if (parsed.data.forecast) {
          const f = parsed.data.forecast;
          const lines = f.byStage
            .map((s) => `  - ${s.stage}: ${s.dealCount} deal(s), $${s.unweightedUsd.toLocaleString()} unweighted → $${s.weightedUsd.toLocaleString()} weighted`)
            .join("\n");
          return {
            content: [
              `CRM Weighted Revenue Forecast:`,
              `• Open Pipeline (Unweighted): $${f.openPipelineUsd.toLocaleString()}`,
              `• Weighted Pipeline Forecast: $${f.weightedPipelineUsd.toLocaleString()}`,
              `• Closed Won YTD: $${f.closedWonUsd.toLocaleString()}`,
              `• Stage Breakdown:\n${lines}`,
            ].join("\n"),
            toolCalls: [],
            usage: { inputTokens: 65, outputTokens: 40 },
          };
        }

        return {
          content: `Completed:\n${JSON.stringify(parsed.data, null, 2)}`,
          toolCalls: [],
          usage: { inputTokens: 50, outputTokens: 25 },
        };
      }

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
          content: `You can manage this in **${parsed.preparedNavigation.label}** (${parsed.preparedNavigation.path}). Use the button below to open it.`,
          toolCalls: [],
          usage: { inputTokens: 50, outputTokens: 25 },
        };
      }

      if (parsed.error) {
        return {
          content: `Request blocked: ${parsed.error}`,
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
