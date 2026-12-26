// S314-AC3 and AC4: one line, then the next, round again; and what the lines may hold.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { cartWords } from "../data/words/cart";
import { moodWords } from "../data/words/mood";
import { peopleWords } from "../data/words/people";
import { FIRST_LINE, nextLine } from "./talkLogic";

const LINES = Object.values(peopleWords.lines).flat();

describe("S314-AC3: talk, another line, round again", () => {
  it("S314-AC3: the first line is the first; after the last comes the first", () => {
    expect(FIRST_LINE).toBe(0);
    const seen = [FIRST_LINE];
    for (let i = 0; i < 5; i += 1) seen.push(nextLine(seen.at(-1)!, 5));
    expect(seen).toEqual([0, 1, 2, 3, 4, 0]);
  });
  it("S314-AC3: an unknown place or an empty list reads the first line", () => {
    for (const at of [NaN, -1, 0.5, 99]) expect(nextLine(at, 5)).toBe(0);
    expect(nextLine(2, 0)).toBe(0);
  });
});

/** The words lint list, read the way scripts/check_words.py reads it. */
function banned(): { allow: RegExp[]; terms: RegExp[] } {
  const text = readFileSync(new URL("../../../docs/compliance/banned-words.txt", import.meta.url), "utf8");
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

describe("S314-AC4: what they say", () => {
  it("S314-AC4: the lines are the spec's table, five each", () => {
    const spec = readFileSync(new URL("../../../specs/314-people-in-the-yard/specification.md", import.meta.url), "utf8");
    const rows = spec
      .split("## What they say")[1]!
      .split("##")[0]!
      .split("\n")
      .filter((l) => l.startsWith("|"))
      .slice(2)
      .map((l) => l.split("|").slice(1, 3).map((c) => c.trim()));
    expect(peopleWords.lines.oracle).toEqual(rows.map((r) => r[0]));
    expect(peopleWords.lines.partner).toEqual(rows.map((r) => r[1]));
    expect(LINES).toHaveLength(10);
  });

  it("S314-AC4: the lines are short and name nobody", () => {
    const sample = JSON.parse(readFileSync(new URL("../../../fixtures/worlds/sample-town.json", import.meta.url), "utf8"))["/world"];
    const companies = (sample.towers as { name: string }[]).map((t) => t.name.split(" ")[0]!);
    const people = ["Graham", "Buffett", "Munger", "Lynch", "Fisher", "Klarman", "Marks", "Pabrai"];
    const moods = Object.values(moodWords).map((w) => w.label);
    const nowadays = /\d|\b(coins?|kroner?|dollars?|euros?|nok|sek|usd|eur|money|today|tonight|yesterday|now|gloomy|cheerful|calm|mood)\b|[$€£%]/i;
    const { allow, terms } = banned();
    expect(terms.length).toBeGreaterThan(0);
    for (const s of LINES) {
      expect(s.split(/\s+/).length, s).toBeLessThanOrEqual(12);
      expect(s, s).not.toMatch(nowadays);
      for (const n of [...companies, ...people, ...moods, cartWords.weigh.price]) expect(s, `${s} names ${n}`).not.toMatch(new RegExp(`\\b${n.replace(/[{}]/g, "\\$&")}\\b`));
      const left = allow.reduce((t, re) => t.replace(re, " "), String(s));
      for (const re of terms) expect(left, `${s} vs ${re}`).not.toMatch(re);
    }
  });

  it("S314-AC4: the same for every town, and nothing counts, stores or rewards a talk", () => {
    for (const file of ["./talkLogic.ts", "../hud/TalkPanel.tsx"]) {
      const src = readFileSync(new URL(file, import.meta.url), "utf8");
      expect(src, file).not.toMatch(/localStorage|sessionStorage|indexedDB|fetch\(|sendBeacon|\/api\/|sound\/bus|WorldLoad/);
    }
  });
});
