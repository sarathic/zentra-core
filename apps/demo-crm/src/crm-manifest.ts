import { type ModuleManifest } from "@zentra/manifest";

export const CRM_MODULES: ModuleManifest[] = [
  {
    key: "customers",
    name: "Customers",
    description: "Search and manage customer records and billing addresses",
    glossaryTerms: ["account", "client", "billing address"],
    routes: [
      {
        key: "customer-list",
        path: "/customers",
        label: "Customer Directory",
        description: "Browse and update customer accounts",
        requiredPermissions: ["customer.read"],
      },
    ],
  },
  {
    key: "invoices",
    name: "Invoices",
    description: "Track open, paid, and overdue customer invoices",
    glossaryTerms: ["billing", "overdue", "payments"],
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
