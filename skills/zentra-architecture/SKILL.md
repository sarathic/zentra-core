---
name: zentra-architecture
description: Enforce ZENTRA modular monolith boundaries, package dependencies, and ADR consistency. Use when adding modules, packages, or changing architectural boundaries.
---

# ZENTRA Architecture

## Required workflow
1. Read `AGENTS.md` and `docs/decisions/README.md` (plus relevant ADRs) before proposing changes.
2. Verify package dependency direction (`apps/*` -> `packages/*`; shared packages must not depend on apps).
3. Keep domain logic in focused NestJS modules or `packages/*` libraries rather than creating microservices.
4. Record any material architectural shift in a new ADR under `docs/decisions/`.

## Guardrails
- Never silently change architecture, ORM choice (Drizzle), or widget stack (Lit Web Components).
- Never introduce circular dependencies between workspace packages.
