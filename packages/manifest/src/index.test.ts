import { describe, expect, it } from "vitest";
import { validateAndNormalizeManifest } from "./index.js";

describe("manifest validation", () => {
  it("normalizes a valid CRM manifest and applies default confirmation rules", () => {
    const result = validateAndNormalizeManifest({
      appKey: "acme-crm",
      name: "Acme CRM",
      version: "1.0.0",
      environment: "development",
      modules: [
        {
          key: "customers",
          name: "Customers",
          description: "Manage customer accounts",
          routes: [
            {
              key: "customer-list",
              path: "/customers",
              label: "Customer List",
            },
          ],
        },
      ],
      tools: [
        {
          name: "customer.search",
          description: "Search customers",
          riskLevel: "R0",
          inputSchema: { type: "object", properties: { query: { type: "string" } } },
        },
        {
          name: "customer.update",
          description: "Update customer phone",
          riskLevel: "R2",
          inputSchema: { type: "object", properties: { id: { type: "string" } } },
        },
      ],
    });

    expect(result.issues).toEqual([]);
    expect(result.manifest.tools[0]?.requiresConfirmation).toBe(false);
    expect(result.manifest.tools[1]?.requiresConfirmation).toBe(true);
  });

  it("reports duplicate module, route, and tool keys", () => {
    const result = validateAndNormalizeManifest({
      appKey: "acme-crm",
      name: "Acme CRM",
      version: "1.0.0",
      modules: [
        {
          key: "customers",
          name: "Customers",
          description: "Primary",
          routes: [{ key: "cust-list", path: "/customers", label: "List" }],
        },
        {
          key: "customers",
          name: "Customers Duplicate",
          description: "Duplicate",
          routes: [{ key: "cust-list", path: "/customers", label: "List 2" }],
        },
      ],
      tools: [
        { name: "app.open_route", description: "Open route", inputSchema: { type: "object" } },
        { name: "app.open_route", description: "Duplicate", inputSchema: { type: "object" } },
      ],
    });

    expect(result.issues).toContain("Duplicate module key: customers");
    expect(result.issues).toContain("Duplicate route key: cust-list");
    expect(result.issues).toContain("Duplicate route path: /customers");
    expect(result.issues).toContain("Duplicate tool name: app.open_route");
  });

  it("rejects malformed route paths", () => {
    expect(() =>
      validateAndNormalizeManifest({
        appKey: "acme-crm",
        name: "Acme CRM",
        version: "1.0.0",
        modules: [
          {
            key: "customers",
            name: "Customers",
            description: "Manage customers",
            routes: [{ key: "bad-route", path: "customers", label: "Missing slash" }],
          },
        ],
      }),
    ).toThrow();
  });
});
