---
name: zentra-security-review
description: Conduct threat modeling and security reviews of ZENTRA changes, focusing on tenant isolation, IDOR, prompt injection, SSRF, XSS, and secrets.
---

# ZENTRA Security Review

## Required workflow
1. Read `docs/security/threat-model.md` and `AGENTS.md`.
2. Verify every DB query and retrieval filter is strictly scoped by verified `tenantId` and `appId`.
3. Check that ingested content and tool outputs are treated as untrusted data.
4. Check SSRF protections on any URL fetch (private IP/metadata blocking, redirect & DNS checks).
5. Check Shadow DOM / widget rendering for XSS safety and CSP compatibility.
6. Verify secrets are never logged, committed, or sent to the browser or model context.

## Guardrails
- Report all discovered risks explicitly; never waive required security controls.
