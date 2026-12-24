import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig({
  plugins: [tailwindcss(), react()],
  server: {
    host: true,
    port: 5175,
    allowedHosts: [".trycloudflare.com", ".onrender.com"],
    proxy: {
      "/api": "http://127.0.0.1:5176",
    },
  },
});
