import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [react()],
  test: {
    globals: true,
    environment: "jsdom",
    env: { VITE_API_URL: "https://syncpass.test.invalid" },
    include: ["tests/**/*.spec.{ts,tsx}", "tests/vitest/**/*.test.{ts,tsx}"],
    exclude: ["tests/all.spec.ts", "**/node_modules/**"],
    setupFiles: ["tests/vitest/setup.ts"],
    coverage: {
      provider: "v8",
      include: ["src/**/*.{ts,tsx}"],
      reporter: ["text-summary", "html", "json", "json-summary"],
      thresholds: { lines: 30 },
    },
  },
});
