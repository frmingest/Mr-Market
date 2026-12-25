import { describe, expect, it } from "vitest";
import { CUES, MASTER_LIMIT, MAX_VOICES, RECIPES, SOUNDS, WIND, freeVoice, isSoundKey, limiterCurve } from "./soundPlan";

describe("the cues", () => {
  it("S315-AC4: the cues are exactly these", () => {
    expect(SOUNDS).toEqual(["wind", "stepGrass", "stepPath", "land", "knock", "page"]);
    expect(CUES).toEqual(["stepGrass", "stepPath", "land", "knock", "page"]);
    expect(Object.keys(RECIPES)).toEqual([...CUES]);
  });
  it("S315-AC10: at most four cues sound at once; one more is dropped", () => {
    expect(MAX_VOICES).toBe(4);
    expect(freeVoice([0, 0, 0, 0], 1)).toBe(0);
    expect(freeVoice([2, 2, 0.5, 2], 1)).toBe(2);
    expect(freeVoice([2, 2, 2, 2], 1)).toBe(-1);
    expect(freeVoice([2, 2, 2, 1], 1)).toBe(3);
  });
});

describe("loudness", () => {
  it("S315-AC7: the wind and four of the loudest cues stay at or under a quarter", () => {
    expect(MASTER_LIMIT).toBe(0.25);
    const loudest = Math.max(...CUES.map((c) => RECIPES[c].level));
    expect(WIND.level + MAX_VOICES * loudest).toBeLessThanOrEqual(MASTER_LIMIT + 1e-9);
    for (const c of CUES) expect(RECIPES[c].level).toBeGreaterThan(0);
  });
  it("S315-AC7: the one limit passes soft sound unchanged and holds anything louder at a quarter", () => {
    const curve = limiterCurve();
    // A WaveShaper reads its curve over inputs from -1 to 1.
    const at = (x: number) => curve[Math.round(((x + 1) / 2) * (curve.length - 1))];
    expect(at(0)).toBe(0);
    expect(at(0.125)).toBeCloseTo(0.125, 3);
    expect(at(-0.125)).toBeCloseTo(-0.125, 3);
    expect(at(1)).toBe(0.25);
    expect(at(-1)).toBe(-0.25);
    expect(Math.max(...curve)).toBe(0.25);
    expect(Math.min(...curve)).toBe(-0.25);
  });
  it("S315-AC7: every cue is short and made from noise or a tone, never a file", () => {
    for (const c of CUES) {
      expect(RECIPES[c].length).toBeLessThanOrEqual(0.5);
      expect(["noise", "tone"]).toContain(RECIPES[c].source);
    }
    expect(JSON.stringify(RECIPES)).not.toMatch(/\.(mp3|ogg|wav)|http/);
  });
});

describe("the M key", () => {
  const m = { code: "KeyM", key: "m" };
  it("S315-AC2: M turns sound, by its place on the board", () => {
    expect(isSoundKey(m)).toBe(true);
    expect(isSoundKey({ key: "M" })).toBe(true);
    expect(isSoundKey({ ...m, target: { tagName: "BUTTON" } })).toBe(true);
    expect(isSoundKey({ code: "Semicolon", key: "m" })).toBe(true); // a French board: the key says M
    expect(isSoundKey({ code: "KeyN", key: "n" })).toBe(false);
    expect(isSoundKey({})).toBe(false);
  });
  it("S315-AC2: M does nothing while he types, with Ctrl, Alt or command, or on a repeat", () => {
    for (const held of [{ ctrlKey: true }, { altKey: true }, { metaKey: true }, { repeat: true }]) expect(isSoundKey({ ...m, ...held })).toBe(false);
    for (const tagName of ["INPUT", "TEXTAREA", "SELECT"]) expect(isSoundKey({ ...m, target: { tagName } })).toBe(false);
    expect(isSoundKey({ ...m, target: { tagName: "DIV", isContentEditable: true } })).toBe(false);
  });
});
