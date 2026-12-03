import { ForbiddenException, NotFoundException } from "@nestjs/common";
import { describe, expect, it, vi } from "vitest";
import { type HostConnectorClient } from "@zentra/connector-contract";
import { computeCanonicalArgsHash } from "@zentra/policy-engine";
import { VerifiedHostContextSchema } from "@zentra/shared-types";
import { type ZentraDatabase } from "../../db/client.js";
import { AuditService } from "../audit/audit.service.js";
import { ActionsService } from "./actions.service.js";

const tenantId = "11111111-1111-4111-8111-111111111111";
const environmentId = "33333333-3333-4333-8333-333333333333";
const conversationId = "55555555-5555-4555-8555-555555555555";

const repContext = VerifiedHostContextSchema.parse({
  tenantId,
  applicationId: "22222222-2222-4222-8222-222222222222",
  environmentId,
  hostUserId: "rep-1",
  roles: ["sales_rep"],
  permissions: ["customer.read"],
});

const adminContext = VerifiedHostContextSchema.parse({
  tenantId,
  applicationId: "22222222-2222-4222-8222-222222222222",
  environmentId,
  hostUserId: "admin-1",
  roles: ["admin"],
  permissions: ["customer.read", "customer.write"],
});

function mockToolSelectChain(options: {
  idempotencyRow?: { id: string; outcome: string } | null;
  toolRow?: Record<string, unknown> | null;
  connectorRow?: { baseUrl: string } | null;
  verRow?: Record<string, unknown> | null;
  permRows?: Array<{ permissionKey: string }>;
  confirmationRow?: Record<string, unknown> | null;
}) {
  const selectQueue: unknown[][] = [];
  if (options.idempotencyRow !== undefined) {
    selectQueue.push(options.idempotencyRow ? [options.idempotencyRow] : []);
  }
  if (options.confirmationRow !== undefined) {
    selectQueue.push(options.confirmationRow ? [options.confirmationRow] : []);
  }
  if (options.toolRow !== undefined) {
    selectQueue.push(options.toolRow ? [options.toolRow] : []);
  }
  if (options.connectorRow !== undefined) {
    selectQueue.push(options.connectorRow ? [options.connectorRow] : []);
  }
  if (options.verRow !== undefined) {
    selectQueue.push(options.verRow ? [options.verRow] : []);
  }
  if (options.permRows !== undefined) {
    selectQueue.push(options.permRows);
  }

  let callIndex = 0;
  const nextResult = () => {
    const val = selectQueue[callIndex] ?? [];
    callIndex += 1;
    return val;
  };

  const makeChain = () => ({
    from: vi.fn().mockReturnValue({
      innerJoin: vi.fn().mockReturnValue({
        where: vi.fn().mockReturnValue({
          limit: vi.fn().mockImplementation(async () => nextResult()),
        }),
      }),
      where: vi.fn().mockImplementation(() => {
        const res = nextResult();
        return {
          limit: vi.fn().mockResolvedValue(res),
          orderBy: vi.fn().mockReturnValue({
            limit: vi.fn().mockResolvedValue(res),
          }),
          then: (resolve: (v: unknown) => void) => Promise.resolve(res).then(resolve),
        };
      }),
    }),
  });

  const insertMock = vi.fn().mockReturnValue({
    values: vi.fn().mockReturnValue({
      returning: vi.fn().mockResolvedValue([{ id: "66666666-6666-4666-8666-666666666666" }]),
    }),
  });

  const updateMock = vi.fn().mockReturnValue({
    set: vi.fn().mockReturnValue({
      where: vi.fn().mockResolvedValue(undefined),
    }),
  });

  return {
    select: vi.fn().mockImplementation(makeChain),
    insert: insertMock,
    update: updateMock,
  } as unknown as ZentraDatabase;
}

