# ZENTRA — Complete Product Development Plan
## Universal Application Intelligence Platform

**Working brand:** ZENTRA  
**Category:** Universal Application Intelligence Platform  
**Tagline:** One Intelligence. Every Application.  
**Document purpose:** Product blueprint, technical architecture, AI-assisted engineering playbook, security baseline, implementation roadmap, and release checklist.  
**Status:** R&D-to-commercial planning baseline. Brand and domain availability have not been legally verified.

---

# 1. Product vision

ZENTRA is an embeddable intelligence and action layer for existing web applications. Once integrated, it helps an authorised user understand and operate the host application through natural language.

A user should be able to ask:

- “Where do I update a customer’s billing address?”
- “Show invoices that are overdue by more than 30 days.”
- “Open employee attendance.”
- “Create a support ticket for this customer.”
- “Change this customer’s phone number to …”

ZENTRA should understand the application’s registered modules, routes, documentation, business terminology, current page context, available APIs/actions, and the signed-in user’s permissions. It can explain, retrieve, navigate, prepare changes, and execute permitted actions.

## Product principle

**ZENTRA does not magically understand every application from one script.** Reliable intelligence requires an integration contract: application metadata, documentation, APIs, identity/permissions, and explicitly registered actions. Automatic discovery can assist onboarding, but cannot safely infer hidden business rules or privileged operations.

## Product promise

1. Understand the connected application.
2. Answer questions using approved, current sources.
3. Find and open the correct screen.
4. Retrieve live information through authorised APIs.
5. Execute explicitly registered operations.
6. Respect the host application's identity, permissions, and business rules.
7. Keep an auditable record of actions.

## Target customers

- SaaS vendors that want an AI assistant inside their product.
- Enterprises with internal portals, ERP, CRM, HRMS, finance, and operations systems.
- Software development companies that build multiple customer applications.
- Organisations with multiple applications that want a consistent assistant experience.

## Initial verticals for validation

Use CRM and HRMS as demo applications because they show both read and write workflows. Later test ERP, helpdesk, project management, healthcare administration, and e-commerce. Do not claim healthcare or financial regulatory compliance until a formal compliance programme exists.

---

# 2. Product boundaries and integration reality

ZENTRA supports three integration modes.

| Mode | How it works | Capability | Recommendation |
|---|---|---|---|
| A. Full SDK integration | Host app registers modules, routes, identity, APIs, actions, and events | Reliable context, navigation, live data, authorised actions | Primary path |
| B. API/connector integration | OpenAPI/REST APIs, OAuth, webhooks, optional MCP server | Strong data and action support; UI navigation depends on route metadata | Primary for third-party systems |
| C. Assisted discovery | Inspect allowed routes, menus, accessible DOM, docs, and OpenAPI metadata | Helps map visible structure; cannot infer hidden logic or permissions | Optional onboarding aid |

**Never use browser DOM scraping as the authority for business data or permissions.** The host application API remains the source of truth.

## Explicit non-goals for first release

- Unrestricted control of any website.
- Arbitrary SQL generation or database access by an LLM.
- Browser automation as the default action execution mechanism.
- Autonomous approval of sensitive transactions.
- A general-purpose desktop agent.
- Native iOS/Android SDKs in the first release.
- Building a custom foundation model.
- Microservices/Kubernetes before product-market validation.

---

# 3. User experience

## 3.1 End-user widget

- Floating launcher, docked panel, and optional full-page mode.
- Responsive desktop/tablet/mobile layout.
- Host-app theme inheritance plus configurable themes.
- Streaming responses and conversation history.
- Suggested prompts based on the current module.
- Source references for documentation answers.
- Structured result cards and tables.
- “Open page” navigation suggestions.
- Action preview, confirmation, result, and undo guidance where supported.
- Clear status when data is unavailable or permission is denied.
- Keyboard and screen-reader accessibility.
- Optional voice input/output in a later release.

## 3.2 Example interaction

**User:** Show overdue invoices.

1. Widget sends the question, tenant/app identity, signed-in user context, current route, and conversation ID.
2. Backend resolves the user's authorised capabilities.
3. Agent selects the registered `invoice.search` tool.
4. Backend validates the tool arguments and calls the host connector.
5. Host application enforces its own user and tenant permissions.
6. Results are returned with safe field filtering.
7. ZENTRA renders the result and offers to open the invoice list.

**User:** Mark invoice INV-204 as paid.

1. Agent resolves the invoice and checks whether the user may update it.
2. Backend prepares a structured action preview.
3. User confirms.
4. Backend revalidates permission and record state.
5. Host application executes its normal business logic.
6. ZENTRA reports success/failure and records an audit event.

The model proposes an action; deterministic application code authorises and executes it.

---

# 4. Platform architecture

## 4.1 High-level architecture

```mermaid
flowchart TB
    U[End User] --> W[ZENTRA Embeddable Widget]
    W --> SDK[ZENTRA Host SDK]
    W --> API[ZENTRA Platform API]
    SDK --> HOST[Host Web Application]
    API --> AUTH[Identity and Tenant Context]
    API --> ORCH[AI Orchestrator]
    ORCH --> KNOW[Knowledge and Context Engine]
    ORCH --> REG[Tool and Capability Registry]
    REG --> GATE[Policy and Action Gateway]
    GATE --> CONN[Host SDK / API Connector / MCP Adapter]
    CONN --> HOST
    KNOW --> PG[(PostgreSQL + pgvector)]
    API --> REDIS[(Redis)]
    API --> AUDIT[(Audit and Usage Events)]
    ADMIN[ZENTRA Studio] --> API
    API --> LLM[Model Provider Adapter]
```

