# ZENTRA — Universal Application Intelligence Platform

> **One Intelligence. Every Application.**

ZENTRA is an embeddable intelligence and permission-aware action layer for existing web applications. See [ZENTRA_Complete_Development_Plan.md](./ZENTRA_Complete_Development_Plan.md) for the full product and technical blueprint.

## Architecture

ZENTRA starts as a TypeScript-first **modular monolith** in a `pnpm` + `Turborepo` workspace:

- `apps/platform-api` — NestJS public and internal API (Drizzle ORM + PostgreSQL/`pgvector`, Redis)
- `apps/admin-studio` — Next.js control plane (Apps, Discovery/Tool Approval, Audit Logs, Security)
- `apps/worker` — BullMQ async knowledge chunking and embedding ingestion worker
- `apps/demo-crm` & `apps/demo-hrms` — Reference host apps with signed assertions and connectors
- `packages/shared-types`, `packages/manifest`, `packages/policy-engine`, `packages/connector-contract`, `packages/retrieval`, `packages/tool-registry`, `packages/ai-core`, `packages/widget`, `packages/sdk`, `packages/telemetry`, `packages/test-fixtures`

## Prerequisites

- **Node.js** `>= 22.0.0` (pinned in `.nvmrc`)
- **pnpm** `>= 9.0.0` (`corepack enable` or standalone install)
- **Docker** (for local PostgreSQL + `pgvector` and Redis)

## Local Setup

```bash
# 1. Enable pnpm if using Node Corepack
corepack enable

# 2. Install workspace dependencies
pnpm install

# 3. Configure local environment placeholders
cp .env.example .env

# 4. Start PostgreSQL (pgvector) and Redis
docker compose -f infra/docker/docker-compose.yml up -d

# 5. Run build, typecheck, and tests
pnpm typecheck
pnpm test
pnpm build
```

## Engineering & Security Governance

- Engineering rules: [AGENTS.md](./AGENTS.md)
- Architecture decisions: [docs/decisions/README.md](./docs/decisions/README.md)
- Threat model: [docs/security/threat-model.md](./docs/security/threat-model.md)
- Internal agent skills: [skills/](./skills/)
