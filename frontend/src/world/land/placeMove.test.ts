import { describe, expect, it } from "vitest";
import { FADE_IN_MS, FADE_OUT_MS, IN_THE_YARD, fadeTime, instantFor, isMoving, placeMove } from "./placeMove";
import type { MoveAction, MovePhase, MoveState } from "./placeMove";

const run = (actions: MoveAction[], from: MoveState = IN_THE_YARD) => actions.reduce(placeMove, from);
/** The timer of the fade that is running now. */
const done = (s: MoveState): MoveState =>
  placeMove(s, { type: "fadeDone", move: s.move, phase: s.phase === "fadingIn" ? "fadingIn" : "fadingOut" });
const drawn = (s: MoveState): MoveState => placeMove(s, { type: "ready", move: s.move });
const enter = (land = "a", instant?: boolean): MoveAction => ({ type: "enter", land, instant });
const leave = (instant?: boolean): MoveAction => ({ type: "leave", instant });

// One state for every phase, going in and coming out.
const goingOut = run([enter()]);
const goingLoading = done(goingOut);
const goingIn = drawn(goingLoading);
const onLand = done(goingIn);
const backOut = placeMove(onLand, leave());
const backLoading = done(backOut);
const backIn = drawn(backLoading);
const home = done(backIn);

