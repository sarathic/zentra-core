# ADR-0002: TypeScript-First Stack

**Status:** Accepted

## Context
Sharing manifest schemas, tool contracts, and runtime validation across browser widget, host SDK, backend API, and Studio reduces integration drift.

## Decision
Use TypeScript in `strict` mode (`noUncheckedIndexedAccess`, no `any`) across all apps and packages, paired with Zod runtime validation at package and API boundaries.

## Consequences
- Single language toolchain (`vitest`, `eslint`, `tsc`) across the monorepo.
- All external inputs must be validated at runtime with Zod rather than relying solely on compile-time types.
