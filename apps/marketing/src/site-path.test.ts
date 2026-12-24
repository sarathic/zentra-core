import { describe, expect, it } from "vitest";
import { marketingPageFromPath, pathForMarketingPage } from "./site-path.js";

describe("marketing page paths", () => {
  it("maps privacy and terms to their own pages", () => {
    expect(marketingPageFromPath("/privacy")).toBe("privacy");
    expect(marketingPageFromPath("/privacy/")).toBe("privacy");
    expect(marketingPageFromPath("/terms")).toBe("terms");
    expect(marketingPageFromPath("/")).toBe("home");
    expect(marketingPageFromPath("/about")).toBe("home");
  });

  it("keeps the public paths distinct", () => {
    expect(pathForMarketingPage("privacy")).toBe("/privacy");
    expect(pathForMarketingPage("terms")).toBe("/terms");
    expect(pathForMarketingPage("privacy")).not.toBe(pathForMarketingPage("terms"));
  });
});
