import { type ModuleManifest } from "@zentra/manifest";

export const CRM_MODULES: ModuleManifest[] = [
  {
    key: "customers",
    name: "Customers",
    description: "Search and manage customer records, 360-degree briefs, notes, and billing addresses",
    glossaryTerms: ["account", "client", "billing address", "brief", "360", "health", "notes"],
    routes: [
      {
        key: "customer-list",
        path: "/customers",
        label: "Customer Directory",
        description: "Browse and update customer accounts",
        requiredPermissions: ["customer.read"],
      },
      {
        key: "task-list",
        path: "/tasks",
        label: "Follow-Up Tasks",
        description: "Track and complete customer follow-up tasks and reminders",
        requiredPermissions: ["customer.read"],
      },
    ],
  },
  {
    key: "invoices",
    name: "Invoices",
    description: "Track open, paid, and overdue customer invoices and dunning reminders",
    glossaryTerms: ["billing", "overdue", "payments", "dunning", "reminder"],
    routes: [
      {
        key: "invoice-list",
        path: "/invoices",
        label: "Invoices",
        description: "View and filter invoices",
        requiredPermissions: ["invoice.read"],
      },
    ],
  },
  {
    key: "deals",
    name: "Deals Pipeline",
    description: "Track sales opportunities across qualifying, proposal, negotiation, and closed won",
    glossaryTerms: ["pipeline", "revenue", "opportunities", "deals"],
    routes: [
      {
        key: "deal-list",
        path: "/deals",
        label: "Sales Pipeline",
        description: "Manage active CRM deals and stage progression",
        requiredPermissions: ["customer.read"],
      },
      {
        key: "quote-list",
        path: "/quotes",
        label: "Quotes & Proposals",
        description: "Create commercial quotes and convert accepted quotes into invoices",
        requiredPermissions: ["customer.read"],
      },
    ],
  },
  {
    key: "tickets",
    name: "Support Tickets",
    description: "Track customer support issues and escalations",
    glossaryTerms: ["tickets", "support", "escalation", "helpdesk"],
    routes: [
      {
        key: "ticket-list",
        path: "/tickets",
        label: "Support Queue",
        description: "View, log, and resolve customer support tickets",
        requiredPermissions: ["customer.read"],
      },
    ],
  },
  {
    key: "settings",
    name: "Admin Settings",
    description: "Manage billing configuration and access policies",
    glossaryTerms: ["admin", "billing settings"],
    routes: [
      {
        key: "admin-billing",
        path: "/settings/billing",
        label: "Billing Settings",
        description: "Admin-only billing configuration",
        requiredPermissions: ["billing.admin"],
      },
    ],
  },
];
