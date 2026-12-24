// The land's voice test (S103-AC15): the spec's words, short, none banned.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { cartWords } from "../../data/words/cart";
import { knockWords } from "../../data/words/knock";
import { shellWords } from "../../data/words/shell";
import { landPlan, landSpots } from "./plan";
import { landWords } from "./words";

function strings(v: unknown): string[] {
  return typeof v === "string" ? [v] : Object.values(v as object).flatMap(strings);
}
const all = strings(landWords);
const count = (s: string) => s.split(/\s+/).filter(Boolean).length;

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

describe("land words", () => {
  it("S103-AC5: Read it, and the five places", () => {
    expect(landWords.readIt).toBe("Read it");
    expect(landWords.places).toEqual([
      "Strongest of five wall kinds.",
      "Second strongest of five wall kinds.",
      "Middle of five wall kinds.",
      "Second weakest of five wall kinds.",
      "Weakest of five wall kinds.",
    ]);
    expect(landWords.dated).toBe("Figures dated {date}");
  });
  it("S103-AC10: the list's words and the way back", () => {
    expect(landWords.itsLand).toBe("Its land");
    expect(landWords.allTowers).toBe("Back to all towers");
  });
  it("S103-AC15: the spec's ways in and out, and the failure line", () => {
    expect(landWords.goIn).toBe("Go in");
    expect(landWords.goOut).toBe("Go out");
    expect(landWords.viewHintPhone).toBe("Drag to look around. Pinch to come closer.");
    expect(landWords.failed).toBe("That land could not be shown.");
  });
  it("S103-AC15: words pass the lint and the caps", () => {
    const { allow, terms } = banned();
    expect(terms.length).toBeGreaterThan(10);
    for (const s of all) {
      expect(count(s), s).toBeLessThanOrEqual(12);
      const left = allow.reduce((t, re) => t.replace(re, (m) => " ".repeat(m.length)), s);
      for (const t of terms) expect(left, `${t} in ${s}`).not.toMatch(t);
    }
  });
  it("S103-AC15: no wall word, Weigh it or unknown line is written twice", () => {
    const shared = [...strings(knockWords), cartWords.weighIt, cartWords.name];
    for (const s of all) expect(shared, s).not.toContain(s);
  });
  it("S103-AC15: the lines known so far for the arrival screen hold 35 words (T5 counts the drawn screen)", () => {
    // At arrival no spot is in reach, so no plate or card; this counts the name and the shell's lines.
    const { spawn } = landPlan;
    for (const s of landSpots(1.8 * landPlan.keep.scale)) {
      expect(Math.hypot(Math.max(Math.abs(spawn.x - s.x) - s.w / 2, 0), Math.max(Math.abs(spawn.z - s.z) - s.d / 2, 0)), s.id).toBeGreaterThan(2);
    }
    const world = JSON.parse(readFileSync(new URL("../../../../fixtures/worlds/sample-town.json", import.meta.url), "utf8"))["/world"];
    const names: string[] = world.towers.map((t: { name: string }) => t.name);
    for (const viewHint of [shellWords.viewHintDesktop, landWords.viewHintPhone]) {
      for (const name of names) {
        const screen = [name, shellWords.practice, shellWords.plainView, shellWords.walkHint, viewHint];
        expect(count(screen.join(" ")), name).toBeLessThanOrEqual(35);
      }
    }
  });
});
