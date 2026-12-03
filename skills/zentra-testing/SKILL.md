---
name: zentra-testing
description: Design and verify unit, contract, integration, security, and Playwright E2E tests for ZENTRA. Use when adding features or fixing bugs.
---

# ZENTRA Testing

## Required workflow
1. Write unit tests in Vitest covering valid inputs, invalid schemas, edge cases, and permission denials.
2. Add contract tests when changing `@zentra/shared-types`, `@zentra/manifest`, or REST/OpenAPI schemas.
3. Add tenant-isolation and abuse-case tests for every data access or tool execution path.
4. Add Playwright E2E tests for widget embedding, navigation, and end-to-end CRM/HRMS flows.

## Guardrails
- Never delete, skip, or relax assertions to make CI pass.
- Report exact commands run and observed results.
