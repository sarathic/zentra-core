import { Module } from "@nestjs/common";
import { TenancyModule } from "../tenancy/tenancy.module.js";
import { ManifestsController } from "./manifests.controller.js";
import { ManifestsService } from "./manifests.service.js";

@Module({
  imports: [TenancyModule],
  controllers: [ManifestsController],
  providers: [ManifestsService],
  exports: [ManifestsService],
})
export class ManifestsModule {}
