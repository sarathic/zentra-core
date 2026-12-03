import { BadRequestException, NotFoundException } from "@nestjs/common";
import { describe, expect, it, vi } from "vitest";
import { type ZentraDatabase } from "../../db/client.js";
import { AuditService } from "../audit/audit.service.js";
import { TenancyService } from "../tenancy/tenancy.service.js";
import { ManifestsService } from "./manifests.service.js";

describe("ManifestsService", () => {
  const tenantId = "11111111-1111-4111-8111-111111111111";
  const environmentId = "33333333-3333-4333-8333-333333333333";

  it("denies and audits manifests with structural duplicates", async () => {
    const mockDb = {} as ZentraDatabase;
    const mockTenancy = {
      getEnvironmentForTenant: vi.fn().mockResolvedValue({ id: environmentId, tenantId }),
    } as unknown as TenancyService;
    const mockAudit = {
      record: vi.fn().mockResolvedValue(undefined),
    } as unknown as AuditService;

    const service = new ManifestsService(mockDb, mockTenancy, mockAudit);

    await expect(
      service.syncManifest({
        tenantId,
        environmentId,
        manifest: {
          appKey: "acme-crm",
          name: "Acme CRM",
          version: "1.0.0",
          modules: [
            { key: "customers", name: "Customers", description: "A" },
            { key: "customers", name: "Customers Dup", description: "B" },
          ],
        },
      }),
    ).rejects.toBeInstanceOf(BadRequestException);

    expect(mockAudit.record).toHaveBeenCalledWith(
      expect.objectContaining({
        tenantId,
        environmentId,
        action: "manifest.sync",
        outcome: "denied",
      }),
    );
  });

  it("rejects manifest sync when environment does not belong to tenant", async () => {
    const mockDb = {} as ZentraDatabase;
    const mockTenancy = {
      getEnvironmentForTenant: vi.fn().mockRejectedValue(new NotFoundException()),
    } as unknown as TenancyService;
    const mockAudit = {
      record: vi.fn(),
    } as unknown as AuditService;

    const service = new ManifestsService(mockDb, mockTenancy, mockAudit);

    await expect(
      service.syncManifest({
        tenantId,
        environmentId,
        manifest: {
          appKey: "acme-crm",
          name: "Acme CRM",
          version: "1.0.0",
        },
      }),
    ).rejects.toBeInstanceOf(NotFoundException);

    expect(mockAudit.record).not.toHaveBeenCalled();
  });
});
