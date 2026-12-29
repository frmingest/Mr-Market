// S319-T5: the licence gate of 3D standard rule 10 (scripts/assets/import-pack.mjs), run as a person runs it.
import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { afterEach, describe, expect, it } from "vitest";

const SCRIPT = resolve(__dirname, "../../../scripts/assets/import-pack.mjs");
const CC0 = "License: (Creative Commons Zero, CC0)";
const made: string[] = [];

function folder(files: Record<string, string> = {}): string {
  const dir = mkdtempSync(join(tmpdir(), "pack-"));
  made.push(dir);
  for (const [name, text] of Object.entries(files)) writeFileSync(join(dir, name), text);
  return dir;
}

const run = (...args: string[]) => spawnSync(process.execPath, [SCRIPT, ...args], { encoding: "utf8" });

afterEach(() => {
  for (const dir of made.splice(0)) rmSync(dir, { recursive: true, force: true });
});

describe("the licence gate", () => {
  it("copies a CC0 pack's licence text", () => {
    const out = folder();
    const got = run(folder({ "License.txt": CC0 }), "Some-Pack", out);
    expect(got.status).toBe(0);
    expect(existsSync(join(out, "LICENSE-Some-Pack.txt"))).toBe(true);
  });

  it.each([
    ["no licence text", {}],
    ["a licence that is not CC0", { "License.txt": "All rights reserved." }],
    ["a restrictive term", { "License.txt": `${CC0}. Non-commercial use only.` }],
  ] as const)("refuses %s", (_, files) => {
    const out = folder();
    expect(run(folder(files), "Some-Pack", out).status).toBe(1);
    expect(existsSync(join(out, "LICENSE-Some-Pack.txt"))).toBe(false);
  });

  it("refuses a licence name that is a path", () => {
    expect(run(folder({ "License.txt": CC0 }), "../up", folder()).status).toBe(1);
  });

  it("passes this repo's model folder", () => {
    expect(run("--check").stderr).toBe("");
  });

  const row = "| `a.glb` | pack | `LICENSE-a.txt` |";
  it.each([
    ["a model with no row", { "CREDITS.md": "" }],
    ["a missing licence text", { "CREDITS.md": row }],
    ["a licence text that is not CC0", { "CREDITS.md": row, "LICENSE-a.txt": "All rights reserved." }],
  ] as const)("--check fails on %s", (_, files) => {
    expect(run("--check", folder({ "a.glb": "", ...files })).status).toBe(1);
  });
});
