# ADR-0004: Drizzle ORM with PostgreSQL and pgvector

**Status:** Accepted

## Context
ZENTRA needs relational tenant/app/audit storage alongside vector similarity search for hybrid retrieval. Using both Prisma and Drizzle is explicitly prohibited.

## Decision
Use **Drizzle ORM** as the single ORM over PostgreSQL 16 with the `pgvector` extension (`vector(1536)` matching `text-embedding-3-small`).

## Consequences
- Native TypeScript schema support for `pgvector` columns and indexes without dropping out of the ORM.
- Tenant-scoped foreign keys and optional PostgreSQL RLS can be expressed cleanly in SQL migrations.
