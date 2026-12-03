import { createHash, randomBytes } from "node:crypto";
import { Inject, Injectable, NotFoundException } from "@nestjs/common";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { EnvironmentKindSchema } from "@zentra/shared-types";
import { DATABASE_TOKEN } from "../../db/database.module.js";
import { type ZentraDatabase } from "../../db/client.js";
import { applicationEnvironments, applications, sdkCredentials, tenants } from "../../db/schema.js";
import { AuditService } from "../audit/audit.service.js";

export const CreateTenantSchema = z
  .object({
    slug: z.string().regex(/^[a-z0-9-]+$/).min(2).max(64),
    name: z.string().min(2).max(120),
  })
  .strict();

export const CreateApplicationSchema = z
  .object({
    appKey: z.string().regex(/^[a-z0-9][a-z0-9._-]{0,63}$/),
    name: z.string().min(1).max(120),
    description: z.string().max(1000).default(""),
    environmentName: z.string().min(1).max(64).default("development"),
    environmentKind: EnvironmentKindSchema.default("development"),
  })
  .strict();

@Injectable()
export class TenancyService {
  constructor(
    @Inject(DATABASE_TOKEN) private readonly db: ZentraDatabase,
    private readonly audit: AuditService,
  ) {}

  async createTenant(input: z.infer<typeof CreateTenantSchema>) {
    const [tenant] = await this.db
      .insert(tenants)
      .values({ slug: input.slug, name: input.name })
      .returning();
    if (!tenant) {
      throw new Error("Failed to create tenant");
    }

    await this.audit.record({
      tenantId: tenant.id,
      actorType: "system",
      actorId: "platform-api",
      action: "tenant.create",
      targetType: "tenant",
      targetId: tenant.id,
      outcome: "allowed",
      metadata: { slug: tenant.slug },
    });

    return tenant;
  }

  async registerApplication(tenantId: string, input: z.infer<typeof CreateApplicationSchema>) {
    const [tenant] = await this.db.select().from(tenants).where(eq(tenants.id, tenantId)).limit(1);
    if (!tenant) {
      throw new NotFoundException("Tenant not found");
    }

    const [app] = await this.db
      .insert(applications)
      .values({
        tenantId,
        appKey: input.appKey,
        name: input.name,
        description: input.description,
      })
      .returning();

    if (!app) {
      throw new Error("Failed to create application");
    }

    const [env] = await this.db
      .insert(applicationEnvironments)
      .values({
        tenantId,
        applicationId: app.id,
        name: input.environmentName,
        kind: input.environmentKind,
      })
      .returning();

    let publicKey: string | undefined;
    if (env) {
      publicKey = `pk_${input.environmentKind}_${randomBytes(12).toString("hex")}`;
      const rawSecret = randomBytes(24).toString("hex");
      const secretHash = createHash("sha256").update(rawSecret).digest("hex");
      await this.db.insert(sdkCredentials).values({
        tenantId,
        environmentId: env.id,
        publicKey,
        secretHash,
      });
    }

    await this.audit.record({
      tenantId,
      environmentId: env?.id,
      actorType: "system",
      actorId: "platform-api",
      action: "application.register",
      targetType: "application",
      targetId: app.id,
      outcome: "allowed",
      metadata: { appKey: app.appKey, environment: env?.name },
    });

    return { application: app, environment: env, publicKey };
  }

  async getEnvironmentForTenant(tenantId: string, environmentId: string) {
    const [env] = await this.db
      .select()
      .from(applicationEnvironments)
      .where(
        and(
          eq(applicationEnvironments.id, environmentId),
          eq(applicationEnvironments.tenantId, tenantId),
        ),
      )
      .limit(1);

    if (!env) {
      throw new NotFoundException("Application environment not found for tenant");
    }

    return env;
  }
}
