import { describe, expect, it, vi } from "vitest";
import { StructuredLogger, withSpan } from "./index.js";

describe("@zentra/telemetry", () => {
  it("redacts secrets and assertions from structured logs", () => {
    const lines: string[] = [];
    const logger = new StructuredLogger("platform-api", (line) => lines.push(line));

    const entry = logger.info("bootstrap", {
      tenantId: "t1",
      data: {
        hostAssertion: "jwt-secret-value",
        authorization: "Bearer xyz",
        route: "/customers",
      },
    });

    expect(entry.data).toEqual({
      hostAssertion: "[REDACTED]",
      authorization: "[REDACTED]",
      route: "/customers",
    });
    expect(lines).toHaveLength(1);
    expect(lines[0]).not.toContain("jwt-secret-value");
  });

  it("measures span duration and sanitizes attributes", async () => {
    const onEnd = vi.fn();
    const res = await withSpan(
      "chat.orchestrate",
      { token: "secret-tok", appKey: "acme-crm" },
      async () => "ok",
      onEnd,
    );

    expect(res).toBe("ok");
    expect(onEnd).toHaveBeenCalledWith(
      expect.objectContaining({
        name: "chat.orchestrate",
        attributes: { token: "[REDACTED]", appKey: "acme-crm" },
      }),
    );
  });
});
