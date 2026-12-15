import { describe, expect, it } from "vitest";
import { RUN_SPEED } from "../engine/move/mover";
import { CLIP_SPEED, heroClip, heroPace, PACE_MAX, PACE_MIN, RUN_FROM, RUN_UNTIL, STILL_BELOW } from "./heroClip";

describe("heroClip", () => {
  it("S303-AC2: rests when still, walks when slow, runs at full speed", () => {
    expect(heroClip(0, false)).toEqual({ clip: "Idle", play: true, loop: true });
    expect(heroClip(1, false)).toEqual({ clip: "Walking_A", play: true, loop: false });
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

  it("S304-AC3: pace is the ground speed over the clip's own speed", () => {
    expect(heroPace("Running_A", 4)).toBeCloseTo(4 / 2.45, 9);
    expect(heroPace("Running_A", CLIP_SPEED.Running_A)).toBe(1);
    expect(heroPace("Walking_A", 1)).toBeCloseTo(1 / 0.54, 9);
    expect(heroPace("Idle", 0)).toBe(1);
  });
  it("S304-AC3: pace stays in 0.5 to 2.5", () => {
    expect(heroPace("Walking_A", 0.2)).toBe(PACE_MIN);
    expect(heroPace("Walking_A", 1.39)).toBe(PACE_MAX);
    expect(heroPace("Running_A", 100)).toBe(PACE_MAX);
    expect(heroPace("Running_A", NaN)).toBe(PACE_MIN);
    expect(heroPace("Running_A", -2)).toBe(PACE_MIN);
    expect(PACE_MIN).toBe(0.5);
    expect(PACE_MAX).toBe(2.5);
  });
  it("S304-AC3: walk and run hand over at 1.4 m/s; a run holds to 1.2 m/s so a wobbling thumb does not flicker", () => {
    expect(RUN_FROM).toBe(1.4);
    expect(heroClip(1.39, false, "Walking_A").clip).toBe("Walking_A");
    expect(heroClip(1.4, false, "Walking_A").clip).toBe("Running_A");
    expect(heroClip(1.3, false, "Running_A").clip).toBe("Running_A");
    expect(heroClip(RUN_UNTIL - 1e-6, false, "Running_A").clip).toBe("Walking_A");
    expect(heroClip(1.3, false, null).clip).toBe("Walking_A");
  });
  it("S304-AC3: at every walking and running speed, the pace is inside 0.5 to 2.5, and running never needs the cap", () => {
    for (let v = STILL_BELOW; v <= 4; v += 0.05) {
      const c = heroClip(v, false, null).clip;
      const pace = heroPace(c, v);
      expect(pace).toBeGreaterThanOrEqual(PACE_MIN);
      expect(pace).toBeLessThanOrEqual(PACE_MAX);
      // the run covers 1.4 to 4 m/s at 0.57 to 1.63 times: its feet always match the ground
      if (c === "Running_A") expect(pace).toBeCloseTo(v / CLIP_SPEED.Running_A, 9);
    }
  });
});

describe("S306 run pace", () => {
  it("S306-AC3: the run clip's pace at 6 m/s stays under the 2.5 hold", () => {
    expect(RUN_SPEED / CLIP_SPEED.Running_A).toBeLessThan(PACE_MAX);
    expect(heroClip(RUN_SPEED, false).clip).toBe("Running_A");
    expect(heroPace("Running_A", RUN_SPEED)).toBeCloseTo(RUN_SPEED / CLIP_SPEED.Running_A, 9);
    expect(heroPace("Running_A", RUN_SPEED)).toBeLessThan(PACE_MAX);
    // Any run speed up to 6 m/s: the pace follows the ground and never reaches the hold.
    for (const v of [RUN_FROM, 2, 3, 4, 5, RUN_SPEED]) {
      expect(heroPace("Running_A", v)).toBeCloseTo(v / CLIP_SPEED.Running_A, 9);
      expect(heroPace("Running_A", v)).toBeLessThan(PACE_MAX);
    }
  });
});
