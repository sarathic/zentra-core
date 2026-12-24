# Graph Report - zentra-core  (2026-12-08)

## Corpus Check
- 201 files · ~84,212 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 9 file(s) not represented in the graph (top: .css 4, (none) 3, .mdc 1)

## Summary
- 1864 nodes · 3328 edges · 102 communities (86 shown, 16 thin omitted)
- Extraction: 92% EXTRACTED · 8% INFERRED · 0% AMBIGUOUS · INFERRED: 251 edges (avg confidence: 0.89)
- Token cost: 0 input · 0 output

## Community Hubs (Navigation)
- Admin Studio UI
- Studio Auth API
- Demo CRM Package
- CRM Domain Models
- Demo HRMS Package
- Knowledge Retrieval
- Platform Database Schema
- Admin Studio Package
- Core Platform Services
- CI Quality Workflow
- Marketing Package
- Platform Nest Modules
- Workspace Tooling
- Auth Bootstrap
- Worker Package
- CRM UI State
- Docker Compose Stack
- SDK Package
- SDK Widget Types
- AI Core Package
- Test Fixtures Package
- Tool Registry Package
- Security Threat Model
- Module Manifests
- Chat Streaming API
- Model Provider Adapters
- Connector Contract Package
- Manifest Package
- Policy Engine Package
- Retrieval Package
- Lit Widget Element
- Chat Orchestration
- Platform Architecture Docs
- Marketing Site Content
- Tool Registry Types
- Shared Types Package
- Telemetry Package
- Widget Package
- Base TypeScript Config
- Request Validation Guards
- Two Week Scope
- Browser SDK Client
- Agent Security Skills
- Action Policy Gateway
- Governance and ADRs
- Risk and Action Phases
- Platform API Dependencies
- Manifest Sync API
- Widget SDK Decisions
- Frontend Design System
- Turborepo Tasks
- Plain HTML Host
- HRMS Favicon Mark
- HRMS UI Models
- Connector HTTP Client
- Audit and Studio Types
- Integration Mode ADRs
- Admin Studio TypeScript
- Platform API Tooling
- Structured Logging
- Architecture Skills
- Platform API Identity
- Incident Response Runbook
- CRM Favicon Mark
- NestJS App Bootstrap
- Action Execution API
- Tool Discovery Policy
- Prompt Safety Checks
- Marketing Favicon Mark
- Admin Studio Icon
- Demo CRM TypeScript
- Demo HRMS TypeScript
- Marketing TypeScript
- Platform API Scripts
- Chat Service
- Platform API TypeScript
- Testing Contract Skills
- SDK TypeScript Config
- Widget TypeScript Config
- Studio Dev Auth
- Worker TypeScript Config
- AI Core TypeScript
- Connector TypeScript Config
- Manifest TypeScript Config
- Policy Engine TypeScript
- Retrieval TypeScript Config
- Shared Types TypeScript
- Telemetry TypeScript Config
- Test Fixtures TypeScript
- Tool Registry TypeScript
- Sliding Window Rate Limit
- Health Check Endpoint
- Marketing Landing Copy
- Shared Types Dependency
- pnpm Workspace
- Cursor Agent Safety
- Layered Testing Docs

## God Nodes (most connected - your core abstractions)
1. `@nestjs/common` - 39 edges
2. `ZentraWidgetElement` - 32 edges
3. `ZentraClient` - 28 edges
4. `ZentraDatabase` - 27 edges
5. `VerifiedHostContext` - 25 edges
6. `AuditService` - 24 edges
7. `StudioApiClient` - 19 edges
8. `compilerOptions` - 19 edges
9. `StudioService` - 18 edges
10. `StudioHomePage()` - 17 edges

## Surprising Connections (you probably didn't know these)
- `Untrusted Ingested Data` --semantically_similar_to--> `Prompt Injection via Docs or Tool Output`  [INFERRED] [semantically similar]
  AGENTS.md → docs/security/threat-model.md
- `Knowledge Ingestion Pipeline` --semantically_similar_to--> `SSRF during Ingestion or Connectors`  [INFERRED] [semantically similar]
  ZENTRA_Complete_Development_Plan.md → docs/security/threat-model.md
- `Plain HTML Host Application` --semantically_similar_to--> `ZENTRA SDK Integration`  [INFERRED] [semantically similar]
  apps/demo-crm/plain.html → skills/zentra-sdk-integration/SKILL.md
