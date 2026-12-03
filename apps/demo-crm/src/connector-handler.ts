import {
  ConnectorExecuteRequestSchema,
  type ConnectorExecuteResponse,
} from "@zentra/connector-contract";

export interface CrmCustomer {
  id: string;
  name: string;
  phone: string;
  billingCity: string;
}

export interface CrmInvoice {
  id: string;
  customerId: string;
  amountUsd: number;
  status: "open" | "overdue" | "paid";
  daysOverdue: number;
}

export function createCrmStore() {
  const customers: CrmCustomer[] = [
    { id: "cust_acme", name: "Acme Corp", phone: "+1-555-0100", billingCity: "Austin" },
    { id: "cust_globex", name: "Globex Ltd", phone: "+1-555-0122", billingCity: "Chicago" },
  ];
  const invoices: CrmInvoice[] = [
    { id: "INV-204", customerId: "cust_acme", amountUsd: 4200, status: "overdue", daysOverdue: 45 },
    { id: "INV-205", customerId: "cust_globex", amountUsd: 1850, status: "paid", daysOverdue: 0 },
  ];

  return {
    execute(rawRequest: unknown): ConnectorExecuteResponse {
      const parsed = ConnectorExecuteRequestSchema.safeParse(rawRequest);
      if (!parsed.success) {
        return { ok: false, error: { code: "BAD_REQUEST", message: "Invalid connector payload" } };
      }

      const { toolName, args, verifiedUser } = parsed.data;
      const perms = new Set(verifiedUser.permissions);

      if (toolName === "customer.search") {
        if (!perms.has("customer.read")) {
          return { ok: false, error: { code: "FORBIDDEN", message: "Missing customer.read" } };
        }
        const q = String(args.query ?? "").toLowerCase();
        const matches = customers.filter((c) => c.name.toLowerCase().includes(q));
        return { ok: true, data: { customers: matches } };
      }

      if (toolName === "invoice.search") {
        if (!perms.has("invoice.read")) {
          return { ok: false, error: { code: "FORBIDDEN", message: "Missing invoice.read" } };
        }
        const status = String(args.status ?? "all");
        const matches =
          status === "all" ? invoices : invoices.filter((inv) => inv.status === status);
        return { ok: true, data: { invoices: matches } };
      }

      if (toolName === "customer.update") {
        if (!perms.has("customer.write")) {
          return { ok: false, error: { code: "FORBIDDEN", message: "Missing customer.write" } };
        }
        const target = customers.find((c) => c.id === args.customerId);
        if (!target) {
          return { ok: false, error: { code: "NOT_FOUND", message: "Customer not found" } };
        }
        target.phone = String(args.phone);
        return { ok: true, data: { customer: target } };
      }

      return { ok: false, error: { code: "UNKNOWN_TOOL", message: `Unknown tool: ${toolName}` } };
    },
  };
}
