import {
  ConnectorExecuteRequestSchema,
  type ConnectorExecuteResponse,
} from "@zentra/connector-contract";

export interface AttendanceRecord {
  employeeId: string;
  employeeName: string;
  month: string;
  daysPresent: number;
  daysAbsent: number;
}

export interface LeaveRequest {
  id: string;
  employeeId: string;
  employeeName: string;
  startDate: string;
  endDate: string;
  reason: string;
  status: "pending" | "approved" | "rejected";
  approvedBy?: string;
  reviewNote?: string;
}

export interface EmployeeProfile {
  id: string;
  name: string;
  title: string;
  department: string;
  location: string;
  ptoRemainingDays: number;
}

export interface ExpenseClaim {
  id: string;
  employeeId: string;
  employeeName: string;
  category: "Travel" | "Software" | "Meals" | "Equipment";
  amountUsd: number;
  description: string;
  status: "pending" | "approved" | "rejected";
  approvedBy?: string;
}

const initialAttendance = (): AttendanceRecord[] => [
  { employeeId: "emp-101", employeeName: "Maya Patel", month: "2026-12", daysPresent: 18, daysAbsent: 0 },
  { employeeId: "emp-101", employeeName: "Maya Patel", month: "2026-11", daysPresent: 20, daysAbsent: 1 },
  { employeeId: "emp-101", employeeName: "Maya Patel", month: "2026-10", daysPresent: 22, daysAbsent: 0 },
  { employeeId: "emp-202", employeeName: "Liam Chen", month: "2026-12", daysPresent: 15, daysAbsent: 2 },
  { employeeId: "emp-303", employeeName: "Nadia Kim", month: "2026-12", daysPresent: 19, daysAbsent: 0 },
  { employeeId: "mgr-1", employeeName: "Elena Vance", month: "2026-12", daysPresent: 19, daysAbsent: 0 },
  { employeeId: "mgr-1", employeeName: "Elena Vance", month: "2026-11", daysPresent: 21, daysAbsent: 0 },
];

const initialDirectory = (): EmployeeProfile[] => [
  { id: "emp-101", name: "Maya Patel", title: "Senior Platform Engineer", department: "Engineering", location: "San Francisco", ptoRemainingDays: 12 },
  { id: "emp-202", name: "Liam Chen", title: "Product Designer", department: "Design", location: "New York", ptoRemainingDays: 9 },
  { id: "emp-303", name: "Nadia Kim", title: "Solutions Architect", department: "Engineering", location: "Austin", ptoRemainingDays: 14 },
  { id: "mgr-1", name: "Elena Vance", title: "VP of Engineering", department: "Engineering", location: "San Francisco", ptoRemainingDays: 16 },
  { id: "emp-404", name: "Omar Farooq", title: "Security Compliance Lead", department: "Operations", location: "Chicago", ptoRemainingDays: 11 },
  { id: "emp-505", name: "Hannah Brooks", title: "People Partner", department: "People Ops", location: "Boston", ptoRemainingDays: 15 },
  { id: "emp-606", name: "Devon Nair", title: "Staff Backend Engineer", department: "Engineering", location: "Seattle", ptoRemainingDays: 8 },
  { id: "emp-707", name: "Priya Rao", title: "Product Manager", department: "Product", location: "San Francisco", ptoRemainingDays: 13 },
  { id: "emp-808", name: "Lucas Meyer", title: "Enterprise Account Executive", department: "Sales", location: "New York", ptoRemainingDays: 10 },
  { id: "emp-909", name: "Sofia Alvarez", title: "UX Researcher", department: "Design", location: "Denver", ptoRemainingDays: 14 },
];

