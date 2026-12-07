import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

const crmServerPort = process.env.CRM_SERVER_PORT ?? "5174";

export default defineConfig({
  plugins: [react()],
  server: {
    port: Number(process.env.CRM_VITE_PORT ?? 5173),
    proxy: {
      "/api": `http://localhost:${crmServerPort}`,
    },
  },
});
