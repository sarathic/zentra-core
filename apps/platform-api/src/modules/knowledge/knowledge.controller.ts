import { Body, Controller, Post, Req, UnauthorizedException, UseGuards } from "@nestjs/common";
import { ZodValidationPipe } from "../../common/zod-validation.pipe.js";
import { type AuthenticatedRequest, ZentraAuthGuard } from "../auth/auth.guard.js";
import {
  ImportOpenApiRequestSchema,
  IngestDocumentRequestSchema,
  KnowledgeService,
  SearchKnowledgeRequestSchema,
  type ImportOpenApiRequest,
  type IngestDocumentRequest,
  type SearchKnowledgeRequest,
} from "./knowledge.service.js";

@Controller("v1/knowledge")
export class KnowledgeController {
  constructor(private readonly knowledge: KnowledgeService) {}

  @Post("ingest")
  async ingest(
    @Body(new ZodValidationPipe(IngestDocumentRequestSchema)) body: IngestDocumentRequest,
  ) {
    return this.knowledge.ingestDocument(body);
  }

  @Post("openapi-import")
  async importOpenApi(
    @Body(new ZodValidationPipe(ImportOpenApiRequestSchema)) body: ImportOpenApiRequest,
  ) {
    return this.knowledge.importOpenApi(body);
  }

  @Post("search")
  @UseGuards(ZentraAuthGuard)
  async search(
    @Req() req: AuthenticatedRequest,
    @Body(new ZodValidationPipe(SearchKnowledgeRequestSchema)) body: SearchKnowledgeRequest,
  ) {
    if (!req.zentraContext) {
      throw new UnauthorizedException("Missing verified host context");
    }
    return this.knowledge.searchKnowledge(req.zentraContext, body);
  }
}