- `getHostAssertion` --semantically_similar_to--> `Server-Verified Host Assertion`  [INFERRED] [semantically similar]
  apps/demo-crm/plain.html → skills/zentra-sdk-integration/SKILL.md
- `Host Application Authorization Authority` --conceptually_related_to--> `Host Identity Authority`  [INFERRED]
  AGENTS.md → docs/decisions/0005-sdk-source-of-truth-and-identity-authority.md

## Import Cycles
- None detected.

## Hyperedges (group relationships)
- **ZENTRA Trust Boundaries** — docs_security_threat_model_untrusted_browser_boundary, docs_security_threat_model_platform_api_boundary, docs_security_threat_model_ai_orchestrator_boundary, docs_security_threat_model_action_gateway_boundary [EXTRACTED 1.00]
- **Embeddable Assistant Request Path** — zentra_complete_development_plan_embeddable_widget, zentra_complete_development_plan_host_sdk, zentra_complete_development_plan_platform_api, zentra_complete_development_plan_ai_orchestrator, zentra_complete_development_plan_knowledge_engine, zentra_complete_development_plan_tool_registry, zentra_complete_development_plan_action_gateway, zentra_complete_development_plan_connector_layer [EXTRACTED 1.00]
- **Two-Week Trusted Read and Navigation Loop** — docs_product_week_1_2_scope_widget, docs_product_week_1_2_scope_sdk, docs_product_week_1_2_scope_ai_core, docs_product_week_1_2_scope_platform_api, docs_product_week_1_2_scope_demo_crm, docs_product_week_1_2_scope_app_search_modules, docs_product_week_1_2_scope_app_open_route [EXTRACTED 1.00]
- **Plain HTML SDK Host Bootstrap** — apps_demo_crm_plain_plain_html_host, apps_demo_crm_plain_zentra_init, apps_demo_crm_plain_gethostassertion, apps_demo_crm_plain_registerapplication, apps_demo_crm_plain_registermodule, apps_demo_crm_plain_registernavigation, apps_demo_crm_plain_mountwidget [EXTRACTED 1.00]
- **Agent Tool Write Safety Controls** — skills_zentra_agent_tools_skill_strict_zod_schemas, skills_zentra_agent_tools_skill_risk_levels, skills_zentra_agent_tools_skill_confirmation_policy, skills_zentra_agent_tools_skill_permission_recheck, skills_zentra_agent_tools_skill_action_gateway, skills_zentra_agent_tools_skill_idempotency_and_audit [EXTRACTED 1.00]
- **ZENTRA Frontend Surfaces** — skills_zentra_frontend_design_skill_zentra_studio, skills_zentra_frontend_design_skill_zentra_widget, skills_zentra_frontend_design_skill_host_demo_apps [EXTRACTED 1.00]
- **Ribbon Z Letterform** — apps_admin_studio_src_app_icon_top_ribbon, apps_admin_studio_src_app_icon_diagonal_stroke, apps_admin_studio_src_app_icon_bottom_bar, apps_admin_studio_src_app_icon_z_monogram [INFERRED 0.85]
- **Stylized Z Monogram Strokes** — apps_demo_crm_public_favicon_top_ribbon, apps_demo_crm_public_favicon_diagonal_band, apps_demo_crm_public_favicon_bottom_bar [INFERRED 0.75]
- **Ribbon Tip Accents** — apps_demo_crm_public_favicon_top_ribbon, apps_demo_crm_public_favicon_upper_tip_dash, apps_demo_crm_public_favicon_lower_tip_dash [INFERRED 0.85]
- **Flanking Accent Dots** — apps_demo_crm_public_favicon_left_accent_dot, apps_demo_crm_public_favicon_right_accent_dot, apps_demo_crm_public_favicon_z_monogram [INFERRED 0.75]
- **Stylized Z monogram** — apps_demo_hrms_public_favicon_top_stroke, apps_demo_hrms_public_favicon_diagonal_stroke, apps_demo_hrms_public_favicon_bottom_stroke [INFERRED 0.95]
- **Favicon graphic** — apps_demo_hrms_public_favicon_rounded_tile, apps_demo_hrms_public_favicon_top_stroke, apps_demo_hrms_public_favicon_diagonal_stroke, apps_demo_hrms_public_favicon_bottom_stroke, apps_demo_hrms_public_favicon_accent_dashes, apps_demo_hrms_public_favicon_accent_dots [EXTRACTED 1.00]
- **Demo HRMS brand mark** — apps_demo_hrms_public_favicon, apps_demo_hrms_public_favicon_stylized_z, apps_demo_hrms_public_favicon_zentra, apps_demo_hrms_public_favicon_demo_hrms [INFERRED 0.85]
- **Z monogram stroke assembly** — apps_marketing_public_favicon_top_ribbon_bar, apps_marketing_public_favicon_diagonal_stroke, apps_marketing_public_favicon_bottom_ribbon_bar [INFERRED 0.95]
- **Magenta mark palette** — apps_marketing_public_favicon_ribbon_gradient, apps_marketing_public_favicon_magenta_stroke, apps_marketing_public_favicon_diagonal_stroke, apps_marketing_public_favicon_accent_dots, apps_marketing_public_favicon_accent_ticks [INFERRED 0.85]

