import { Controller, Get, Inject } from "@nestjs/common";
import { checkDatabaseHealth, type ZentraDatabase } from "../../db/client.js";
import { DATABASE_TOKEN } from "../../db/database.module.js";

@Controller("health")
export class HealthController {
  constructor(@Inject(DATABASE_TOKEN) private readonly db: ZentraDatabase) {}

  @Get()
  async getHealth(): Promise<{ status: string; database: string; timestamp: string }> {
    const dbOk = await checkDatabaseHealth(this.db);
    return {
      status: dbOk ? "ok" : "degraded",
      database: dbOk ? "connected" : "unavailable",
      timestamp: new Date().toISOString(),
    };
  }
}
