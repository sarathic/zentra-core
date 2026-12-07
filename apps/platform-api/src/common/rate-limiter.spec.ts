import { HttpException } from "@nestjs/common";
import { describe, expect, it } from "vitest";
import { SlidingWindowRateLimiter } from "./rate-limiter.js";

describe("SlidingWindowRateLimiter", () => {
  it("enforces per-tenant limits and resets after window expires", () => {
    const limiter = new SlidingWindowRateLimiter();
    const config = { windowMs: 1000, maxRequests: 2 };

    expect(limiter.consume("t1:chat", config, 1000).remaining).toBe(1);
    expect(limiter.consume("t1:chat", config, 1200).remaining).toBe(0);

    // 3rd request within window is blocked
    expect(() => limiter.consume("t1:chat", config, 1500)).toThrow(HttpException);

    // Different tenant is isolated
    expect(limiter.consume("t2:chat", config, 1500).remaining).toBe(1);

    // After first request (1000) slides out at 2100, 1 slot opens (1200 still active)
    expect(limiter.consume("t1:chat", config, 2100).remaining).toBe(0);

    // After both earlier requests slide out past 1000ms, full budget resets minus this call
    expect(limiter.consume("t1:chat", config, 3300).remaining).toBe(1);
  });
});
