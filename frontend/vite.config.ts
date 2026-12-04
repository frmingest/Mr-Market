import react from "@vitejs/plugin-react";
import type { Connect, Plugin } from "vite";
import { defineConfig } from "vitest/config";
import { commitVersion, versionJson } from "./src/version/commitVersion";

// Writes dist/version.json at build, and answers GET /version in dev and preview (S001-AC9).
// The commit comes from the build environment, never typed. In the Docker image nginx serves the file at /version.
function versionPlugin(): Plugin {
  const body = versionJson(commitVersion(process.env));
  const answer: Connect.NextHandleFunction =
    (req, res, next) => {
      if (req.url?.split("?")[0] !== "/version") return next();
      res.setHeader("Content-Type", "application/json");
      res.setHeader("Cache-Control", "no-store");
      res.end(body);
    };
  return {
    name: "mr-market-version",
    generateBundle() {
      this.emitFile({ type: "asset", fileName: "version.json", source: body });
    },
    configureServer(server) {
      server.middlewares.use(answer);
    },
    configurePreviewServer(server) {
      server.middlewares.use(answer);
    },
  };
}

// publicDir is off until S301: public/models/ holds licence texts that name outside hosts, and the page needs no model.
export default defineConfig({
  plugins: [react(), versionPlugin()],
  publicDir: false,
  // Only src/: the default would also collect the Playwright specs under e2e/.
  test: { include: ["src/**/*.test.{ts,tsx}"], environment: "node" },
});
