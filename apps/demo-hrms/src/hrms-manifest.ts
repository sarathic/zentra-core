import { type ModuleManifest } from "@zentra/manifest";

export const HRMS_MODULES: ModuleManifest[] = [
  {
    key: "attendance",
    name: "Attendance",
    description: "View monthly employee attendance logs and check-in records",
    glossaryTerms: ["check-in", "timesheet", "presence"],
    routes: [
      {
        key: "attendance-overview",
        path: "/attendance",
        label: "Employee Attendance",
        description: "Personal attendance records for the signed-in employee",
        requiredPermissions: ["attendance.read"],
      },
    ],
  },
  {
    key: "leave",
    name: "Leave Management",
    description: "Submit time-off requests and manage team leave approvals",
    glossaryTerms: ["PTO", "vacation", "time off"],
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
    description: "Browse employees, departments, managers, and remaining PTO balances",
    glossaryTerms: ["employees", "team", "roster", "directory"],
    routes: [
      {
        key: "directory-list",
        path: "/directory",
        label: "Team Directory",
        description: "Search employees and departments",
        requiredPermissions: ["attendance.read"],
      },
    ],
  },
  {
    key: "expenses",
    name: "Expense Claims",
    description: "Submit and approve reimbursable employee expense claims",
    glossaryTerms: ["expenses", "reimbursement", "travel", "receipts"],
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
];
