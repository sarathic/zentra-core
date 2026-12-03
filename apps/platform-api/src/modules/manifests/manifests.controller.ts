import { Body, Controller, Post } from "@nestjs/common";
import { ZodValidationPipe } from "../../common/zod-validation.pipe.js";
import {
  ManifestsService,
  SyncManifestRequestSchema,
  type SyncManifestRequest,
} from "./manifests.service.js";

@Controller("v1/manifests")
export class ManifestsController {
  constructor(private readonly manifests: ManifestsService) {}

  @Post("sync")
  async syncManifest(
    @Body(new ZodValidationPipe(SyncManifestRequestSchema)) body: SyncManifestRequest,
  ) {
    return this.manifests.syncManifest(body);
  }
}
