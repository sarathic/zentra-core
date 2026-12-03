import { describe, expect, it, vi } from "vitest";
import { VerifiedHostContextSchema } from "@zentra/shared-types";
import { type ZentraDatabase } from "../../db/client.js";
import { AuditService } from "../audit/audit.service.js";
import { TenancyService } from "../tenancy/tenancy.service.js";
import { KnowledgeService } from "./knowledge.service.js";
import { parseOpenApiDiscovery } from "./openapi-discovery.js";

describe("OpenAPI discovery and KnowledgeService", () => {
  it("extracts OpenAPI operations as unapproved tool candidates by default", () => {
    const discovered = parseOpenApiDiscovery({
      openapi: "3.0.3",
      info: { title: "Acme CRM API", version: "1.0.0" },
      paths: {
        "/customers": {
          get: { operationId: "customer.list", summary: "List customers" },
          post: { operationId: "customer.create", summary: "Create customer" },
        },
        "/customers/{id}": {
          delete: { operationId: "customer.delete", summary: "Delete customer" },
        },
      },
    });

    expect(discovered.candidates).toHaveLength(3);
    expect(discovered.candidates.every((c) => c.isApproved === false)).toBe(true);
    expect(discovered.candidates[0]?.suggestedRiskLevel).toBe("R0");
    expect(discovered.candidates[1]?.suggestedRiskLevel).toBe("R2");
    expect(discovered.candidates[2]?.suggestedRiskLevel).toBe("R3");
  });

  it("enforces tenant and permission filtering on retrieved knowledge chunks", async () => {
    const mockDb = {
      select: vi.fn().mockReturnValue({
        from: vi.fn().mockReturnValue({
          innerJoin: vi.fn().mockReturnValue({
            where: vi.fn().mockResolvedValue([
              {
                id: "chunk-allowed",
                tenantId: "11111111-1111-4111-8111-111111111111",
                environmentId: "33333333-3333-4333-8333-333333333333",
                documentId: "doc-1",
                content: "How to search customer billing addresses.",
                embedding: null,
                title: "Customers Guide",
                sourceUri: null,
                requiredPermissions: ["customer.read"],
              },
              {
                id: "chunk-restricted",
                tenantId: "11111111-1111-4111-8111-111111111111",
                environmentId: "33333333-3333-4333-8333-333333333333",
                documentId: "doc-2",
                content: "Admin billing customer export secrets.",
                embedding: null,
                title: "Admin Billing",
                sourceUri: null,
                requiredPermissions: ["billing.admin"],
              },
              {
                id: "chunk-other-tenant",
                tenantId: "99999999-9999-4999-8999-999999999999",
                environmentId: "33333333-3333-4333-8333-333333333333",
                documentId: "doc-3",
                content: "Other tenant customer billing details.",
                embedding: null,
                title: "Other Tenant",
                sourceUri: null,
                requiredPermissions: [],
              },
            ]),
          }),
        }),
      }),
    } as unknown as ZentraDatabase;

    const service = new KnowledgeService(
      mockDb,
      {} as TenancyService,
      { record: vi.fn() } as unknown as AuditService,
    );

    const context = VerifiedHostContextSchema.parse({
      tenantId: "11111111-1111-4111-8111-111111111111",
      applicationId: "22222222-2222-4222-8222-222222222222",
      environmentId: "33333333-3333-4333-8333-333333333333",
      hostUserId: "rep-1",
      roles: ["sales_rep"],
      permissions: ["customer.read"],
    });

    const results = await service.searchKnowledge(context, {
      query: "customer billing",
      topK: 5,
    });

    expect(results.map((r) => r.chunk.id)).toEqual(["chunk-allowed"]);
  });
});
