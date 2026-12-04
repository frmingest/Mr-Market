import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

// publicDir is off until S301: public/models/ holds licence texts that name outside hosts, and the page needs no model.
export default defineConfig({
  plugins: [react()],
  publicDir: false,
  // Only src/: the default would also collect the Playwright specs under e2e/.
  test: { include: ["src/**/*.test.{ts,tsx}"], environment: "node" },
});
