import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Req,
  Res,
  UnauthorizedException,
  UseGuards,
} from "@nestjs/common";
import { ZodValidationPipe } from "../../common/zod-validation.pipe.js";
import { type AuthenticatedRequest, ZentraAuthGuard } from "../auth/auth.guard.js";
import {
  ChatRequestSchema,
  ChatService,
  type ChatRequest,
  type ChatResponse,
} from "./chat.service.js";

interface SseWritableResponse {
  setHeader(name: string, value: string): void;
  write(chunk: string): boolean;
  end(): void;
}

@Controller("v1")
@UseGuards(ZentraAuthGuard)
export class ChatController {
  constructor(private readonly chatService: ChatService) {}

  @Post("chat")
  async chat(
    @Req() req: AuthenticatedRequest,
    @Body(new ZodValidationPipe(ChatRequestSchema)) body: ChatRequest,
  ): Promise<ChatResponse> {
    if (!req.zentraContext) {
      throw new UnauthorizedException("Missing verified host context");
    }
    return this.chatService.chat(req.zentraContext, body);
  }

  @Post("chat/stream")
  async streamChat(
    @Req() req: AuthenticatedRequest,
    @Res() res: SseWritableResponse,
    @Body(new ZodValidationPipe(ChatRequestSchema)) body: ChatRequest,
  ): Promise<void> {
    if (!req.zentraContext) {
      throw new UnauthorizedException("Missing verified host context");
    }
    const result = await this.chatService.chat(req.zentraContext, body);

    res.setHeader("Content-Type", "text/event-stream");
    res.setHeader("Cache-Control", "no-cache");
    res.setHeader("Connection", "keep-alive");

    res.write(`event: meta\ndata: ${JSON.stringify({ conversationId: result.conversationId })}\n\n`);
    res.write(`event: message\ndata: ${JSON.stringify({ content: result.reply })}\n\n`);
    for (const citation of result.citations) {
      res.write(`event: citation\ndata: ${JSON.stringify(citation)}\n\n`);
    }
    for (const action of result.navigationActions) {
      res.write(`event: navigation\ndata: ${JSON.stringify(action)}\n\n`);
    }
    res.write(`event: done\ndata: ${JSON.stringify({ ok: true })}\n\n`);
    res.end();
  }

  @Get("conversations/:conversationId/messages")
  async getMessages(
    @Req() req: AuthenticatedRequest,
    @Param("conversationId", ParseUUIDPipe) conversationId: string,
  ) {
    if (!req.zentraContext) {
      throw new UnauthorizedException("Missing verified host context");
    }
    return this.chatService.getConversationMessages(req.zentraContext, conversationId);
  }
}
