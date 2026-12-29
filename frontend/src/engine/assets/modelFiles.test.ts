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

  it("S303-AC11: six model files, 2 MB or less together", () => {
    const yard = files.filter((f) => f !== MODEL_FILES.keep); // the courtyard's own (S319)
    expect(yard.map((f) => f.file).sort()).toEqual(["Rogue_Hooded.glb", "forest.glb", "holding-stall.glb", "horizon.glb", "people.glb", "scenery.glb"]);
    expect(yard.reduce((sum, f) => sum + glbBytes(f.file), 0)).toBeLessThanOrEqual(2 * MB);
  });

  it("S303-AC11: the people's corner colours read neither red nor green (3D standard rule 14)", () => {
    // The vertex colours are linear bytes (COLOR_0, VEC4); the audit's thresholds are on sRGB.
    const srgb = (c: number) => (c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055);
    const buf = readFileSync(join(MODELS_DIR, MODEL_FILES.people.file));
    const j = JSON.parse(buf.toString("utf8", 20, 20 + buf.readUInt32LE(12)));
    const bin = buf.subarray(28 + buf.readUInt32LE(12));
    for (const mesh of j.meshes) {
      const a = j.accessors[mesh.primitives[0].attributes.COLOR_0];
      const at = j.bufferViews[a.bufferView].byteOffset;
      let loud = 0;
      for (let i = 0; i < a.count; i += 1) {
        const [r, g, b] = [0, 1, 2].map((k) => srgb(bin[at + i * 4 + k] / 255));
        const mx = Math.max(r, g, b);
        const d = mx - Math.min(r, g, b);
        const hue = d === 0 ? 0 : (60 * (mx === r ? (g - b) / d : mx === g ? (b - r) / d + 2 : (r - g) / d + 4) + 360) % 360;
        if (mx >= 0.25 && d / mx >= 0.3 && (hue >= 340 || hue <= 10 || (hue >= 75 && hue <= 165))) loud += 1;
      }
      expect(loud / a.count, mesh.name).toBeLessThanOrEqual(0.08);
    }
  });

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
