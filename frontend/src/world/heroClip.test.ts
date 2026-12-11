import { describe, expect, it } from "vitest";
import { heroClip, RUN_FROM, STILL_BELOW } from "./heroClip";

describe("heroClip", () => {
  it("S303-AC2: rests when still, walks when slow, runs at full speed", () => {
    expect(heroClip(0, false)).toEqual({ clip: "Idle", play: true, loop: true });
    expect(heroClip(1.5, false)).toEqual({ clip: "Walking_A", play: true, loop: false });
    expect(heroClip(4, false)).toEqual({ clip: "Running_A", play: true, loop: false });
  });
  it("S303-AC2: the edges: just under the still line rests, the run line runs", () => {
    expect(heroClip(STILL_BELOW - 1e-6, false).clip).toBe("Idle");
    expect(heroClip(STILL_BELOW, false).clip).toBe("Walking_A");
    expect(heroClip(RUN_FROM - 1e-6, false).clip).toBe("Walking_A");
    expect(heroClip(RUN_FROM, false).clip).toBe("Running_A");
  });
  it("S303-AC2: under reduced motion the resting hero is a still pose and counts no loop", () => {
    expect(heroClip(0, true)).toEqual({ clip: "Idle", play: false, loop: false });
  });
  it("S303-AC2: under reduced motion, moving still plays its clip, because it follows the player's own input", () => {
    expect(heroClip(4, true)).toEqual({ clip: "Running_A", play: true, loop: false });
    expect(heroClip(1, true)).toEqual({ clip: "Walking_A", play: true, loop: false });
  });
  it("S303-AC2: an unknown preference counts as reduced; a bad speed counts as still", () => {
    expect(heroClip(0, undefined).play).toBe(false);
    expect(heroClip(NaN, false).clip).toBe("Idle");
    expect(heroClip(-3, false).clip).toBe("Idle");
  });
});
