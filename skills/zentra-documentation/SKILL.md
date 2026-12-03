---
name: zentra-documentation
description: Keep ZENTRA documentation, API examples, ADRs, and changelogs aligned with implemented behavior.
---

# ZENTRA Documentation

## Required workflow
1. Verify all documented endpoints, SDK methods, env vars, and file paths match actual code.
2. Update `docs/` and package `README.md` files alongside contract or configuration changes.
3. Document breaking contract changes with version bumps and migration notes.

## Guardrails
- Never document unimplemented features as completed.
- Never place real credentials or tenant data in examples.
