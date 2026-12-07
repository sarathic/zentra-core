import { randomUUID } from "node:crypto";
import { redactSensitiveFields } from "@zentra/policy-engine";

export type LogLevel = "debug" | "info" | "warn" | "error";

export interface StructuredLogEntry {
  timestamp: string;
  level: LogLevel;
  service: string;
  message: string;
  traceId?: string;
  tenantId?: string;
  data?: Record<string, unknown>;
}

const LOG_EXTRA_SENSITIVE_KEYS = [
  "hostassertion",
  "sessiontoken",
  "x-zentra-signature",
  "cookie",
];

/**
 * Redacts sensitive fields before writing structured logs or trace attributes.
 */
export function sanitizeLogData(data: Record<string, unknown>): Record<string, unknown> {
  return redactSensitiveFields(data, LOG_EXTRA_SENSITIVE_KEYS);
}

export class StructuredLogger {
  constructor(
    private readonly service: string,
    private readonly sink: (jsonLine: string) => void = (line) => console.log(line),
  ) {}

  log(
    level: LogLevel,
    message: string,
    meta: { traceId?: string; tenantId?: string; data?: Record<string, unknown> } = {},
  ): StructuredLogEntry {
    const entry: StructuredLogEntry = {
      timestamp: new Date().toISOString(),
      level,
      service: this.service,
      message,
      ...(meta.traceId ? { traceId: meta.traceId } : {}),
      ...(meta.tenantId ? { tenantId: meta.tenantId } : {}),
      ...(meta.data ? { data: sanitizeLogData(meta.data) } : {}),
    };
    this.sink(JSON.stringify(entry));
    return entry;
  }

  info(message: string, meta?: { traceId?: string; tenantId?: string; data?: Record<string, unknown> }) {
    return this.log("info", message, meta);
  }

  warn(message: string, meta?: { traceId?: string; tenantId?: string; data?: Record<string, unknown> }) {
    return this.log("warn", message, meta);
  }

  error(message: string, meta?: { traceId?: string; tenantId?: string; data?: Record<string, unknown> }) {
    return this.log("error", message, meta);
  }
}

export interface SpanRecord {
  traceId: string;
  spanId: string;
  name: string;
  startedAtMs: number;
  durationMs?: number;
  attributes: Record<string, unknown>;
}

/**
 * Lightweight OpenTelemetry-compatible span wrapper for measuring API,
 * retrieval, model, and connector latencies without leaking secrets.
 */
export async function withSpan<T>(
  name: string,
  attributes: Record<string, unknown>,
  fn: (span: SpanRecord) => Promise<T>,
  onEnd?: (span: SpanRecord) => void,
): Promise<T> {
  const span: SpanRecord = {
    traceId: randomUUID(),
    spanId: randomUUID().slice(0, 16),
    name,
    startedAtMs: Date.now(),
    attributes: sanitizeLogData(attributes),
  };

  try {
    return await fn(span);
  } finally {
    span.durationMs = Date.now() - span.startedAtMs;
    onEnd?.(span);
  }
}