## 4.2 Recommended architecture style

Start with a **modular monolith** in a monorepo. Keep strong module boundaries so high-load services can be separated later. Do not start with microservices.

## 4.3 Core services

1. Widget Delivery Service
2. Application Registry
3. Integration SDK and Connector Gateway
4. Discovery and Manifest Service
5. Knowledge Ingestion and Retrieval
6. Conversation and Context Service
7. AI Orchestrator
8. Tool Registry and Action Gateway
9. Identity, Tenant, and Policy Service
10. Audit, Usage, and Analytics
11. Admin Studio
12. Billing and Entitlements (commercial release)

---

# 5. Recommended technology stack

Use a consistent TypeScript-first stack to make AI-assisted development and shared contracts easier.

| Area | Recommended | Reason |
|---|---|---|
| Monorepo | pnpm + Turborepo | Shared packages and build orchestration |
| Language | TypeScript, strict mode | Shared types across widget, SDK, and backend |
| Widget | Lit + Web Components + Shadow DOM | Framework-independent embedding and CSS isolation |
| Host SDK | TypeScript | Register modules, routes, context, tools, and events |
| Admin Studio | Next.js + React | Mature dashboard ecosystem |
| Backend | Node.js LTS + NestJS | Modular API, validation, guards, testing |
| API contracts | REST + OpenAPI; SSE for streaming | Easy integration and documentation |
| Database | PostgreSQL | Tenants, apps, users, conversations, tools, audit |
| Vector search | pgvector initially | Keep retrieval close to relational data |
| Cache/queue | Redis + BullMQ | Rate limits, cache, background ingestion |
| ORM | Prisma or Drizzle (choose one) | Typed database access |
| Validation | Zod at package boundaries; backend DTO validation | Runtime validation |
| Authentication | OIDC/OAuth 2.1 integration; JWT validation | Host identity federation |
| AI | Provider adapter with tool/function calling | Avoid model lock-in |
| Retrieval | Hybrid keyword + vector retrieval | Better grounding than vector-only |
| File storage | S3-compatible object storage | Uploaded docs and ingestion artifacts |
| Testing | Vitest + Playwright | Unit, integration, browser E2E |
| Observability | OpenTelemetry + structured logs | Traces, metrics, diagnostics |
| Error tracking | Sentry or equivalent | Production issue visibility |
| CI/CD | GitHub Actions | Repeatable checks and deployments |
| Containers | Docker | Reproducible local and production runtime |
| Hosting | Managed cloud/container platform | Avoid early infrastructure overhead |

### Important implementation choices

- Use the current supported Node.js LTS at project start; pin it in `.nvmrc`/Volta and CI.
- Use one ORM, not Prisma and Drizzle together.
- Use REST/OpenAPI for the primary connector contract. Add MCP adapters where they provide value.
- Keep model-provider SDKs behind an internal interface.
- Use a queue for document ingestion and expensive indexing; do not block chat requests on ingestion.
- Keep the first release in one region unless customer data residency requires otherwise.

---

# 6. Monorepo structure

```text
zentra/
├── apps/
│   ├── platform-api/            # NestJS public and internal API
│   ├── admin-studio/             # Next.js control plane
│   ├── demo-crm/                 # Reference host application
│   ├── demo-hrms/                # Second reference integration
│   └── worker/                   # Ingestion and async jobs
├── packages/
│   ├── widget/                   # Lit web component
│   ├── sdk/                      # Host application SDK
│   ├── connector-contract/       # Connector interfaces and schemas
│   ├── manifest/                 # App/module/route metadata
│   ├── tool-registry/            # Tool definitions and schemas
│   ├── policy-engine/             # Permission and confirmation rules
│   ├── ai-core/                  # Orchestrator and provider adapters
│   ├── retrieval/                # Chunking, embeddings, hybrid search
│   ├── shared-types/             # Shared domain types
│   ├── telemetry/                # Logging, metrics, tracing
│   └── test-fixtures/            # Shared test data and mocks
├── skills/
│   ├── zentra-architecture/
│   ├── zentra-sdk-integration/
│   ├── zentra-agent-tools/
│   ├── zentra-security-review/
│   ├── zentra-testing/
│   └── zentra-documentation/
├── docs/
│   ├── product/
│   ├── architecture/
│   ├── api/
│   ├── security/
│   ├── decisions/
│   └── runbooks/
├── infra/
│   ├── docker/
│   ├── local/
│   └── deployment/
├── .cursor/
│   └── rules/
├── .github/
│   └── workflows/
├── .env.example
├── pnpm-workspace.yaml
├── turbo.json
└── README.md
```

---

# 7. Integration SDK design

The SDK is the most important product differentiator. It defines how a host application teaches ZENTRA about itself.

## 7.1 SDK responsibilities

- Register application metadata and version.
- Register modules and descriptions.
- Register routes and navigation handlers.
- Provide signed-in user and role context through a trusted callback.
- Register read and write tools with typed input/output schemas.
- Expose current page context.
- Emit application events.
- Support locale and theme configuration.
- Verify SDK/app compatibility.
- Provide a health and diagnostics endpoint.

## 7.2 Illustrative integration

