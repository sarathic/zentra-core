import { describe, expect, it } from "vitest";
import { validateAndNormalizeManifest } from "@zentra/manifest";
import { HRMS_REFERENCE_TOOLS } from "@zentra/tool-registry";
import { createHrmsStore } from "./connector-handler.js";
import { HRMS_MODULES } from "./hrms-manifest.js";

describe("demo-hrms", () => {
  const baseReq = {
    tenantId: "11111111-1111-4111-8111-111111111111",
    environmentId: "33333333-3333-4333-8333-333333333333",
    toolVersion: "1.0.0",
  };

  it("validates HRMS manifest and tools", () => {
    const result = validateAndNormalizeManifest({
      appKey: "acme-hrms",
      name: "Acme HRMS",
      version: "1.0.0",
      modules: HRMS_MODULES,
      tools: HRMS_REFERENCE_TOOLS,
    });
    expect(result.issues).toEqual([]);
  });

  it("scopes attendance strictly to signed-in employee and restricts leave.approve to managers", () => {
    const store = createHrmsStore();

    const attRes = store.execute({
      ...baseReq,
      toolName: "employee.get_attendance",
      args: { month: "2026-12" },
      verifiedUser: {
        hostUserId: "emp-101",
        roles: ["employee"],
        permissions: ["attendance.read", "leave.submit"],
      },
    });
    expect(attRes.ok).toBe(true);
    const records = (attRes.data as { records: Array<{ employeeId: string }> }).records;
    expect(records).toHaveLength(1);
    expect(records[0]?.employeeId).toBe("emp-101");

    // Employee without leave.approve permission is denied
    const deniedApprove = store.execute({
      ...baseReq,
      toolName: "leave.approve",
      args: { leaveRequestId: "lr-1" },
      verifiedUser: {
        hostUserId: "emp-101",
        roles: ["employee"],
        permissions: ["attendance.read", "leave.submit"],
      },
    });
    expect(deniedApprove.ok).toBe(false);
    expect(deniedApprove.error?.code).toBe("FORBIDDEN");

    // Manager with leave.approve permission succeeds
    const managerApprove = store.execute({
      ...baseReq,
      toolName: "leave.approve",
      args: { leaveRequestId: "lr-1" },
      verifiedUser: {
        hostUserId: "mgr-1",
        roles: ["manager"],
        permissions: ["attendance.read", "leave.approve"],
      },
    });
    expect(managerApprove.ok).toBe(true);
    expect((managerApprove.data as { leaveRequest: { status: string } }).leaveRequest.status).toBe(
      "approved",
    );
  });

  it("supports directory search, expense submission, and manager-only leave.reject", () => {
    const store = createHrmsStore();

    const dirRes = store.execute({
      ...baseReq,
      toolName: "employee.search_directory",
      args: { query: "Engineering" },
      verifiedUser: {
        hostUserId: "emp-101",
        roles: ["employee"],
        permissions: ["attendance.read"],
      },
    });
    expect(dirRes.ok).toBe(true);
    expect((dirRes.data as { employees: unknown[] }).employees.length).toBeGreaterThanOrEqual(2);

    const expRes = store.execute({
      ...baseReq,
      toolName: "expense.submit",
      args: { category: "Travel", amountUsd: 180, description: "Client train ticket" },
      verifiedUser: {
        hostUserId: "emp-101",
        roles: ["employee"],
        permissions: ["expense.submit"],
      },
    });
    expect(expRes.ok).toBe(true);

    const deniedReject = store.execute({
      ...baseReq,
      toolName: "leave.reject",
      args: { leaveRequestId: "lr-2" },
      verifiedUser: {
        hostUserId: "emp-101",
        roles: ["employee"],
        permissions: ["attendance.read", "leave.submit"],
      },
    });
    expect(deniedReject.ok).toBe(false);
    expect(deniedReject.error?.code).toBe("FORBIDDEN");

    const allowedReject = store.execute({
      ...baseReq,
      toolName: "leave.reject",
      args: { leaveRequestId: "lr-2", note: "Sprint launch week" },
      verifiedUser: {
        hostUserId: "mgr-1",
        roles: ["manager"],
        permissions: ["leave.approve"],
      },
    });
    expect(allowedReject.ok).toBe(true);
    expect((allowedReject.data as { leaveRequest: { status: string } }).leaveRequest.status).toBe(
      "rejected",
    );
  });

  it("supports expanded directory, leave.list scoping, expense.approve, and mock reset", () => {
    const store = createHrmsStore();

    expect(store.searchDirectory("all").length).toBeGreaterThanOrEqual(10);

    const empLeave = store.execute({
      ...baseReq,
      toolName: "leave.list",
      args: { status: "pending" },
      verifiedUser: {
        hostUserId: "emp-101",
        roles: ["employee"],
        permissions: ["attendance.read"],
      },
    });
    expect(empLeave.ok).toBe(true);
    expect(
      (empLeave.data as { leaveRequests: Array<{ employeeId: string }> }).leaveRequests.every(
        (lr) => lr.employeeId === "emp-101",
      ),
    ).toBe(true);

    const deniedExpApprove = store.execute({
      ...baseReq,
      toolName: "expense.approve",
      args: { expenseId: "exp-2" },
      verifiedUser: {
        hostUserId: "emp-101",
        roles: ["employee"],
        permissions: ["expense.submit"],
      },
    });
    expect(deniedExpApprove.ok).toBe(false);

    const allowedExpApprove = store.execute({
      ...baseReq,
      toolName: "expense.approve",
      args: { expenseId: "exp-2" },
      verifiedUser: {
        hostUserId: "mgr-1",
        roles: ["manager"],
        permissions: ["expense.approve"],
      },
    });
    expect(allowedExpApprove.ok).toBe(true);
    expect((allowedExpApprove.data as { expenseClaim: { status: string } }).expenseClaim.status).toBe(
      "approved",
    );

    store.generateMockBatch();
    expect(store.searchDirectory("all").length).toBeGreaterThanOrEqual(11);
    store.resetDemoData();
    expect(store.searchDirectory("all")).toHaveLength(10);
  });
});
