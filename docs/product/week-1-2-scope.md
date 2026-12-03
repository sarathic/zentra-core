# Week 1–2 Scope & Two-Week Proof Milestone

## Goal
Demonstrate the first end-to-end trusted loop without write operations:
> A user opens the embedded ZENTRA widget in `demo-crm`, asks where a feature is, receives a grounded answer derived from the registered manifest, and opens the registered target route via the host navigation callback.

## Week 1 Deliverables (Foundation)
1. `pnpm` + `Turborepo` monorepo with strict TypeScript, ESLint, Prettier, Vitest, and CI (including Gitleaks secret scan).
2. Governance baseline: `AGENTS.md`, Cursor rules, internal `skills/`, threat model, and ADRs `0001–0012`.
3. Local Docker Compose for PostgreSQL (`pgvector`) and Redis.
4. `packages/shared-types` and `packages/manifest` with Zod schemas and unit tests.
5. `apps/platform-api` NestJS modular monolith skeleton with Drizzle schema, `/health`, tenancy/audit foundations, and `/v1/manifests/sync`.

## Week 2 Deliverables (Proof Milestone)
1. `packages/widget` (Lit + Shadow DOM) and `packages/sdk` (browser registration + navigation callback + bootstrap handshake).
2. `packages/ai-core` (OpenAI provider adapter, `app.search_modules`, `app.open_route`).
3. Conversation persistence and SSE chat endpoint in `apps/platform-api`.
4. `apps/demo-crm` (React/Vite + thin server bootstrap endpoint) and plain HTML test harness.
5. Playwright E2E test verifying widget render, grounded Q&A, and route navigation.

## Explicit Non-Goals for Weeks 1–2
- No write actions (`R1–R3`) or confirmation previews yet (deferred to Phase 5).
- No document file upload/OCR pipeline yet (manifest-grounded Q&A first; full doc ingestion in Phase 3).
- No Admin Studio UI yet (Phase 6).
