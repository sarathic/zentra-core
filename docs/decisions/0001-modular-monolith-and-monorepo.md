# ADR-0001: Modular Monolith in a Monorepo

**Status:** Accepted

## Context
ZENTRA requires tight iteration across shared contracts, widget, SDK, backend API, worker, and Studio while preserving clean internal boundaries for future scaling.

## Decision
Start with a **modular monolith** (`apps/platform-api` in NestJS + `apps/worker`) inside a `pnpm` + `Turborepo` monorepo. Do not deploy microservices or Kubernetes before product-market validation.

## Consequences
- Shared TypeScript contracts in `packages/*` enforce compile-time and runtime alignment.
- High-load modules (e.g., ingestion worker, retrieval) can be extracted later without rewriting domain boundaries.
