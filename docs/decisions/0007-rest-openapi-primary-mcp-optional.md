# ADR-0007: REST/OpenAPI Primary Contract with Optional MCP

**Status:** Accepted

## Context
Most target SaaS and enterprise applications expose REST/OpenAPI endpoints and OAuth/JWT auth. MCP is useful for interoperability but is not a standalone authorization boundary.

## Decision
Use **REST + OpenAPI** (and SSE for chat streaming) as ZENTRA's primary connector and platform contract. Support MCP adapters optionally in later releases under strict vetting.

## Consequences
- Predictable typed contracts, easy Studio/OpenAPI import, and clear security boundaries.
