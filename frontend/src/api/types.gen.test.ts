import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";

const root = resolve(__dirname, "../..");
const contract = resolve(root, "../contract/openapi.json");
const committed = resolve(__dirname, "types.gen.ts");

describe("S401-AC2: types.gen.ts matches the contract", () => {
  it("S401-AC2: types.gen.ts matches the contract", () => {
    const dir = mkdtempSync(join(tmpdir(), "mm-types-"));
    try {
      const out = join(dir, "types.gen.ts");
      execFileSync(
        process.execPath,
        [resolve(root, "node_modules/openapi-typescript/bin/cli.js"), contract, "-o", out],
        { cwd: root, stdio: "pipe" },
      );
      expect(readFileSync(committed, "utf8")).toBe(readFileSync(out, "utf8"));
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("S401-AC2: every schema in the contract has a generated type", () => {
    const doc = JSON.parse(readFileSync(contract, "utf8")) as {
      components: { schemas: Record<string, unknown> };
    };
    const generated = readFileSync(committed, "utf8");
    const names = Object.keys(doc.components.schemas);
    expect(names).toContain("WorldStateV1");
    for (const name of names) expect(generated).toContain(`${name}:`);
  });
});