## Communities (102 total, 16 thin omitted)

### Community 0 - "Admin Studio UI"
Cohesion: 0.05
Nodes (56): h2Style, inputStyle, kpiLabel, kpiValue, pillStyle, PLAYGROUND_PRESETS, SAMPLE_OPENAPI_SPEC, StudioHomePage() (+48 more)

### Community 1 - "Studio Auth API"
Cohesion: 0.08
Nodes (10): VerifiedStudioMember, verifyStudioMemberToken(), StudioController, StudioAuthenticatedRequest, ZentraStudioGuard, AddDomainSchema, RegisterStudioAppSchema, SimulatePlaygroundSchema (+2 more)

### Community 2 - "Demo CRM Package"
Cohesion: 0.05
Nodes (48): dependencies, express@^4.21.2, react@^19.0.0, react-dom@^19.0.0, @zentra/connector-contract@workspace:*, @zentra/manifest@workspace:*, @zentra/sdk@workspace:*, @zentra/widget@workspace:* (+40 more)

### Community 3 - "CRM Domain Models"
Cohesion: 0.05
Nodes (34): app, crmStore, DEMO_PERSONAS, DemoPersona, port, createCrmStore(), CrmActivityItem, CrmBillingPolicy (+26 more)

### Community 4 - "Demo HRMS Package"
Cohesion: 0.06
Nodes (47): dependencies, express@^4.21.2, react@^19.0.0, react-dom@^19.0.0, @zentra/connector-contract@workspace:*, @zentra/manifest@workspace:*, @zentra/sdk@workspace:*, @zentra/tool-registry@workspace:* (+39 more)

### Community 5 - "Knowledge Retrieval"
Cohesion: 0.07
Nodes (24): seed(), KnowledgeController, ImportOpenApiRequest, IngestDocumentRequest, SearchKnowledgeRequest, startWorker(), INGEST_QUEUE_NAME, IngestJobPayload (+16 more)

### Community 6 - "Platform Database Schema"
Cohesion: 0.09
Nodes (35): actionConfirmations, applicationDomains, applicationEnvironments, applications, auditEvents, confirmationStatusEnum, connectorCredentials, connectors (+27 more)

### Community 7 - "Admin Studio Package"
Cohesion: 0.07
Nodes (36): nextConfig, dependencies, next@^15.1.6, react@^19.0.0, react-dom@^19.0.0, @zentra/shared-types@workspace:*, @zentra/widget@workspace:*, zod@^3.24.1 (+28 more)

### Community 8 - "Core Platform Services"
Cohesion: 0.15
Nodes (10): checkDatabaseHealth(), createDatabaseClient(), ZentraDatabase, DATABASE_TOKEN, tenants, AuditService, KnowledgeService, DevSessionRequestSchema (+2 more)

### Community 9 - "CI Quality Workflow"
Cohesion: 0.07
Nodes (34): GITHUB_TOKEN, jobs, quality, secrets, vulnerability-scan, name, on, workflow_dispatch (+26 more)

### Community 10 - "Marketing Package"
Cohesion: 0.08
Nodes (32): dependencies, react@^19.0.0, react-dom@^19.0.0, @zentra/widget@workspace:*, devDependencies, @types/node@^22.10.2, @types/react@^19.0.2, @types/react-dom@^19.0.2 (+24 more)

### Community 11 - "Platform Nest Modules"
Cohesion: 0.09
Nodes (11): DatabaseModule, ActionsModule, HOST_CONNECTOR_TOKEN, AuditModule, AuthModule, ChatModule, HealthModule, KnowledgeModule (+3 more)

### Community 12 - "Workspace Tooling"
Cohesion: 0.08
Nodes (31): description, devDependencies, eslint@^9.17.0, prettier@^3.4.2, turbo@^2.3.3, typescript@^5.7.2, @typescript-eslint/eslint-plugin@^8.18.1, @typescript-eslint/parser@^8.18.1 (+23 more)

