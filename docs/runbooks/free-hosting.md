# Free hosting for ZENTRA

This runbook records how the `zentra-core` demo was prepared for free public hosting. Secrets stay out of git. Use local ignored files such as `.env.hosting.local` and the private credentials document on the operator machine.

## Target stack

| Piece | Free service | Role |
|---|---|---|
| Source and deploys | GitHub | Render pulls `sarathic/zentra-core` |
| App hosting | Render | API, Studio, marketing, CRM, HRMS |
| Postgres + `pgvector` | Neon | Platform database |
| Redis | Upstash | Reserved for the BullMQ worker |

The worker is not deployed on the free Render plan. Knowledge ingest already runs in the API for the demo.

## What was created

1. Signed up Neon, Render, and Upstash with the project email. GitHub used the existing account.
2. Created a Neon project in Singapore, enabled `CREATE EXTENSION vector`, then ran `db:migrate` and `db:seed`.
3. Created a free Upstash Redis database in Mumbai.
4. Connected Render to GitHub and authorized only `zentra-core`.
5. Added production hosting support in this repo:
   - `render.yaml` blueprint for the five public services
   - hosted `PORT` and static frontend serving for CRM and HRMS
   - Studio and Vite public URL environment variables
   - seed connector URLs from `ZENTRA_CRM_CONNECTOR_URL` and `ZENTRA_HRMS_CONNECTOR_URL`
   - `ZENTRA_DEMO_MODE=true` so the public demo can still use Studio Quick Dev Connect
6. Stored generated signing secrets outside git and entered them in Render.

## Public services

| Service | Render name | URL |
|---|---|---|
| Marketing | `zentra-core-marketing` | https://zentra-core-marketing.onrender.com |
| Admin Studio | `zentra-core-studio` | https://zentra-core-studio.onrender.com |
| Platform API | `zentra-core-api` | https://zentra-core-api.onrender.com |
| Demo CRM | `zentra-core-crm` | https://zentra-core-crm.onrender.com |
| Demo HRMS | `zentra-core-hrms` | https://zentra-core-hrms.onrender.com |

Free Render web services sleep after idle time. The first request after sleep can take about a minute.

## Required Render secrets

Set these in the dashboard. Do not commit them.

- `DATABASE_URL` — Neon pooled or direct URL with SSL
- `ZENTRA_SESSION_SECRET`
- `ZENTRA_HOST_ASSERTION_SECRET`
- `ZENTRA_CONNECTOR_SECRET`
- `ZENTRA_STUDIO_SECRET`

CRM and HRMS must use the same host-assertion and connector secrets as the API.

## Local commands used

```bash
# Enable pgvector on Neon, then:
pnpm --filter @zentra/platform-api db:migrate
pnpm --filter @zentra/platform-api db:seed
```

## Checks after deploy

1. `GET https://zentra-core-api.onrender.com/health` returns `status: ok`.
2. Marketing, Studio, CRM, and HRMS load over HTTPS.
3. Studio Quick Dev Connect reaches the seeded tenant.
4. CRM `/api/zentra-assertion` returns a host assertion.
5. Browser calls from the Studio, CRM, and HRMS origins pass API CORS.

## Limits

- Free Render web services sleep and have no persistent disk.
- Free Neon compute scales to zero.
- Free Upstash Redis has command and storage caps.
- This is a demo host, not a production SLA.
