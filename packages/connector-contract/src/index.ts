import { createHmac, timingSafeEqual } from "node:crypto";
import { isIP } from "node:net";
import { z } from "zod";

export const ConnectorExecuteRequestSchema = z
  .object({
    tenantId: z.string().uuid(),
    environmentId: z.string().uuid(),
    toolName: z.string().min(1).max(64),
    toolVersion: z.string().min(1).max(32).default("1.0.0"),
    args: z.record(z.unknown()),
    idempotencyKey: z.string().min(1).max(128).optional(),
    verifiedUser: z
      .object({
        hostUserId: z.string().min(1).max(200),
        roles: z.array(z.string()),
        permissions: z.array(z.string()),
      })
      .strict(),
  })
  .strict();

export type ConnectorExecuteRequest = z.infer<typeof ConnectorExecuteRequestSchema>;

export const ConnectorExecuteResponseSchema = z
  .object({
    ok: z.boolean(),
    data: z.unknown().optional(),
    error: z
      .object({
        code: z.string(),
        message: z.string(),
      })
      .optional(),
  })
  .strict();

export type ConnectorExecuteResponse = z.infer<typeof ConnectorExecuteResponseSchema>;

function isPrivateOrBlockedIp(ip: string, allowLocalDev: boolean): boolean {
  const lower = ip.toLowerCase();
  // Always block cloud metadata and unspecified addresses
  if (lower === "169.254.169.254" || lower === "0.0.0.0" || lower === "::") {
    return true;
  }

  if (lower.startsWith("169.254.") || lower.startsWith("fe80:") || lower.startsWith("fc") || lower.startsWith("fd")) {
    return true;
  }

  const isLoopback = lower === "127.0.0.1" || lower.startsWith("127.") || lower === "::1";
  if (isLoopback) {
    return !allowLocalDev;
  }

  if (lower.startsWith("10.") || lower.startsWith("192.168.")) {
    return true;
  }

  if (lower.startsWith("172.")) {
    const second = Number(lower.split(".")[1] ?? -1);
    if (second >= 16 && second <= 31) {
      return true;
    }
  }

  return false;
}

/**
 * Validates connector base URLs against SSRF rules (Section 21.2).
 */
export function assertSafeConnectorUrl(rawUrl: string, allowLocalDev = false): URL {
  const parsed = new URL(rawUrl);

  if (parsed.protocol !== "https:" && !(allowLocalDev && parsed.protocol === "http:")) {
    throw new Error(`Unsafe connector URL protocol: ${parsed.protocol}`);
  }

  if (parsed.username || parsed.password) {
    throw new Error("Connector URL must not contain embedded credentials");
  }

  const host = parsed.hostname.replace(/^\[|\]$/g, "").toLowerCase();
  if (host === "localhost" || host.endsWith(".localhost")) {
    if (!allowLocalDev) {
      throw new Error("Loopback connector host is not allowed in this environment");
    }
    return parsed;
  }

  if (host === "metadata.google.internal" || host.endsWith(".internal")) {
    throw new Error(`Blocked internal connector hostname: ${host}`);
  }

  if (isIP(host) !== 0 && isPrivateOrBlockedIp(host, allowLocalDev)) {
    throw new Error(`Blocked private or link-local connector IP: ${host}`);
  }

  return parsed;
}

export function signConnectorPayload(bodyString: string, secret: string): string {
  return createHmac("sha256", secret).update(bodyString).digest("hex");
}

export function verifyConnectorSignature(
  bodyString: string,
  signatureHex: string,
  secret: string,
): boolean {
  const expected = signConnectorPayload(bodyString, secret);
  const actualBuf = Buffer.from(signatureHex);
  const expectedBuf = Buffer.from(expected);
  if (actualBuf.length !== expectedBuf.length) {
    return false;
  }
  return timingSafeEqual(actualBuf, expectedBuf);
}

export interface HostConnectorClient {
  execute(
    baseUrl: string,
    request: ConnectorExecuteRequest,
    options?: { timeoutMs?: number },
  ): Promise<ConnectorExecuteResponse>;
}

export class HttpHostConnectorClient implements HostConnectorClient {
  private readonly fetchImpl: typeof fetch;
  private readonly allowLocalDev: boolean;

  constructor(
    private readonly config: {
      signingSecret: string;
      allowLocalDev?: boolean;
      fetchImpl?: typeof fetch;
    },
  ) {
    this.fetchImpl = config.fetchImpl ?? fetch;
    this.allowLocalDev = config.allowLocalDev ?? false;
  }

  async execute(
    baseUrl: string,
    request: ConnectorExecuteRequest,
    options: { timeoutMs?: number } = {},
  ): Promise<ConnectorExecuteResponse> {
    const safeBase = assertSafeConnectorUrl(baseUrl, this.allowLocalDev);
    const targetUrl = new URL("/api/zentra-connector/execute", safeBase).toString();
    const validatedReq = ConnectorExecuteRequestSchema.parse(request);
    const bodyString = JSON.stringify(validatedReq);
    const signature = signConnectorPayload(bodyString, this.config.signingSecret);

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), options.timeoutMs ?? 10000);

    try {
      const response = await this.fetchImpl(targetUrl, {
        method: "POST",
        redirect: "error",
        headers: {
          "Content-Type": "application/json",
          "X-Zentra-Signature": signature,
        },
        body: bodyString,
        signal: controller.signal,
      });

      const rawJson: unknown = await response.json();
      return ConnectorExecuteResponseSchema.parse(rawJson);
    } finally {
      clearTimeout(timer);
    }
  }
}
