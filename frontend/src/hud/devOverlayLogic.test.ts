import { describe, expect, it } from "vitest";
import { debugRequested, isDevOverlayKey, overlayLines, REFRESH_MS } from "./devOverlayLogic";

const ev = (over: Partial<Parameters<typeof isDevOverlayKey>[0]> = {}) => ({ code: "KeyP", key: "p", ...over });
const known = { known: true, draws: 19, triangles: 4200, fps: 60 } as const;

describe("devOverlayLogic", () => {
  it("S301-AC12: P toggles, by its place on the board and by its letter", () => {
    expect(isDevOverlayKey(ev(), "BODY")).toBe(true);
    expect(isDevOverlayKey({ code: "", key: "P" }, "BODY")).toBe(true);
    expect(isDevOverlayKey({ code: undefined, key: "p" }, undefined)).toBe(true);
  });
  it("S301-AC12: other keys, a held key, a chord and a text field do not toggle", () => {
    expect(isDevOverlayKey({ code: "KeyV", key: "v" }, "BODY")).toBe(false);
    expect(isDevOverlayKey({}, "BODY")).toBe(false);
    expect(isDevOverlayKey(ev({ repeat: true }), "BODY")).toBe(false);
    expect(isDevOverlayKey(ev({ ctrlKey: true }), "BODY")).toBe(false);
    expect(isDevOverlayKey(ev({ altKey: true }), "BODY")).toBe(false);
    expect(isDevOverlayKey(ev({ metaKey: true }), "BODY")).toBe(false);
    for (const tag of ["INPUT", "textarea", "SELECT"]) expect(isDevOverlayKey(ev(), tag)).toBe(false);
  });
  it("S301-AC12: ?debug starts it, with or without a value; an off word or no flag does not", () => {
    expect(debugRequested("?debug")).toBe(true);
    expect(debugRequested("?a=1&debug=1")).toBe(true);
    expect(debugRequested("")).toBe(false);
    expect(debugRequested("?labels=off")).toBe(false);
    expect(debugRequested("?debug=off")).toBe(false);
    expect(debugRequested("?debug=0")).toBe(false);
  });
  it("S301-AC12: lines are draws, triangles, fps, with the shared labels", () => {
    expect(overlayLines(known, false)).toEqual([
      { key: "draws", label: "draw calls", value: "19" },
      { key: "triangles", label: "triangles", value: "4200" },
      { key: "fps", label: "fps", value: "60" },
    ]);
  });
  it("S301-AC12: unknown shows ?, never 0", () => {
    const values = overlayLines({ known: false }, false).map((l) => l.value);
    expect(values).toEqual(["?", "?", "?"]);
  });
  it("S301-AC12: the Plain view shows ? even when a frame is known (stale)", () => {
    expect(overlayLines(known, true).map((l) => l.value)).toEqual(["?", "?", "?"]);
  });
  it("S301-AC12: a real zero stays a zero", () => {
    expect(overlayLines({ known: true, draws: 0, triangles: 0, fps: 0 }, false).map((l) => l.value)).toEqual(["0", "0", "0"]);
  });
  it("S301-AC12: it reads four times a second", () => {
    expect(1000 / REFRESH_MS).toBe(4);
  });
});
