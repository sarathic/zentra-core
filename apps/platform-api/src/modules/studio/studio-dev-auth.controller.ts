import { Body, Controller, ForbiddenException, Inject, NotFoundException, Post } from "@nestjs/common";
import { asc } from "drizzle-orm";
import { z } from "zod";
import { StudioRoleSchema } from "@zentra/shared-types";
import { ZodValidationPipe } from "../../common/zod-validation.pipe.js";
import { DATABASE_TOKEN } from "../../db/database.module.js";
import { type ZentraDatabase } from "../../db/client.js";
import { tenants } from "../../db/schema.js";
import { signStudioMemberToken } from "../auth/token.util.js";
import { isStudioDevSessionAllowed } from "./studio-dev-session.js";

const DevSessionRequestSchema = z
  .object({
    role: StudioRoleSchema.default("admin"),
  })
  .strict();

@Controller("v1/studio/dev-session")
export class StudioDevAuthController {
  constructor(@Inject(DATABASE_TOKEN) private readonly db: ZentraDatabase) {}

  @Post()
  async createDevSession(
    @Body(new ZodValidationPipe(DevSessionRequestSchema)) body: z.infer<typeof DevSessionRequestSchema>,
  ): Promise<{ token: string; tenantId: string; role: string }> {
    if (!isStudioDevSessionAllowed()) {
      throw new ForbiddenException("Dev session endpoint is disabled in production");
    }

    const [tenant] = await this.db.select().from(tenants).orderBy(asc(tenants.createdAt)).limit(1);
    if (!tenant) {
      throw new NotFoundException("No tenant found; run db:seed first");
    }

    const secret = process.env.ZENTRA_STUDIO_SECRET ?? "zentra-local-dev-studio-secret-change-me";
    const token = signStudioMemberToken(
      {
        studioMemberId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
        tenantId: tenant.id,
        email: `${body.role}@${tenant.slug}.local`,
        role: body.role,
      },
      secret,
      86400,
    );

    return { token, tenantId: tenant.id, role: body.role };
  }
}
