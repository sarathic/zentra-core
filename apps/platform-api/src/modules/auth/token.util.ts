import { createHmac, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import {
  StudioRoleSchema,
  VerifiedHostContextSchema,
  type StudioRole,
  type VerifiedHostContext,
} from "@zentra/shared-types";

const HostAssertionPayloadSchema = z.object({
  hostUserId: z.string().min(1).max(200),
  roles: z.array(z.string().min(1).max(100)).default([]),
  permissions: z.array(z.string().min(1).max(150)).default([]),
  locale: z.string().min(2).max(20).default("en"),
  exp: z.number().int().positive(),
});

export type HostAssertionPayload = z.infer<typeof HostAssertionPayloadSchema>;

function toBase64Url(input: Buffer | string): string {
  return Buffer.from(input).toString("base64url");
}

function fromBase64Url(input: string): string {
  return Buffer.from(input, "base64url").toString("utf8");
}

function signHs256(signingInput: string, secret: string): string {
  return createHmac("sha256", secret).update(signingInput).digest("base64url");
}

function verifyHs256(token: string, secret: string): unknown {
  const parts = token.split(".");
  if (parts.length !== 3) {
    throw new Error("Malformed token");
  }
  const [headerB64, payloadB64, sigB64] = parts;
  if (!headerB64 || !payloadB64 || !sigB64) {
    throw new Error("Malformed token");
  }

  const expectedSig = signHs256(`${headerB64}.${payloadB64}`, secret);
  const actualBuf = Buffer.from(sigB64);
  const expectedBuf = Buffer.from(expectedSig);
  if (actualBuf.length !== expectedBuf.length || !timingSafeEqual(actualBuf, expectedBuf)) {
    throw new Error("Invalid token signature");
  }

  const payloadJson: unknown = JSON.parse(fromBase64Url(payloadB64));
  return payloadJson;
}

export function createHs256Token(payload: Record<string, unknown>, secret: string): string {
  const header = toBase64Url(JSON.stringify({ alg: "HS256", typ: "JWT" }));
  const body = toBase64Url(JSON.stringify(payload));
  const sig = signHs256(`${header}.${body}`, secret);
  return `${header}.${body}.${sig}`;
}

export function verifyHostAssertionToken(
  token: string,
  secret: string,
  nowSeconds = Math.floor(Date.now() / 1000),
): HostAssertionPayload {
  const raw = verifyHs256(token, secret);
  const parsed = HostAssertionPayloadSchema.parse(raw);
  if (parsed.exp <= nowSeconds) {
    throw new Error("Host assertion token expired");
  }
  return parsed;
}

const SessionJwtSchema = VerifiedHostContextSchema.extend({
  exp: z.number().int().positive(),
});

export function signZentraSessionToken(
  context: VerifiedHostContext,
  secret: string,
  ttlSeconds = 900,
): { sessionToken: string; expiresAt: string } {
  const exp = Math.floor(Date.now() / 1000) + ttlSeconds;
  const sessionToken = createHs256Token({ ...context, exp }, secret);
  return {
    sessionToken,
    expiresAt: new Date(exp * 1000).toISOString(),
  };
}

export function verifyZentraSessionToken(
  token: string,
  secret: string,
  nowSeconds = Math.floor(Date.now() / 1000),
): VerifiedHostContext {
  const raw = verifyHs256(token, secret);
  const parsed = SessionJwtSchema.parse(raw);
  if (parsed.exp <= nowSeconds) {
    throw new Error("Session token expired");
  }
  const { exp: _exp, ...context } = parsed;
  return VerifiedHostContextSchema.parse(context);
}

const StudioMemberJwtSchema = z.object({
  studioMemberId: z.string().uuid(),
  tenantId: z.string().uuid(),
  email: z.string().email(),
  role: StudioRoleSchema,
  exp: z.number().int().positive(),
});

export interface VerifiedStudioMember {
  studioMemberId: string;
  tenantId: string;
  email: string;
  role: StudioRole;
}

export function signStudioMemberToken(
  member: VerifiedStudioMember,
  secret: string,
  ttlSeconds = 3600,
): string {
  const exp = Math.floor(Date.now() / 1000) + ttlSeconds;
  return createHs256Token({ ...member, exp }, secret);
}

export function verifyStudioMemberToken(
  token: string,
  secret: string,
  nowSeconds = Math.floor(Date.now() / 1000),
): VerifiedStudioMember {
  const raw = verifyHs256(token, secret);
  const parsed = StudioMemberJwtSchema.parse(raw);
  if (parsed.exp <= nowSeconds) {
    throw new Error("Studio token expired");
  }
  const { exp: _exp, ...member } = parsed;
  return member;
}
