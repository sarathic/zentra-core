import { Global, Module } from "@nestjs/common";
import { createDatabaseClient, type ZentraDatabase } from "./client.js";

export const DATABASE_TOKEN = Symbol("ZENTRA_DATABASE");

@Global()
@Module({
  providers: [
    {
      provide: DATABASE_TOKEN,
      useFactory: (): ZentraDatabase => {
        const url =
          process.env.DATABASE_URL ?? "postgresql://zentra:zentra_dev_password@localhost:5432/zentra";
        return createDatabaseClient(url).db;
      },
    },
  ],
  exports: [DATABASE_TOKEN],
})
export class DatabaseModule {}
