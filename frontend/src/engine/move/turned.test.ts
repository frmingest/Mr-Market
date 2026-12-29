// S319-AC9: turned walls and round things. Nothing traps him, nothing lets him through.
import { describe, expect, it } from "vitest";
import { MOVER_RADIUS, RUN_SPEED, STEP_S, advanceMover, newMover, type MoverState } from "./mover";
import { reachFrom } from "./reach";
import { isFree, type Box, type Disc, type Solid, type TurnedBox } from "./solids";

const turned = (x: number, z: number, w: number, d: number, angle: number): TurnedBox => ({ kind: "turned", x, z, w, d, angle });
const disc = (x: number, z: number, r: number): Disc => ({ kind: "disc", x, z, r });
const FRAMES = [1 / 144, 1 / 60, 1 / 30, 0.05, 0.5];

/** A closed ring of `n` wall pieces, 1 m thick, centred on radius 54. */
const ring = (n: number): TurnedBox[] =>
  Array.from({ length: n }, (_, i) => {
    const a = (i * 2 * Math.PI) / n;
    return turned(54 * Math.sin(a), 54 * Math.cos(a), 2 * 54 * Math.sin(Math.PI / n), 1, a);
  });

function walkAlong(m: MoverState, solids: Solid[], lean: number, seconds: number, check: (m: MoverState) => void) {
  let round = 0;
  let last = Math.atan2(m.x, m.z);
  for (let i = 0; i < seconds * 60; i++) {
    const a = Math.atan2(m.x, m.z);
    // Mostly along the ring, pressed a little toward the wall.
    const wx = Math.cos(a) + lean * Math.sin(a);
    const wz = -Math.sin(a) + lean * Math.cos(a);
    advanceMover(m, wx, wz, STEP_S, solids, RUN_SPEED);
    check(m);
    const now = Math.atan2(m.x, m.z);
    round += Math.atan2(Math.sin(now - last), Math.cos(now - last));
    last = now;
  }
  return round;
}

