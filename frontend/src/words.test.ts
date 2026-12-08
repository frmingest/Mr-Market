import { describe, expect, it } from "vitest";
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { yardWords } from "./places/practice-yard/words";
import { shellWords } from "./data/words/shell";
import { loginWords } from "./data/words/login";

const snapshotPath = fileURLToPath(new URL("./data/words/words.snapshot.txt", import.meta.url));

function lines(): string[] {
  const out: string[] = [];
  for (const [file, words] of [["places/practice-yard/words.ts", yardWords], ["data/words/shell.ts", shellWords], ["data/words/login.ts", loginWords]] as const) {
    const walk = (prefix: string, v: unknown) => {
      if (typeof v === "string") out.push(`${file} ${prefix}: ${v}`);
      else for (const [k, x] of Object.entries(v as object)) walk(prefix ? `${prefix}.${k}` : k, x);
    };
    walk("", words);
  }
  return out;
}

describe("words", () => {
  it("S301-AC4: the key labels are the spec's words", () => {
    expect(yardWords.name).toBe("Practice yard");
    expect(yardWords.empty).toBe("Nothing here yet");
    expect(shellWords.walkHint).toBe("Walk with the arrow keys or the stick.");
    expect(shellWords.plainView).toBe("Plain view");
  });
  it("S301-AC4: the overlay labels are draw calls, triangles and fps", () => {
    expect(shellWords.overlay).toEqual({ draws: "draw calls", triangles: "triangles", fps: "fps" });
  });
  it("S301-AC4: no word is empty", () => {
    for (const l of lines()) expect(l.split(": ").slice(1).join(": ").trim().length).toBeGreaterThan(0);
  });
  it("S301-AC4: the words snapshot matches every string (CI never writes it)", () => {
    const text = lines().join("\n") + "\n";
    if (!existsSync(snapshotPath) && !process.env.CI) writeFileSync(snapshotPath, text);
    expect(readFileSync(snapshotPath, "utf8")).toBe(text);
  });
});
