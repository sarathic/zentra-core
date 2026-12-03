import { createHash } from "node:crypto";
import { BadRequestException, Inject, Injectable } from "@nestjs/common";
import { validateAndNormalizeManifest, type ApplicationManifest } from "@zentra/manifest";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { DATABASE_TOKEN } from "../../db/database.module.js";
import { type ZentraDatabase } from "../../db/client.js";
import { manifestVersions, modules, routes } from "../../db/schema.js";
import { AuditService } from "../audit/audit.service.js";
import { TenancyService } from "../tenancy/tenancy.service.js";

export const SyncManifestRequestSchema = z
  .object({
    tenantId: z.string().uuid(),
    environmentId: z.string().uuid(),
    manifest: z.unknown(),
  })
  .strict();

export type SyncManifestRequest = z.infer<typeof SyncManifestRequestSchema>;

@Injectable()
export class ManifestsService {
  constructor(
    @Inject(DATABASE_TOKEN) private readonly db: ZentraDatabase,
    private readonly tenancy: TenancyService,
    private readonly audit: AuditService,
  ) {}

  async syncManifest(
    request: SyncManifestRequest,
  ): Promise<{ manifestVersionId: string; moduleCount: number; routeCount: number }> {
    await this.tenancy.getEnvironmentForTenant(request.tenantId, request.environmentId);

    const normalized = validateAndNormalizeManifest(request.manifest);
    if (normalized.issues.length > 0) {
      await this.audit.record({
        tenantId: request.tenantId,
        environmentId: request.environmentId,
        actorType: "system",
        actorId: "manifest-sync",
        action: "manifest.sync",
        targetType: "manifest",
        outcome: "denied",
        metadata: { issues: normalized.issues },
      });
      throw new BadRequestException({
        message: "Manifest contains structural conflicts",
        issues: normalized.issues,
      });
    }

    return this.persistManifest(request.tenantId, request.environmentId, normalized.manifest);
  }

  private async persistManifest(
    tenantId: string,
    environmentId: string,
    manifest: ApplicationManifest,
  ): Promise<{ manifestVersionId: string; moduleCount: number; routeCount: number }> {
    const serialized = JSON.stringify(manifest);
    const checksum = createHash("sha256").update(serialized).digest("hex");

    await this.db
      .update(manifestVersions)
      .set({ isActive: false })
      .where(
        and(
          eq(manifestVersions.tenantId, tenantId),
          eq(manifestVersions.environmentId, environmentId),
        ),
      );

    const [versionRow] = await this.db
      .insert(manifestVersions)
      .values({
        tenantId,
        environmentId,
        version: manifest.version,
        sdkVersion: manifest.sdkVersion,
        checksum,
        payload: manifest,
        isActive: true,
      })
      .returning();

    if (!versionRow) {
      throw new Error("Failed to persist manifest version");
    }

    let routeCount = 0;
    for (const mod of manifest.modules) {
      const [modRow] = await this.db
        .insert(modules)
        .values({
          tenantId,
          environmentId,
          moduleKey: mod.key,
          name: mod.name,
          description: mod.description,
          metadata: { glossaryTerms: mod.glossaryTerms },
        })
        .onConflictDoUpdate({
          target: [modules.environmentId, modules.moduleKey],
          set: {
            name: mod.name,
            description: mod.description,
            metadata: { glossaryTerms: mod.glossaryTerms },
            updatedAt: new Date(),
          },
        })
        .returning();

      if (!modRow) {
        continue;
      }

      for (const route of mod.routes) {
        routeCount += 1;
        await this.db
          .insert(routes)
          .values({
            tenantId,
            moduleId: modRow.id,
            routeKey: route.key,
            path: route.path,
            label: route.label,
            description: route.description,
            requiredPermissions: route.requiredPermissions,
          })
          .onConflictDoUpdate({
            target: [routes.moduleId, routes.routeKey],
            set: {
              path: route.path,
              label: route.label,
              description: route.description,
              requiredPermissions: route.requiredPermissions,
            },
          });
      }
    }

    await this.audit.record({
      tenantId,
      environmentId,
      actorType: "system",
      actorId: "manifest-sync",
      action: "manifest.sync",
      targetType: "manifest_version",
      targetId: versionRow.id,
      outcome: "allowed",
      metadata: {
        appKey: manifest.appKey,
        version: manifest.version,
        moduleCount: manifest.modules.length,
        routeCount,
      },
    });

    return {
      manifestVersionId: versionRow.id,
      moduleCount: manifest.modules.length,
      routeCount,
    };
  }
}