describe("S319 turned walls", () => {
  it("S319-AC9: angle turns as three.js rotation.y does", () => {
    // A long thin wall turned an eighth: its long side runs toward (+x, -z).
    const wall = [turned(0, 0, 10, 0.4, Math.PI / 4)];
    expect(isFree(3, -3, 0.1, wall)).toBe(false);
    expect(isFree(3, 3, 0.1, wall)).toBe(true);
  });

  it("S319-AC9: a turned wall of 0.4 m holds at a run, at any angle, frame time and side", () => {
    for (const angle of [0.1, Math.PI / 4, 1.2, Math.PI / 2, 2.5, -0.7]) {
      const wall = [turned(0, 0, 40, 0.4, angle)];
      const nx = Math.sin(angle);
      const nz = Math.cos(angle);
      for (const side of [1, -1]) {
        for (const dt of FRAMES) {
          const m = newMover(side * nx * 3, side * nz * 3);
          for (let i = 0; i < 300; i++) advanceMover(m, -side * nx, -side * nz, dt, wall, RUN_SPEED);
          const off = side * (m.x * nx + m.z * nz);
          expect(off, `angle ${angle} side ${side} dt ${dt}`).toBeCloseTo(0.2 + MOVER_RADIUS, 6);
        }
      }
    }
  });

  it("S319-AC9: pushing slantwise into a turned wall slides along it", () => {
    const wall = [turned(0, 0, 60, 1, Math.PI / 4)];
    const m = newMover(1.5, 1.5);
    const start = { x: m.x, z: m.z };
    for (let i = 0; i < 60; i++) advanceMover(m, -1, 0, STEP_S, wall, RUN_SPEED);
    // Half of the run goes along the wall (cos 45 of 11 m/s).
    expect(Math.hypot(m.x - start.x, m.z - start.z)).toBeGreaterThan(5);
    expect((m.x + m.z) / Math.SQRT2).toBeGreaterThanOrEqual(0.5 + MOVER_RADIUS - 1e-6);
    expect(Math.hypot(m.vx, m.vz)).toBeCloseTo(RUN_SPEED / Math.SQRT2, 6);
  });

  it("S319-AC9: a turned box of no turn is the square box", () => {
    const square: Box[] = [{ minX: 2, maxX: 2.4, minZ: -5, maxZ: 5 }];
    const a = newMover(0, 0);
    const b = newMover(0, 0);
    for (let i = 0; i < 120; i++) {
      advanceMover(a, 1, 1, STEP_S, square, RUN_SPEED);
      advanceMover(b, 1, 1, STEP_S, [turned(2.2, 0, 0.4, 10, 0)], RUN_SPEED);
      expect(b.x).toBeCloseTo(a.x, 9);
      expect(b.z).toBeCloseTo(a.z, 9);
    }
  });

  it("S319-AC9: the joints of a round wall never trap him, inside or outside", () => {
    for (const n of [29, 32]) {
      for (const [from, lean] of [[52, 0.6], [56, -0.6]]) {
        const walls = ring(n);
        const m = newMover(0, from);
        // 40 s along a wall about 340 m round, at 11 * cos(31 degrees) m/s: more than once round.
        const round = walkAlong(m, walls, lean, 40, (s) => {
          const d = Math.hypot(s.x, s.z);
          if (lean > 0) expect(d).toBeLessThan(54);
          else expect(d).toBeGreaterThan(53.6);
          expect(isFree(s.x, s.z, MOVER_RADIUS - 0.02, walls)).toBe(true);
        });
        expect(Math.abs(round), `n ${n} from ${from}`).toBeGreaterThan(2 * Math.PI);
      }
    }
  });

  it("S319-AC9: head-on into a joint he stands still, then walks away", () => {
    const walls = ring(29);
    const a = Math.PI / 29;
    const m = newMover(50 * Math.sin(a), 50 * Math.cos(a));
    for (let i = 0; i < 200; i++) advanceMover(m, Math.sin(a), Math.cos(a), STEP_S, walls, RUN_SPEED);
    const { x, z } = m;
    for (let i = 0; i < 30; i++) {
      advanceMover(m, Math.sin(a), Math.cos(a), STEP_S, walls, RUN_SPEED);
      expect(Math.hypot(m.x - x, m.z - z)).toBeLessThan(1e-3);
    }
    advanceMover(m, -Math.sin(a), -Math.cos(a), STEP_S, walls, RUN_SPEED);
    expect(Math.hypot(m.x - x, m.z - z)).toBeCloseTo(RUN_SPEED * STEP_S, 6);
  });

  it("S319-AC9: a sharp wedge never lets him through, and he can walk out", () => {
    // Two walls meeting in a narrow V that opens toward +z.
    for (const half of [0.1, 0.25, 0.5]) {
      const arm = (s: number) => turned(s * 5 * Math.sin(half), 5 * Math.cos(half), 0.4, 10, s * half);
      const v = [arm(1), arm(-1)];
      const m = newMover(0, 12);
      for (let i = 0; i < 600; i++) {
        advanceMover(m, 0, -1, STEP_S, v, RUN_SPEED);
        expect(isFree(m.x, m.z, MOVER_RADIUS - 0.05, v), `half ${half} at ${m.z}`).toBe(true);
      }
      expect(m.z).toBeGreaterThan(0);
      const z = m.z;
      for (let i = 0; i < 30; i++) advanceMover(m, 0, 1, STEP_S, v, RUN_SPEED);
      expect(m.z - z).toBeGreaterThan(4);
    }
  });
});

