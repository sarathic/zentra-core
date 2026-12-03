# ADR-0005: SDK Source of Truth and Host Identity Authority

**Status:** Accepted

## Context
Automatic DOM scraping cannot reliably infer hidden business rules or authorization, and browser JavaScript can be tampered with by end users.

## Decision
1. The SDK/API manifest is the source of truth for modules, routes, and tools; discovery is assistive only and requires admin approval.
2. Browser SDK (`@zentra/sdk`) handles UI context, route registration, and navigation callbacks (`client_navigation`).
3. The host application is authoritative for user identity and permissions; `platform-api` never trusts browser-only `userId`, `tenantId`, or `role` claims.

## Consequences
- Session bootstrap requires a server-verified host assertion/token.
- Data and write tools execute on trusted server endpoints (`server` target) and re-check host permissions.
