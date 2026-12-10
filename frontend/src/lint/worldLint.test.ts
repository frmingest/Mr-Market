// @vitest-environment node
import { ESLint } from "eslint";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const root = resolve(__dirname, "../..");

async function lint(code: string, file: string) {
  const eslint = new ESLint({ cwd: root, overrideConfigFile: resolve(root, "eslint.config.js") });
  const [res] = await eslint.lintText(code, { filePath: resolve(root, file) });
  return res.messages.filter((m) => m.ruleId === "no-restricted-syntax" || m.ruleId === "no-restricted-imports");
}

describe("S401-AC4: rules stay out of the browser", () => {
  it("S401-AC4: lint refuses an amount comparison", async () => {
    for (const file of ["src/world/x.ts", "src/plain/x.ts"]) {
      expect(await lint("export const a = (w: { amount: number }) => w.amount > 0.15;", file)).toHaveLength(1);
      expect(await lint("export const a = (low: number) => low <= 2.5;", file)).toHaveLength(1);
      expect(await lint("export const a = (w: { high: string }) => Number(w.high);", file)).toHaveLength(1);
      expect(await lint("export const a = (w: { middle: string }) => parseFloat(w.middle);", file)).toHaveLength(1);
    }
    expect(await lint("export const ok = (a: number, b: number) => a < b && String(a);", "src/world/x.ts")).toHaveLength(0);
  });

  it("S401-AC4: lint refuses equality, arithmetic, unary, parseInt and Math on the names", async () => {
    const bad = [
      "w.amount === 0", "w.amount == 0", "w.low !== 1", "w.high != 1",
      "w.amount + 1", "w.amount - 1", "w.middle * 2", "w.low / 2", "w.high % 2", "w.amount ** 2",
      "2 + w.amount", "+w.amount", "-w.low",
      "parseInt(w.high)", "Math.round(w.amount)", "Math.max(w.low, 1)", "Math.floor(w.middle)",
    ];
    for (const file of ["src/world/x.ts", "src/plain/x.ts"]) {
      for (const expr of bad) {
        const code = `export const a = (w: { amount: number; low: number; middle: number; high: number }) => ${expr};`;
        expect(await lint(code, file), `${file}: ${expr}`).toHaveLength(1);
      }
    }
  });

  it("S401-AC4: lint allows plain compares, text rendering and props", async () => {
    expect(await lint("export const a = (x: number, y: number) => x === y || x + y > 0 || Math.max(x, y);", "src/world/x.ts")).toHaveLength(0);
    expect(await lint("export const a = (w: { amount: string }) => <b>{w.amount}</b>;", "src/world/x.tsx")).toHaveLength(0);
    expect(await lint("export const a = (w: { amount: string }) => <Tag value={w.amount} />;", "src/plain/x.tsx")).toHaveLength(0);
  });

  it("S501-AC22: lint refuses comparing price.amount with range.high", async () => {
    const code = "export const a = (t: { price: { amount: string }; worth_range: { high: string } }) => t.price.amount > t.worth_range.high;";
    for (const file of ["src/world/x.ts", "src/plain/x.ts"]) expect(await lint(code, file)).toHaveLength(1);
  });

  it("S401-AC4: lint refuses a rules import", async () => {
    expect(await lint('import r from "../contract/rules_v1";\nexport default r;', "src/world/x.ts")).toHaveLength(1);
    expect(await lint('import r from "../world_rules";\nexport default r;', "src/plain/x.ts")).toHaveLength(1);
  });

  it("S401-AC4: lint allows src/api/types.gen.ts", async () => {
    expect(await lint('import type { paths } from "../api/types.gen";\nexport type P = paths;', "src/world/x.ts")).toHaveLength(0);
    expect(await lint("export const t = 1 < 2;", "src/api/types.gen.ts")).toHaveLength(0);
  });

  it("S401-AC4: lint skips the practice yard", async () => {
    expect(await lint("export const a = (w: { amount: number }) => w.amount > 0.15;", "src/world/practice-yard/x.ts")).toHaveLength(0);
  });
});

describe("S401-AC4: folder boundaries survive the rules lint", () => {
  it("S401-AC4: plain still bars world imports and three", async () => {
    expect(await lint('import w from "../world/Figure";\nexport default w;', "src/plain/x.ts")).toHaveLength(1);
    expect(await lint('import * as T from "three";\nexport default T;', "src/plain/x.ts")).toHaveLength(1);
    expect(await lint('import * as T from "three";\nexport default T;', "src/world/x.ts")).toHaveLength(0);
  });
});
