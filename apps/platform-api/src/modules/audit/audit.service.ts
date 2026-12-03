import { Inject, Injectable } from "@nestjs/common";
import { AuditEventInputSchema, type AuditEventInput } from "@zentra/shared-types";
import { DATABASE_TOKEN } from "../../db/database.module.js";
import { type ZentraDatabase } from "../../db/client.js";
import { auditEvents } from "../../db/schema.js";

@Injectable()
export class AuditService {
  constructor(@Inject(DATABASE_TOKEN) private readonly db: ZentraDatabase) {}

  async record(input: AuditEventInput): Promise<void> {
    const parsed = AuditEventInputSchema.parse(input);
    await this.db.insert(auditEvents).values({
      tenantId: parsed.tenantId,
      environmentId: parsed.environmentId ?? null,
      actorType: parsed.actorType,
      actorId: parsed.actorId,
      action: parsed.action,
      targetType: parsed.targetType ?? null,
      targetId: parsed.targetId ?? null,
      outcome: parsed.outcome,
      metadata: parsed.metadata,
    });
  }
}
