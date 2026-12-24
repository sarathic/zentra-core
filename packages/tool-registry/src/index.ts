import { type ToolManifest } from "@zentra/manifest";

export interface JsonSchemaProperty {
  type?: "string" | "number" | "integer" | "boolean";
  minLength?: number;
  maxLength?: number;
  enum?: string[];
}

export interface ObjectInputSchema {
  type?: string;
  properties?: Record<string, JsonSchemaProperty>;
  required?: string[];
  additionalProperties?: boolean;
}

export interface ValidationResult {
  valid: boolean;
  errors: string[];
}

/**
 * Validates tool arguments at runtime against the tool's declared JSON inputSchema.
 * Defaults to strict `additionalProperties: false` unless explicitly enabled.
 */
export function validateToolArguments(
  inputSchema: Record<string, unknown>,
  rawArgs: unknown,
): ValidationResult {
  if (rawArgs === null || typeof rawArgs !== "object" || Array.isArray(rawArgs)) {
    return { valid: false, errors: ["Arguments must be a JSON object"] };
  }

  const schema = inputSchema as ObjectInputSchema;
  const args = rawArgs as Record<string, unknown>;
  const errors: string[] = [];
  const props = schema.properties ?? {};
  const required = schema.required ?? [];
  const allowExtra = schema.additionalProperties === true;

  for (const reqKey of required) {
    if (!(reqKey in args) || args[reqKey] === undefined) {
      errors.push(`Missing required argument: ${reqKey}`);
    }
  }

  for (const [key, val] of Object.entries(args)) {
    const prop = props[key];
    if (!prop) {
      if (!allowExtra) {
        errors.push(`Unexpected argument: ${key}`);
      }
      continue;
    }

    if (prop.type === "string") {
      if (typeof val !== "string") {
        errors.push(`Argument '${key}' must be a string`);
        continue;
      }
      if (prop.minLength !== undefined && val.length < prop.minLength) {
        errors.push(`Argument '${key}' must be at least ${prop.minLength} chars`);
      }
      if (prop.maxLength !== undefined && val.length > prop.maxLength) {
        errors.push(`Argument '${key}' exceeds maxLength ${prop.maxLength}`);
      }
      if (prop.enum && !prop.enum.includes(val)) {
        errors.push(`Argument '${key}' must be one of: ${prop.enum.join(", ")}`);
      }
    } else if (prop.type === "number" || prop.type === "integer") {
      if (typeof val !== "number" || Number.isNaN(val)) {
        errors.push(`Argument '${key}' must be a number`);
      } else if (prop.type === "integer" && !Number.isInteger(val)) {
        errors.push(`Argument '${key}' must be an integer`);
      }
    } else if (prop.type === "boolean") {
      if (typeof val !== "boolean") {
        errors.push(`Argument '${key}' must be a boolean`);
      }
    }
  }

  return { valid: errors.length === 0, errors };
}

