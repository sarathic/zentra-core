import { Global, Module } from "@nestjs/common";
import { AuthController } from "./auth.controller.js";
import { ZentraAuthGuard } from "./auth.guard.js";
import { AuthService } from "./auth.service.js";

@Global()
@Module({
  controllers: [AuthController],
  providers: [AuthService, ZentraAuthGuard],
  exports: [AuthService, ZentraAuthGuard],
})
export class AuthModule {}