### Community 13 - "Auth Bootstrap"
Cohesion: 0.11
Nodes (17): AuthController, AuthService, BootstrapRequest, BootstrapRequestSchema, createHs256Token(), fromBase64Url(), HostAssertionPayload, HostAssertionPayloadSchema (+9 more)

### Community 14 - "Worker Package"
Cohesion: 0.08
Nodes (31): dependencies, bullmq@^5.34.0, ioredis@^5.4.2, @zentra/retrieval@workspace:*, @zentra/shared-types@workspace:*, zod@^3.24.1, devDependencies, tsx@^4.19.2 (+23 more)

### Community 15 - "CRM UI State"
Cohesion: 0.08
Nodes (18): metadata, ActivityRow, App(), BillingPolicy, CustomerRow, DealRow, formPanelStyle, inputStyle (+10 more)

### Community 16 - "Docker Compose Stack"
Cohesion: 0.09
Nodes (26): POSTGRES_DB, POSTGRES_PASSWORD, POSTGRES_USER, interval, retries, test, timeout, container_name (+18 more)

### Community 17 - "SDK Package"
Cohesion: 0.09
Nodes (26): dependencies, @zentra/manifest@workspace:*, @zentra/shared-types@workspace:*, @zentra/widget@workspace:*, zod@^3.24.1, devDependencies, typescript@^5.7.2, vitest@^2.1.8 (+18 more)

### Community 18 - "SDK Widget Types"
Cohesion: 0.15
Nodes (20): buildMarketingReply(), createAssistantMessage(), MarketingReply, BootstrapResponseSchema, ChatResponseSchema, ConfirmResponseSchema, PageContextInput, RegisterApplicationInput (+12 more)

### Community 19 - "AI Core Package"
Cohesion: 0.10
Nodes (24): dependencies, @zentra/manifest@workspace:*, @zentra/shared-types@workspace:*, zod@^3.24.1, devDependencies, typescript@^5.7.2, vitest@^2.1.8, exports (+16 more)

### Community 20 - "Test Fixtures Package"
Cohesion: 0.10
Nodes (24): dependencies, @zentra/manifest@workspace:*, @zentra/shared-types@workspace:*, @zentra/tool-registry@workspace:*, devDependencies, typescript@^5.7.2, vitest@^2.1.8, exports (+16 more)

### Community 21 - "Tool Registry Package"
Cohesion: 0.10
Nodes (24): dependencies, @zentra/manifest@workspace:*, @zentra/shared-types@workspace:*, zod@^3.24.1, devDependencies, typescript@^5.7.2, vitest@^2.1.8, exports (+16 more)

### Community 22 - "Security Threat Model"
Cohesion: 0.11
Nodes (19): ADR-0008 OpenAI behind Model Adapter, Runaway Model Cost Containment, Prompt Injection via Docs or Tool Output, SSRF during Ingestion or Connectors, Admin Studio, packages/ai-core, packages/retrieval, AI Orchestrator (+11 more)

### Community 23 - "Module Manifests"
Cohesion: 0.13
Nodes (12): CRM_MODULES, HRMS_MODULES, ApplicationManifestSchema, ModuleManifest, ModuleManifestSchema, NormalizedManifest, RouteManifest, RouteManifestSchema (+4 more)

### Community 24 - "Chat Streaming API"
Cohesion: 0.14
Nodes (4): ChatController, SseWritableResponse, ChatRequest, FeedbackRequestSchema

### Community 25 - "Model Provider Adapters"
Cohesion: 0.17
Nodes (13): HeuristicManifestAdapter, OpenAiAdapterConfig, OpenAiModelAdapter, OpenAiResponseSchema, ManifestOrchestrator, { manifest }, salesUserContext, ModelCompletionRequest (+5 more)

### Community 26 - "Connector Contract Package"
Cohesion: 0.10
Nodes (22): dependencies, @zentra/shared-types@workspace:*, zod@^3.24.1, devDependencies, typescript@^5.7.2, vitest@^2.1.8, exports, typescript (+14 more)

### Community 27 - "Manifest Package"
Cohesion: 0.10
Nodes (22): dependencies, @zentra/shared-types@workspace:*, zod@^3.24.1, devDependencies, typescript@^5.7.2, vitest@^2.1.8, exports, typescript (+14 more)

### Community 28 - "Policy Engine Package"
Cohesion: 0.10
Nodes (22): dependencies, @zentra/shared-types@workspace:*, zod@^3.24.1, devDependencies, typescript@^5.7.2, vitest@^2.1.8, exports, typescript (+14 more)

