import { validateAndNormalizeManifest, type ApplicationManifest } from "@zentra/manifest";
import { type VerifiedHostContext } from "@zentra/shared-types";
import { CRM_REFERENCE_TOOLS, HRMS_REFERENCE_TOOLS } from "@zentra/tool-registry";

export const DEMO_TENANT_ID = "11111111-1111-4111-8111-111111111111";
export const DEMO_CRM_APP_ID = "22222222-2222-4222-8222-222222222222";
export const DEMO_CRM_ENV_ID = "33333333-3333-4333-8333-333333333333";
export const DEMO_HRMS_APP_ID = "22222222-2222-4222-8222-222222222223";
export const DEMO_HRMS_ENV_ID = "33333333-3333-4333-8333-333333333334";

export const DEMO_CRM_PUBLIC_KEY = "pk_dev_acme_crm_demo";
export const DEMO_HRMS_PUBLIC_KEY = "pk_dev_acme_hrms_demo";

export const DEMO_CRM_MANIFEST: ApplicationManifest = validateAndNormalizeManifest({
  appKey: "acme-crm",
  name: "Acme CRM",
  version: "1.0.0",
  environment: "development",
  description: "Customer and invoice operations portal",
  modules: [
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
        {
          key: "task-list",
          path: "/tasks",
          label: "Follow-Up Tasks",
          description: "Track and complete customer follow-up tasks",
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
      key: "deals",
      name: "Deals Pipeline",
      description: "Track opportunities across qualifying, proposal, negotiation, and closed won",
      glossaryTerms: ["pipeline", "revenue", "opportunities"],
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
      description: "Track customer escalations and support requests",
      glossaryTerms: ["support", "issue", "escalation"],
      routes: [
        {
          key: "ticket-list",
          path: "/tickets",
          label: "Support Queue",
          description: "View, log, and resolve customer tickets",
          requiredPermissions: ["customer.read"],
        },
      ],
    },
    {
      key: "settings",
      name: "Admin Settings",
      description: "Configure billing policy and reminder thresholds",
      glossaryTerms: ["billing policy", "admin settings"],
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
  ],
  tools: CRM_REFERENCE_TOOLS,
}).manifest;

export const DEMO_HRMS_MANIFEST: ApplicationManifest = validateAndNormalizeManifest({
  appKey: "acme-hrms",
  name: "Acme HRMS",
  version: "1.0.0",
  environment: "development",
  description: "Employee attendance and leave management portal",
  modules: [
    {
      key: "attendance",
      name: "Attendance",
      description: "View monthly employee attendance logs",
      glossaryTerms: ["check-in", "timesheet"],
      routes: [
        {
          key: "attendance-overview",
          path: "/attendance",
          label: "Employee Attendance",
          description: "Personal attendance records",
          requiredPermissions: ["attendance.read"],
        },
      ],
    },
    {
      key: "leave",
      name: "Leave Management",
      description: "Submit and approve time-off requests",
      glossaryTerms: ["PTO", "vacation"],
      routes: [
        {
          key: "leave-requests",
          path: "/leave",
          label: "Leave Requests",
          description: "Submit and review leave requests",
          requiredPermissions: ["leave.submit"],
        },
      ],
    },
    {
      key: "directory",
      name: "Team Directory",
      description: "Browse employees, departments, managers, and remaining PTO",
      glossaryTerms: ["team", "employees", "roster"],
      routes: [
        {
          key: "directory-list",
          path: "/directory",
          label: "Employee Directory",
          description: "Search employees and departments",
          requiredPermissions: ["attendance.read"],
        },
      ],
    },
    {
      key: "expenses",
      name: "Expense Claims",
      description: "Submit and approve reimbursable employee expenses",
      glossaryTerms: ["reimbursement", "receipts", "travel expenses"],
      routes: [
        {
          key: "expense-list",
          path: "/expenses",
          label: "Expense Claims",
          description: "Submit and review expense reimbursements",
          requiredPermissions: ["attendance.read"],
        },
      ],
    },
  ],
  tools: HRMS_REFERENCE_TOOLS,
}).manifest;

export const DEMO_CONTEXTS: Record<string, VerifiedHostContext> = {
  crmSalesRep: {
    tenantId: DEMO_TENANT_ID,
    applicationId: DEMO_CRM_APP_ID,
    environmentId: DEMO_CRM_ENV_ID,
    hostUserId: "crm-rep-101",
    roles: ["sales_rep"],
    permissions: ["customer.read", "invoice.read"],
    locale: "en",
  },
  crmAdmin: {
    tenantId: DEMO_TENANT_ID,
    applicationId: DEMO_CRM_APP_ID,
    environmentId: DEMO_CRM_ENV_ID,
    hostUserId: "crm-admin-001",
    roles: ["admin"],
    permissions: ["customer.read", "customer.write", "invoice.read", "billing.admin"],
    locale: "en",
  },
  hrmsEmployee: {
    tenantId: DEMO_TENANT_ID,
    applicationId: DEMO_HRMS_APP_ID,
    environmentId: DEMO_HRMS_ENV_ID,
    hostUserId: "emp-101",
    roles: ["employee"],
    permissions: ["attendance.read", "leave.submit", "expense.submit"],
    locale: "en",
  },
  hrmsManager: {
    tenantId: DEMO_TENANT_ID,
    applicationId: DEMO_HRMS_APP_ID,
    environmentId: DEMO_HRMS_ENV_ID,
    hostUserId: "mgr-1",
    roles: ["manager"],
    permissions: ["attendance.read", "leave.submit", "leave.approve", "expense.submit", "expense.approve"],
    locale: "en",
  },
};
