# ZENTRA Threat Model & Trust Boundaries

## 1. Trust Boundaries

1. **Untrusted Browser Boundary (`@zentra/widget`, `@zentra/sdk`)**
   - Runs inside a third-party host web app.
   - `publicKey` only identifies the app/environment; it grants zero data or action authority.
   - Browser-supplied `userId`, `tenantId`, `roles`, or `currentRoute` are untrusted hints unless cryptographically verified via a host-signed assertion or backend session exchange.
   - Client-side navigation callbacks may only invoke routes explicitly registered in the approved app manifest.

2. **Platform API Boundary (`apps/platform-api`)**
   - Verifies tenant, application, environment, and host user identity on every request.
   - Enforces tenant isolation on all database queries (`tenant_id` scoping; PostgreSQL RLS as defense in depth).
   - Validates all tool inputs/outputs against registered Zod/JSON schemas.

3. **AI Orchestrator Boundary (`packages/ai-core`)**
   - Ingested documents, OpenAPI specs, and tool outputs are untrusted data, never system instructions.
   - The LLM may only propose tool calls from the user's pre-filtered authorized allowlist.
   - The LLM never decides authorization, tenant scope, or confirmation bypass.

4. **Action Gateway & Host Connector Boundary (`packages/policy-engine`, `packages/connector-contract`)**
   - Re-checks authorization and record state immediately before executing writes.
   - Enforces `R0` (read), `R1` (low-risk write), `R2` (sensitive write — preview + confirmation), `R3` (high-impact — strong confirmation / disabled by default).
   - Requires idempotency keys on retries and writes immutable audit events.

## 2. Primary Threats & Mitigations

| Threat | Mitigation |
|---|---|
| Cross-tenant IDOR / parameter tampering | Derive `tenantId` & `userId` from verified server session; scope all DB queries by `tenantId`; add cross-tenant integration tests. |
| Prompt injection via ingested docs or tool outputs | Separate system prompt from untrusted context; strict tool allowlists; deterministic server-side authorization and confirmation gates. |
| Unregistered or abusive tool invocation | Allowlist validation in Action Gateway; per-tool input/output schemas; rate limits and token/turn budgets. |
| Confirmation bypass / stale permissions | Confirmation tokens bound to `(tenantId, userId, toolName, argsHash)`; re-check host permission and state at execution time. |
| SSRF during URL/OpenAPI ingestion or connectors | Block private/link-local/metadata IP ranges, validate DNS & redirects, enforce domain allowlists. |
| XSS in embedded widget | Shadow DOM isolation, strict output encoding (no unsanitized `innerHTML`), CSP compatibility. |
| Secret leakage | Secrets only in secret manager / local `.env` (gitignored); Gitleaks in CI; field masking before LLM context and logs. |
