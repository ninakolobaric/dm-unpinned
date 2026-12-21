import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import fs from "node:fs";
export default defineConfig({
  plugins: [
    react(),
    {
      name: "legacy-backend-simulator",
      configureServer(server) {
        server.middlewares.use("/test-frontend.html", (_req, res) => {
          res.setHeader("Content-Type", "text/html; charset=utf-8");
          res.end(
            fs.readFileSync(
              new URL("../test-frontend.html", import.meta.url),
              "utf8",
            ),
          );
        });
      },
    },
  ],
  server: {
    host: "127.0.0.1",
    port: 5173,
    strictPort: true,
    proxy: {
      "/api": {
        target: process.env.BACKEND_URL || "http://127.0.0.1:8080",
        changeOrigin: false,
      },
    },
  },
  preview: { host: "127.0.0.1", port: 5173, strictPort: true },
});
