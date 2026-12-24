import { describe, expect, it } from "vitest";
import { resolveDemoConnectorUrl } from "./demo-connector-url.js";

describe("resolveDemoConnectorUrl", () => {
  it("uses the hosted connector URL when one is configured", () => {
    expect(
      resolveDemoConnectorUrl("https://zentra-core-crm.onrender.com", "http://localhost:5174"),
    ).toBe("https://zentra-core-crm.onrender.com");
  });

  it("falls back to the local connector URL when the hosted value is missing", () => {
    expect(resolveDemoConnectorUrl(undefined, "http://localhost:5174")).toBe("http://localhost:5174");
    expect(resolveDemoConnectorUrl("   ", "http://localhost:5176")).toBe("http://localhost:5176");
  });
});
