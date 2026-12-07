# Backup and Restore Runbook

## Scope
Covers ZENTRA PostgreSQL (`pgvector`) primary database and Redis queue state.

## Automated Backup Policy
- Managed PostgreSQL daily snapshots + continuous WAL archiving with Point-in-Time Recovery (PITR).
- Minimum retention: 30 days in staging/production, encrypted at rest with cloud KMS.

## Restore Drill Procedure (Non-Production Verification)
1. Provision a clean isolated PostgreSQL instance (`pgvector/pgvector:pg16`).
2. Restore the latest encrypted snapshot or PITR target timestamp.
3. Verify extensions and schema integrity:
   ```sql
   SELECT extname FROM pg_extension WHERE extname IN ('vector', 'pgcrypto');
   SELECT count(*) FROM tenants;
   SELECT count(*) FROM audit_events;
   ```
4. Run `pnpm --filter @zentra/platform-api db:migrate` dry/status check and run API `/health`.
5. Document restore time objective (RTO) and recovery point objective (RPO) in the drill log.
