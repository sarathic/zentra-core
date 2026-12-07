import { Module } from "@nestjs/common";
import { SlidingWindowRateLimiter } from "../../common/rate-limiter.js";
import { ActionsModule } from "../actions/actions.module.js";
import { KnowledgeModule } from "../knowledge/knowledge.module.js";
import { ChatController } from "./chat.controller.js";
import { ChatService } from "./chat.service.js";

@Module({
  imports: [KnowledgeModule, ActionsModule],
  controllers: [ChatController],
  providers: [ChatService, SlidingWindowRateLimiter],
  exports: [ChatService],
})
export class ChatModule {}
