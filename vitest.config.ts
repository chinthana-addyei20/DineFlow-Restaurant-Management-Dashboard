import { defineConfig } from "vitest/config";
import path from "node:path";

export default defineConfig({
  // Lets tests render .tsx components (the app itself is compiled by Next.js).
  esbuild: { jsx: "automatic" },
  resolve: {
    alias: { "@": path.resolve(__dirname, "src") },
  },
  test: {
    environment: "node",
    include: ["tests/**/*.test.ts"],
    env: {
      // Only used by tests. Not a real secret.
      JWT_SECRET: "test-secret-test-secret-test-secret-123456",
    },
  },
});
