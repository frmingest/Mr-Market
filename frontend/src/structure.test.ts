import { describe, expect, it } from "vitest";
import { readdirSync, readFileSync, statSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { join, relative } from "node:path";

const root = fileURLToPath(new URL("./", import.meta.url));

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });
}
const sources = walk(root).filter((p) => /\.(ts|tsx)$/.test(p));
const count = (p: string) => readFileSync(p, "utf8").split("\n").length - (readFileSync(p, "utf8").endsWith("\n") ? 1 : 0);

describe("structure", () => {
  it("S301-AC4: no source file is over 400 lines", () => {
    // Allow-list, each with its reason. api/types.gen.ts: written by openapi-typescript from the contract, not
    // by hand, and checked by S401-AC2's drift test; S105-T2's routes took it past 400 lines.
    const allowed = new Set(["api/types.gen.ts"]);
    const over = sources
      .map((p) => relative(root, p))
      .filter((rel) => !allowed.has(rel.split("\\").join("/")) && count(join(root, rel)) > 400);
    expect(over).toEqual([]);
  });
  it("S301-AC4: the world page is at most 300 lines", () => {
    const page = join(root, "world/WorldPage.tsx");
    if (existsSync(page)) expect(count(page)).toBeLessThanOrEqual(300);
  });
  it("S301-AC4: the walk finds the source files", () => {
    expect(sources.length).toBeGreaterThan(3);
  });
});
