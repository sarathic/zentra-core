import { describe, expect, it, vi } from "vitest";
import { Zentra } from "./index.js";

describe("@zentra/sdk", () => {
  it("builds a valid manifest and invokes only registered navigation handlers", async () => {
    const openCustomers = vi.fn();
    const client = Zentra.init({
      appKey: "acme-crm",
      publicKey: "pk_dev_123",
      apiBaseUrl: "http://localhost:4000",
      getHostAssertion: async () => "signed-assertion",
    });

    client
      .registerApplication({ name: "Acme CRM", version: "1.0.0" })
      .registerModule({
        key: "customers",
        name: "Customers",
        description: "Manage customer records",
        glossaryTerms: [],
        routes: [
          {
            key: "customer-list",
            path: "/customers",
            label: "Customers",
            description: "List all customers",
            requiredPermissions: [],
          },
        ],
      })
      .registerNavigation({ routeKey: "customer-list", open: openCustomers });

    const manifest = client.buildManifest();
    expect(manifest.appKey).toBe("acme-crm");

    const ok = await client.navigateToRoute({
      routeKey: "customer-list",
      path: "/customers",
      label: "Customers",
    });
    expect(ok).toBe(true);
    expect(openCustomers).toHaveBeenCalledTimes(1);

    // Must block navigation to unregistered routes/paths
    const blocked = await client.navigateToRoute({
      routeKey: "evil-route",
      path: "https://evil.example",
      label: "Evil",
    });
    expect(blocked).toBe(false);
  });

  it("bootstraps using host assertion and sends chat requests with bearer session token", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({
          sessionToken: "zentra_sess_abc",
          expiresAt: "2026-12-03T18:00:00.000Z",
        }),
      })
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({
          conversationId: "conv_1",
          reply: "Open Customers at /customers.",
          citations: [],
          navigationActions: [
            { routeKey: "customer-list", path: "/customers", label: "Customers" },
          ],
        }),
      });

    const client = Zentra.init({
      appKey: "acme-crm",
      publicKey: "pk_dev_123",
      apiBaseUrl: "http://localhost:4000",
      getHostAssertion: async () => "host_jwt_token",
      fetchImpl: fetchMock as unknown as typeof fetch,
    });

    const reply = await client.sendMessage("Where are customers?");
    expect(reply.conversationId).toBe("conv_1");
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(fetchMock.mock.calls[1]?.[1]?.headers).toEqual({
      "Content-Type": "application/json",
      Authorization: "Bearer zentra_sess_abc",
    });
  });

  it("confirms pending actions via /v1/actions/confirm", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({
          sessionToken: "zentra_sess_abc",
          expiresAt: "2026-12-03T18:00:00.000Z",
        }),
      })
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({ status: "executed", data: { updated: true } }),
      });

    const client = Zentra.init({
      appKey: "acme-crm",
      publicKey: "pk_dev_123",
      apiBaseUrl: "http://localhost:4000",
      getHostAssertion: async () => "host_jwt_token",
      fetchImpl: fetchMock as unknown as typeof fetch,
    });

    const res = await client.confirmAction("77777777-7777-4777-8777-777777777777", "confirm");
    expect(res.status).toBe("executed");
    expect(fetchMock.mock.calls[1]?.[0]).toBe("http://localhost:4000/v1/actions/confirm");
  });
});