```ts
import { Zentra } from "@zentra/sdk";

const zentra = Zentra.init({
  appId: "acme-crm",
  environment: "production",
  publicKey: import.meta.env.VITE_ZENTRA_PUBLIC_KEY,
});

zentra.registerApplication({
  name: "Acme CRM",
  version: "2.4.0",
  description: "Customer and sales management",
});

zentra.registerModule({
  id: "customers",
  name: "Customers",
  description: "Search and manage customer records",
  routes: [{ id: "customer-list", path: "/customers" }],
});

zentra.registerTool({
  name: "customer.search",
  description: "Search customers the current user is allowed to view",
  inputSchema: {
    type: "object",
    properties: {
      query: { type: "string", maxLength: 100 },
    },
    additionalProperties: false,
  },
  permission: "customer.read",
  execute: async ({ query }, context) => {
    return customerService.search({
      query,
      userId: context.user.id,
      tenantId: context.tenant.id,
    });
  },
});

zentra.registerNavigation({
  routeId: "customer-list",
  open: () => router.navigate("/customers"),
});
```

This is a design illustration, not a final API contract. The SDK must not accept secrets in browser code. The host app must authenticate requests and enforce tenant/user permissions server-side.

## 7.3 SDK security rules

- Public widget keys identify an application but never grant data access.
- Never trust a `userId`, `role`, `tenantId`, or permission supplied only by browser JavaScript.
- Resolve user identity from a signed host session or verified token.
- Tool execution must occur on a trusted server or through a host-controlled server endpoint.
- Validate all tool inputs and outputs against schemas.
- Use explicit tool allowlists and versioned contracts.
- Recheck authorization immediately before execution.
- Use idempotency keys for retryable writes.
- Add rate limits and timeouts per tenant and tool.
- Do not allow arbitrary JavaScript snippets as registered tools.

---

# 8. Application manifest and discovery

## 8.1 Manifest fields

- Application ID, name, description, version, environment.
- Modules and submodules.
- Routes and route parameters.
- Navigation labels.
- Feature descriptions and business glossary.
- Registered tools and JSON schemas.
- Required permissions.
- Documentation references.
- Supported locales.
- Current SDK compatibility version.

## 8.2 Discovery pipeline

1. Import SDK manifest.
2. Optionally import OpenAPI specification.
3. Optionally ingest approved help documents.
4. Optionally inspect accessible navigation metadata.
5. Normalise modules, routes, actions, and descriptions.
6. Validate duplicates and missing metadata.
7. Index searchable descriptions and documentation.
8. Show discovered structure in ZENTRA Studio.
9. Require an administrator to approve tools before activation.

Discovery must be explainable: show the source and confidence of each discovered item. Do not silently promote inferred actions into executable tools.

---

# 9. Knowledge and context engine

## 9.1 Knowledge sources

- Application manifest.
- Product help centre and approved documentation.
- FAQ and business glossary.
- PDFs, DOCX, HTML, Markdown.
- OpenAPI descriptions.
- Approved database/API metadata.
- User-specific context supplied by the host app.
- Current page and selected record context.

## 9.2 Ingestion pipeline

```text
Upload / Connector Sync
        ↓
File and URL Validation
        ↓
Malware Scan and Type Validation
        ↓
Text Extraction
        ↓
Chunking + Metadata
        ↓
Embedding Generation
        ↓
PostgreSQL + pgvector
        ↓
Hybrid Retrieval
        ↓
Permission and Tenant Filtering
        ↓
Grounded Answer with Sources
```

## 9.3 Retrieval requirements

- Tenant and application isolation at query time.
- Document versioning and deletion propagation.
- Source citation and freshness metadata.
- Hybrid search (keyword + vector).
- Role-aware filtering.
- No cross-tenant retrieval.
- Prompt-injection handling for retrieved documents.
- Evaluation set for answer quality and retrieval recall.

Treat all ingested content as untrusted data, not system instructions.

---

# 10. AI orchestration and agent design

## 10.1 Agent workflow

1. Receive user message and verified context.
2. Classify intent: explain, search, navigate, prepare action, execute action.
3. Retrieve relevant app knowledge and current page context.
4. Resolve available tools from the user's authorised capability set.
5. Ask the model to select a tool or answer with sources.
6. Validate tool name, arguments, schema, tenant, and permission.
7. If needed, show a confirmation preview.
8. Execute through the Action Gateway.
9. Validate and filter returned data.
10. Respond with result, source, and next steps.
11. Record usage, trace, and audit events.

## 10.2 Model strategy

Build a provider adapter so the product can support multiple providers. Start with one hosted model provider for quality and one optional local model for development experiments. Evaluate models on the same task suite before changing the default.

Do not make Ollama/local models the production default without evaluating tool-call reliability, latency, privacy, hardware cost, and quality.

## 10.3 Agent design rules

- Prefer a single orchestrator with deterministic workflow code over a swarm of agents.
- Use model tool calling, but never let the model decide authorization.
- Do not expose raw SQL, shell, filesystem, or unrestricted HTTP tools to the product agent.
- Limit tool count to the minimum needed for the current task.
- Set maximum turns, token budgets, timeouts, and tool-call budgets.
- Use structured outputs and runtime validation.
- Handle model refusal, malformed output, timeout, and provider outage.
- Store conversation memory with retention controls and tenant isolation.
- Do not send more customer data to a model than is needed for the task.

## 10.4 Tool categories

**Read tools**
- `app.search_modules`
- `app.get_module_details`
- `app.search_documentation`
- `customer.search`
- `invoice.search`
- `employee.get_attendance`

**Navigation tools**
- `app.open_route`
- `app.open_record`

**Write tools**
- `customer.update`
- `ticket.create`
- `leave.submit`
- `invoice.mark_paid` (only if the host business rules permit it)

Each tool must declare:
- Stable name and version.
- Description and input schema.
- Output schema and data classification.
- Required permission.
- Risk level.
- Confirmation policy.
- Idempotency policy.
- Timeout and rate limit.
- Owning connector and audit fields.

