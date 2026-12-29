import { describe, expect, it } from "vitest";
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { yardWords } from "./places/practice-yard/words";
import { landWords } from "./places/holding-land/words";
import { courtyardWords } from "./places/courtyard/words";
import { shellWords } from "./data/words/shell";
import { loginWords } from "./data/words/login";
import { moodWords } from "./data/words/mood";
import { cartWords } from "./data/words/cart";
import { whatChangedWords } from "./data/words/whatChanged";
import { knockWords } from "./data/words/knock";
import { uploadWords } from "./data/words/upload";
import { whyWords } from "./data/words/why";
import { bookWords } from "./data/words/book";
import { yourDataWords } from "./data/words/yourData";
import { libraryWords } from "./data/words/library";
import { speedWords } from "./data/words/speed";
import { marketWords } from "./data/words/market";
import { lookBackWords } from "./data/words/lookBack";
import { soundWords } from "./data/words/sound";
import { peopleWords } from "./data/words/people";
import { stormWords } from "./data/words/storm";
import { marksWords } from "./data/words/marks";
import { businessWords } from "./data/words/business";

const snapshotPath = fileURLToPath(new URL("./data/words/words.snapshot.txt", import.meta.url));

function lines(): string[] {
  const out: string[] = [];
  for (const [file, words] of [["places/practice-yard/words.ts", yardWords], ["places/holding-land/words.ts", landWords], ["places/courtyard/words.ts", courtyardWords], ["data/words/shell.ts", shellWords], ["data/words/login.ts", loginWords], ["data/words/mood.ts", moodWords], ["data/words/cart.ts", cartWords], ["data/words/whatChanged.ts", whatChangedWords], ["data/words/knock.ts", knockWords], ["data/words/upload.ts", uploadWords], ["data/words/why.ts", whyWords], ["data/words/book.ts", bookWords], ["data/words/yourData.ts", yourDataWords], ["data/words/market.ts", marketWords], ["data/words/speed.ts", speedWords], ["data/words/library.ts", libraryWords], ["data/words/lookBack.ts", lookBackWords], ["data/words/sound.ts", soundWords], ["data/words/people.ts", peopleWords], ["data/words/storm.ts", stormWords], ["data/words/marks.ts", marksWords], ["data/words/business.ts", businessWords]] as const) {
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
  it("S310-AC10: the desktop hint is AC10's line and names every view key; the phone hint is unchanged", () => {
    expect(shellWords.viewHintDesktop).toBe("Click to look around (Q, E, R, F); Esc lets go. Scroll to come closer (+, -).");
    expect(shellWords.viewHintPhone).toBe("Drag the yard to look around. Pinch to come closer.");
    for (const k of ["Q", "E", "R", "F", "+", "-"]) expect(shellWords.viewHintDesktop).toContain(k);
  });
  it("S311-AC6: the run and the jump are named in four words each, on no visible hint", () => {
    expect(shellWords.runHintDesktop).toBe("Hold Shift to run.");
    expect(shellWords.jumpHintDesktop).toBe("Press Space to jump.");
    for (const hint of [shellWords.walkHint, shellWords.viewHintDesktop, shellWords.viewHintPhone]) expect(hint).not.toMatch(/Shift|Space/);
  });
  it("S301-AC4: the overlay labels are draw calls, triangles and fps", () => {
    expect(shellWords.overlay).toEqual({ draws: "draw calls", triangles: "triangles", fps: "fps" });
  });
  it("S301-AC4: no word is empty", () => {
    for (const l of lines()) expect(l.split(": ").slice(1).join(": ").trim().length).toBeGreaterThan(0);
  });
  it("S501-AC24: labels and lines pass ET-9", () => {
    const et9 = /\b(buy|sell|trade|order|target price|entry|exit|act now|opportunit)/i;
    const texts = Object.values(moodWords).flatMap((w) => [w.label, w.line]);
    expect(texts).toHaveLength(12);
    for (const t of texts) expect(t, t).not.toMatch(et9);
  });
  it("S501-AC24: the six looks are the spec's words", () => {
    expect(moodWords.gloomy).toEqual({ label: "Lots of room", line: "Price under your low guess." });
    expect(moodWords.asleep).toEqual({ label: "Back soon", line: "No fresh price." });
  });
  it("S405-AC8: price words hold no move", () => {
    // Every string shown with a tower's price: his shouts, the price panel and the six looks.
    const texts = lines().filter((l) => /^data\/words\/(cart|mood)\.ts /.test(l)).map((l) => l.slice(l.indexOf(": ") + 2));
    expect(texts).toContain(cartWords.weigh.price);
    // The same words the API half refuses (test_world_api.py, MOVE_WORDS), plus "last week/price".
    const move = /\b(up|down|rise|rose|rising|fall|fell|falling|gain|loss|change[sd]?|previous|yesterday|earlier|last (week|price))\b|[▲▼↑↓]|%/i;
    for (const t of texts) expect(t, t).not.toMatch(move);
    // One price and its date: no line has room for a second, earlier one.
    for (const t of texts) expect(t.match(/\{price\}/g)?.length ?? 0, t).toBeLessThanOrEqual(1);
  });
  it("S301-AC4: the words snapshot matches every string (CI never writes it)", () => {
    const text = lines().join("\n") + "\n";
    if (!existsSync(snapshotPath) && !process.env.CI) writeFileSync(snapshotPath, text);
    expect(readFileSync(snapshotPath, "utf8")).toBe(text);
  });
});
