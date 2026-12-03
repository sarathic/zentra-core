---
name: zentra-agent-tools
description: Design and review ZENTRA agent tools with strict schemas, least privilege, permission checks, confirmation policies, idempotency, and audit logging. Use when adding or changing any tool the AI agent can invoke.
---

# ZENTRA Agent Tools

## Required workflow
1. Read `docs/security/threat-model.md`, `packages/manifest`, and `packages/shared-types`.
2. Define a narrow tool purpose and execution target (`server` vs `client_navigation`).
3. Define strict Zod input and output schemas (`additionalProperties: false` / `.strict()`).
4. Set required permission scope, risk level (`R0–R3`), confirmation policy, timeout, and rate limit.
5. Implement data/write execution in trusted server-side code through the Action Gateway.
6. Re-check user and tenant permissions immediately before execution.
7. Add idempotency keys and audit events for writes and denied actions.
8. Add positive, negative, and permission-denial tests.

## Prohibited
- Raw SQL from model-generated strings.
- Arbitrary shell, JavaScript, filesystem, or unrestricted URL execution.
- Trusting role or tenant values supplied only by browser JavaScript.
- Bypassing host application authorization or returning unmasked secrets.
