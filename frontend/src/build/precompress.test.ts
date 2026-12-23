import { randomBytes } from "node:crypto";
import { readFileSync } from "node:fs";
import { brotliDecompressSync, gunzipSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import { smallerCopies } from "./precompress";

const text = Buffer.from("export const yard = 'Practice yard';\n".repeat(200));

describe("smaller copies of the built files", () => {
  it("S312-AC1: each script, style and model gets a smaller copy that unpacks to the same bytes", () => {
    const model = readFileSync(new URL("../../public/models/forest.glb", import.meta.url));
    for (const [name, body] of [["a-1.js", text], ["a-1.css", text], ["forest-1.glb", model]] as const) {
      const [br, gz] = smallerCopies(name, body);
      expect([br?.name, gz?.name]).toEqual([`${name}.br`, `${name}.gz`]);
      expect(br!.body.length).toBeLessThan(body.length);
      expect(gz!.body.length).toBeLessThan(body.length);
      expect(brotliDecompressSync(br!.body).equals(body)).toBe(true);
      expect(gunzipSync(gz!.body).equals(body)).toBe(true);
    }
  });

  it("S312-AC1: a file that does not shrink, an empty file and a copy get none", () => {
    expect(smallerCopies("noise.glb", randomBytes(4096))).toEqual([]);
    expect(smallerCopies("empty.js", Buffer.alloc(0))).toEqual([]);
    expect(smallerCopies("a-1.js.br", text)).toEqual([]);
    expect(smallerCopies("note.txt", text)).toEqual([]);
  });
});
