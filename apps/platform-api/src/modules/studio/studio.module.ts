import { Module } from "@nestjs/common";
import { ChatModule } from "../chat/chat.module.js";
import { StudioDevAuthController } from "./studio-dev-auth.controller.js";
import { StudioController } from "./studio.controller.js";
import { ZentraStudioGuard } from "./studio.guard.js";
import { StudioService } from "./studio.service.js";

@Module({
  imports: [ChatModule],
  controllers: [StudioController, StudioDevAuthController],
  providers: [StudioService, ZentraStudioGuard],
  exports: [StudioService],
})
export class StudioModule {}
