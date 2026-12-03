---
name: zentra-sdk-integration
description: Build and review ZENTRA host SDK integrations, manifest registration, and navigation callbacks. Use when working on @zentra/sdk, @zentra/widget, or host demo apps.
---

# ZENTRA SDK Integration

## Required workflow
1. Verify browser SDK only handles UI mounting, route registration, navigation callbacks, and non-sensitive page context.
2. Verify user identity and permissions are resolved from a server-verified host assertion/session, never browser-only claims.
3. Validate manifest payloads against `@zentra/manifest` Zod schemas.
4. Confirm navigation callbacks only execute routes explicitly registered in the app manifest.

## Guardrails
- No secrets, private API keys, or admin credentials in browser bundles.
- Never use DOM scraping as the source of truth for business data or permissions.
