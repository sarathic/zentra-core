import { Body, Controller, Post } from "@nestjs/common";
import { ZodValidationPipe } from "../../common/zod-validation.pipe.js";
import { AuthService, BootstrapRequestSchema, type BootstrapRequest } from "./auth.service.js";

@Controller("v1/bootstrap")
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Post()
  async bootstrap(
    @Body(new ZodValidationPipe(BootstrapRequestSchema)) body: BootstrapRequest,
  ): Promise<{ sessionToken: string; expiresAt: string }> {
    return this.auth.bootstrap(body);
  }
}
