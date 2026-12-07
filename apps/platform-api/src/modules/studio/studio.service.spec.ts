import { BadRequestException, ForbiddenException } from "@nestjs/common";
import { describe, expect, it, vi } from "vitest";
import { type ZentraDatabase } from "../../db/client.js";
import { AuditService } from "../audit/audit.service.js";
import { type ChatService } from "../chat/chat.service.js";
import { StudioService } from "./studio.service.js";

describe("StudioService RBAC", () => {
  const tenantId = "11111111-1111-4111-8111-111111111111";
  const toolId = "44444444-4444-4444-8444-444444444444";

  it("denies analyst role from approving tools and records an audit event", async () => {
    const db = {} as ZentraDatabase;
    const audit = { record: vi.fn() } as unknown as AuditService;
    const service = new StudioService(db, audit);

    await expect(
      service.approveTool(
        {
          studioMemberId: "55555555-5555-4555-8555-555555555555",
          tenantId,
          email: "analyst@acme.test",
          role: "analyst",
        },
        toolId,
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);

    expect(audit.record).toHaveBeenCalledWith(
      expect.objectContaining({
        tenantId,
        actorType: "studio_member",
        action: "studio.tool.approve",
        outcome: "denied",
      }),
    );
  });

  it("allows admin role to approve tenant-owned tools and records audit", async () => {
    const db = {
      update: vi.fn().mockReturnValue({
        set: vi.fn().mockReturnValue({
          where: vi.fn().mockReturnValue({
            returning: vi.fn().mockResolvedValue([
              { id: toolId, name: "customer.search", isApproved: true },
            ]),
          }),
        }),
      }),
    } as unknown as ZentraDatabase;

    const audit = { record: vi.fn() } as unknown as AuditService;
    const service = new StudioService(db, audit);

    const res = await service.approveTool(
      {
        studioMemberId: "66666666-6666-4666-8666-666666666666",
        tenantId,
        email: "admin@acme.test",
        role: "admin",
      },
      toolId,
    );

    expect(res.isApproved).toBe(true);
    expect(audit.record).toHaveBeenCalledWith(
      expect.objectContaining({ outcome: "allowed", action: "studio.tool.approve" }),
    );
  });

  it("denies analyst role from registering applications", async () => {
    const db = {} as ZentraDatabase;
    const audit = { record: vi.fn() } as unknown as AuditService;
    const service = new StudioService(db, audit);

    await expect(
      service.registerApplication(
        {
          studioMemberId: "55555555-5555-4555-8555-555555555555",
          tenantId,
          email: "analyst@acme.test",
          role: "analyst",
        },
        {
          appKey: "erp-billing",
          name: "Acme ERP",
          description: "",
          environmentName: "Production",
          environmentKind: "production",
        },
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it("rejects unsafe metadata connector URLs when registering an application", async () => {
    const db = {} as ZentraDatabase;
    const audit = { record: vi.fn() } as unknown as AuditService;
    const service = new StudioService(db, audit);

    await expect(
      service.registerApplication(
        {
          studioMemberId: "66666666-6666-4666-8666-666666666666",
          tenantId,
          email: "admin@acme.test",
          role: "admin",
        },
        {
          appKey: "erp-billing",
          name: "Acme ERP",
          description: "",
          environmentName: "Production",
          environmentKind: "production",
          connectorBaseUrl: "http://169.254.169.254/latest/meta-data",
        },
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it("creates application, environment, publicKey, connector, and audit log for admin", async () => {
    const returningApp = vi
      .fn()
      .mockResolvedValue([{ id: "app-1", appKey: "erp-billing", name: "Acme ERP" }]);
    const returningEnv = vi
      .fn()
      .mockResolvedValue([{ id: "env-1", name: "Production", kind: "production" }]);

    const insert = vi
      .fn()
      .mockReturnValueOnce({ values: vi.fn().mockReturnValue({ returning: returningApp }) })
      .mockReturnValueOnce({ values: vi.fn().mockReturnValue({ returning: returningEnv }) })
      .mockReturnValueOnce({ values: vi.fn().mockResolvedValue(undefined) })
      .mockReturnValueOnce({ values: vi.fn().mockResolvedValue(undefined) });

    const db = { insert } as unknown as ZentraDatabase;
    const audit = { record: vi.fn() } as unknown as AuditService;
    const service = new StudioService(db, audit);

    const created = await service.registerApplication(
      {
        studioMemberId: "66666666-6666-4666-8666-666666666666",
        tenantId,
        email: "admin@acme.test",
        role: "admin",
      },
      {
        appKey: "erp-billing",
        name: "Acme ERP",
        description: "ERP connector",
        environmentName: "Production",
        environmentKind: "production",
        connectorBaseUrl: "http://localhost:5190",
      },
    );

    expect(created.applicationId).toBe("app-1");
    expect(created.environmentId).toBe("env-1");
    expect(created.appKey).toBe("erp-billing");
    expect(created.publicKey).toMatch(/^pk_production_/);
    expect(insert).toHaveBeenCalledTimes(4);
    expect(audit.record).toHaveBeenCalledWith(
      expect.objectContaining({ outcome: "allowed", action: "studio.application.register" }),
    );
  });

  it("revokes approved tools for admin and denies analyst", async () => {
    const db = {
      update: vi.fn().mockReturnValue({
        set: vi.fn().mockReturnValue({
          where: vi.fn().mockReturnValue({
            returning: vi.fn().mockResolvedValue([
              { id: toolId, name: "customer.search", isApproved: false },
            ]),
          }),
        }),
      }),
    } as unknown as ZentraDatabase;
    const audit = { record: vi.fn() } as unknown as AuditService;
    const service = new StudioService(db, audit);

    await expect(
      service.revokeTool(
        {
          studioMemberId: "55555555-5555-4555-8555-555555555555",
          tenantId,
          email: "analyst@acme.test",
          role: "analyst",
        },
        toolId,
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);

    const revoked = await service.revokeTool(
      {
        studioMemberId: "66666666-6666-4666-8666-666666666666",
        tenantId,
        email: "admin@acme.test",
        role: "admin",
      },
      toolId,
    );
    expect(revoked.isApproved).toBe(false);
    expect(audit.record).toHaveBeenCalledWith(
      expect.objectContaining({ outcome: "allowed", action: "studio.tool.revoke" }),
    );
  });

  it("simulates playground chat for admin while blocking analyst", async () => {
    const db = {
      select: vi.fn().mockReturnValue({
        from: vi.fn().mockReturnValue({
          where: vi.fn().mockReturnValue({
            limit: vi.fn().mockResolvedValue([
              { id: "33333333-3333-4333-8333-333333333333", applicationId: "app-1" },
            ]),
          }),
        }),
      }),
    } as unknown as ZentraDatabase;
    const audit = { record: vi.fn() } as unknown as AuditService;
    const chat = {
      chat: vi.fn().mockResolvedValue({
        conversationId: "77777777-7777-4777-8777-777777777777",
        reply: "Found 2 overdue invoices.",
        citations: [],
        navigationActions: [],
        pendingConfirmations: [],
        structuredResults: [],
        reasoningSteps: [{ label: "invoice.search → executed", status: "allowed" }],
      }),
    } as unknown as ChatService;
    const service = new StudioService(db, audit, chat);

    await expect(
      service.simulatePlayground(
        {
          studioMemberId: "55555555-5555-4555-8555-555555555555",
          tenantId,
          email: "analyst@acme.test",
          role: "analyst",
        },
        {
          environmentId: "33333333-3333-4333-8333-333333333333",
          hostUserId: "rep-1",
          roles: ["sales_rep"],
          permissions: ["invoice.read"],
          message: "Show overdue invoices",
        },
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);

    const sim = await service.simulatePlayground(
      {
        studioMemberId: "66666666-6666-4666-8666-666666666666",
        tenantId,
        email: "admin@acme.test",
        role: "admin",
      },
      {
        environmentId: "33333333-3333-4333-8333-333333333333",
        hostUserId: "rep-1",
        roles: ["sales_rep"],
        permissions: ["invoice.read"],
        message: "Show overdue invoices",
      },
    );

    expect(sim.reply).toBe("Found 2 overdue invoices.");
    expect(audit.record).toHaveBeenCalledWith(
      expect.objectContaining({ outcome: "allowed", action: "studio.playground.simulate" }),
    );
  });
});