export const CRM_REFERENCE_TOOLS: ToolManifest[] = [
  {
    name: "customer.search",
    version: "1.0.0",
    description: "Search customers the signed-in user is authorized to view",
    target: "server",
    riskLevel: "R0",
    requiresConfirmation: false,
    requiredPermissions: ["customer.read"],
    inputSchema: {
      type: "object",
      properties: {
        query: { type: "string", minLength: 1, maxLength: 100 },
      },
      required: ["query"],
      additionalProperties: false,
    },
    outputSchema: { type: "object" },
    timeoutMs: 10000,
  },
  {
    name: "invoice.search",
    version: "1.0.0",
    description: "Search invoices (supports overdue status filter)",
    target: "server",
    riskLevel: "R0",
    requiresConfirmation: false,
    requiredPermissions: ["invoice.read"],
    inputSchema: {
      type: "object",
      properties: {
        status: { type: "string", enum: ["all", "open", "overdue", "paid"] },
      },
      required: ["status"],
      additionalProperties: false,
    },
    outputSchema: { type: "object" },
    timeoutMs: 10000,
  },
  {
    name: "customer.update",
    version: "1.0.0",
    description: "Update a customer's phone number or billing address",
    target: "server",
    riskLevel: "R2",
    requiresConfirmation: true,
    requiredPermissions: ["customer.write"],
    inputSchema: {
      type: "object",
      properties: {
        customerId: { type: "string", minLength: 1, maxLength: 64 },
        phone: { type: "string", minLength: 4, maxLength: 32 },
      },
      required: ["customerId", "phone"],
      additionalProperties: false,
    },
    outputSchema: { type: "object" },
    timeoutMs: 10000,
  },
  {
    name: "customer.create",
    version: "1.0.0",
    description: "Create a new customer record in the CRM directory",
    target: "server",
    riskLevel: "R1",
    requiresConfirmation: false,
    requiredPermissions: ["customer.write"],
    inputSchema: {
      type: "object",
      properties: {
        name: { type: "string", minLength: 2, maxLength: 120 },
        phone: { type: "string", minLength: 4, maxLength: 32 },
        billingCity: { type: "string", minLength: 2, maxLength: 80 },
        tier: { type: "string", enum: ["Enterprise", "Growth"] },
      },
      required: ["name", "phone", "billingCity"],
      additionalProperties: false,
    },
    outputSchema: { type: "object" },
    timeoutMs: 10000,
  },
  {
    name: "invoice.mark_paid",
    version: "1.0.0",
    description: "Mark an open or overdue invoice as paid",
    target: "server",
    riskLevel: "R2",
    requiresConfirmation: true,
    requiredPermissions: ["billing.admin"],
    inputSchema: {
      type: "object",
      properties: {
        invoiceId: { type: "string", minLength: 2, maxLength: 64 },
      },
      required: ["invoiceId"],
      additionalProperties: false,
    },
    outputSchema: { type: "object" },
    timeoutMs: 10000,
  },
  {
    name: "deal.search",
    version: "1.0.0",
    description: "Search CRM sales pipeline deals by stage",
    target: "server",
    riskLevel: "R0",
    requiresConfirmation: false,
    requiredPermissions: ["customer.read"],
    inputSchema: {
      type: "object",
      properties: {
        stage: {
          type: "string",
          enum: ["all", "qualifying", "proposal", "negotiation", "closed_won"],
        },
      },
      required: ["stage"],
      additionalProperties: false,
    },
    outputSchema: { type: "object" },
    timeoutMs: 10000,
  },
  {
    name: "deal.advance",
    version: "1.0.0",
    description: "Advance a CRM deal to the next pipeline stage",
    target: "server",
    riskLevel: "R2",
    requiresConfirmation: true,
    requiredPermissions: ["customer.write"],
    inputSchema: {
      type: "object",
      properties: {
        dealId: { type: "string", minLength: 2, maxLength: 64 },
      },
      required: ["dealId"],
      additionalProperties: false,
    },
    outputSchema: { type: "object" },
    timeoutMs: 10000,
  },
  {
    name: "ticket.search",
    version: "1.0.0",
    description: "Search customer support tickets by status",
    target: "server",
    riskLevel: "R0",
    requiresConfirmation: false,
    requiredPermissions: ["customer.read"],
    inputSchema: {
      type: "object",
      properties: {
        status: { type: "string", enum: ["all", "open", "escalated", "resolved"] },
      },
      required: ["status"],
      additionalProperties: false,
    },
    outputSchema: { type: "object" },
    timeoutMs: 10000,
  },
  {
    name: "ticket.resolve",
    version: "1.0.0",
    description: "Resolve an open or escalated customer support ticket",
    target: "server",
    riskLevel: "R2",
    requiresConfirmation: true,
    requiredPermissions: ["customer.write"],
    inputSchema: {
      type: "object",
      properties: {
        ticketId: { type: "string", minLength: 2, maxLength: 64 },
      },
      required: ["ticketId"],
      additionalProperties: false,
    },
    outputSchema: { type: "object" },
    timeoutMs: 10000,
  },
  {
    name: "customer.account_brief",
    version: "1.0.0",
    description: "Retrieve a 360-degree customer brief including invoices, deals, tickets, notes, and health status",
    target: "server",
    riskLevel: "R0",
    requiresConfirmation: false,
    requiredPermissions: ["customer.read"],
    inputSchema: {
      type: "object",
      properties: {
        query: { type: "string", minLength: 1, maxLength: 100 },
      },
      required: ["query"],
      additionalProperties: false,
    },
    outputSchema: { type: "object" },
    timeoutMs: 10000,
  },
  {
    name: "crm.analytics_summary",
    version: "1.0.0",
    description: "Compute executive CRM analytics across pipeline stages, overdue collections, support queue, and at-risk accounts",
    target: "server",
    riskLevel: "R0",
    requiresConfirmation: false,
    requiredPermissions: ["customer.read", "invoice.read"],
    inputSchema: {
      type: "object",
      properties: {
        focus: { type: "string", enum: ["all", "pipeline", "collections", "support"] },
      },
      required: [],
      additionalProperties: false,
    },
    outputSchema: { type: "object" },
    timeoutMs: 10000,
  },
  {
    name: "customer.add_note",
    version: "1.0.0",
    description: "Attach a timestamped account note to a customer record",
    target: "server",
    riskLevel: "R1",
    requiresConfirmation: false,
    requiredPermissions: ["customer.write"],
    inputSchema: {
      type: "object",
      properties: {
        customerId: { type: "string", minLength: 1, maxLength: 64 },
        note: { type: "string", minLength: 2, maxLength: 500 },
      },
      required: ["customerId", "note"],
      additionalProperties: false,
    },
    outputSchema: { type: "object" },
    timeoutMs: 10000,
  },
  {
    name: "invoice.send_reminder",
    version: "1.0.0",
    description: "Send a dunning reminder for an open or overdue invoice",
    target: "server",
    riskLevel: "R1",
    requiresConfirmation: false,
    requiredPermissions: ["invoice.read"],
    inputSchema: {
      type: "object",
      properties: {
        invoiceId: { type: "string", minLength: 2, maxLength: 64 },
      },
      required: ["invoiceId"],
      additionalProperties: false,
    },
    outputSchema: { type: "object" },
    timeoutMs: 10000,
  },
  {
    name: "deal.create",
    version: "1.0.0",
    description: "Create a new sales opportunity in the qualifying pipeline stage",
    target: "server",
    riskLevel: "R1",
    requiresConfirmation: false,
    requiredPermissions: ["customer.write"],
    inputSchema: {
      type: "object",
      properties: {
        customerId: { type: "string", minLength: 1, maxLength: 64 },
        title: { type: "string", minLength: 2, maxLength: 160 },
        amountUsd: { type: "number", minimum: 1, maximum: 100000000 },
      },
      required: ["customerId", "title", "amountUsd"],
      additionalProperties: false,
    },
    outputSchema: { type: "object" },
    timeoutMs: 10000,
  },
  {
    name: "ticket.create",
    version: "1.0.0",
    description: "Log a new customer support ticket in the CRM queue",
    target: "server",
    riskLevel: "R1",
    requiresConfirmation: false,
    requiredPermissions: ["customer.read"],
    inputSchema: {
      type: "object",
      properties: {
        customerId: { type: "string", minLength: 1, maxLength: 64 },
        subject: { type: "string", minLength: 3, maxLength: 200 },
        priority: { type: "string", enum: ["low", "medium", "high"] },
      },
      required: ["customerId", "subject", "priority"],
      additionalProperties: false,
    },
    outputSchema: { type: "object" },
    timeoutMs: 10000,
  },
  {
    name: "ticket.escalate",
    version: "1.0.0",
    description: "Escalate a customer support ticket to high priority",
    target: "server",
    riskLevel: "R2",
    requiresConfirmation: true,
    requiredPermissions: ["customer.write"],
    inputSchema: {
      type: "object",
      properties: {
        ticketId: { type: "string", minLength: 2, maxLength: 64 },
        reason: { type: "string", minLength: 2, maxLength: 200 },
      },
      required: ["ticketId"],
      additionalProperties: false,
    },
    outputSchema: { type: "object" },
    timeoutMs: 10000,
  },
  {
    name: "task.search",
    version: "1.0.0",
    description: "Search CRM follow-up tasks by status",
    target: "server",
    riskLevel: "R0",
    requiresConfirmation: false,
    requiredPermissions: ["customer.read"],
    inputSchema: {
      type: "object",
      properties: {
        status: { type: "string", enum: ["all", "open", "completed"] },
      },
      required: ["status"],
      additionalProperties: false,
    },
    outputSchema: { type: "object" },
    timeoutMs: 10000,
  },
  {
    name: "task.create",
    version: "1.0.0",
    description: "Create a follow-up CRM task for a customer account",
    target: "server",
    riskLevel: "R1",
    requiresConfirmation: false,
    requiredPermissions: ["customer.read"],
    inputSchema: {
      type: "object",
      properties: {
        customerId: { type: "string", minLength: 1, maxLength: 64 },
        title: { type: "string", minLength: 3, maxLength: 180 },
        dueDate: { type: "string", minLength: 8, maxLength: 20 },
        priority: { type: "string", enum: ["low", "medium", "high"] },
      },
      required: ["customerId", "title", "dueDate", "priority"],
      additionalProperties: false,
    },
    outputSchema: { type: "object" },
    timeoutMs: 10000,
  },
  {
    name: "task.complete",
    version: "1.0.0",
    description: "Mark a CRM follow-up task as completed",
    target: "server",
    riskLevel: "R1",
    requiresConfirmation: false,
    requiredPermissions: ["customer.read"],
    inputSchema: {
      type: "object",
      properties: {
        taskId: { type: "string", minLength: 2, maxLength: 64 },
      },
      required: ["taskId"],
      additionalProperties: false,
    },
    outputSchema: { type: "object" },
    timeoutMs: 10000,
  },
  {
    name: "quote.search",
    version: "1.0.0",
    description: "Search customer quotes and commercial proposals by status",
    target: "server",
    riskLevel: "R0",
    requiresConfirmation: false,
    requiredPermissions: ["customer.read"],
    inputSchema: {
      type: "object",
      properties: {
        status: { type: "string", enum: ["all", "draft", "sent", "accepted", "converted"] },
      },
      required: ["status"],
      additionalProperties: false,
    },
    outputSchema: { type: "object" },
    timeoutMs: 10000,
  },
  {
    name: "quote.create",
    version: "1.0.0",
    description: "Generate a new commercial quote for a customer account",
    target: "server",
    riskLevel: "R1",
    requiresConfirmation: false,
    requiredPermissions: ["customer.write"],
    inputSchema: {
      type: "object",
      properties: {
        customerId: { type: "string", minLength: 1, maxLength: 64 },
        title: { type: "string", minLength: 3, maxLength: 160 },
        amountUsd: { type: "number", minimum: 100, maximum: 100000000 },
        discountPct: { type: "number", minimum: 0, maximum: 50 },
      },
      required: ["customerId", "title", "amountUsd"],
      additionalProperties: false,
    },
    outputSchema: { type: "object" },
    timeoutMs: 10000,
  },
  {
    name: "quote.convert_to_invoice",
    version: "1.0.0",
    description: "Convert an accepted customer quote into an open billing invoice",
    target: "server",
    riskLevel: "R2",
    requiresConfirmation: true,
    requiredPermissions: ["billing.admin"],
    inputSchema: {
      type: "object",
      properties: {
        quoteId: { type: "string", minLength: 2, maxLength: 64 },
      },
      required: ["quoteId"],
      additionalProperties: false,
    },
    outputSchema: { type: "object" },
    timeoutMs: 10000,
  },
  {
    name: "crm.revenue_forecast",
    version: "1.0.0",
    description: "Compute weighted pipeline revenue forecast by stage and closing horizon",
    target: "server",
    riskLevel: "R0",
    requiresConfirmation: false,
    requiredPermissions: ["customer.read"],
    inputSchema: {
      type: "object",
      properties: {},
      required: [],
      additionalProperties: false,
    },
    outputSchema: { type: "object" },
    timeoutMs: 10000,
  },
];

