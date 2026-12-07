import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./e2e",
  use: {
    baseURL: "http://127.0.0.1:5183",
    headless: true,
  },
  webServer: [
    {
      command: "CRM_SERVER_PORT=5184 corepack pnpm dev:server",
      port: 5184,
      reuseExistingServer: false,
    },
    {
      command: "CRM_SERVER_PORT=5184 CRM_VITE_PORT=5183 corepack pnpm exec vite --host 127.0.0.1 --port 5183",
      url: "http://127.0.0.1:5183",
      reuseExistingServer: false,
    },
  ],
});