### Community 29 - "Retrieval Package"
Cohesion: 0.10
Nodes (22): dependencies, @zentra/shared-types@workspace:*, zod@^3.24.1, devDependencies, typescript@^5.7.2, vitest@^2.1.8, exports, typescript (+14 more)

### Community 31 - "Chat Orchestration"
Cohesion: 0.17
Nodes (19): ChatResponse, ExternalToolExecutionResult, OrchestratorInput, OrchestratorOutput, PageContext, ReasoningStep, StructuredResultCard, ModelMessage (+11 more)

### Community 32 - "Platform Architecture Docs"
Cohesion: 0.14
Nodes (18): ADR-0001 Modular Monolith in a Monorepo, PostgreSQL PITR and WAL Archiving, Backup and Restore Runbook, Incident Response Runbook, Incident Severity SEV-1 to SEV-3, Cross-Tenant IDOR, Modular Monolith, Platform API (+10 more)

### Community 33 - "Marketing Site Content"
Cohesion: 0.14
Nodes (16): App(), CODE_SNIPPETS, SnippetTab, rootEl, BillingCycle, calculateEstimate(), COMPARISON_ROWS, ComparisonRow (+8 more)

### Community 34 - "Tool Registry Types"
Cohesion: 0.13
Nodes (17): ToolManifest, DEMO_CONTEXTS, DEMO_CRM_APP_ID, DEMO_CRM_ENV_ID, DEMO_CRM_MANIFEST, DEMO_CRM_PUBLIC_KEY, DEMO_HRMS_APP_ID, DEMO_HRMS_ENV_ID (+9 more)

### Community 35 - "Shared Types Package"
Cohesion: 0.11
Nodes (20): dependencies, zod@^3.24.1, devDependencies, typescript@^5.7.2, vitest@^2.1.8, exports, typescript, vitest (+12 more)

### Community 36 - "Telemetry Package"
Cohesion: 0.11
Nodes (20): dependencies, @zentra/policy-engine@workspace:*, devDependencies, typescript@^5.7.2, vitest@^2.1.8, exports, typescript, vitest (+12 more)

### Community 37 - "Widget Package"
Cohesion: 0.11
Nodes (20): dependencies, lit@^3.2.1, devDependencies, typescript@^5.7.2, vitest@^2.1.8, exports, typescript, vitest (+12 more)

### Community 38 - "Base TypeScript Config"
Cohesion: 0.10
Nodes (20): compilerOptions, declaration, declarationMap, esModuleInterop, forceConsistentCasingInFileNames, isolatedModules, lib, module (+12 more)

### Community 39 - "Request Validation Guards"
Cohesion: 0.21
Nodes (8): ZodValidationPipe, ZentraAuthGuard, ImportOpenApiRequestSchema, IngestDocumentRequestSchema, SearchKnowledgeRequestSchema, CreateApplicationSchema, CreateTenantSchema, @nestjs/common

### Community 40 - "Two Week Scope"
Cohesion: 0.14
Nodes (19): Week 2 ai-core Provider Adapter, app.open_route, app.search_modules, demo-crm Proof Host, Week 1 Platform API Skeleton, Two-Week Trusted Read Loop, Week 2 Lit Widget, demo-crm Reference Host (+11 more)

### Community 42 - "Agent Security Skills"
Cohesion: 0.16
Nodes (11): Action Gateway, Execution Target, Risk Levels R0-R3, Threat Model, ZENTRA Agent Tools, R0-R3 Risk Badges, IDOR, Prompt Injection (+3 more)

### Community 43 - "Action Policy Gateway"
Cohesion: 0.23
Nodes (10): ActionsService, canonicalize(), computeCanonicalArgsHash(), DEFAULT_SENSITIVE_KEYS, evaluateToolPolicy(), PolicyDecision, redactSensitiveFields(), repContext (+2 more)

### Community 44 - "Governance and ADRs"
Cohesion: 0.16
Nodes (13): API and SDK Contract Stability, Package and App Boundaries, ZENTRA Engineering Rules, ADR-0002 TypeScript-First Stack, ADR-0004 Drizzle ORM PostgreSQL pgvector, ADR-0006 Deterministic Action Gateway, Architecture Decision Record Index, Week 1 Governance Baseline (+5 more)

