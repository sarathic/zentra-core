# ADR-0006: Deterministic Action Gateway

**Status:** Accepted

## Context
LLMs are probabilistic and susceptible to prompt injection or malformed arguments.

## Decision
The AI orchestrator only proposes tool calls from an allowlisted capability set. A deterministic **Action Gateway** validates input/output schemas, checks host permissions, enforces risk levels (`R0–R3`), enforces human confirmation for sensitive writes (`R2`/`R3`), re-checks authorization after confirmation, requires idempotency keys, and logs audit events.

## Consequences
- Prompt injection cannot escalate privileges or bypass confirmation.
- Every write and denied attempt produces a deterministic audit trail.