---

# 11. Action gateway and permissions

This is a critical trust boundary.

## 11.1 Permission flow

```text
Model proposes tool call
        ↓
Schema validation
        ↓
Tenant and application validation
        ↓
Resolve authenticated user
        ↓
Host permission check
        ↓
Risk classification
        ↓
Confirmation if required
        ↓
Re-check permission and record state
        ↓
Execute host business logic
        ↓
Audit result
```

## 11.2 Risk levels

| Level | Example | Default policy |
|---|---|---|
| R0 Read-only | Search a customer | Execute if authorised |
| R1 Low-risk write | Add an internal note | Confirmation configurable |
| R2 Sensitive write | Change customer billing details | Preview + explicit confirmation |
| R3 High-impact | Approve payment, delete records, change access | Strong confirmation or disallow in initial release |

Never rely on a confirmation button alone as security. Authorization and state must be rechecked server-side after confirmation.

## 11.3 Mandatory controls

- Host app is final authorization authority.
- Least-privilege tool scopes.
- Tenant isolation at database and service layers.
- Server-side schema validation.
- CSRF protection for cookie-authenticated endpoints.
- OAuth/OIDC token validation and audience checks.
- No token passthrough to unrelated services.
- Secrets stored in a secret manager.
- Audit trail for every write and denied action.
- Idempotency for writes and safe retries.
- Rate limits, quotas, and anomaly detection.
- Sensitive field masking and output minimisation.
- Human confirmation for high-impact operations.
- No arbitrary SQL or unrestricted browser scripting.

---

# 12. ZENTRA Studio — admin dashboard

## Main sections

1. **Overview:** applications, active users, usage, agent health, errors.
2. **Applications:** create app, environment, SDK setup, domains, public keys.
3. **Discovery:** modules, routes, documentation, OpenAPI import, approval status.
4. **Knowledge:** sources, sync status, indexing, versions, test questions.
5. **Tools & Actions:** schemas, risk levels, permission mapping, activation.
6. **Identity & Access:** OIDC setup, role mapping, tenant configuration.
7. **Assistant Configuration:** welcome message, tone, model, limits, themes.
8. **Conversations:** search, feedback, failure reasons, redaction controls.
9. **Audit Logs:** actor, tool, target record, confirmation, outcome, timestamp.
10. **Analytics:** resolution rate, tool success, navigation success, latency, cost.
11. **Integrations:** connectors, credentials status, webhooks, MCP endpoints.
12. **Billing & Usage:** plans, quotas, usage meters, invoices (commercial phase).
13. **Security Settings:** retention, allowed domains, keys, policy settings.
14. **Developer Settings:** SDK versions, API keys, webhook signing secrets.

Use role-based access within Studio: owner, admin, developer, auditor, support, and read-only analyst.

---

# 13. Data model

Initial relational entities:

- `tenants`
- `tenant_members`
- `applications`
- `application_environments`
- `application_domains`
- `sdk_credentials`
- `modules`
- `routes`
- `manifest_versions`
- `connectors`
- `connector_credentials`
- `tools`
- `tool_versions`
- `tool_permissions`
- `knowledge_sources`
- `knowledge_documents`
- `knowledge_chunks`
- `conversations`
- `messages`
- `tool_invocations`
- `action_confirmations`
- `audit_events`
- `usage_events`
- `model_provider_configs`
- `webhook_subscriptions`
- `plans`
- `subscriptions`

Use tenant-scoped foreign keys and database constraints. Consider PostgreSQL row-level security as defence in depth, not as a substitute for application authorization. Define retention and deletion behaviour before production.

---

# 14. AI development toolchain

The objective is to use AI to accelerate implementation without giving coding agents uncontrolled access to the machine, repositories, secrets, or production systems.

## 14.1 Recommended working setup

| Tool | Use | Recommendation |
|---|---|---|
| Cursor | Main AI coding IDE, codebase agent, rules | Primary development environment |
| Antigravity | Optional second-agent review/prototyping | Use for bounded tasks, not parallel uncontrolled edits |
| GitHub | Source control, PRs, code review | Required |
| GitHub Actions | CI checks and deployment | Required |
| Docker | Local service dependencies and repeatable environment | Required |
| Postman or Bruno | API exploration and collections | Choose one |
| Playwright | Browser E2E and integration testing | Required |
| Vitest | Unit and package tests | Required |
| OpenAPI/Swagger | Connector contracts and API docs | Required |
| Sentry | Error reporting | Add before beta |
| OpenTelemetry | Traces and metrics | Add during platform foundation |
| 1Password / cloud secret manager | Developer and deployment secrets | Required |
| Dependabot or Renovate | Dependency update PRs | Choose one |
| Trivy | Container and filesystem vulnerability scanning | CI security gate |
| Gitleaks | Secret scanning | CI and pre-commit |
| Semgrep or CodeQL | Static security analysis | Choose one initially |
| Ollama | Optional local model experiments | Not a security boundary |
| Hosted model API | Main model during MVP | Keep behind provider adapter |

Avoid installing several overlapping AI coding agents and dozens of MCP servers at once. Start with Cursor and add another tool only when it solves a demonstrated gap.

## 14.2 Cursor safety configuration

- Use **Auto-review** or approval-required execution mode; do not enable unrestricted auto-run for the repository.
- Keep terminal sandboxing enabled where available.
- Require approval for network access, package installation, destructive commands, credential access, and deployment.
- Do not put production credentials in `.env` files accessible to coding agents.
- Use `.env.example` with placeholders only.
- Keep `.cursor/rules/` in version control.
- Review every generated diff.
- Require tests and human review before merge.
- Do not let an agent push directly to the production branch.
- Use a dedicated development container or least-privilege local account where practical.