const initialLeaveRequests = (): LeaveRequest[] => [
  {
    id: "lr-1",
    employeeId: "emp-101",
    employeeName: "Maya Patel",
    startDate: "2026-12-20",
    endDate: "2026-12-22",
    reason: "Family travel",
    status: "pending",
  },
  {
    id: "lr-2",
    employeeId: "emp-202",
    employeeName: "Liam Chen",
    startDate: "2026-12-28",
    endDate: "2026-12-30",
    reason: "Year-end break",
    status: "pending",
  },
  {
    id: "lr-3",
    employeeId: "emp-101",
    employeeName: "Maya Patel",
    startDate: "2026-11-12",
    endDate: "2026-11-13",
    reason: "Medical appointment",
    status: "approved",
    approvedBy: "mgr-1",
  },
  {
    id: "lr-4",
    employeeId: "emp-303",
    employeeName: "Nadia Kim",
    startDate: "2027-01-05",
    endDate: "2027-01-07",
    reason: "Winter retreat",
    status: "pending",
  },
  {
    id: "lr-5",
    employeeId: "emp-404",
    employeeName: "Omar Farooq",
    startDate: "2026-12-18",
    endDate: "2026-12-19",
    reason: "Personal days",
    status: "approved",
    approvedBy: "mgr-1",
  },
  {
    id: "lr-6",
    employeeId: "emp-606",
    employeeName: "Devon Nair",
    startDate: "2026-12-23",
    endDate: "2026-12-24",
    reason: "Holiday coverage swap",
    status: "rejected",
    approvedBy: "mgr-1",
    reviewNote: "On-call rotation conflict",
  },
  {
    id: "lr-7",
    employeeId: "emp-707",
    employeeName: "Priya Rao",
    startDate: "2027-01-12",
    endDate: "2027-01-15",
    reason: "Conference & PTO",
    status: "pending",
  },
];

const initialExpenses = (): ExpenseClaim[] => [
  {
    id: "exp-1",
    employeeId: "emp-101",
    employeeName: "Maya Patel",
    category: "Software",
    amountUsd: 96,
    description: "Design prototyping license renewal",
    status: "approved",
    approvedBy: "mgr-1",
  },
  {
    id: "exp-2",
    employeeId: "emp-202",
    employeeName: "Liam Chen",
    category: "Travel",
    amountUsd: 340,
    description: "Customer workshop flight",
    status: "pending",
  },
  {
    id: "exp-3",
    employeeId: "emp-101",
    employeeName: "Maya Patel",
    category: "Meals",
    amountUsd: 78,
    description: "Team release dinner",
    status: "pending",
  },
  {
    id: "exp-4",
    employeeId: "emp-303",
    employeeName: "Nadia Kim",
    category: "Equipment",
    amountUsd: 245,
    description: "Noise-cancelling headset for WFH",
    status: "approved",
    approvedBy: "mgr-1",
  },
  {
    id: "exp-5",
    employeeId: "emp-808",
    employeeName: "Lucas Meyer",
    category: "Travel",
    amountUsd: 520,
    description: "Q4 enterprise onsite rail & hotel",
    status: "pending",
  },
  {
    id: "exp-6",
    employeeId: "emp-404",
    employeeName: "Omar Farooq",
    category: "Software",
    amountUsd: 149,
    description: "Compliance benchmark training pass",
    status: "rejected",
    approvedBy: "mgr-1",
  },
];

