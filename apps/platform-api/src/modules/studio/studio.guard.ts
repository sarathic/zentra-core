import {
  type CanActivate,
  type ExecutionContext,
  Injectable,
  UnauthorizedException,
} from "@nestjs/common";
import { type VerifiedStudioMember, verifyStudioMemberToken } from "../auth/token.util.js";

export interface StudioAuthenticatedRequest {
  headers: Record<string, string | string[] | undefined>;
  studioMember?: VerifiedStudioMember;
}

@Injectable()
export class ZentraStudioGuard implements CanActivate {
  private getStudioSecret(): string {
    const secret = process.env.ZENTRA_STUDIO_SECRET;
    if (!secret || secret.startsWith("replace-with")) {
      if (process.env.NODE_ENV === "production") {
        throw new Error("ZENTRA_STUDIO_SECRET must be configured in production");
      }
      return "zentra-local-dev-studio-secret-change-me";
    }
    return secret;
  }

  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest<StudioAuthenticatedRequest>();
    const rawHeader = req.headers.authorization;
    const authHeader = Array.isArray(rawHeader) ? rawHeader[0] : rawHeader;
    if (!authHeader?.startsWith("Bearer ")) {
      throw new UnauthorizedException("Missing Studio bearer token");
    }

    const token = authHeader.slice("Bearer ".length).trim();
    try {
      req.studioMember = verifyStudioMemberToken(token, this.getStudioSecret());
      return true;
    } catch {
      throw new UnauthorizedException("Invalid or expired Studio token");
    }
  }
}