describe("going in", () => {
  it("S103-AC1: four phases, fading out in the yard, then loading and fading in on the land", () => {
    expect([IN_THE_YARD, goingOut, goingLoading, goingIn, onLand].map((s) => [s.phase, s.land])).toEqual([
      ["idle", null],
      ["fadingOut", null],
      ["loading", "a"],
      ["fadingIn", "a"],
      ["idle", "a"],
    ]);
    expect(goingOut.next).toBe("a");
    expect(goingLoading.next).toBeNull();
    expect([FADE_OUT_MS, FADE_IN_MS]).toEqual([350, 450]);
  });

  it("S103-AC1: a second press changes nothing in any phase", () => {
    for (const s of [goingOut, goingLoading, goingIn, backOut, backLoading, backIn]) {
      for (const a of [enter("a"), enter("b"), leave()]) expect(placeMove(s, a), `${s.phase} ${a.type}`).toBe(s);
    }
    expect(placeMove(onLand, enter("a"))).toBe(onLand);
    expect(placeMove(onLand, enter("b"))).toBe(onLand);
    expect(placeMove(IN_THE_YARD, leave())).toBe(IN_THE_YARD);
    expect(placeMove(IN_THE_YARD, leave(true))).toBe(IN_THE_YARD);
  });

  it("S103-AC1: a land with no id is not a place", () => {
    expect(placeMove(IN_THE_YARD, enter(""))).toBe(IN_THE_YARD);
    expect(placeMove(IN_THE_YARD, enter("", true))).toBe(IN_THE_YARD);
  });

  it("S103-AC1: skip ends the whole fade, out and in", () => {
    const skip: MoveAction = { type: "skip" };
    for (const [out, there] of [[goingOut, onLand], [backOut, home]] as const) {
      const dark = placeMove(out, skip);
      expect(dark).toMatchObject({ phase: "loading", land: there.land, skipped: true });
      expect(drawn(dark)).toEqual(there);
    }
    expect(placeMove(goingIn, skip)).toEqual(onLand);
    expect(placeMove(backIn, skip)).toEqual(home);
    for (const s of [IN_THE_YARD, onLand, home]) expect(placeMove(s, skip)).toBe(s);
    // The next move fades again.
    const second = placeMove(drawn(placeMove(goingOut, skip)), leave());
    expect(drawn(done(second)).phase).toBe("fadingIn");
  });

  it("S103-AC1: skip while loading is kept, and never shows a scene that is not drawn", () => {
    for (const [s, there] of [[goingLoading, onLand], [backLoading, home]] as const) {
      const once = placeMove(s, { type: "skip" });
      expect(once.phase).toBe("loading");
      expect(placeMove(once, { type: "skip" })).toBe(once);
      expect(drawn(once)).toEqual(there);
    }
  });

  it("S103-AC1: ready before the dark, or twice, changes nothing", () => {
    for (const s of [IN_THE_YARD, goingOut, goingIn, onLand, backOut]) expect(drawn(s)).toBe(s);
    // An early ready is not remembered: the new scene must still report.
    expect(done(drawn(goingOut)).phase).toBe("loading");
    expect(drawn(drawn(goingLoading))).toEqual(goingIn);
  });

  it("S103-AC1: ready late, after the move failed or the land was left, changes nothing", () => {
    const late: MoveAction = { type: "ready", move: goingLoading.move };
    const failed = placeMove(goingLoading, { type: "fail" });
    expect(failed.phase).toBe("loading");
    expect(placeMove(failed, late)).toBe(failed);
    expect(placeMove(backLoading, late)).toBe(backLoading);
    expect(placeMove(onLand, late)).toBe(onLand);
    // The same land again: the first visit's ready is still stale.
    const again = done(placeMove(home, enter("a")));
    expect(placeMove(again, late)).toBe(again);
    const other = done(placeMove(home, enter("b")));
    expect(placeMove(other, late)).toBe(other);
  });

  it("S103-AC1: a timer from an earlier fade changes nothing", () => {
    const first: MoveAction = { type: "fadeDone", move: goingOut.move, phase: "fadingOut" };
    const second: MoveAction = { type: "fadeDone", move: goingIn.move, phase: "fadingIn" };
    for (const s of [IN_THE_YARD, goingLoading, goingIn, onLand, backOut, backLoading, backIn, home]) {
      expect(placeMove(s, first), `${s.phase}`).toBe(s);
    }
    for (const s of [goingOut, goingLoading, onLand, backOut, backLoading, backIn, home]) {
      expect(placeMove(s, second), `${s.phase}`).toBe(s);
    }
  });

  it("S103-AC1: instant under reduced or unknown motion", () => {
    expect([instantFor(true), instantFor(undefined), instantFor(false)]).toEqual([true, true, false]);
    const cut = placeMove(IN_THE_YARD, enter("a", true));
    expect(cut).toMatchObject({ land: "a", phase: "idle", next: null, failed: false });
    expect(placeMove(cut, leave(true))).toMatchObject({ land: null, phase: "idle", next: null });
    for (const reduced of [true, undefined]) {
      expect([fadeTime("fadingOut", reduced), fadeTime("fadingIn", reduced)]).toEqual([0, 0]);
    }
    expect([fadeTime("fadingOut", false), fadeTime("fadingIn", false)]).toEqual([350, 450]);
  });

  it("S103-AC1: only a fade has a timer", () => {
    for (const phase of ["idle", "loading"] as MovePhase[]) expect(fadeTime(phase, false)).toBeNull();
  });

  it("S103-AC1: the hero holds still in every phase but idle", () => {
    expect([IN_THE_YARD, goingOut, goingLoading, goingIn, onLand].map(isMoving)).toEqual([false, true, true, true, false]);
  });
});

describe("coming back", () => {
  it("S103-AC2: leave fades the same way back to the yard", () => {
    expect([backOut, backLoading, backIn, home].map((s) => [s.phase, s.land])).toEqual([
      ["fadingOut", "a"],
      ["loading", null],
      ["fadingIn", null],
      ["idle", null],
    ]);
    expect(home.failed).toBe(false);
  });

  it("S103-AC2: leave while the land is still loading is ignored", () => {
    expect(placeMove(goingLoading, leave())).toBe(goingLoading);
  });

  it("S103-AC2: a cut goes through in the middle of a move, so the Plain view cannot stick", () => {
    expect(placeMove(goingLoading, leave(true))).toMatchObject({ land: null, phase: "idle" });
    expect(placeMove(backLoading, enter("b", true))).toMatchObject({ land: "b", phase: "idle" });
  });

  it("S103-AC2: an instant leave ends every move in the yard, also one already on its way home", () => {
    const failed = placeMove(onLand, { type: "gone" });
    for (const s of [goingOut, goingLoading, goingIn, onLand, backOut, backLoading, backIn, failed]) {
      const cut = placeMove(s, leave(true));
      expect(cut, s.phase).toMatchObject({ land: null, next: null, phase: "idle", failed: s.failed });
      // The move it ended can no longer change anything.
      expect(placeMove(cut, { type: "fadeDone", move: s.move, phase: "fadingOut" })).toBe(cut);
      expect(placeMove(cut, { type: "ready", move: s.move })).toBe(cut);
    }
  });
});

