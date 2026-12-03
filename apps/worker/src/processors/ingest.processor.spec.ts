import { describe, expect, it } from "vitest";
import { processIngestJob } from "./ingest.processor.js";

describe("processIngestJob", () => {
  it("validates payload, chunks text, and produces 1536-dim embeddings", async () => {
    const result = await processIngestJob({
      tenantId: "11111111-1111-4111-8111-111111111111",
      environmentId: "33333333-3333-4333-8333-333333333333",
      documentId: "44444444-4444-4444-8444-444444444444",
      title: "CRM Billing Guide",
      content: "To update a customer billing address, navigate to Customers and open the account.",
    });

    expect(result.documentId).toBe("44444444-4444-4444-8444-444444444444");
    expect(result.chunks).toHaveLength(1);
    expect(result.chunks[0]?.embedding).toHaveLength(1536);
  });

  it("rejects malformed job payloads", async () => {
    await expect(
      processIngestJob({
        tenantId: "not-a-uuid",
        content: "",
      }),
    ).rejects.toThrow();
  });
});
