import { NotFoundException } from "@nestjs/common";
import { describe, expect, it, vi } from "vitest";
import { VerifiedHostContextSchema } from "@zentra/shared-types";
import { type ZentraDatabase } from "../../db/client.js";
import { ActionsService } from "../actions/actions.service.js";
import { AuditService } from "../audit/audit.service.js";
import { KnowledgeService } from "../knowledge/knowledge.service.js";
import { ChatService } from "./chat.service.js";

describe("ChatService", () => {
  const context = VerifiedHostContextSchema.parse({
    tenantId: "11111111-1111-4111-8111-111111111111",
    applicationId: "22222222-2222-4222-8222-222222222222",
    environmentId: "33333333-3333-4333-8333-333333333333",
    hostUserId: "user_1",
    roles: ["sales_rep"],
    permissions: ["customer.read"],
  });

  it("throws NotFoundException when reading a conversation owned by another tenant or user", async () => {
    const mockDb = {
      select: vi.fn().mockReturnValue({
        from: vi.fn().mockReturnValue({
          where: vi.fn().mockReturnValue({
            limit: vi.fn().mockResolvedValue([]),
          }),
        }),
      }),
    } as unknown as ZentraDatabase;

    const mockAudit = { record: vi.fn() } as unknown as AuditService;
    const mockKnowledge = { searchKnowledge: vi.fn().mockResolvedValue([]) } as unknown as KnowledgeService;
    const mockActions = { proposeOrExecute: vi.fn() } as unknown as ActionsService;
    const service = new ChatService(mockDb, mockAudit, mockKnowledge, mockActions);

    await expect(
      service.getConversationMessages(context, "44444444-4444-4444-8444-444444444444"),
    ).rejects.toBeInstanceOf(NotFoundException);
  });
});
