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
];
