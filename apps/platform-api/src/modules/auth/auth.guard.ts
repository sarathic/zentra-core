import {
  type CanActivate,
  type ExecutionContext,
  Injectable,
} from "@nestjs/common";
import { type VerifiedHostContext } from "@zentra/shared-types";
import { AuthService } from "./auth.service.js";

export interface AuthenticatedRequest {
  headers: Record<string, string | string[] | undefined>;
  zentraContext?: VerifiedHostContext;
}

@Injectable()
export class ZentraAuthGuard implements CanActivate {
  constructor(private readonly auth: AuthService) {}

  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const rawHeader = req.headers.authorization;
    const authHeader = Array.isArray(rawHeader) ? rawHeader[0] : rawHeader;
    req.zentraContext = this.auth.verifyBearerToken(authHeader);
    return true;
  }
}