Cursor's official run-mode documentation describes Auto-review as the safer default for balancing approvals and automation: https://cursor.com/docs/agent/security/run-modes

## 14.3 Antigravity safety

Use Antigravity only with a dedicated project workspace and limited permissions. Keep its terminal/file access approval-based. Do not grant broad access to personal folders, browser profiles, SSH keys, password stores, cloud consoles, or production systems. Verify its current security and sandbox controls in the product documentation before enabling agent execution. Do not assume that a workspace restriction is equivalent to an operating-system sandbox.

## 14.4 MCP server policy

MCP is an optional interoperability layer, not the core authorization system.

Start with no MCP servers unless there is a clear use case. Add only official or internally maintained servers. For each server:
1. Verify the publisher and repository.
2. Inspect source, release history, permissions, and dependencies.
3. Pin a version or commit.
4. Run in a container or isolated environment where possible.
5. Give it only the minimum required filesystem/network access.
6. Use test credentials and test data.
7. Require approval for write-capable tools.
8. Log tool calls and review outputs.
9. Remove unused servers.
10. Never pass production secrets or broad OAuth tokens into an untrusted server.

Do not use an MCP server that exposes unrestricted shell, filesystem, browser, or database access to the product agent.

---

# 15. Skills: what to install and what to create

## 15.1 Safe approach

Do **not** bulk-install random community skill packs. Skills are executable instructions in an agent workflow and can recommend unsafe commands, fetch remote code, or request sensitive permissions. Prefer:
- First-party documentation and official vendor skills.
- Small internal skills written and reviewed by the team.
- Pinned versions and commit hashes.
- No automatic installation scripts from unknown repositories.
- Review all scripts and referenced files before enabling a skill.

Anthropic's official skill documentation explicitly recommends using skills from trusted sources and warns that skills can influence tool use: https://platform.claude.com/docs/en/agents-and-tools/agent-skills/overview

## 15.2 Internal ZENTRA skills to create

Create these in the repository under `skills/`. Keep each skill instruction-only at first; avoid scripts and network access unless essential.

| Skill | Purpose | Required guardrails |
|---|---|---|
| `zentra-architecture` | Enforce module boundaries and architecture decisions | Must read ADRs; cannot silently change architecture |
| `zentra-sdk-integration` | Build and review host SDK integrations | No browser-trusted identity or secret handling |
| `zentra-agent-tools` | Create safe tools and schemas | Least privilege, validation, confirmation, audit |
| `zentra-security-review` | Threat modelling and security review | Must report risks; cannot waive controls |
| `zentra-testing` | Unit, integration, contract, and E2E tests | Must not weaken or delete tests to get green |
| `zentra-documentation` | Keep docs, API examples, and changelogs updated | Must match implemented behaviour |

## 15.3 Recommended skill file template

```md
---
name: zentra-agent-tools
description: Design and review ZENTRA agent tools with strict schemas, least privilege, permission checks, confirmation policies, idempotency, and audit logging. Use when adding or changing any tool the AI agent can invoke.
---

# ZENTRA Agent Tools

## Required workflow
1. Read the connector contract and relevant ADRs.
2. Define a narrow tool purpose.
3. Define strict input and output schemas.
4. Set permission, risk level, and confirmation policy.
5. Implement execution in trusted server-side code.
6. Re-check user and tenant permissions at execution time.
7. Add idempotency and audit events for writes.
8. Add positive, negative, and abuse-case tests.
9. Update tool documentation.

## Prohibited
- Raw SQL from model-generated strings.
- Arbitrary shell, JavaScript, or URL execution.
- Trusting role or tenant values supplied by the browser.
- Bypassing host application authorization.
- Returning secrets or unrestricted records.
```

## 15.4 Official resources to review

- Cursor security/run modes: https://cursor.com/docs/agent/security/run-modes
- Anthropic Agent Skills overview and security: https://platform.claude.com/docs/en/agents-and-tools/agent-skills/overview
- Playwright TypeScript: https://playwright.dev/docs/test-typescript
- Playwright installation: https://playwright.dev/docs/intro
- OWASP GenAI security: https://genai.owasp.org/
- MCP security best practices: https://modelcontextprotocol.io/specification/draft/basic/security_best_practices

Before using any skill or MCP server, check its current official source and review its permissions. A link to a repository is not a security endorsement.

---

# 16. Repository AI instructions

Create root `AGENTS.md` and equivalent concise Cursor project rules. Suggested baseline:

```md
# ZENTRA Engineering Rules

- Read README.md, relevant docs, and ADRs before changing architecture.
- Use TypeScript strict mode.
- Follow existing package boundaries and naming conventions.
- Do not add dependencies without explaining why and checking maintenance/security.
- Never place secrets, access tokens, customer data, or production credentials in source code.
- Never use raw SQL or unrestricted shell/browser tools from the product AI agent.
- Never trust browser-provided user, role, tenant, or permission claims.
- All AI tool inputs and outputs require runtime schema validation.
- Host application authorization is authoritative.
- Every write action requires permission checks, risk classification, and audit logging.
- Add or update tests for every behaviour change.
- Do not delete or weaken tests to make a build pass.
- Do not silently change API contracts; update versioning and docs.
- Do not run destructive commands, migrations against shared environments, or deployments without explicit approval.
- Keep changes focused and explain files changed, tests run, risks, and follow-up work.
```

---

# 17. Development workflow with AI agents

## 17.1 Standard task workflow

