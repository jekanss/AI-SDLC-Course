/// <reference types="vitest/config" />
import { fileURLToPath, URL } from "node:url";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// Vitest reads dates west of Greenwich, so a date read as UTC fails a test.
process.env.TZ = "America/New_York";

const webPort = Number(process.env.ACCOUNTABLE_WEB_PORT || 5173);
const apiPort = Number(process.env.ACCOUNTABLE_API_PORT || 8000);
// The end-to-end tests' server keeps its own cache, so it can run beside `npm run dev`:
// Vite refuses a second dev server that shares a cache folder.
const cacheDir = process.env.ACCOUNTABLE_VITE_CACHE_DIR || undefined;
// `npm run dev` builds the app and serves the built files (plan, risk 6). The
// tests build into a folder of their own, so they never replace the owner's.
const outDir = process.env.ACCOUNTABLE_VITE_OUT_DIR || "dist";

const server = {
  port: webPort,
  strictPort: true,
  proxy: {
    // 127.0.0.1, not localhost: Node resolves localhost to ::1 first, and
    // uvicorn listens on 127.0.0.1.
    "/api": { target: `http://127.0.0.1:${apiPort}`, changeOrigin: false },
  },
};

export default defineConfig({
  cacheDir,
  plugins: [react()],
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
  // One file is fastest here: the app is served from this computer, so its size costs little.
  build: { outDir, emptyOutDir: true, chunkSizeWarningLimit: 2000 },
  // The built app, on the same port and with the same forwarding as the dev server.
  preview: server,
  server: {
    ...server,
    warmup: {
      clientFiles: [
        "./src/main.tsx",
        "./src/app/**/*.tsx",
        "./src/features/**/*.tsx",
        "./src/shared/**/*.tsx",
        "!./src/**/*.test.tsx",
        "!./src/shared/test/**",
      ],
    },
  },
  // Every library up front, so Vite never reloads the page mid-session to
  // optimize one it has just found.
  optimizeDeps: {
    include: [
      "react",
      "react-dom",
      "react-dom/client",
      "react/jsx-runtime",
      "react/jsx-dev-runtime",
      "react-router",
      "@tanstack/react-query",
      "@tanstack/react-table",
      "i18next",
      "react-i18next",
      "@radix-ui/react-alert-dialog",
      "@radix-ui/react-checkbox",
      "@radix-ui/react-dialog",
      "@radix-ui/react-dropdown-menu",
      "@radix-ui/react-popover",
      "@radix-ui/react-select",
      "@radix-ui/react-toast",
      "@radix-ui/react-toggle-group",
      "@radix-ui/react-tooltip",
      "@dnd-kit/core",
      "@dnd-kit/sortable",
      "@dnd-kit/utilities",
      "downshift",
      "react-day-picker",
      "react-day-picker/locale",
      "react-hook-form",
      "@hookform/resolvers/zod",
      "zod",
      "recharts",
      "lucide-react",
      "date-fns",
    ],
  },
  test: {
    environment: "jsdom",
    // The app starts i18n with every namespace; shared/ never imports a feature.
    setupFiles: ["./src/app/i18n.ts", "./src/shared/test/setup.ts"],
    env: { TZ: "America/New_York" },
    css: { modules: { classNameStrategy: "non-scoped" } },
    restoreMocks: true,
    // Every unit test runs in under a second (tests.md); slow setup is shared, never given more time.
    testTimeout: 1000,
    // One worker per physical core: more only fight over the CPU and push tests past their second.
    maxWorkers: "50%",
    // `npm test` measures it with --coverage and fails below 80%.
    coverage: {
      provider: "v8",
      include: ["src/**"],
      exclude: ["src/main.tsx", "src/shared/test/**", "src/**/*.d.ts", "src/**/*.test.{ts,tsx}"],
      reporter: ["text-summary"],
      thresholds: { statements: 80, branches: 80, functions: 80, lines: 80 },
    },
  },
});
