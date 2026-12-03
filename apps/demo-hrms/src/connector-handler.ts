import {
  ConnectorExecuteRequestSchema,
  type ConnectorExecuteResponse,
} from "@zentra/connector-contract";

export interface AttendanceRecord {
  employeeId: string;
  month: string;
  daysPresent: number;
  daysAbsent: number;
}

export interface LeaveRequest {
  id: string;
  employeeId: string;
  startDate: string;
  endDate: string;
  reason: string;
  status: "pending" | "approved";
  approvedBy?: string;
}

export function createHrmsStore() {
  const attendance: AttendanceRecord[] = [
    { employeeId: "emp-101", month: "2026-12", daysPresent: 18, daysAbsent: 0 },
    { employeeId: "emp-202", month: "2026-12", daysPresent: 15, daysAbsent: 2 },
  ];

  const leaveRequests: LeaveRequest[] = [
    {
      id: "lr-1",
      employeeId: "emp-101",
      startDate: "2026-12-20",
      endDate: "2026-12-22",
      reason: "Family travel",
      status: "pending",
    },
  ];

  return {
    execute(rawRequest: unknown): ConnectorExecuteResponse {
      const parsed = ConnectorExecuteRequestSchema.safeParse(rawRequest);
      if (!parsed.success) {
        return { ok: false, error: { code: "BAD_REQUEST", message: "Invalid connector payload" } };
      }

      const { toolName, args, verifiedUser } = parsed.data;
      const perms = new Set(verifiedUser.permissions);

      if (toolName === "employee.get_attendance") {
        if (!perms.has("attendance.read")) {
          return { ok: false, error: { code: "FORBIDDEN", message: "Missing attendance.read" } };
        }
        const month = String(args.month ?? "");
        // Strictly scope to the verified signed-in employee's records
        const records = attendance.filter(
          (r) => r.employeeId === verifiedUser.hostUserId && r.month === month,
        );
        return { ok: true, data: { records } };
      }

      if (toolName === "leave.submit") {
        if (!perms.has("leave.submit")) {
          return { ok: false, error: { code: "FORBIDDEN", message: "Missing leave.submit" } };
        }
        const created: LeaveRequest = {
          id: `lr-${leaveRequests.length + 1}`,
          employeeId: verifiedUser.hostUserId,
          startDate: String(args.startDate),
          endDate: String(args.endDate),
          reason: String(args.reason),
          status: "pending",
        };
        leaveRequests.push(created);
        return { ok: true, data: { leaveRequest: created } };
      }

      if (toolName === "leave.approve") {
        if (!perms.has("leave.approve")) {
          return { ok: false, error: { code: "FORBIDDEN", message: "Missing leave.approve" } };
        }
        const target = leaveRequests.find((lr) => lr.id === args.leaveRequestId);
        if (!target) {
          return { ok: false, error: { code: "NOT_FOUND", message: "Leave request not found" } };
        }
        target.status = "approved";
        target.approvedBy = verifiedUser.hostUserId;
        return { ok: true, data: { leaveRequest: target } };
      }

      return { ok: false, error: { code: "UNKNOWN_TOOL", message: `Unknown tool: ${toolName}` } };
    },
  };
}
