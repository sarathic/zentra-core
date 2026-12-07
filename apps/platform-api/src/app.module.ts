import { Module } from "@nestjs/common";
import { DatabaseModule } from "./db/database.module.js";
import { ActionsModule } from "./modules/actions/actions.module.js";
import { AuditModule } from "./modules/audit/audit.module.js";
import { AuthModule } from "./modules/auth/auth.module.js";
import { ChatModule } from "./modules/chat/chat.module.js";
import { HealthModule } from "./modules/health/health.module.js";
import { KnowledgeModule } from "./modules/knowledge/knowledge.module.js";
import { ManifestsModule } from "./modules/manifests/manifests.module.js";
import { StudioModule } from "./modules/studio/studio.module.js";
import { TenancyModule } from "./modules/tenancy/tenancy.module.js";

@Module({
  imports: [
    DatabaseModule,
    AuditModule,
    AuthModule,
    HealthModule,
    TenancyModule,
    ManifestsModule,
    ChatModule,
    KnowledgeModule,
    ActionsModule,
    StudioModule,
  ],
})
export class AppModule {}