describe("ActionsService (Action Gateway)", () => {
  it("executes approved R0 read tool and redacts sensitive fields from connector output", async () => {
    const db = mockToolSelectChain({
      toolRow: {
        id: "t1",
        name: "customer.search",
        riskLevel: "R0",
        requiresConfirmation: false,
        isApproved: true,
        connectorId: "conn1",
      },
      connectorRow: { baseUrl: "http://localhost:5174" },
      verRow: {
        version: "1.0.0",
        inputSchema: {
          type: "object",
          properties: { query: { type: "string" } },
          required: ["query"],
          additionalProperties: false,
        },
        timeoutMs: 5000,
      },
      permRows: [{ permissionKey: "customer.read" }],
    });

    const connector: HostConnectorClient = {
      execute: vi.fn().mockResolvedValue({
        ok: true,
        data: { customers: [{ name: "Acme", apiKey: "secret-123" }] },
      }),
    };
    const audit = { record: vi.fn() } as unknown as AuditService;
    const service = new ActionsService(db, connector, audit);

    const res = await service.proposeOrExecute(repContext, {
      conversationId,
      toolName: "customer.search",
      args: { query: "Acme" },
    });

    expect(res.status).toBe("executed");
    if (res.status === "executed") {
      expect(res.data).toEqual({ customers: [{ name: "Acme", apiKey: "[REDACTED]" }] });
    }
  });

  it("denies unregistered tools and records an audit event", async () => {
    const db = mockToolSelectChain({ toolRow: null });
    const connector: HostConnectorClient = { execute: vi.fn() };
    const audit = { record: vi.fn() } as unknown as AuditService;
    const service = new ActionsService(db, connector, audit);

    await expect(
      service.proposeOrExecute(repContext, {
        conversationId,
        toolName: "db.raw_sql",
        args: {},
      }),
    ).rejects.toBeInstanceOf(ForbiddenException);

    expect(connector.execute).not.toHaveBeenCalled();
    expect(audit.record).toHaveBeenCalledWith(
      expect.objectContaining({ action: "tool.db.raw_sql", outcome: "denied" }),
    );
  });

  it("returns confirmation_required for R2 sensitive writes without executing immediately", async () => {
    const db = mockToolSelectChain({
      toolRow: {
        id: "t2",
        name: "customer.update",
        riskLevel: "R2",
        requiresConfirmation: true,
        isApproved: true,
        connectorId: "conn1",
      },
      connectorRow: { baseUrl: "http://localhost:5174" },
      verRow: {
        version: "1.0.0",
        inputSchema: {
          type: "object",
          properties: { customerId: { type: "string" }, phone: { type: "string" } },
          required: ["customerId", "phone"],
          additionalProperties: false,
        },
        timeoutMs: 5000,
      },
      permRows: [{ permissionKey: "customer.write" }],
    });

    const connector: HostConnectorClient = { execute: vi.fn() };
    const audit = { record: vi.fn() } as unknown as AuditService;
    const service = new ActionsService(db, connector, audit);

    const res = await service.proposeOrExecute(adminContext, {
      conversationId,
      toolName: "customer.update",
      args: { customerId: "cust_1", phone: "+1-555-0199" },
    });

    expect(res.status).toBe("confirmation_required");
    expect(connector.execute).not.toHaveBeenCalled();
  });

  it("blocks confirmation execution if user permission was revoked after preparation", async () => {
    const args = { customerId: "cust_1", phone: "+1-555-0199" };
    const db = mockToolSelectChain({
      confirmationRow: {
        confirmationId: "77777777-7777-4777-8777-777777777777",
        invocationId: "88888888-8888-4888-8888-888888888888",
        status: "pending",
        expiresAt: new Date(Date.now() + 60_000),
        previewPayload: {
          args,
          argsHash: computeCanonicalArgsHash(args),
        },
        conversationId,
        toolName: "customer.update",
      },
      toolRow: {
        id: "t2",
        name: "customer.update",
        riskLevel: "R2",
        requiresConfirmation: true,
        isApproved: true,
        connectorId: "conn1",
      },
      connectorRow: { baseUrl: "http://localhost:5174" },
      verRow: { version: "1.0.0", inputSchema: { type: "object" }, timeoutMs: 5000 },
      permRows: [{ permissionKey: "customer.write" }],
    });

    const connector: HostConnectorClient = { execute: vi.fn() };
    const audit = { record: vi.fn() } as unknown as AuditService;
    const service = new ActionsService(db, connector, audit);

    // Confirm with repContext that lacks customer.write (simulating revoked permission)
    await expect(
      service.confirmAndExecute(repContext, {
        confirmationId: "77777777-7777-4777-8777-777777777777",
        decision: "confirm",
      }),
    ).rejects.toBeInstanceOf(ForbiddenException);

    expect(connector.execute).not.toHaveBeenCalled();
  });

  it("returns idempotent_replay for duplicate idempotencyKey without calling connector twice", async () => {
    const db = mockToolSelectChain({
      idempotencyRow: { id: "99999999-9999-4999-8999-999999999999", outcome: "succeeded" },
    });
    const connector: HostConnectorClient = { execute: vi.fn() };
    const audit = { record: vi.fn() } as unknown as AuditService;
    const service = new ActionsService(db, connector, audit);

    const res = await service.proposeOrExecute(adminContext, {
      conversationId,
      toolName: "customer.update",
      args: { customerId: "cust_1", phone: "+1-555-0199" },
      idempotencyKey: "req-12345",
    });

    expect(res).toEqual({
      status: "idempotent_replay",
      invocationId: "99999999-9999-4999-8999-999999999999",
    });
    expect(connector.execute).not.toHaveBeenCalled();
  });

  it("blocks cross-user confirmation IDOR attempts with NotFoundException", async () => {
    const db = mockToolSelectChain({ confirmationRow: null });
    const connector: HostConnectorClient = { execute: vi.fn() };
    const audit = { record: vi.fn() } as unknown as AuditService;
    const service = new ActionsService(db, connector, audit);

    await expect(
      service.confirmAndExecute(repContext, {
        confirmationId: "77777777-7777-4777-8777-777777777777",
        decision: "confirm",
      }),
    ).rejects.toBeInstanceOf(NotFoundException);
  });
});