### Community 45 - "Risk and Action Phases"
Cohesion: 0.18
Nodes (11): Risk Classification R0-R3, Confirmation Bypass and Stale Permissions, Unregistered or Abusive Tool Invocation, packages/connector-contract, packages/policy-engine, Policy and Action Gateway, Host Connector and MCP Adapter, MVP Trusted-Loop Acceptance Criteria (+3 more)

### Community 46 - "Platform API Dependencies"
Cohesion: 0.12
Nodes (17): dependencies, drizzle-orm@^0.38.3, @nestjs/common@^10.4.15, pg@^8.13.1, rxjs@^7.8.1, @zentra/manifest@workspace:*, @zentra/retrieval@workspace:*, @zentra/telemetry@workspace:* (+9 more)

### Community 47 - "Manifest Sync API"
Cohesion: 0.17
Nodes (7): manifestVersions, modules, routes, ManifestsController, ManifestsService, SyncManifestRequest, SyncManifestRequestSchema

### Community 48 - "Widget SDK Decisions"
Cohesion: 0.18
Nodes (11): ADR-0003 Lit Web Components Widget, ADR-0005 SDK Source of Truth and Host Identity, Week 2 Browser SDK, XSS in the Embedded Widget, packages/sdk, packages/widget, Application Manifest, Embeddable Widget (+3 more)

### Community 49 - "Frontend Design System"
Cohesion: 0.17
Nodes (13): Acme CRM, CRM main.tsx, Acme HRMS, HRMS main.tsx, Lit Web Components, Anthropic Frontend Design Baseline, Widget CSS Design Tokens, Host Demo Apps (+5 more)

### Community 50 - "Turborepo Tasks"
Cohesion: 0.12
Nodes (15): dependsOn, outputs, cache, persistent, dependsOn, $schema, tasks, build (+7 more)

### Community 51 - "Plain HTML Host"
Cohesion: 0.19
Nodes (11): Host Assertion Endpoint, Customer Directory Route, customer.read, getHostAssertion, mountWidget, Plain HTML Host Application, registerApplication, registerModule (+3 more)

### Community 52 - "HRMS Favicon Mark"
Cohesion: 0.22
Nodes (15): 64×64 favicon SVG, Two short pink bars, Two magenta dots, Burgundy-to-black radial gradient, Lower ribbon bar, Right-pointing chevron tip, Possible motion or signal ticks, Demo HRMS (+7 more)

### Community 53 - "HRMS UI Models"
Cohesion: 0.13
Nodes (12): AttendanceRow, DirectoryRow, ExpenseRow, formPanelStyle, HrmsRoute, inputStyle, kpiLabel, kpiValue (+4 more)

### Community 54 - "Connector HTTP Client"
Cohesion: 0.22
Nodes (8): assertSafeConnectorUrl(), ConnectorExecuteRequest, ConnectorExecuteResponseSchema, HostConnectorClient, HttpHostConnectorClient, isPrivateOrBlockedIp(), signConnectorPayload(), verifyConnectorSignature()

### Community 55 - "Audit and Studio Types"
Cohesion: 0.16
Nodes (11): adminContext, repContext, AuditEventInput, AuditEventInputSchema, AuditOutcome, AuditOutcomeSchema, EnvironmentKindSchema, StudioRole (+3 more)

### Community 56 - "Integration Mode ADRs"
Cohesion: 0.15
Nodes (7): ADR-0007 REST OpenAPI Primary MCP Optional, ADR-0009 Agent Execution and Supply-Chain Boundaries, Integration Mode B API Connector, Integration Mode A Full SDK, MCP Authorization Specification, MCP Security Best Practices, REST OpenAPI and SSE Contracts

### Community 57 - "Admin Studio TypeScript"
Cohesion: 0.14
Nodes (13): compilerOptions, allowJs, incremental, jsx, lib, module, moduleResolution, noEmit (+5 more)

### Community 58 - "Platform API Tooling"
Cohesion: 0.14
Nodes (13): devDependencies, drizzle-kit@^0.30.1, tsx@^4.19.2, @types/node@^22.10.2, @types/pg@^8.11.10, typescript@^5.7.2, vitest@^2.1.8, tsx (+5 more)

### Community 59 - "Structured Logging"
Cohesion: 0.22
Nodes (7): LOG_EXTRA_SENSITIVE_KEYS, LogLevel, sanitizeLogData(), SpanRecord, StructuredLogEntry, StructuredLogger, withSpan()

### Community 60 - "Architecture Skills"
Cohesion: 0.15
Nodes (8): ZENTRA Internal Agent Skills, Architectural Decision Records, AGENTS.md, Drizzle ORM, NestJS Modules, ZENTRA Architecture, ZENTRA Documentation, AGENTS.md