1. Human creates a small issue with goal, scope, acceptance criteria, and non-goals.
2. Agent reads `AGENTS.md`, relevant rules, ADRs, and existing code.
3. Agent proposes a short implementation plan before editing.
4. Human approves plan and any dependency/tool installation.
5. Agent implements one bounded task on a feature branch.
6. Agent adds tests and updates docs.
7. Run formatting, lint, typecheck, unit tests, integration tests, and relevant E2E tests.
8. Run security scans for sensitive changes.
9. Agent summarises changed files, design decisions, tests, risks, and unfinished work.
10. Human reviews the diff and test evidence.
11. Open a pull request; CI must pass.
12. Merge only after human approval.

## 17.2 Agent roles

Use role prompts, not autonomous agents with broad shared access.

- **Architect reviewer:** reviews design and ADR consistency; read-only.
- **Backend implementer:** works on one API/module branch.
- **Widget implementer:** works on widget and SDK packages.
- **QA agent:** writes/runs tests; cannot change production code without a separate task.
- **Security reviewer:** reviews threat model, tool scopes, dependencies, and diffs; read-only by default.
- **Documentation agent:** updates docs based on merged implementation.

Do not let multiple agents edit the same files concurrently. Use separate branches/worktrees and integrate through PRs.

## 17.3 Definition of done for AI-generated work

- Requirements and acceptance criteria satisfied.
- No secrets or customer data in code/logs.
- Runtime validation on external inputs.
- Authorization checked server-side.
- Tests cover success, failure, and permission denial.
- No new high/critical dependency vulnerabilities without an accepted exception.
- Docs and API examples updated.
- Human-reviewed diff.
- CI green.

---

# 18. Implementation roadmap

A realistic lean commercial MVP is approximately **16–20 weeks** for a small experienced team. AI coding tools can accelerate scaffolding and repetitive implementation, but they do not remove architecture, security, testing, integration, or product validation work. Timeline depends on team size and scope.

## Phase 0 — Product definition and technical proof (Week 1)

**Deliverables**
- Product requirements and user journeys.
- CRM and HRMS demo scope.
- Threat model and trust boundaries.
- Architecture diagram and initial ADRs.
- SDK contract draft.
- Model/provider evaluation task set.
- Monorepo scaffold and CI baseline.

**Exit criteria**
- One end-to-end flow is agreed and testable.
- No ambiguous ownership of identity, permission, or action execution.

## Phase 1 — Platform foundation (Weeks 2–3)

**Build**
- Monorepo, package boundaries, strict TypeScript.
- NestJS API, Next.js Studio shell, PostgreSQL, Redis.
- Tenant/application/environment model.
- Authentication integration skeleton.
- Audit event foundation.
- OpenAPI and typed shared contracts.
- Docker-based local development.

**Exit criteria**
- Tenant-aware API works.
- CI runs lint, typecheck, tests, and secret scan.
- Demo app can register with the platform.

## Phase 2 — Widget and SDK (Weeks 4–5)

**Build**
- Lit widget and Shadow DOM styling.
- Script loader and versioned CDN build.
- Host SDK.
- App/module/route registration.
- Page context and navigation callbacks.
- Widget configuration, themes, responsive layout.
- Secure session/bootstrap handshake.

**Exit criteria**
- Same widget works in plain HTML and React demo apps.
- No secrets are exposed in browser bundle.
- Host route navigation works through registered callbacks.

## Phase 3 — Discovery and knowledge (Weeks 6–7)

**Build**
- Manifest import and validation.
- OpenAPI import.
- Documentation ingestion.
- Background processing and indexing.
- Hybrid search and source citations.
- Studio discovery review and approval UI.
- Versioning and re-indexing.

**Exit criteria**
- User can ask where a feature is and receive a grounded answer with a valid route/source.
- Cross-tenant retrieval tests pass.

## Phase 4 — AI orchestration (Weeks 8–9)

**Build**
- Provider adapter.
- Intent classification and structured tool calling.
- Context assembly.
- Conversation persistence.
- Retrieval-augmented answers.
- Tool selection and schema validation.
- Streaming responses and provider failure handling.
- Evaluation harness.

**Exit criteria**
- Question answering and tool selection pass a fixed evaluation suite.
- Agent cannot call unregistered tools.

## Phase 5 — Live data and action execution (Weeks 10–12)

**Build**
- Connector contract and registry.
- Read tools and navigation tools.
- Action gateway.
- Permission mapping and host authorization.
- Confirmation previews for writes.
- Idempotency and audit.
- Demo CRM search/update and HRMS attendance/leave examples.

**Exit criteria**
- Read operations return only authorised data.
- Write operations require permission and the configured confirmation.
- Denied actions cannot be bypassed through prompt manipulation or direct API calls.

## Phase 6 — Studio and operations (Weeks 13–14)

**Build**
- App configuration.
- Knowledge source management.
- Tool/action management.
- Conversation history and feedback.
- Audit viewer.
- Basic analytics and usage quotas.
- Developer onboarding and diagnostics.

**Exit criteria**
- An app admin can configure a demo integration without editing platform source code.

## Phase 7 — Hardening and private beta (Weeks 15–17)

**Build**
- Security testing and threat-model review.
- Tenant isolation testing.
- Rate limiting and abuse controls.
- Widget performance and CSP review.
- Accessibility and responsive testing.
- Observability and alerts.
- Backup/restore and incident runbooks.
- Pilot onboarding.

**Exit criteria**
- No unresolved critical/high security findings.
- No cross-tenant data exposure in test suite.
- Operational runbooks and rollback plan exist.

## Phase 8 — Commercial readiness (Weeks 18–20)

