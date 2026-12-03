# Architecture Decision Records (ADRs)

All architectural decisions for ZENTRA are recorded here. Agents and contributors must read relevant ADRs before altering module boundaries or core technology choices.

| ADR | Decision | Status |
|---|---|---|
| [ADR-0001](./0001-modular-monolith-and-monorepo.md) | Modular monolith in a `pnpm` + `Turborepo` monorepo | Accepted |
| [ADR-0002](./0002-typescript-first-stack.md) | TypeScript strict mode across widget, SDK, and backend | Accepted |
| [ADR-0003](./0003-lit-web-components-widget.md) | Lit + Web Components + Shadow DOM for embeddable widget | Accepted |
| [ADR-0004](./0004-drizzle-orm-postgresql-pgvector.md) | Drizzle ORM with PostgreSQL and `pgvector` (1536-dim) | Accepted |
| [ADR-0005](./0005-sdk-source-of-truth-and-identity-authority.md) | SDK/API as source of truth; host app authoritative for identity & permissions | Accepted |
| [ADR-0006](./0006-deterministic-action-gateway.md) | Model proposes tool calls; deterministic Action Gateway validates and executes | Accepted |
| [ADR-0007](./0007-rest-openapi-primary-mcp-optional.md) | REST + OpenAPI primary connector contract; MCP optional | Accepted |
| [ADR-0008](./0008-openai-primary-provider-behind-adapter.md) | OpenAI primary hosted provider behind model adapter interface | Accepted |
| [ADR-0009](./0009-security-and-agent-boundaries.md) | No arbitrary SQL/shell/browser automation; untrusted skills/MCP prohibited | Accepted |