### Community 61 - "Platform API Identity"
Cohesion: 0.15
Nodes (12): @zentra/ai-core@workspace:*, @zentra/connector-contract@workspace:*, @zentra/policy-engine@workspace:*, zod@^3.24.1, @zentra/connector-contract, @zentra/policy-engine, zod, name (+4 more)

### Community 62 - "Incident Response Runbook"
Cohesion: 0.18
Nodes (13): audit_events Table, Non-Production Restore Drill, tenants Table, audit_events, Platform Secret Rotation Set, sdk_credentials, tool_invocations, tools Approval Flag (+5 more)

### Community 63 - "CRM Favicon Mark"
Cohesion: 0.35
Nodes (12): Burgundy Radial Gradient, Bottom Ribbon Bar, Diagonal Pink Band, Left Accent Dot, Lower Tip Dash, Ribbon Emblem, Hot Pink Ribbon Gradient, Right Accent Dot (+4 more)

### Community 64 - "NestJS App Bootstrap"
Cohesion: 0.17
Nodes (9): @nestjs/core@^10.4.15, @nestjs/platform-express@^10.4.15, @nestjs/swagger@^8.1.0, reflect-metadata@^0.2.2, AppModule, @nestjs/core, @nestjs/platform-express, @nestjs/swagger (+1 more)

### Community 65 - "Action Execution API"
Cohesion: 0.23
Nodes (4): ActionsController, ConfirmActionRequest, ExecuteActionRequest, AuthenticatedRequest

### Community 66 - "Tool Discovery Policy"
Cohesion: 0.21
Nodes (11): LoadedTool, DiscoveredToolCandidate, HTTP_METHODS, normalizeCandidateName(), OpenApiOperationSchema, OpenApiSpecSchema, parseOpenApiDiscovery(), suggestRiskLevel() (+3 more)

### Community 67 - "Prompt Safety Checks"
Cohesion: 0.23
Nodes (8): buildSystemPrompt(), dedupeCitations(), extractStructuredResult(), safeJsonParse(), detectPromptOrCodeInjection(), INJECTION_RULES, InjectionCheckResult, sanitizeUntrustedText()

### Community 68 - "Marketing Favicon Mark"
Cohesion: 0.31
Nodes (11): Flanking accent dots, Upper-right accent ticks, Bottom ribbon bar, Dark burgundy radial gradient, Hot-pink diagonal stroke, Magenta tile stroke, Marketing favicon, Ribbon linear gradient (+3 more)

### Community 69 - "Admin Studio Icon"
Cohesion: 0.24
Nodes (10): Magenta Accent Dots, Burgundy-to-Black Radial Gradient, Bottom Ribbon Bar, Rounded Square Magenta Mark, Hot Pink Diagonal Stroke, Magenta Ribbon Gradient, Split Ribbon Tips, Dark Burgundy Rounded Panel (+2 more)

### Community 70 - "Demo CRM TypeScript"
Cohesion: 0.20
Nodes (9): compilerOptions, jsx, lib, module, moduleResolution, noEmit, extends, include (+1 more)

### Community 71 - "Demo HRMS TypeScript"
Cohesion: 0.20
Nodes (9): compilerOptions, jsx, lib, module, moduleResolution, noEmit, extends, include (+1 more)

### Community 72 - "Marketing TypeScript"
Cohesion: 0.20
Nodes (9): compilerOptions, jsx, lib, module, moduleResolution, noEmit, extends, include (+1 more)

### Community 73 - "Platform API Scripts"
Cohesion: 0.20
Nodes (10): scripts, build, db:generate, db:migrate, db:seed, dev, lint, start (+2 more)

### Community 75 - "Platform API TypeScript"
Cohesion: 0.22
Nodes (8): compilerOptions, emitDecoratorMetadata, experimentalDecorators, outDir, rootDir, extends, include, ../../tsconfig.base.json

### Community 76 - "Testing Contract Skills"
Cohesion: 0.22
Nodes (6): Manifest Package, Shared Types, Manifest Zod Schemas, Contract Tests, Vitest Unit Tests, ZENTRA Testing

### Community 77 - "SDK TypeScript Config"
Cohesion: 0.25
Nodes (7): compilerOptions, lib, outDir, rootDir, extends, include, ../../tsconfig.base.json

### Community 78 - "Widget TypeScript Config"
Cohesion: 0.25
Nodes (7): compilerOptions, lib, outDir, rootDir, extends, include, ../../tsconfig.base.json