describe("a land that cannot be shown", () => {
  const types = ["fail", "gone"] as const;

  it("S103-AC9: fail and gone lead home with the line, from every phase on the way in or on the land", () => {
    for (const type of types) {
      // Still in the yard: it is already drawn, so it fades straight back in.
      expect(placeMove(goingOut, { type })).toMatchObject({ land: null, next: null, phase: "fadingIn", failed: true });
      // On the land: the yard must draw again first.
      for (const s of [goingLoading, goingIn, onLand]) {
        expect(placeMove(s, { type }), `${type} ${s.phase}`).toMatchObject({ land: null, next: null, phase: "loading", failed: true });
      }
    }
  });

  it("S103-AC9: fail and gone while already leaving still say the line", () => {
    for (const type of types) {
      expect(placeMove(backOut, { type })).toMatchObject({ land: null, phase: "loading", failed: true });
      // The yard is all that is left: a late report has no land to fail.
      for (const s of [backLoading, backIn, home, IN_THE_YARD]) expect(placeMove(s, { type }), `${type} ${s.phase}`).toBe(s);
    }
  });

  it("S103-AC9: under reduced or unknown motion it is a cut", () => {
    for (const type of types) {
      for (const s of [goingOut, goingLoading, goingIn, onLand, backOut]) {
        expect(placeMove(s, { type, instant: true })).toMatchObject({ land: null, next: null, phase: "idle", failed: true });
      }
    }
  });

  it("S103-AC9: the yard shows only once it is drawn, and a second report changes nothing", () => {
    const failed = placeMove(onLand, { type: "gone" });
    expect(placeMove(failed, { type: "fail" })).toBe(failed);
    expect(placeMove(failed, { type: "skip" }).phase).toBe("loading");
    const there = done(drawn(failed));
    expect(there).toMatchObject({ land: null, phase: "idle", failed: true });
  });

  it("S103-AC9: the line stays until the next move, and old timers change nothing", () => {
    const cancelled = placeMove(goingOut, { type: "fail" });
    expect(placeMove(cancelled, { type: "fadeDone", move: goingOut.move, phase: "fadingOut" })).toBe(cancelled);
    expect(done(cancelled).failed).toBe(true);
    expect(placeMove(done(cancelled), enter("a")).failed).toBe(false);
    expect(placeMove(done(cancelled), enter("a", true)).failed).toBe(false);
  });

  it("S103-AC10: the Plain view opened in the middle of a move ends it where it was going", () => {
    const settle = (m: typeof onLand) => placeMove(m, { type: "settle" });
    for (const s of [goingOut, goingLoading, goingIn]) expect(settle(s), s.phase).toMatchObject({ land: onLand.land, next: null, phase: "idle", move: s.move });
    for (const s of [backOut, backLoading, backIn]) expect(settle(s), s.phase).toMatchObject({ land: null, next: null, phase: "idle", move: s.move });
    for (const s of [onLand, home, IN_THE_YARD]) expect(settle(s)).toBe(s);
    const line = placeMove(onLand, { type: "fail" });
    expect(settle(line)).toMatchObject({ land: null, phase: "idle", failed: true });
  });
});
