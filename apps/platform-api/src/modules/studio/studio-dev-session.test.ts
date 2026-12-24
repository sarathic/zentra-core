import { describe, expect, it } from "vitest";
import { isStudioDevSessionAllowed } from "./studio-dev-session.js";

describe("isStudioDevSessionAllowed", () => {
  it("allows the local demo session outside production", () => {
    expect(isStudioDevSessionAllowed("development", undefined)).toBe(true);
    expect(isStudioDevSessionAllowed(undefined, undefined)).toBe(true);
  });

  it("denies the demo session in production unless demo mode is explicit", () => {
    expect(isStudioDevSessionAllowed("production", undefined)).toBe(false);
    expect(isStudioDevSessionAllowed("production", "false")).toBe(false);
  });

  it("allows the demo session in production only when ZENTRA_DEMO_MODE is true", () => {
    expect(isStudioDevSessionAllowed("production", "true")).toBe(true);
  });
});
