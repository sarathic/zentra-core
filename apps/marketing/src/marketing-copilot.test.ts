import { describe, expect, it } from "vitest";
import { buildMarketingReply, createAssistantMessage } from "./marketing-copilot.js";

describe("marketing copilot helper", () => {
  it("answers security and data-leak questions with architecture citations", () => {
    const reply = buildMarketingReply("How does ZENTRA prevent data leaks?");
    expect(reply.scrollTarget).toBe("security");
    expect(reply.content).toContain("HMAC-signed");
    expect(reply.reasoningSteps.length).toBeGreaterThan(0);
  });

  it("answers SDK integration prompts with navigation target", () => {
    const msg = createAssistantMessage("How do we integrate the SDK?");
    expect(msg.role).toBe("assistant");
    expect(msg.navigationActions?.[0]?.routeKey).toBe("integration");
  });
});
