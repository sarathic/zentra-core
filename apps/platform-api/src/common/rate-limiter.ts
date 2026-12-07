import { HttpException, HttpStatus, Injectable } from "@nestjs/common";

export interface RateLimitConfig {
  windowMs: number;
  maxRequests: number;
}

@Injectable()
export class SlidingWindowRateLimiter {
  private readonly buckets = new Map<string, number[]>();

  consume(key: string, config: RateLimitConfig, nowMs = Date.now()): { remaining: number } {
    const windowStart = nowMs - config.windowMs;
    const timestamps = (this.buckets.get(key) ?? []).filter((ts) => ts > windowStart);

    if (timestamps.length >= config.maxRequests) {
      this.buckets.set(key, timestamps);
      throw new HttpException("Rate limit exceeded for tenant", HttpStatus.TOO_MANY_REQUESTS);
    }

    timestamps.push(nowMs);
    this.buckets.set(key, timestamps);
    return { remaining: config.maxRequests - timestamps.length };
  }
}
