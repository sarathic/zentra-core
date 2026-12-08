import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Req,
  UnauthorizedException,
  UseGuards,
} from "@nestjs/common";
import { z } from "zod";
import { ZodValidationPipe } from "../../common/zod-validation.pipe.js";
import { type StudioAuthenticatedRequest, ZentraStudioGuard } from "./studio.guard.js";
import {
  AddDomainSchema,
  RegisterStudioAppSchema,
  SimulatePlaygroundSchema,
  StudioService,
} from "./studio.service.js";

@Controller("v1/studio")
@UseGuards(ZentraStudioGuard)
export class StudioController {
  constructor(private readonly studio: StudioService) {}

  @Get("overview")
  async getOverview(@Req() req: StudioAuthenticatedRequest) {
    if (!req.studioMember) {
      throw new UnauthorizedException();
    }
    return this.studio.getOverview(req.studioMember);
  }

  @Get("tools")
  async listTools(@Req() req: StudioAuthenticatedRequest) {
    if (!req.studioMember) {
      throw new UnauthorizedException();
    }
    return this.studio.listTools(req.studioMember);
  }

  @Post("tools/:toolId/approve")
  async approveTool(
    @Req() req: StudioAuthenticatedRequest,
    @Param("toolId", ParseUUIDPipe) toolId: string,
  ) {
    if (!req.studioMember) {
      throw new UnauthorizedException();
    }
    return this.studio.approveTool(req.studioMember, toolId);
  }

  @Post("tools/:toolId/revoke")
  async revokeTool(
    @Req() req: StudioAuthenticatedRequest,
    @Param("toolId", ParseUUIDPipe) toolId: string,
  ) {
    if (!req.studioMember) {
      throw new UnauthorizedException();
    }
    return this.studio.revokeTool(req.studioMember, toolId);
  }

  @Get("knowledge-sources")
  async listKnowledgeSources(@Req() req: StudioAuthenticatedRequest) {
    if (!req.studioMember) {
      throw new UnauthorizedException();
    }
    return this.studio.listKnowledgeSources(req.studioMember);
  }

  @Get("audit-logs")
  async listAuditLogs(
    @Req() req: StudioAuthenticatedRequest,
    @Query("limit") limitRaw?: string,
  ) {
    if (!req.studioMember) {
      throw new UnauthorizedException();
    }
    const raw = limitRaw ? Number(limitRaw) : 50;
    const limit = Number.isFinite(raw) ? Math.min(Math.max(1, Math.trunc(raw)), 200) : 50;
    return this.studio.listAuditLogs(req.studioMember, limit);
  }

  @Get("conversations")
  async listConversations(
    @Req() req: StudioAuthenticatedRequest,
    @Query("limit") limitRaw?: string,
  ) {
    if (!req.studioMember) {
      throw new UnauthorizedException();
    }
    const raw = limitRaw ? Number(limitRaw) : 50;
    const limit = Number.isFinite(raw) ? Math.min(Math.max(1, Math.trunc(raw)), 200) : 50;
    return this.studio.listConversations(req.studioMember, limit);
  }

  @Post("domains")
  async addDomain(
    @Req() req: StudioAuthenticatedRequest,
    @Body(new ZodValidationPipe(AddDomainSchema)) body: z.infer<typeof AddDomainSchema>,
  ) {
    if (!req.studioMember) {
      throw new UnauthorizedException();
    }
    return this.studio.addAllowedDomain(req.studioMember, body);
  }

  @Post("applications")
  async registerApplication(
    @Req() req: StudioAuthenticatedRequest,
    @Body(new ZodValidationPipe(RegisterStudioAppSchema))
    body: z.infer<typeof RegisterStudioAppSchema>,
  ) {
    if (!req.studioMember) {
      throw new UnauthorizedException();
    }
    return this.studio.registerApplication(req.studioMember, body);
  }

  @Post("playground/simulate")
  async simulatePlayground(
    @Req() req: StudioAuthenticatedRequest,
    @Body(new ZodValidationPipe(SimulatePlaygroundSchema))
    body: z.infer<typeof SimulatePlaygroundSchema>,
  ) {
    if (!req.studioMember) {
      throw new UnauthorizedException();
    }
    return this.studio.simulatePlayground(req.studioMember, body);
  }
}