describe("S319 trunks, rocks and towers", () => {
  it("S319-AC9: head-on stops at the trunk without jitter, at any frame time", () => {
    for (const dt of FRAMES) {
      const trunk = [disc(5, 0, 0.3)];
      const m = newMover(0, 0);
      for (let i = 0; i < 300; i++) advanceMover(m, 1, 0, dt, trunk, RUN_SPEED);
      expect(m.x, `dt ${dt}`).toBeCloseTo(5 - 0.3 - MOVER_RADIUS, 9);
      expect(m.z).toBe(0);
    }
  });

  it("S319-AC9: a little off centre he slides round it and goes on", () => {
    for (const r of [0.2, 0.6, 3]) {
      const thing = [disc(5, 0, r)];
      const m = newMover(0, 0.05);
      for (let i = 0; i < 180; i++) {
        advanceMover(m, 1, 0, STEP_S, thing, RUN_SPEED);
        expect(isFree(m.x, m.z, MOVER_RADIUS - 1e-6, thing)).toBe(true);
      }
      expect(m.x, `r ${r}`).toBeGreaterThan(5 + r + 1);
    }
  });

  it("S319-AC9: started inside a disc, at its very centre, he is put outside", () => {
    const m = newMover(2, 2);
    advanceMover(m, 0, 0, STEP_S, [disc(2, 2, 1)]);
    expect(Math.hypot(m.x - 2, m.z - 2)).toBeCloseTo(1 + MOVER_RADIUS, 9);
  });

  it("S319-AC9: a gap too narrow between a trunk and a wall holds him out", () => {
    const solids: Solid[] = [disc(0, 0, 0.3), turned(0.95, 0, 0.4, 6, 0)];
    const m = newMover(0.45, 3);
    for (let i = 0; i < 300; i++) {
      advanceMover(m, 0, -1, STEP_S, solids, RUN_SPEED);
      expect(isFree(m.x, m.z, MOVER_RADIUS - 0.05, solids)).toBe(true);
    }
  });

  it("S319-AC9: a jump over a trunk or turned wall changes only the height", () => {
    for (const solids of [[disc(1, 0, 0.3)], [turned(1, 0, 0.4, 4, 0.3)]] as Solid[][]) {
      const a = newMover(0, 0);
      const b = newMover(0, 0);
      for (let i = 0; i < 45; i++) {
        advanceMover(a, 1, 0, STEP_S, solids, RUN_SPEED, i === 0);
        advanceMover(b, 1, 0, STEP_S, solids, RUN_SPEED);
        expect([a.x, a.z]).toEqual([b.x, b.z]);
      }
      expect(a.y).toBe(0);
    }
  });
});

describe("S319 free spots and ways", () => {
  it("S319-AC9: no solids is free; an unknown spot, size or solid is not", () => {
    expect(isFree(0, 0, 1, [])).toBe(true);
    expect(isFree(Number.NaN, 0, 1, [])).toBe(false);
    expect(isFree(0, 0, Number.NaN, [])).toBe(false);
    expect(isFree(0, 0, 1, [disc(Number.NaN, 0, 1)])).toBe(false);
  });

  it("S319-AC9: touching is free, overlapping is not, for every shape", () => {
    const shapes: Solid[] = [{ minX: 1, maxX: 2, minZ: -1, maxZ: 1 }, turned(1.5, 0, 1, 2, 0), disc(2, 0, 1)];
    for (const s of shapes) {
      expect(isFree(0.5, 0, 0.5, [s])).toBe(true);
      expect(isFree(0.51, 0, 0.5, [s])).toBe(false);
    }
  });

  it("S319-AC9: the way goes through a door and not through a closed ring", () => {
    const closed = reachFrom({ x: 0, z: 0 }, ring(29), 70);
    expect(closed.near(0, 40, 0.5)).toBe(true);
    expect(closed.near(0, 60, 2)).toBe(false);
    const open = reachFrom({ x: 0, z: 0 }, ring(29).slice(1), 70);
    expect(open.near(0, 60, 0.5)).toBe(true);
  });

  it("S319-AC9: a start in a solid or off the ground reaches nothing", () => {
    expect(reachFrom({ x: 0, z: 0 }, [disc(0, 0, 1)], 10).near(3, 0, 1)).toBe(false);
    expect(reachFrom({ x: 30, z: 0 }, [], 10).near(0, 0, 1)).toBe(false);
    expect(reachFrom({ x: 0, z: 0 }, [], 10).near(30, 0, 1)).toBe(false);
  });

  it("S319-AC9: 32 towers, a round wall and 300 trunks within radius 104 take under 2 s", () => {
    const solids: Solid[] = [{ kind: "edge", r: 104 }, ...ring(29).slice(1)];
    for (let i = 0; i < 32; i++) {
      const a = (i * 2 * Math.PI) / 32;
      solids.push({ minX: 42 * Math.sin(a) - 1.6, maxX: 42 * Math.sin(a) + 1.6, minZ: 42 * Math.cos(a) - 1.6, maxZ: 42 * Math.cos(a) + 1.6 });
    }
    for (let i = 0; i < 300; i++) solids.push(disc((60 + (i % 40)) * Math.sin(i), (60 + (i % 40)) * Math.cos(i), 0.4));
    const began = performance.now();
    const way = reachFrom({ x: 0, z: 0 }, solids, 104);
    expect(way.near(0, 90, 2)).toBe(true);
    expect(performance.now() - began).toBeLessThan(2000);
  });
});