### Community 80 - "Worker TypeScript Config"
Cohesion: 0.29
Nodes (6): compilerOptions, outDir, rootDir, extends, include, ../../tsconfig.base.json

### Community 81 - "AI Core TypeScript"
Cohesion: 0.29
Nodes (6): compilerOptions, outDir, rootDir, extends, include, ../../tsconfig.base.json

### Community 82 - "Connector TypeScript Config"
Cohesion: 0.29
Nodes (6): compilerOptions, outDir, rootDir, extends, include, ../../tsconfig.base.json

### Community 83 - "Manifest TypeScript Config"
Cohesion: 0.29
Nodes (6): compilerOptions, outDir, rootDir, extends, include, ../../tsconfig.base.json

### Community 84 - "Policy Engine TypeScript"
Cohesion: 0.29
Nodes (6): compilerOptions, outDir, rootDir, extends, include, ../../tsconfig.base.json

### Community 85 - "Retrieval TypeScript Config"
Cohesion: 0.29
Nodes (6): compilerOptions, outDir, rootDir, extends, include, ../../tsconfig.base.json

### Community 86 - "Shared Types TypeScript"
Cohesion: 0.29
Nodes (6): compilerOptions, outDir, rootDir, extends, include, ../../tsconfig.base.json

### Community 87 - "Telemetry TypeScript Config"
Cohesion: 0.29
Nodes (6): compilerOptions, outDir, rootDir, extends, include, ../../tsconfig.base.json

### Community 88 - "Test Fixtures TypeScript"
Cohesion: 0.29
Nodes (6): compilerOptions, outDir, rootDir, extends, include, ../../tsconfig.base.json

### Community 89 - "Tool Registry TypeScript"
Cohesion: 0.29
Nodes (6): compilerOptions, outDir, rootDir, extends, include, ../../tsconfig.base.json

## Ambiguous Edges - Review These
- `Stylized Z Monogram` → `Ribbon Emblem`  [AMBIGUOUS]
  apps/demo-crm/public/favicon.svg · relation: conceptually_related_to
- `Two short pink bars` → `Possible motion or signal ticks`  [AMBIGUOUS]
  apps/demo-hrms/public/favicon.svg · relation: may_depict
- `Two magenta dots` → `Possible people, nodes, or sparkles`  [AMBIGUOUS]
  apps/demo-hrms/public/favicon.svg · relation: may_depict
- `Stylized Z monogram` → `Upper-right accent ticks`  [AMBIGUOUS]
  apps/marketing/public/favicon.svg · relation: conceptually_related_to

## Knowledge Gaps
- **53 isolated node(s):** `../../tsconfig.base.json`, `../../tsconfig.base.json`, `../../tsconfig.base.json`, `../../tsconfig.base.json`, `../../tsconfig.base.json` (+48 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 676 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **16 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `@nestjs/common` connect `Request Validation Guards` to `Studio Auth API`, `Platform Database Schema`, `Core Platform Services`, `Platform Nest Modules`, `Auth Bootstrap`, `Platform API Dependencies`, `Manifest Sync API`, `Audit and Studio Types`, `Sliding Window Rate Limit`, `Platform API Identity`?**
  _High betweenness centrality (0.027) - this node is a cross-community bridge._
- **What connects `../../tsconfig.base.json`, `../../tsconfig.base.json`, `../../tsconfig.base.json` to the rest of the system?**
  _53 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `Admin Studio UI` be split into smaller, more focused modules?**
  _Cohesion score 0.05246913580246913 - nodes in this community are weakly interconnected._
- **Why does `ZentraWidgetElement` connect `Lit Widget Element` to `Admin Studio UI`, `Marketing Site Content`, `Browser SDK Client`, `SDK Widget Types`, `Module Manifests`?**
  _High betweenness centrality (0.017) - this node is a cross-community bridge._
- **Should `Studio Auth API` be split into smaller, more focused modules?**
  _Cohesion score 0.08051948051948052 - nodes in this community are weakly interconnected._

### Low-confidence Hints
_AMBIGUOUS edges — the extractor was unsure. Verify before acting on these._

- **What is the exact relationship between `Stylized Z Monogram` and `Ribbon Emblem`?**
  _Edge tagged AMBIGUOUS (relation: conceptually_related_to) - confidence is low._
- **What is the exact relationship between `Two short pink bars` and `Possible motion or signal ticks`?**
  _Edge tagged AMBIGUOUS (relation: may_depict) - confidence is low._