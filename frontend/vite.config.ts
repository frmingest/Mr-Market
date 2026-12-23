import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import react from "@vitejs/plugin-react";
import type { Connect, Plugin } from "vite";
import { defineConfig } from "vitest/config";
import { precompress } from "./src/build/precompress";
import { commitVersion, versionJson, versionJsonFromFile } from "./src/version/commitVersion";

// Writes dist/version.json at build, and answers GET /version in dev and preview (S001-AC9).
// The commit comes from the build environment, never typed. In the Docker image nginx serves the file at /version.
function versionPlugin(): Plugin {
  const built = versionJson(commitVersion(process.env));
  const serve =
    (body: () => string): Connect.NextHandleFunction =>
    (req, res, next) => {
      if (req.url?.split("?")[0] !== "/version") return next();
      res.setHeader("Content-Type", "application/json");
      res.setHeader("Cache-Control", "no-store");
      res.end(body());
    };
  return {
    name: "mr-market-version",
    generateBundle() {
      this.emitFile({ type: "asset", fileName: "version.json", source: built });
    },
    configureServer(server) {
      server.middlewares.use(serve(() => built));
    },
    configurePreviewServer(server) {
      // Preview serves the build as it is: read dist/version.json, not this process's environment.
      const file = resolve(server.config.root, server.config.build.outDir, "version.json");
      server.middlewares.use(serve(() => versionJsonFromFile(existsSync(file) ? readFileSync(file, "utf8") : undefined)));
    },
  };
}

// publicDir is off until S301: public/models/ holds licence texts that name outside hosts, and the page needs no model.
export default defineConfig({
  plugins: [react(), versionPlugin(), precompress()],
  publicDir: false,
  // Two pages (S901): the server picks one. login.html is bare until S901-T6 fills it.
  build: { rollupOptions: { input: { main: resolve(__dirname, "index.html"), login: resolve(__dirname, "login.html") } } },
  // Only src/: the default would also collect the Playwright specs under e2e/.
  test: { include: ["src/**/*.test.{ts,tsx}"], environment: "node" },
});
