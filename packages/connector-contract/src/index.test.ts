import { describe, expect, it, vi } from "vitest";
import {
  assertSafeConnectorUrl,
  HttpHostConnectorClient,
  signConnectorPayload,
  verifyConnectorSignature,
} from "./index.js";

describe("@zentra/connector-contract", () => {
  it("blocks SSRF private, link-local, metadata, and non-https URLs", () => {
    expect(() => assertSafeConnectorUrl("http://169.254.169.254/latest/meta-data", true)).toThrow();
    expect(() => assertSafeConnectorUrl("https://10.0.0.5/api", true)).toThrow();
    expect(() => assertSafeConnectorUrl("https://127.0.0.1:5174", false)).toThrow();
    expect(() => assertSafeConnectorUrl("https://metadata.google.internal/computeMetadata")).toThrow();
    expect(() => assertSafeConnectorUrl("https://user:pass@crm.example.com")).toThrow();

    // Localhost allowed only when allowLocalDev is explicitly enabled
    expect(assertSafeConnectorUrl("http://localhost:5174", true).hostname).toBe("localhost");
  });

  it("signs and verifies connector payloads using HMAC-SHA256", () => {
    const secret = "connector-signing-secret";
    const body = JSON.stringify({ toolName: "customer.search" });
    const sig = signConnectorPayload(body, secret);

    expect(verifyConnectorSignature(body, sig, secret)).toBe(true);
    expect(verifyConnectorSignature(body, "bad-sig", secret)).toBe(false);
  });

  it("executes signed request against host connector and validates response", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        ok: true,
        data: { customers: [{ id: "c1", name: "Acme Corp" }] },
      }),
    });

    const client = new HttpHostConnectorClient({
      signingSecret: "dev-connector-secret",
      allowLocalDev: true,
      fetchImpl: fetchMock as unknown as typeof fetch,
    });

    const result = await client.execute("http://localhost:5174", {
      tenantId: "11111111-1111-4111-8111-111111111111",
      environmentId: "33333333-3333-4333-8333-333333333333",
      toolName: "customer.search",
      toolVersion: "1.0.0",
      args: { query: "Acme" },
      verifiedUser: {
        hostUserId: "rep-1",
        roles: ["sales_rep"],
        permissions: ["customer.read"],
      },
    });

    expect(result.ok).toBe(true);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const callInit = fetchMock.mock.calls[0]?.[1] as { redirect?: string; headers?: Record<string, string> };
    expect(callInit.redirect).toBe("error");
    expect(callInit.headers?.["X-Zentra-Signature"]).toBeTruthy();
  });
});