export function createHrmsStore() {
  let attendance: AttendanceRecord[] = initialAttendance();
  let directory: EmployeeProfile[] = initialDirectory();
  let leaveRequests: LeaveRequest[] = initialLeaveRequests();
  let expenses: ExpenseClaim[] = initialExpenses();
  let mockCounter = 1;

  const resolveEmployeeName = (employeeId: string): string =>
    directory.find((e) => e.id === employeeId)?.name ?? "Maya Patel";

  return {
    listAttendanceForUser(hostUserId: string): AttendanceRecord[] {
      return attendance.filter((r) => r.employeeId === hostUserId);
    },
    clockInToday(hostUserId: string): AttendanceRecord {
      const existing = attendance.find((r) => r.employeeId === hostUserId && r.month === "2026-12");
      if (existing) {
        existing.daysPresent += 1;
        return existing;
      }
      const created: AttendanceRecord = {
        employeeId: hostUserId,
        employeeName: resolveEmployeeName(hostUserId),
        month: "2026-12",
        daysPresent: 1,
        daysAbsent: 0,
      };
      attendance.unshift(created);
      return created;
    },
    searchDirectory(query: string): EmployeeProfile[] {
      const q = query.trim().toLowerCase();
      if (!q || q === "all") {
        return directory;
      }
      return directory.filter(
        (e) =>
          e.name.toLowerCase().includes(q) ||
          e.department.toLowerCase().includes(q) ||
          e.title.toLowerCase().includes(q) ||
          e.location.toLowerCase().includes(q),
      );
    },
    updateEmployee(
      employeeId: string,
      updates: { title?: string; department?: string; location?: string; ptoRemainingDays?: number },
    ): EmployeeProfile | null {
      const target = directory.find((e) => e.id === employeeId);
      if (!target) return null;
      if (updates.title?.trim()) target.title = updates.title.trim();
      if (updates.department?.trim()) target.department = updates.department.trim();
      if (updates.location?.trim()) target.location = updates.location.trim();
      if (typeof updates.ptoRemainingDays === "number" && updates.ptoRemainingDays >= 0) {
        target.ptoRemainingDays = updates.ptoRemainingDays;
      }
      return target;
    },
    listLeaveRequestsForUser(hostUserId: string, canApprove: boolean): LeaveRequest[] {
      return canApprove ? leaveRequests : leaveRequests.filter((lr) => lr.employeeId === hostUserId);
    },
    submitLeave(input: {
      employeeId: string;
      employeeName: string;
      startDate: string;
      endDate: string;
      reason: string;
    }): LeaveRequest {
      const created: LeaveRequest = {
        id: `lr-${leaveRequests.length + 1}`,
        employeeId: input.employeeId,
        employeeName: input.employeeName,
        startDate: input.startDate,
        endDate: input.endDate,
        reason: input.reason,
        status: "pending",
      };
      leaveRequests.unshift(created);
      return created;
    },
    approveLeave(leaveRequestId: string, approverId: string): LeaveRequest | null {
      const target = leaveRequests.find((lr) => lr.id === leaveRequestId);
      if (!target) {
        return null;
      }
      target.status = "approved";
      target.approvedBy = approverId;
      return target;
    },
    rejectLeave(leaveRequestId: string, approverId: string, note?: string): LeaveRequest | null {
      const target = leaveRequests.find((lr) => lr.id === leaveRequestId);
      if (!target) {
        return null;
      }
      target.status = "rejected";
      target.approvedBy = approverId;
      target.reviewNote = note?.trim() || "Declined during coverage check";
      return target;
    },
    listExpensesForUser(hostUserId: string, canApprove: boolean): ExpenseClaim[] {
      return canApprove ? expenses : expenses.filter((e) => e.employeeId === hostUserId);
    },
    submitExpense(input: {
      employeeId: string;
      employeeName: string;
      category: ExpenseClaim["category"];
      amountUsd: number;
      description: string;
    }): ExpenseClaim {
      const created: ExpenseClaim = {
        id: `exp-${expenses.length + 1}`,
        employeeId: input.employeeId,
        employeeName: input.employeeName,
        category: input.category,
        amountUsd: input.amountUsd,
        description: input.description,
        status: "pending",
      };
      expenses.unshift(created);
      return created;
    },
    updateExpense(
      expenseId: string,
      updates: { amountUsd?: number; description?: string; status?: ExpenseClaim["status"] },
      actorId?: string,
    ): ExpenseClaim | null {
      const target = expenses.find((e) => e.id === expenseId);
      if (!target) return null;
      if (typeof updates.amountUsd === "number" && updates.amountUsd > 0) target.amountUsd = updates.amountUsd;
      if (updates.description?.trim()) target.description = updates.description.trim();
      if (updates.status) {
        target.status = updates.status;
        if (actorId) target.approvedBy = actorId;
      }
      return target;
    },
    approveExpense(expenseId: string, approverId: string): ExpenseClaim | null {
      return this.updateExpense(expenseId, { status: "approved" }, approverId);
    },
    generateMockBatch(): { addedEmployees: number; addedLeave: number; addedExpenses: number } {
      const n = mockCounter++;
      const newEmpId = `emp-${910 + n}`;
      directory.unshift({
        id: newEmpId,
        name: `Jordan Lee #${n}`,
        title: "Cloud Reliability Engineer",
        department: "Engineering",
        location: "Seattle",
        ptoRemainingDays: 15,
      });
      this.submitLeave({
        employeeId: newEmpId,
        employeeName: `Jordan Lee #${n}`,
        startDate: "2027-02-10",
        endDate: "2027-02-12",
        reason: `Mock team offsite #${n}`,
      });
      this.submitExpense({
        employeeId: "emp-101",
        employeeName: "Maya Patel",
        category: "Travel",
        amountUsd: 195 + n * 10,
        description: `Partner summit shuttle #${n}`,
      });
      return { addedEmployees: 1, addedLeave: 1, addedExpenses: 1 };
    },
    resetDemoData(): void {
      attendance = initialAttendance();
      directory = initialDirectory();
      leaveRequests = initialLeaveRequests();
      expenses = initialExpenses();
      mockCounter = 1;
    },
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
        const records = attendance.filter(
          (r) => r.employeeId === verifiedUser.hostUserId && r.month === month,
        );
        return { ok: true, data: { records } };
      }

      if (toolName === "employee.search_directory") {
        if (!perms.has("attendance.read")) {
          return { ok: false, error: { code: "FORBIDDEN", message: "Missing attendance.read" } };
        }
        const employees = this.searchDirectory(String(args.query ?? "all"));
        return { ok: true, data: { employees } };
      }

      if (toolName === "leave.list") {
        if (!perms.has("attendance.read")) {
          return { ok: false, error: { code: "FORBIDDEN", message: "Missing attendance.read" } };
        }
        const canApprove = perms.has("leave.approve");
        const status = String(args.status ?? "all");
        const visible = this.listLeaveRequestsForUser(verifiedUser.hostUserId, canApprove);
        const matches = status === "all" ? visible : visible.filter((lr) => lr.status === status);
        return { ok: true, data: { leaveRequests: matches } };
      }

      if (toolName === "leave.submit") {
        if (!perms.has("leave.submit")) {
          return { ok: false, error: { code: "FORBIDDEN", message: "Missing leave.submit" } };
        }
        const created = this.submitLeave({
          employeeId: verifiedUser.hostUserId,
          employeeName: resolveEmployeeName(verifiedUser.hostUserId),
          startDate: String(args.startDate),
          endDate: String(args.endDate),
          reason: String(args.reason),
        });
        return { ok: true, data: { leaveRequest: created } };
      }

      if (toolName === "leave.approve") {
        if (!perms.has("leave.approve")) {
          return { ok: false, error: { code: "FORBIDDEN", message: "Missing leave.approve" } };
        }
        const target = this.approveLeave(String(args.leaveRequestId), verifiedUser.hostUserId);
        if (!target) {
          return { ok: false, error: { code: "NOT_FOUND", message: "Leave request not found" } };
        }
        return { ok: true, data: { leaveRequest: target } };
      }

      if (toolName === "leave.reject") {
        if (!perms.has("leave.approve")) {
          return { ok: false, error: { code: "FORBIDDEN", message: "Missing leave.approve" } };
        }
        const target = this.rejectLeave(
          String(args.leaveRequestId),
          verifiedUser.hostUserId,
          typeof args.note === "string" ? args.note : undefined,
        );
        if (!target) {
          return { ok: false, error: { code: "NOT_FOUND", message: "Leave request not found" } };
        }
        return { ok: true, data: { leaveRequest: target } };
      }

      if (toolName === "expense.submit") {
        if (!perms.has("expense.submit")) {
          return { ok: false, error: { code: "FORBIDDEN", message: "Missing expense.submit" } };
        }
        const validCategories = ["Travel", "Software", "Meals", "Equipment"] as const;
        const cat = validCategories.includes(args.category as ExpenseClaim["category"])
          ? (args.category as ExpenseClaim["category"])
          : "Travel";
        const created = this.submitExpense({
          employeeId: verifiedUser.hostUserId,
          employeeName: resolveEmployeeName(verifiedUser.hostUserId),
          category: cat,
          amountUsd: Number(args.amountUsd) || 50,
          description: String(args.description),
        });
        return { ok: true, data: { expenseClaim: created } };
      }

      if (toolName === "expense.approve") {
        if (!perms.has("expense.approve")) {
          return { ok: false, error: { code: "FORBIDDEN", message: "Missing expense.approve" } };
        }
        const target = this.approveExpense(String(args.expenseId), verifiedUser.hostUserId);
        if (!target) {
          return { ok: false, error: { code: "NOT_FOUND", message: "Expense claim not found" } };
        }
        return { ok: true, data: { expenseClaim: target } };
      }

      return { ok: false, error: { code: "UNKNOWN_TOOL", message: `Unknown tool: ${toolName}` } };
    },
  };
}