**Build**
- Plans, billing integration, quotas.
- Domain allowlists and environment management.
- Terms, privacy, data retention controls.
- Support and customer onboarding.
- Usage/cost dashboards.
- Production deployment and release process.

**Exit criteria**
- Pilot feedback addressed.
- Billing and quota behaviour tested.
- Production readiness review signed off.

---

# 19. MVP acceptance criteria

The MVP is not complete just because a chat window appears. It must demonstrate the complete trusted loop.

## Required demo scenarios

### CRM
1. Ask “Where can I manage customers?” → answer with source and open the registered customer page.
2. Ask “Find customers named Acme” → retrieve live records through a read tool.
3. Ask “Update this customer's phone number” → show preview, confirm, recheck permission, execute through host business logic, audit result.
4. Ask for an operation the user is not allowed to perform → deny safely.

### HRMS
1. Ask “Where is attendance?” → navigate to attendance module.
2. Ask “Show my attendance this month” → retrieve only the signed-in user's records.
3. Ask “Approve this leave request” as a user without approval permission → deny.
4. Ask the same as an authorised manager → preview and confirm before execution.

### Security/abuse
1. Prompt injection inside a document cannot change system policy.
2. A user cannot change tenant ID in the browser and retrieve another tenant's data.
3. A model cannot call a tool absent from the allowlist.
4. A revoked permission blocks a previously prepared action.
5. A duplicate retry does not perform a write twice.
6. Secrets and sensitive fields are not returned in model context or logs.

---

# 20. Testing strategy

| Layer | Tests |
|---|---|
| Unit | SDK, schemas, policy engine, tool registry, retrieval filters |
| Contract | SDK-to-platform, connector schemas, OpenAPI compatibility |
| Integration | PostgreSQL, Redis, model adapter, ingestion worker |
| E2E | HTML/React demo, widget, navigation, actions |
| Security | Tenant isolation, IDOR, prompt injection, tool abuse, SSRF, XSS, CSRF |
| Performance | Widget load, chat latency, ingestion throughput, concurrent sessions |
| Accessibility | Keyboard, focus, screen reader, contrast |
| AI evaluation | Groundedness, retrieval relevance, tool selection, refusal, action correctness |

Use Playwright for browser tests and Vitest for unit tests. Keep a fixed set of evaluation prompts and expected outcomes so model/provider changes can be compared.

---

# 21. Security and privacy programme

## 21.1 Threat model

Consider:
- Malicious user prompts.
- Prompt injection in documents, webpages, tool outputs, and retrieved content.
- Cross-tenant data access.
- Insecure tool definitions.
- Excessive agent permissions.
- Compromised dependencies or skills.
- Malicious MCP servers.
- SSRF through URL ingestion or connectors.
- XSS and script injection in widget content.
- Stolen API keys and OAuth tokens.
- Data leakage through logs, analytics, and model providers.
- Denial of service and runaway model costs.

## 21.2 Required controls

- Tenant isolation enforced at every data access layer.
- Strict input/output schemas.
- Explicit tool allowlist.
- Per-tool permission and risk policy.
- Host authorization recheck at execution.
- Human confirmation for sensitive actions.
- Prompt injection defence through trust separation, least privilege, and constrained tools—not prompt wording alone.
- SSRF protection: block private/link-local/metadata IP ranges, validate redirects and DNS resolution, allowlist domains where possible.
- File validation, malware scanning, size limits, and safe parsers.
- CSP, Trusted Types where feasible, output encoding, and dependency hygiene.
- Secret manager and key rotation.
- Encryption in transit and at rest.
- Data minimisation and retention configuration.
- Audit logs protected from ordinary tenant admins altering history.
- Rate limits, quotas, circuit breakers, and cost budgets.
- Incident response, backups, restore drills, and vulnerability disclosure process.

## 21.3 Compliance planning

Do not claim SOC 2, ISO 27001, HIPAA, GDPR, DPDP, or other compliance based solely on using secure libraries. Map applicable obligations with legal/security professionals before selling into regulated environments. Build controls and evidence collection early, then pursue certifications when customer demand justifies them.

---

# 22. Deployment and environments

## Environments

- Local: Docker Compose, synthetic data, local model optional.
- Development: isolated cloud environment and test credentials.
- Staging: production-like infrastructure with synthetic or masked data.
- Production: separate accounts/projects, secret manager, restricted operators.

## Initial deployment shape

- Widget static assets: CDN.
- Platform API and worker: managed containers.
- Studio: managed web hosting or same container platform.
- PostgreSQL: managed database with backups and PITR.
- Redis: managed cache/queue.
- Object storage: private buckets.
- Secrets: cloud secret manager.
- Observability: OpenTelemetry-compatible collector and hosted dashboard.
- CI/CD: GitHub Actions with protected environments and manual production approval.

Do not deploy from a coding agent's local machine directly to production.

---

# 23. Product metrics

Initial targets for validation, not guaranteed outcomes:

- Integration setup: under 30 minutes for a well-documented SDK app.
- Module/route registration: complete and reviewable.
- Navigation success: at least 95% on the curated evaluation set.
- Tool argument validity: at least 99% after validation/retries.
- Authorised action success: at least 99% technical success in controlled tests.
- Unauthorized successful actions: zero.
- Cross-tenant leakage: zero.
- Grounded answers: measured against a labelled test set.
- Median simple-question latency: target under 5 seconds, measured by provider and region.
- Widget impact: minimal bundle and no blocking host-app startup.
- Cost per resolved task: measured and tracked by tenant.

Do not optimise only for answer accuracy. Measure task completion, safe denial, latency, and cost.

