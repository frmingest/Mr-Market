import { describe, expect, it } from "vitest";
import { drawDue, newPace, noteMove, resting, wake, type MoveSample } from "./pace";

const still: MoveSample = { speed: 0, height: 0, stickX: 0, stickZ: 0, yaw: 0, pitch: 0.45, distance: 7 };

/** Draws in the last of `seconds` seconds on a screen of `hz`, with the pose the player holds. */
function drawsPerSecond(hz: number, sample: MoveSample, seconds: number): number {
  const p = newPace(0);
  let n = 0;
  for (let tick = 0; tick < hz * seconds; tick++) {
    const now = (tick * 1000) / hz;
    noteMove(p, sample, now);
    if (drawDue(p, now) && tick >= hz * (seconds - 1)) n++;
  }
  return n;
}

describe("the phone's pace", () => {
  it("S312-AC5: moving draws every tick at 60 and 90 Hz, and 60 times a second at 120 Hz", () => {
    const walking = { ...still, speed: 6 };
    expect(drawsPerSecond(60, walking, 5)).toBe(60);
    expect(drawsPerSecond(90, walking, 5)).toBe(90);
    expect(drawsPerSecond(120, walking, 5)).toBe(60);
    expect(drawsPerSecond(30, walking, 5)).toBe(30);
  });

  it("S312-AC5: resting draws 30 times a second on every screen", () => {
    for (const hz of [30, 60, 90, 120]) expect(drawsPerSecond(hz, still, 5)).toBe(30);
  });

  it("S312-AC5: rest starts 2 s after the last move, and any move ends it at once", () => {
    const p = newPace(0);
    noteMove(p, still, 100);
    noteMove(p, still, 2099);
    expect(resting(p, 2099)).toBe(false);
    expect(resting(p, 2100)).toBe(true);
    const moves: Partial<MoveSample>[] = [{ speed: 6 }, { height: 0.2 }, { stickX: 0.5 }, { stickZ: -1 }, { yaw: 0.01 }, { pitch: 0.5 }, { distance: 8 }];
    for (const move of moves) {
      const q = newPace(0);
      noteMove(q, still, 0);
      noteMove(q, { ...still, ...move }, 9000);
      expect(resting(q, 9000), JSON.stringify(move)).toBe(false);
    }
  });

  it("S312-AC5: a held stick is not a rest, even if the hero gets nowhere", () => {
    const p = newPace(0);
    for (let t = 0; t <= 10_000; t += 16) noteMove(p, { ...still, stickZ: -1 }, t);
    expect(resting(p, 10_000)).toBe(false);
  });

  it("S312-AC5: a touch or a key wakes it before anything has moved", () => {
    const p = newPace(0);
    noteMove(p, still, 0);
    expect(resting(p, 5000)).toBe(true);
    wake(p, 5000);
    expect(resting(p, 5000)).toBe(false);
    expect(resting(p, 7000)).toBe(true);
  });

  it("S312-AC5: waking draws on the next tick", () => {
    const p = newPace(0);
    noteMove(p, still, 0);
    expect(drawDue(p, 5000)).toBe(true);
    expect(drawDue(p, 5016.7)).toBe(false);
    noteMove(p, { ...still, yaw: 1 }, 5016.8);
    expect(drawDue(p, 5016.8)).toBe(true);
  });
});
