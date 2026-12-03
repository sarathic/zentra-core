import { Body, Controller, Param, ParseUUIDPipe, Post } from "@nestjs/common";
import { z } from "zod";
import { ZodValidationPipe } from "../../common/zod-validation.pipe.js";
import {
  CreateApplicationSchema,
  CreateTenantSchema,
  TenancyService,
} from "./tenancy.service.js";

@Controller("v1/tenants")
export class TenancyController {
  constructor(private readonly tenancy: TenancyService) {}

  @Post()
  async createTenant(
    @Body(new ZodValidationPipe(CreateTenantSchema)) body: z.infer<typeof CreateTenantSchema>,
  ) {
    return this.tenancy.createTenant(body);
  }

  @Post(":tenantId/applications")
  async registerApplication(
    @Param("tenantId", ParseUUIDPipe) tenantId: string,
    @Body(new ZodValidationPipe(CreateApplicationSchema))
    body: z.infer<typeof CreateApplicationSchema>,
  ) {
    return this.tenancy.registerApplication(tenantId, body);
  }
}
