import { Inject, Injectable, UnauthorizedException } from "@nestjs/common";
import { and, eq, isNull } from "drizzle-orm";
import { z } from "zod";
import { type VerifiedHostContext } from "@zentra/shared-types";
import { DATABASE_TOKEN } from "../../db/database.module.js";
import { type ZentraDatabase } from "../../db/client.js";
import { applicationEnvironments, sdkCredentials } from "../../db/schema.js";
import { AuditService } from "../audit/audit.service.js";
import {
  signZentraSessionToken,
  verifyHostAssertionToken,
  verifyZentraSessionToken,
} from "./token.util.js";

export const BootstrapRequestSchema = z
  .object({
    publicKey: z.string().min(4).max(128),
    hostAssertion: z.string().min(10).max(4096),
  })
  .strict();

export type BootstrapRequest = z.infer<typeof BootstrapRequestSchema>;

@Injectable()
export class AuthService {
  constructor(
    @Inject(DATABASE_TOKEN) private readonly db: ZentraDatabase,
    private readonly audit: AuditService,
  ) {}

  private getSessionSecret(): string {
    const secret = process.env.ZENTRA_SESSION_SECRET;
    if (!secret || secret.startsWith("replace-with")) {
      if (process.env.NODE_ENV === "production") {
        throw new Error("ZENTRA_SESSION_SECRET must be configured in production");
      }
      return "zentra-local-dev-session-secret-change-me";
    }
    return secret;
  }

  private getHostAssertionSecret(): string {
    const secret = process.env.ZENTRA_HOST_ASSERTION_SECRET ?? process.env.ZENTRA_SESSION_SECRET;
    if (!secret || secret.startsWith("replace-with")) {
      if (process.env.NODE_ENV === "production") {
        throw new Error("ZENTRA_HOST_ASSERTION_SECRET must be configured in production");
      }
      return "zentra-local-dev-host-assertion-secret-change-me";
    }
    return secret;
  }

  async bootstrap(input: BootstrapRequest): Promise<{ sessionToken: string; expiresAt: string }> {
    const rows = await this.db
      .select({
        credId: sdkCredentials.id,
        tenantId: sdkCredentials.tenantId,
        environmentId: sdkCredentials.environmentId,
        applicationId: applicationEnvironments.applicationId,
      })
      .from(sdkCredentials)
      .innerJoin(
        applicationEnvironments,
        eq(sdkCredentials.environmentId, applicationEnvironments.id),
      )
      .where(and(eq(sdkCredentials.publicKey, input.publicKey), isNull(sdkCredentials.revokedAt)))
      .limit(1);

    const cred = rows[0];
    if (!cred) {
      throw new UnauthorizedException("Invalid or revoked publicKey");
    }

    let assertion;
    try {
      assertion = verifyHostAssertionToken(input.hostAssertion, this.getHostAssertionSecret());
    } catch {
      await this.audit.record({
        tenantId: cred.tenantId,
        environmentId: cred.environmentId,
        actorType: "system",
        actorId: "bootstrap",
        action: "session.bootstrap",
        outcome: "denied",
        metadata: { reason: "invalid_host_assertion" },
      });
      throw new UnauthorizedException("Invalid host assertion");
    }

    const context: VerifiedHostContext = {
      tenantId: cred.tenantId,
      applicationId: cred.applicationId,
      environmentId: cred.environmentId,
      hostUserId: assertion.hostUserId,
      roles: assertion.roles,
      permissions: assertion.permissions,
      locale: assertion.locale,
    };

    const session = signZentraSessionToken(context, this.getSessionSecret());

    await this.audit.record({
      tenantId: cred.tenantId,
      environmentId: cred.environmentId,
      actorType: "host_user",
      actorId: assertion.hostUserId,
      action: "session.bootstrap",
      outcome: "allowed",
      metadata: { roles: assertion.roles },
    });

    return session;
  }

  verifyBearerToken(authorizationHeader: string | undefined): VerifiedHostContext {
    if (!authorizationHeader?.startsWith("Bearer ")) {
      throw new UnauthorizedException("Missing bearer session token");
    }
    const token = authorizationHeader.slice("Bearer ".length).trim();
    try {
      return verifyZentraSessionToken(token, this.getSessionSecret());
    } catch {
      throw new UnauthorizedException("Invalid or expired session token");
    }
  }
}
