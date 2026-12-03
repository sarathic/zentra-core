import { Body, Controller, Post, Req, UnauthorizedException, UseGuards } from "@nestjs/common";
import { ZodValidationPipe } from "../../common/zod-validation.pipe.js";
import { type AuthenticatedRequest, ZentraAuthGuard } from "../auth/auth.guard.js";
import {
  ActionsService,
  ConfirmActionRequestSchema,
  ExecuteActionRequestSchema,
  type ConfirmActionRequest,
  type ExecuteActionRequest,
} from "./actions.service.js";

@Controller("v1/actions")
@UseGuards(ZentraAuthGuard)
export class ActionsController {
  constructor(private readonly actions: ActionsService) {}

  @Post("execute")
  async execute(
    @Req() req: AuthenticatedRequest,
    @Body(new ZodValidationPipe(ExecuteActionRequestSchema)) body: ExecuteActionRequest,
  ) {
    if (!req.zentraContext) {
      throw new UnauthorizedException("Missing verified host context");
    }
    return this.actions.proposeOrExecute(req.zentraContext, body);
  }

  @Post("confirm")
  async confirm(
    @Req() req: AuthenticatedRequest,
    @Body(new ZodValidationPipe(ConfirmActionRequestSchema)) body: ConfirmActionRequest,
  ) {
    if (!req.zentraContext) {
      throw new UnauthorizedException("Missing verified host context");
    }
    return this.actions.confirmAndExecute(req.zentraContext, body);
  }
}
