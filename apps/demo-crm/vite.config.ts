import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

const crmServerPort = process.env.CRM_SERVER_PORT ?? "5174";

export default defineConfig({
  plugins: [tailwindcss(), react()],
  server: {
    host: true,
    port: Number(process.env.CRM_VITE_PORT ?? 5173),
    allowedHosts: [".trycloudflare.com", ".onrender.com"],
    proxy: {
      "/api": `http://127.0.0.1:${crmServerPort}`,
    },
  },
});
