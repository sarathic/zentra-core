import { createHash, randomBytes } from "node:crypto";
import { and, eq } from "drizzle-orm";
import { chunkText, DeterministicTestEmbeddingAdapter } from "@zentra/retrieval";
import {
  DEMO_CRM_APP_ID,
  DEMO_CRM_ENV_ID,
  DEMO_CRM_MANIFEST,
  DEMO_CRM_PUBLIC_KEY,
  DEMO_HRMS_APP_ID,
  DEMO_HRMS_ENV_ID,
  DEMO_HRMS_MANIFEST,
  DEMO_HRMS_PUBLIC_KEY,
  DEMO_TENANT_ID,
} from "@zentra/test-fixtures";
import { createDatabaseClient } from "./client.js";
import { resolveDemoConnectorUrl } from "./demo-connector-url.js";
import {
  applicationEnvironments,
  applications,
  connectors,
  knowledgeChunks,
  knowledgeDocuments,
  knowledgeSources,
  manifestVersions,
  sdkCredentials,
  tenants,
  toolPermissions,
  tools,
  toolVersions,
} from "./schema.js";

async function seed(): Promise<void> {
  const url =
    process.env.DATABASE_URL ?? "postgresql://zentra:zentra_dev_password@localhost:5432/zentra";
  const { db, pool } = createDatabaseClient(url);

  try {
    await db
      .insert(tenants)
      .values({ id: DEMO_TENANT_ID, slug: "acme", name: "Acme Corp Demo" })
      .onConflictDoNothing();

    const appsToSeed = [
      {
        appId: DEMO_CRM_APP_ID,
        envId: DEMO_CRM_ENV_ID,
        publicKey: DEMO_CRM_PUBLIC_KEY,
        connectorUrl: resolveDemoConnectorUrl(
          process.env.ZENTRA_CRM_CONNECTOR_URL,
          "http://localhost:5174",
        ),
        manifest: DEMO_CRM_MANIFEST,
      },
      {
        appId: DEMO_HRMS_APP_ID,
        envId: DEMO_HRMS_ENV_ID,
        publicKey: DEMO_HRMS_PUBLIC_KEY,
        connectorUrl: resolveDemoConnectorUrl(
          process.env.ZENTRA_HRMS_CONNECTOR_URL,
          "http://localhost:5176",
        ),
        manifest: DEMO_HRMS_MANIFEST,
      },
    ];

    for (const item of appsToSeed) {
      await db
        .insert(applications)
        .values({
          id: item.appId,
          tenantId: DEMO_TENANT_ID,
          appKey: item.manifest.appKey,
          name: item.manifest.name,
          description: item.manifest.description,
        })
        .onConflictDoNothing();

      await db
        .insert(applicationEnvironments)
        .values({
          id: item.envId,
          tenantId: DEMO_TENANT_ID,
          applicationId: item.appId,
          name: "development",
          kind: "development",
        })
        .onConflictDoNothing();

      const secretHash = createHash("sha256").update(randomBytes(16)).digest("hex");
      await db
        .insert(sdkCredentials)
        .values({
          tenantId: DEMO_TENANT_ID,
          environmentId: item.envId,
          publicKey: item.publicKey,
          secretHash,
        })
        .onConflictDoNothing();

      const checksum = createHash("sha256").update(JSON.stringify(item.manifest)).digest("hex");
      await db
        .update(manifestVersions)
        .set({ isActive: false })
        .where(
          and(
            eq(manifestVersions.tenantId, DEMO_TENANT_ID),
            eq(manifestVersions.environmentId, item.envId),
          ),
        );
      await db.insert(manifestVersions).values({
        tenantId: DEMO_TENANT_ID,
        environmentId: item.envId,
        version: item.manifest.version,
        sdkVersion: item.manifest.sdkVersion,
        checksum,
        payload: item.manifest,
        isActive: true,
      });

      const [existingConnector] = await db
        .select({ id: connectors.id })
        .from(connectors)
        .where(
          and(
            eq(connectors.tenantId, DEMO_TENANT_ID),
            eq(connectors.environmentId, item.envId),
          ),
        )
        .limit(1);

      if (existingConnector) {
        await db
          .update(connectors)
          .set({ baseUrl: item.connectorUrl })
          .where(eq(connectors.id, existingConnector.id));
      }

      const connector =
        existingConnector ??
        (
          await db
            .insert(connectors)
            .values({
              tenantId: DEMO_TENANT_ID,
              environmentId: item.envId,
              name: `${item.manifest.appKey}-connector`,
              kind: "host_sdk",
              baseUrl: item.connectorUrl,
            })
            .returning({ id: connectors.id })
        )[0];

      for (const tool of item.manifest.tools) {
        const [toolRow] = await db
          .insert(tools)
          .values({
            tenantId: DEMO_TENANT_ID,
            environmentId: item.envId,
            connectorId: connector?.id ?? null,
            name: tool.name,
            description: tool.description,
            target: tool.target,
            riskLevel: tool.riskLevel,
            requiresConfirmation: tool.requiresConfirmation ?? false,
            isApproved: true,
          })
          .onConflictDoNothing()
          .returning({ id: tools.id });

        if (!toolRow) {
          continue;
        }

        await db
          .insert(toolVersions)
          .values({
            tenantId: DEMO_TENANT_ID,
            toolId: toolRow.id,
            version: tool.version,
            inputSchema: tool.inputSchema,
            outputSchema: tool.outputSchema,
            timeoutMs: tool.timeoutMs,
          })
          .onConflictDoNothing();

        for (const perm of tool.requiredPermissions) {
          await db
            .insert(toolPermissions)
            .values({
              tenantId: DEMO_TENANT_ID,
              toolId: toolRow.id,
              permissionKey: perm,
            })
            .onConflictDoNothing();
        }
      }
    }

    const embedder = new DeterministicTestEmbeddingAdapter();
    const seedDocs = [
      {
        envId: DEMO_CRM_ENV_ID,
        sourceName: "CRM Billing & Dunning SOP",
        title: "Overdue Invoice & Collections Policy",
        requiredPermissions: ["invoice.read"],
        content:
          "Invoices become overdue after Net-30 terms. Sales reps may send dunning reminders using the Invoices screen, while billing.admin approval is required to mark an invoice paid via invoice.mark_paid.",
      },
      {
        envId: DEMO_CRM_ENV_ID,
        sourceName: "CRM Sales & Support Playbook",
        title: "Pipeline Stages & Escalation Rules",
        requiredPermissions: ["customer.read"],
        content:
          "CRM deals progress from qualifying to proposal, negotiation, and closed_won. High-priority support tickets such as SSO certificate rotation start as escalated and require customer.write to resolve.",
      },
      {
        envId: DEMO_HRMS_ENV_ID,
        sourceName: "HRMS People & Expense Policy",
        title: "Attendance, Leave & Reimbursements Guide",
        requiredPermissions: ["attendance.read"],
        content:
          "Employees can clock in on Employee Attendance and submit PTO requests under Leave Requests. Reimbursable travel, software, meals, and equipment expenses require manager approval via expense.approve.",
      },
    ];

    for (const docSpec of seedDocs) {
      const [existingSource] = await db
        .select({ id: knowledgeSources.id })
        .from(knowledgeSources)
        .where(
          and(
            eq(knowledgeSources.tenantId, DEMO_TENANT_ID),
            eq(knowledgeSources.environmentId, docSpec.envId),
            eq(knowledgeSources.name, docSpec.sourceName),
          ),
        )
        .limit(1);

      if (existingSource) {
        continue;
      }

      const [source] = await db
        .insert(knowledgeSources)
        .values({
          tenantId: DEMO_TENANT_ID,
          environmentId: docSpec.envId,
          kind: "markdown",
          name: docSpec.sourceName,
          status: "indexed",
        })
        .returning({ id: knowledgeSources.id });

      if (!source) continue;

      const [doc] = await db
        .insert(knowledgeDocuments)
        .values({
          tenantId: DEMO_TENANT_ID,
          sourceId: source.id,
          title: docSpec.title,
          contentHash: createHash("sha256").update(docSpec.content).digest("hex"),
          requiredPermissions: docSpec.requiredPermissions,
        })
        .returning({ id: knowledgeDocuments.id });

      if (!doc) continue;

      const chunks = chunkText(docSpec.content);
      const vectors = await embedder.embed(chunks.map((c) => c.content));
      for (let i = 0; i < chunks.length; i++) {
        await db.insert(knowledgeChunks).values({
          tenantId: DEMO_TENANT_ID,
          environmentId: docSpec.envId,
          documentId: doc.id,
          chunkIndex: chunks[i]!.index,
          content: chunks[i]!.content,
          metadata: { title: docSpec.title },
          embedding: vectors[i],
        });
      }
    }

    console.log("Seeded Acme CRM and Acme HRMS demo environments.");
  } finally {
    await pool.end();
  }
}

void seed();
