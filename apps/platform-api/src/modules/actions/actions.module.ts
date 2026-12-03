import { Module } from "@nestjs/common";
import { HttpHostConnectorClient } from "@zentra/connector-contract";
import { ActionsController } from "./actions.controller.js";
import { ActionsService, HOST_CONNECTOR_TOKEN } from "./actions.service.js";

@Module({
  controllers: [ActionsController],
  providers: [
    {
      provide: HOST_CONNECTOR_TOKEN,
      useFactory: () => {
        const signingSecret =
          process.env.ZENTRA_CONNECTOR_SECRET ?? "zentra-local-dev-connector-secret-change-me";
        return new HttpHostConnectorClient({
          signingSecret,
          allowLocalDev: process.env.NODE_ENV !== "production",
        });
      },
    },
    ActionsService,
  ],
  exports: [ActionsService],
})
export class ActionsModule {}
