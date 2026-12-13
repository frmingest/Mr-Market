// The guide's voice test (S201 plan decision 10): short, no digit, no key letter, no banned word.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { STEPS } from "./guide";
import { yardWords } from "./words";

const words = (s: string) => s.split(/\s+/).filter(Boolean).length;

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

describe("guide words", () => {
  const g = yardWords.guide;
  const lines = STEPS.map((s) => g[s]);

  it("S201-AC23: the lines are the spec's words", () => {
    expect(g).toEqual({
      reach: "Walk up to a tower.",
      read: "Height is size. Colour is the wall.",
      findFog: "Find a tower in fog.",
      fog: "Fog means nobody knows yet.",
      plain: "Open the Plain view to see every tower.",
      skip: "Skip",
    });
  });
  it("S201-AC23: each line has 9 words or fewer, no number and no key letter", () => {
    for (const s of [...lines, g.skip]) {
      expect(words(s), s).toBeLessThanOrEqual(9);
      expect(s, s).not.toMatch(/\d/);
      expect(s, s).not.toMatch(/(^|[^\w'])[A-Z](?![\w'])/);
    }
  });
  it("S201-AC23: no line holds a banned word", () => {
    const { allow, terms } = banned();
    expect(terms.length).toBeGreaterThan(10);
    for (let s of [...lines, g.skip] as string[]) {
      for (const a of allow) s = s.replace(a, (m) => " ".repeat(m.length));
      for (const t of terms) expect(s, `${t} in ${s}`).not.toMatch(t);
    }
  });
  it("S201-AC23: no line counts, cheers or names a key", () => {
    const push = /\b(step|steps|done|well done|great|nice|reward|streak)\b|!|\b(press|key|click|tap)\b/i;
    for (const s of lines) expect(s, s).not.toMatch(push);
  });
  it("S201-AC23: the first line and Skip add 6 words or fewer at cold load", () => {
    expect(words(g.reach) + words(g.skip)).toBeLessThanOrEqual(6);
  });
});
