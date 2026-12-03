# ADR-0009: Agent Execution & Supply-Chain Boundaries

**Status:** Accepted

## Context
Unconstrained agent tools and unvetted third-party skills/MCP servers introduce severe RCE, data exfiltration, and SSRF risks.

## Decision
1. Never expose raw SQL, shell, filesystem, or unrestricted browser/HTTP execution tools to the product AI agent.
2. Prefer a single deterministic orchestrator workflow over autonomous multi-agent swarms in production.
3. Require human review and version pinning before adopting any external skill or MCP server.

## Consequences
- Narrower blast radius and clearer auditability across all product workflows.
