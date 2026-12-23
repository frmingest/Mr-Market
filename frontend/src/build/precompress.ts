// Writes a smaller copy, .br and .gz, beside each built script, style and model (S312-AC1, plan decision 1). The
// server sends the copy when the browser takes it (backend/app/web/encoding.py). Build time only: nothing here ships.
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { brotliCompressSync, constants, gzipSync } from "node:zlib";
import type { Plugin } from "vite";

const SQUEEZED = /\.(js|css|glb)$/;

export interface Copy {
  name: string;
  body: Uint8Array;
}

/** The copies worth keeping for one built file: none for another type, and none that is not smaller. */
export function smallerCopies(name: string, body: Uint8Array): Copy[] {
  if (!SQUEEZED.test(name)) return [];
  const params = { [constants.BROTLI_PARAM_QUALITY]: 11, [constants.BROTLI_PARAM_SIZE_HINT]: body.length };
  return [
    { name: `${name}.br`, body: brotliCompressSync(body, { params }) },
    { name: `${name}.gz`, body: gzipSync(body, { level: 9 }) },
  ].filter((c) => c.body.length < body.length);
}

/** Squeezes every file in dist/assets/ once the build has written them. */
export function precompress(): Plugin {
  let assets = "";
  return {
    name: "mr-market-precompress",
    apply: "build",
    configResolved(config) {
      assets = resolve(config.root, config.build.outDir, config.build.assetsDir);
    },
    writeBundle() {
      for (const name of readdirSync(assets)) {
        for (const c of smallerCopies(name, readFileSync(join(assets, name)))) writeFileSync(join(assets, c.name), c.body);
      }
    },
  };
}