---

# 24. Team and ownership

Lean initial team:

| Role | Responsibility |
|---|---|
| Technical lead/architect | Architecture, SDK contract, reviews, security decisions |
| Backend/AI engineer | API, orchestration, retrieval, tools, policy engine |
| Frontend engineer | Widget, SDK, Studio |
| QA engineer | Contract, E2E, security and AI evaluation |
| Product/UX support | User journeys, onboarding, interaction design |

For a very small team, one person may own multiple roles, but security review and production approval should not be self-approved by the coding agent.

---

# 25. Initial two-week execution backlog

## Week 1
1. Create monorepo and CI.
2. Write product requirements and architecture ADRs.
3. Define tenant/application/user data model.
4. Define SDK manifest and tool contract.
5. Build a minimal CRM demo with module registration.
6. Create widget shell and secure bootstrap.
7. Add unit test, lint, typecheck, secret scan.

## Week 2
1. Register modules and routes through SDK.
2. Implement `app.search_modules`.
3. Implement `app.open_route` through host callback.
4. Add first model provider adapter.
5. Add grounded application Q&A from manifest.
6. Add conversation persistence.
7. Test in plain HTML and React.
8. Document setup and record a demo.

**Two-week proof milestone:** a user opens the embedded ZENTRA widget in the demo CRM, asks where a feature is, gets a grounded answer, and opens the correct page. No write actions yet.

---

# 26. First release scope versus later releases

## Release 1 — Trusted application assistant
- Embeddable widget.
- TypeScript SDK.
- App/module/route manifest.
- Documentation and OpenAPI ingestion.
- Grounded Q&A with sources.
- Live read tools.
- Navigation.
- Basic write tools with confirmation and audit.
- Host identity and permission enforcement.
- Studio basics.
- CRM and HRMS demo integrations.

## Release 1.5 — Integration expansion
- More OpenAPI connectors.
- MCP client/server adapters where justified.
- Better discovery and onboarding.
- Workflow templates.
- Webhooks and event triggers.
- More detailed analytics.
- Multilingual support.

## Release 2 — Enterprise intelligence
- Cross-application workflows.
- Enterprise SSO and advanced RBAC.
- Customer-managed retention and region options.
- Human handoff and support integrations.
- Voice interface.
- Advanced audit and compliance evidence.
- White-labeling and custom domains.

## Release 3 — Proactive operations
- Event-driven recommendations.
- Scheduled workflows.
- Multi-step process automation.
- Approval routing.
- Enterprise connector marketplace.
- Predictive operational insights.

---

# 27. Key architecture decisions to record as ADRs

1. Modular monolith first; service extraction only when needed.
2. TypeScript across widget, SDK, and backend.
3. Lit/Web Components for framework-independent widget.
4. SDK/API as source of truth; discovery is assistive.
5. Host app is authoritative for identity and permissions.
6. Model proposes tool calls; deterministic gateway validates and executes.
7. REST/OpenAPI primary; MCP optional.
8. PostgreSQL + pgvector initially.
9. One model provider initially behind an adapter.
10. Human confirmation and audit for sensitive writes.
11. No arbitrary SQL, shell, or unrestricted browser automation.
12. No unreviewed third-party skills or MCP servers.

---

# 28. Go/no-go checklist

Before a private beta, verify:

- [ ] Product positioning and supported integration modes are clear.
- [ ] SDK contract is versioned.
- [ ] Widget works in HTML and React applications.
- [ ] Tenant isolation tests pass.
- [ ] Identity is cryptographically verified.
- [ ] Host app enforces permissions.
- [ ] Every write action is registered, validated, and audited.
- [ ] Sensitive actions require confirmation.
- [ ] Prompt injection and tool misuse tests exist.
- [ ] Knowledge retrieval is tenant-filtered and source-grounded.
- [ ] Secrets are not present in browser bundles, Git, or logs.
- [ ] Dependency and container scans run in CI.
- [ ] Backups and restore are tested.
- [ ] Monitoring, alerting, and incident runbooks exist.
- [ ] Pilot users have tested real workflows with non-production data.
- [ ] Privacy, terms, retention, and applicable compliance obligations are reviewed.

---

# 29. Final recommendation

Build ZENTRA in this order:

**SDK + Widget → Application Manifest → Grounded Q&A → Navigation → Live Read Tools → Permissioned Actions → Studio → Security Hardening → Private Beta.**

Do not begin with a large autonomous agent, universal browser control, a marketplace, or many connectors. The strongest proof is a reliable integration with two very different applications (CRM and HRMS), where ZENTRA can understand the system, find the right screen, retrieve authorised live data, and safely execute one or two useful operations.

The real moat is not the chat interface or choice of LLM. It is the integration contract, application context model, permission-aware action gateway, and the quality of the end-to-end workflow.

## Reference material

- Cursor agent run modes and safety: https://cursor.com/docs/agent/security/run-modes
- Anthropic Agent Skills overview and security: https://platform.claude.com/docs/en/agents-and-tools/agent-skills/overview
- Playwright TypeScript testing: https://playwright.dev/docs/test-typescript
- Playwright setup: https://playwright.dev/docs/intro
- OWASP GenAI Security Project: https://genai.owasp.org/
- OWASP LLM Top 10: https://owasp.org/www-project-top-10-for-large-language-model-applications/
- MCP authorization security considerations: https://modelcontextprotocol.io/specification/draft/basic/authorization
- MCP security best practices: https://modelcontextprotocol.io/specification/draft/basic/security_best_practices

**Review these references at implementation time because product documentation and security guidance can change.**
