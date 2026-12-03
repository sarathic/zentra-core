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
});
