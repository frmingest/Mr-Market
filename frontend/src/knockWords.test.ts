import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { knockWords } from "./data/words/knock";

function strings(v: unknown): string[] {
  return typeof v === "string" ? [v] : Object.values(v as object).flatMap(strings);
}
const all = strings(knockWords);

/** The words lint list (docs/compliance/banned-words.txt), read the way scripts/check_words.py reads it. */
function banned(): { allow: RegExp[]; terms: RegExp[] } {
  const text = readFileSync(new URL("../../docs/compliance/banned-words.txt", import.meta.url), "utf8");
  const allow: RegExp[] = [];
  const terms: RegExp[] = [];
  const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  for (const raw of text.split("\n")) {
    const line = raw.trim();
    if (!line || line.startsWith("#")) continue;
    if (line.startsWith("allow:")) allow.push(new RegExp(`\\b${esc(line.slice(6).trim())}(?!\\w)`, "gi"));
    else if (line.startsWith("re:")) terms.push(new RegExp(line.slice(3), "i"));
    else terms.push(new RegExp(`(?<!\\w)${esc(line)}(?!\\w)`, "i"));
  }
  return { allow, terms };
}

describe("knock words", () => {
  it("S107-AC7: every fixed line has 12 words or fewer and no banned word", () => {
    const { allow, terms } = banned();
    expect(terms.length).toBeGreaterThan(0);
    for (const s of all) {
      expect(s.split(/\s+/).length, s).toBeLessThanOrEqual(12);
      const left = allow.reduce((t, re) => t.replace(re, " "), s);
      for (const re of terms) expect(left, `${s} vs ${re}`).not.toMatch(re);
    }
  });
  it("S107-AC6: no string counts knocks, visits, days or reads", () => {
    const count = /\b\d+\s+of\s+\d+\b|\{n\}|streak|visit|in a row|(\d+|\{\w+\})\s*days?\b|times|\bread\b|\bseen\b|knocked/i;
    for (const s of all) expect(s, s).not.toMatch(count);
  });
  it("S107-AC5: no worth guess, mood or price move in any knock string", () => {
    const words = /worth|guess|gloomy|glum|cheery|giddy|masked|asleep|%|\b(rose|fell|gain|lost|since|daily)\b/i;
    for (const s of all) expect(s, s).not.toMatch(words);
  });
  it("S107-AC2: the key labels are the spec's words", () => {
    expect(knockWords.knockDesktop).toBe("Knock (K)");
    expect(knockWords.knockPhone).toBe("Knock");
    expect(knockWords.walkOn).toBe("Walk on");
    expect(knockWords.wallsUnknown).toBe("Walls: unknown.");
    expect(knockWords.sizeUnknown).toBe("Size: unknown.");
  });
});
