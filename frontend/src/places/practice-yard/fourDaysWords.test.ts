// The four days' voice test (S102-AC6, AC7): short, no banned word, no count.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { yardWords } from "./words";

function strings(v: unknown): string[] {
  return typeof v === "string" ? [v] : Object.values(v as object).flatMap(strings);
}
const all = strings(yardWords.fourDays);

/** The words lint list (docs/compliance/banned-words.txt), read the way scripts/check_words.py reads it. */
function banned(): { allow: RegExp[]; terms: RegExp[] } {
  const text = readFileSync(new URL("../../../../docs/compliance/banned-words.txt", import.meta.url), "utf8");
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

describe("four days words", () => {
  it("S102-AC7: every fixed line has 12 words or fewer and no banned word", () => {
    const { allow, terms } = banned();
    expect(terms.length).toBeGreaterThan(10);
    for (const s of all) {
      expect(s.split(/\s+/).filter(Boolean).length, s).toBeLessThanOrEqual(12);
      const left = allow.reduce((t, re) => t.replace(re, (m) => " ".repeat(m.length)), s);
      for (const t of terms) expect(left, `${t} in ${s}`).not.toMatch(t);
    }
  });
  it("S102-AC6: no word counts days, answers, scores or visits", () => {
    const count = /\b\d+\s+of\s+\d+\b|\{n\}\s+(of|right|days?)|streak|visit|in a row|score|points|\btimes\b|\bread\b|\bseen\b|correct|\bwon\b|reward/i;
    for (const s of all) expect(s, s).not.toMatch(count);
  });
});
