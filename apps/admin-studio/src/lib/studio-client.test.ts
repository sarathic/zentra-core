import { describe, expect, it, vi } from "vitest";
import { StudioApiClient } from "./studio-client.js";

describe("StudioApiClient", () => {
  it("fetches overview with environments and approves pending tools", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({
          tenantId: "11111111-1111-4111-8111-111111111111",
          applicationsCount: 2,
          approvedToolsCount: 4,
          pendingToolsCount: 1,
          usage: { inputTokens: 1200, outputTokens: 450 },
          applications: [
            {
              id: "app-1",
              appKey: "acme-crm",
              name: "Acme CRM",
              environments: [
                {
                  id: "33333333-3333-4333-8333-333333333333",
                  applicationId: "app-1",
                  name: "development",
                  kind: "development",
                },
              ],
            },
          ],
        }),
      })
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({ id: "tool-1", name: "customer.search", isApproved: true }),
      });

    const client = new StudioApiClient({
      baseUrl: "http://localhost:4100",
      bearerToken: "studio_jwt_123",
      fetchImpl: fetchMock as unknown as typeof fetch,
    });

    const overview = await client.getOverview();
    expect(overview.applicationsCount).toBe(2);
    expect(overview.applications[0]?.environments).toHaveLength(1);

    const approved = await client.approveTool("tool-1");
    expect(approved.isApproved).toBe(true);
    expect(fetchMock.mock.calls[0]?.[1]?.headers).toMatchObject({
      Authorization: "Bearer studio_jwt_123",
    });
  });

  it("requests dev-session token cleanly", async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: async () => ({
        token: "dev_jwt",
        tenantId: "11111111-1111-4111-8111-111111111111",
        role: "admin",
      }),
    });

    const session = await StudioApiClient.createDevSession(
      "http://localhost:4100",
      "admin",
      fetchMock as unknown as typeof fetch,
    );
    expect(session.token).toBe("dev_jwt");
  });
});
