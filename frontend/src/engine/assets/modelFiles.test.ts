// S303-AC9: every model file the yard loads is licensed, small and plain, and the build ships only these files.
import { readdirSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { glbBytes, glbJson, MODELS_DIR } from "./glbJson";
import { HERO_HIDE, MODEL_FILES } from "./modelFiles";

const MB = 1024 * 1024;
const LIMIT = { character: 0.6 * MB, pack: 0.9 * MB };
const COMPRESSED = ["KHR_mesh_quantization", "EXT_meshopt_compression", "KHR_draco_mesh_compression"];
const credits = readFileSync(join(MODELS_DIR, "CREDITS.md"), "utf8");
const files = Object.values(MODEL_FILES);
const src = resolve(__dirname, "../..");

function sourceFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? sourceFiles(join(dir, e.name)) : /\.(ts|tsx)$/.test(e.name) ? [join(dir, e.name)] : [],
  );
}

describe("S303-AC9: the yard's model files", () => {
  for (const f of files) {
    it(`S303-AC9: ${f.file} has its credits row and licence texts`, () => {
      expect(credits).toContain(`\`${f.file}\``);
      for (const l of f.licences) {
        expect(readFileSync(join(MODELS_DIR, l), "utf8")).toMatch(/CC0|Creative Commons Zero|public domain/i);
        expect(credits).toContain(l);
      }
    });
    it(`S303-AC9: ${f.file} stays inside the ${f.kind} size limit and uses no compressed geometry`, () => {
      expect(glbBytes(f.file)).toBeLessThanOrEqual(LIMIT[f.kind]);
      const used = glbJson(f.file).extensionsUsed ?? [];
      for (const ext of COMPRESSED) expect(used).not.toContain(ext);
    });
  }

  it("S303-AC9: every file in public/models is a registry model, a licence text it names, or CREDITS.md", () => {
    const wanted = new Set(["CREDITS.md", ...files.map((f) => f.file), ...files.flatMap((f) => f.licences)]);
    expect(readdirSync(MODELS_DIR).filter((n) => !wanted.has(n))).toEqual([]);
  });

  it("S303-AC9: only the registry imports from public/models, and publicDir stays off", () => {
    const importers = sourceFiles(src).filter((p) => /from\s+["'][^"']*public\/models\//.test(readFileSync(p, "utf8")));
    expect(importers.map((p) => p.slice(src.length + 1))).toEqual(["engine/assets/modelFiles.ts"]);
    expect(readFileSync(resolve(src, "../vite.config.ts"), "utf8")).toMatch(/^\s*publicDir:\s*false,/m);
  });

  it("S303-AC9: every registry url is a ?url import, so the build hashes it", () => {
    for (const f of files) expect(f.url).toContain(f.file.replace(/\.glb$/, ""));
  });

  it("S303-AC1: every hidden weapon is a node in the hero file, and the hero has the clips the yard plays", () => {
    const j = glbJson(MODEL_FILES.hero.file);
    const names = (j.nodes ?? []).map((n) => n.name);
    for (const w of HERO_HIDE) expect(names).toContain(w);
    const clips = (j.animations ?? []).map((a) => a.name);
    for (const c of ["Idle", "Walking_A", "Running_A"]) expect(clips).toContain(c);
  });
});
