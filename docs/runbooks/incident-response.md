# Incident Response Runbook

## Severity Levels
- **SEV-1:** Cross-tenant data exposure, credential leak, or unauthorized write execution.
- **SEV-2:** Platform API / Action Gateway outage or model provider failure.
- **SEV-3:** Degraded latency or ingestion worker backlog.

## Immediate Containment Actions
1. **Suspected Key or Token Compromise:**
   - Rotate `ZENTRA_SESSION_SECRET`, `ZENTRA_HOST_ASSERTION_SECRET`, `ZENTRA_CONNECTOR_SECRET`, or `ZENTRA_STUDIO_SECRET` in the secret manager.
   - Revoke affected `sdk_credentials` (`UPDATE sdk_credentials SET revoked_at = now() WHERE public_key = ...`).
2. **Abusive or Compromised Tool / Connector:**
   - Disable the tool immediately (`UPDATE tools SET is_approved = false WHERE id = ...`).
   - Inspect `audit_events` and `tool_invocations` for the affected `tenant_id`.
3. **Runaway Model Costs / Abuse:**
   - Lower `ZENTRA_RATE_LIMIT_MAX` or temporarily disable the affected tenant/environment.

## Post-Incident Checklist
- Preserve immutable `audit_events` and telemetry traces.
- Add a regression test in Vitest or Playwright covering the root cause before closing.
