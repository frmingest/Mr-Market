import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { colours } from "./gameTokens";

const SRC = resolve(__dirname, "../..");
const HEX = /#[0-9a-fA-F]{6}\b/;

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) return files(p);
    return /\.(ts|tsx)$/.test(name) ? [p] : [];
  });
}

describe("game tokens", () => {
  it("S301-AC3: no inline hex under engine/, world/ or places/ outside a token file", () => {
    const offenders: string[] = [];
    for (const root of ["engine", "world", "places"]) {
      let all: string[] = [];
      try {
        all = files(join(SRC, root));
      } catch {
        continue; // folder not created yet
      }
      for (const f of all) {
        if (/gameTokens\.ts$/.test(f)) continue;
        if (HEX.test(readFileSync(f, "utf8"))) {
          offenders.push(f.replace(SRC, "src"));
        }
      }
    }
    expect(offenders).toEqual([]);
  });

  it("S301-AC3: the grep really catches a hex colour", () => {
    expect(HEX.test(`const c = "${"#"}a1B2c3";`)).toBe(true);
    expect(HEX.test("const c = colours.ground;")).toBe(false);
  });

  it("S301-AC3: every token is a six-digit hex", () => {
    for (const v of Object.values(colours)) expect(v).toMatch(/^#[0-9a-f]{6}$/);
  });
});