export const HRMS_REFERENCE_TOOLS: ToolManifest[] = [
  {
    name: "employee.get_attendance",
    version: "1.0.0",
    description: "Retrieve monthly attendance records for the signed-in employee",
    target: "server",
    riskLevel: "R0",
    requiresConfirmation: false,
    requiredPermissions: ["attendance.read"],
    inputSchema: {
      type: "object",
      properties: {
        month: { type: "string", minLength: 4, maxLength: 20 },
      },
      required: ["month"],
      additionalProperties: false,
    },
    outputSchema: { type: "object" },
    timeoutMs: 10000,
  },
  {
    name: "leave.submit",
    version: "1.0.0",
    description: "Submit a leave request for the signed-in employee",
    target: "server",
    riskLevel: "R1",
    requiresConfirmation: false,
    requiredPermissions: ["leave.submit"],
    inputSchema: {
      type: "object",
      properties: {
        startDate: { type: "string", minLength: 8, maxLength: 20 },
        endDate: { type: "string", minLength: 8, maxLength: 20 },
        reason: { type: "string", minLength: 2, maxLength: 200 },
      },
      required: ["startDate", "endDate", "reason"],
      additionalProperties: false,
    },
    outputSchema: { type: "object" },
    timeoutMs: 10000,
  },
  {
    name: "leave.approve",
    version: "1.0.0",
    description: "Approve a pending employee leave request",
    target: "server",
    riskLevel: "R2",
    requiresConfirmation: true,
    requiredPermissions: ["leave.approve"],
    inputSchema: {
      type: "object",
      properties: {
        leaveRequestId: { type: "string", minLength: 1, maxLength: 64 },
      },
      required: ["leaveRequestId"],
      additionalProperties: false,
    },
    outputSchema: { type: "object" },
    timeoutMs: 10000,
  },
  {
    name: "leave.reject",
    version: "1.0.0",
    description: "Reject a pending employee leave request with an optional note",
    target: "server",
    riskLevel: "R2",
    requiresConfirmation: true,
    requiredPermissions: ["leave.approve"],
    inputSchema: {
      type: "object",
      properties: {
        leaveRequestId: { type: "string", minLength: 1, maxLength: 64 },
        note: { type: "string", minLength: 2, maxLength: 200 },
      },
      required: ["leaveRequestId"],
      additionalProperties: false,
    },
    outputSchema: { type: "object" },
    timeoutMs: 10000,
  },
  {
    name: "employee.search_directory",
    version: "1.0.0",
    description: "Search employees in the company directory by name, role, or department",
    target: "server",
    riskLevel: "R0",
    requiresConfirmation: false,
    requiredPermissions: ["attendance.read"],
    inputSchema: {
      type: "object",
      properties: {
        query: { type: "string", minLength: 1, maxLength: 100 },
      },
      required: ["query"],
      additionalProperties: false,
    },
    outputSchema: { type: "object" },
    timeoutMs: 10000,
  },
  {
    name: "expense.submit",
    version: "1.0.0",
    description: "Submit a reimbursable employee expense claim",
    target: "server",
    riskLevel: "R1",
    requiresConfirmation: false,
    requiredPermissions: ["expense.submit"],
    inputSchema: {
      type: "object",
      properties: {
        category: { type: "string", enum: ["Travel", "Software", "Meals", "Equipment"] },
        amountUsd: { type: "number" },
        description: { type: "string", minLength: 2, maxLength: 200 },
      },
      required: ["category", "amountUsd", "description"],
      additionalProperties: false,
    },
    outputSchema: { type: "object" },
    timeoutMs: 10000,
  },
  {
    name: "leave.list",
    version: "1.0.0",
    description: "List visible leave requests filtered by status",
    target: "server",
    riskLevel: "R0",
    requiresConfirmation: false,
    requiredPermissions: ["attendance.read"],
    inputSchema: {
      type: "object",
      properties: {
        status: { type: "string", enum: ["all", "pending", "approved", "rejected"] },
      },
      required: ["status"],
      additionalProperties: false,
    },
    outputSchema: { type: "object" },
    timeoutMs: 10000,
  },
  {
    name: "expense.approve",
    version: "1.0.0",
    description: "Approve a pending employee expense claim",
    target: "server",
    riskLevel: "R2",
    requiresConfirmation: true,
    requiredPermissions: ["expense.approve"],
    inputSchema: {
      type: "object",
      properties: {
        expenseId: { type: "string", minLength: 2, maxLength: 64 },
      },
      required: ["expenseId"],
      additionalProperties: false,
    },
    outputSchema: { type: "object" },
    timeoutMs: 10000,
  },
];
