// S112-AC5, AC9, AC10: the rings and the raven as data. Metres; "out" is the larger of the two distances from the
// tower's centre along x and z, as the rings are square.
import { describe, expect, it } from "vitest";
import type { MarksLoad, TowerMark } from "../api/marks";
import { colours } from "../engine/look/gameTokens";
import { markCounts, markFaces, ringKind, towerMarks, triangles, type Face, type Mark } from "./markParts";
import { PITCH_X, PITCH_Z, towerLayout } from "./towerLayout";
import { CLOUD, PUFF_FLAT, SCAFFOLD } from "./towerShape";
import { POLE, SEAL } from "./whyMarks";

const fact = (value: string | null) => ({ value, reason: "made up" });
const towers = (wall: string, size: string | null, n = 1) => towerLayout(Array.from({ length: n }, (_, i) => ({ id: `t${i}`, name: `T${i}`, size: fact(size), wall: fact(wall) }))).placed;
const returns = (tier: TowerMark["returns"]["tier"]): TowerMark["returns"] =>
  tier === "unknown" || tier === "not_applicable"
    ? { tier, good_years: null, years: null, hurdle: null, reason: tier === "unknown" ? "no_report" : "bank", year_end: null }
    : { tier, good_years: 3, years: 5, hurdle: "0.10", reason: null, year_end: "2025-12-31" };
const ready = (ids: string[], tier: TowerMark["returns"]["tier"], fresh = false): MarksLoad => ({
  kind: "ready",
  marks: { rules_version: "returns_record_v1", as_of: "2026-12-01", towers: ids.map((id) => ({ id, report: { published_on: "2026-11-20", new: fresh }, returns: returns(tier) })) },
});
const one = (tier: TowerMark["returns"]["tier"], fresh = false, wall = "granite", size: string | null = "medium") => towerMarks(towers(wall, size), ready(["t0"], tier, fresh))[0]!;

const out = (m: Mark, p: readonly number[]) => Math.max(Math.abs(p[0]! - m.x), Math.abs(p[2]! - m.z));
const span = (m: Mark, faces: readonly Face[]) => {
  const all = faces.flatMap((f) => f.points);
  return { inner: Math.min(...all.map((p) => out(m, p))), outer: Math.max(...all.map((p) => out(m, p))), top: Math.max(...all.map((p) => p[1])), low: Math.min(...all.map((p) => p[1])) };
};
const faceUp = (f: Face) => {
  const [a, b, c] = f.points;
  return (b![2] - a![2]) * (c![0] - a![0]) - (b![0] - a![0]) * (c![2] - a![2]) > 0;
};
const KINDS = ["strong", "mixed", "thin", "unknown", "not_applicable"] as const;

describe("the rings", () => {
  it("S112-AC5: each tier has its own shape", () => {
    expect(KINDS.map((t) => one(t).ring)).toEqual(["wide", "narrow", "ditch", "posts", "none"]);
  });
  it("S112-AC5, S112-AC9: a tower the answer does not name has posts, never a ring", () => {
    expect(ringKind(undefined)).toBe("posts");
    expect(towerMarks(towers("granite", "medium"), ready(["other"], "strong", true))[0]).toMatchObject({ ring: "posts", raven: null });
  });
  it("S112-AC9: pending or failed marks: every tower has the four posts and no raven", () => {
    for (const load of [{ kind: "pending" }, { kind: "failed" }] as const) {
      const marks = towerMarks(towers("granite", "medium", 32), load);
      expect(markCounts(marks)).toEqual({ ravens: 0, wide: 0, narrow: 0, ditch: 0, posts: 32 });
    }
  });
  it("S112-AC5: they differ without colour: width, depth of rim, or four posts", () => {
    const [wide, narrow, ditch, posts] = (["strong", "mixed", "thin", "unknown"] as const).map((t) => {
      const m = one(t);
      return { faces: markFaces(m), ...span(m, markFaces(m)) };
    });
    expect([wide!.inner, wide!.outer]).toEqual([0.93, 1.36].map((n) => expect.closeTo(n, 6)));
    expect([narrow!.inner, narrow!.outer]).toEqual([1.15, 1.27].map((n) => expect.closeTo(n, 6)));
    for (const flat of [wide!, narrow!]) expect(flat.top, "water lies flat").toBeLessThan(0.03);
    expect([ditch!.inner, ditch!.outer]).toEqual([0.95, 1.32].map((n) => expect.closeTo(n, 6)));
    expect(ditch!.top, "a raised rim").toBeGreaterThan(0.06);
    // Four posts, each its own tower's: taller than the ditch's rim by far, and well inside its own half of the pitch.
    expect(posts!.faces).toHaveLength(22);
    const flat = posts!.faces.filter((f) => f.points.every((p) => p[1] < 0.03));
    expect(flat, "a low broken line before and behind, joining each pair of posts to this tower").toHaveLength(2);
    for (const f of flat) {
      expect(faceUp(f)).toBe(true);
      expect(Math.max(...f.points.map((p) => p[0])) - Math.min(...f.points.map((p) => p[0])), "broken: short of the posts").toBeLessThan(1.2);
    }
    expect(posts!.top).toBeGreaterThanOrEqual(0.7);
    expect(posts!.outer).toBeLessThanOrEqual(1.2);
    expect(PITCH_X - 2 * posts!.outer, "the next tower's posts stand further off than this one's own plinth").toBeGreaterThan(posts!.inner - 0.8);
    expect(markFaces(one("not_applicable"))).toEqual([]);
  });
  it("S112-AC5: wide water has a pale bank and at least twice the narrow one's water; narrow has no bank", () => {
    const wet = (m: Mark) => span(m, markFaces(m).filter((f) => f.colour === "water"));
    const width = (s: { inner: number; outer: number }) => s.outer - s.inner;
    expect(width(wet(one("strong")))).toBeGreaterThanOrEqual(2 * width(wet(one("mixed"))));
    const bank = markFaces(one("strong")).filter((f) => f.colour === "waterBank");
    expect(bank).toHaveLength(4);
    expect(span(one("strong"), bank).inner).toBeCloseTo(wet(one("strong")).outer, 6);
    expect(markFaces(one("mixed")).some((f) => f.colour === "waterBank")).toBe(false);
    expect(colours.waterBank).toMatch(/^#/);
  });
  it("S112-AC5: a ditch holds no water colour, and a ring lies just over the ground, facing up", () => {
    const used = (t: (typeof KINDS)[number]) => new Set(markFaces(one(t)).map((f) => f.colour));
    expect(used("thin").has("water") || used("thin").has("waterDeep")).toBe(false);
    for (const t of ["strong", "mixed"] as const) {
      const faces = markFaces(one(t));
      for (const f of faces) expect(faceUp(f)).toBe(true);
      expect(span(one(t), faces).low).toBeGreaterThan(0.005); // no fight with the ground at y = 0
    }
    for (const f of markFaces(one("thin"))) expect(faceUp(f), "a rim seen from above").toBe(true);
    for (const token of ["water", "waterDeep", "ditchBed", "ditchBank", "markPost", "ravenBlack", "ravenBeak"] as const) expect(colours[token]).toMatch(/^#/);
  });
  it("S112-AC5: no ring touches the next tower's, and none starts inside its own tower", () => {
    for (const t of KINDS) {
      for (const [wall, size] of [["granite", "great"], ["unsurveyed", null]] as const) {
        const m = one(t, false, wall, size);
        const faces = markFaces(m);
        if (faces.length === 0) continue;
        expect(span(m, faces).outer * 2).toBeLessThan(Math.min(PITCH_X, PITCH_Z));
        expect(span(m, faces).inner).toBeGreaterThan(towers(wall, size)[0]!.side / 2);
      }
    }
  });
});

describe("the raven", () => {
  const raven = (wall: string, size: string | null) => {
    const m = one("not_applicable", true, wall, size);
    return { m, faces: markFaces(m), t: towers(wall, size)[0]! };
  };
  const points = (faces: readonly Face[]) => faces.flatMap((f) => f.points);
  const WALLS = ["granite", "timber", "rotted", "not_applicable", "unsurveyed"];
  const SIZES = ["great", "medium", "small", "tiny", null];

  it("S112-AC5: every face of the bird looks outward, so none is see-through from where it is seen", () => {
    const faces = raven("granite", "medium").faces.slice(4, 19); // body, head and beak; the rest are seen from both sides
    for (let i = 0; i < faces.length; i += 5) {
      const six = points(faces.slice(i, i + 5));
      const mid = [0, 1, 2].map((k) => six.reduce((n, p) => n + p[k]!, 0) / six.length);
      for (const f of faces.slice(i, i + 5)) {
        const [a, b, c] = f.points;
        const u = [0, 1, 2].map((k) => b![k]! - a![k]!);
        const v = [0, 1, 2].map((k) => c![k]! - a![k]!);
        const n = [u[1]! * v[2]! - u[2]! * v[1]!, u[2]! * v[0]! - u[0]! * v[2]!, u[0]! * v[1]! - u[1]! * v[0]!];
        expect([0, 1, 2].reduce((sum, k) => sum + n[k]! * (a![k]! - mid[k]!), 0)).toBeGreaterThan(0);
      }
    }
  });
  it("S112-AC5: one raven on a fresh report, none on an old one, the same whatever the record says", () => {
    expect(one("strong", false).raven).toBeNull();
    expect(markFaces(one("not_applicable", true))).toHaveLength(27); // three boxes without bottoms and six flat pieces, both sides
    const bird = (t: (typeof KINDS)[number]) => markFaces(one(t, true)).filter((f) => f.colour === "ravenBlack" || f.colour === "ravenBeak");
    for (const t of KINDS) expect(bird(t)).toEqual(bird("strong"));
  });
  it("S112-AC5: it sits on the south-west corner of the top: on every crown, its feet at the top, inside its own pitch", () => {
    for (const wall of WALLS) {
      for (const size of SIZES) {
        const { m, faces, t } = raven(wall, size);
        const ps = points(faces);
        const s = span(m, faces);
        expect(s.low, `${wall} ${size}`).toBeGreaterThan(t.height - 0.15);
        expect(s.low, `${wall} ${size}`).toBeLessThan(t.height * 1.02 + 0.05); // a scaffold's planks lie on an unread wall
        expect(s.outer).toBeLessThan(PITCH_X / 2);
        expect(Math.max(...ps.map((p) => p[0])), "west of the middle").toBeLessThan(m.x);
        expect(Math.min(...ps.map((p) => p[2])), "south of the middle").toBeGreaterThan(m.z);
      }
    }
  });
  it("S112-AC5: it clears the flag and its pole, the seal, the cloud and the scaffold's pole", () => {
    for (const wall of WALLS) {
      for (const size of SIZES) {
        const { m, faces, t } = raven(wall, size);
        const ps = points(faces);
        const maxX = Math.max(...ps.map((p) => p[0] - m.x));
        const maxZ = Math.max(...ps.map((p) => p[2] - m.z));
        const low = Math.min(...ps.map((p) => p[1]));
        expect(maxX).toBeLessThan(-POLE.side / 2); // the pole stands at the middle, its cloth goes east
        expect(low, "over the seal's tag").toBeGreaterThan(Math.min(t.height, SEAL.height + SEAL.paper.height / 2) - 0.15);
        expect(low, "over the cloud").toBeGreaterThan(t.height + Math.max(...CLOUD.map((p) => p.y + p.r * PUFF_FLAT)));
        expect(maxZ, "inside the scaffold's poles").toBeLessThan(SCAFFOLD.half - SCAFFOLD.pole / 2);
      }
    }
  });
});

describe("the cost", () => {
  it("S112-AC10: 32 towers with a raven and the costliest ring stay well under 4,000 triangles", () => {
    const placed = towers("granite", "medium", 32);
    const ids = placed.map((t) => t.id);
    const costs = (["strong", "mixed", "thin", "unknown", "not_applicable"] as const).map((t) => triangles(towerMarks(placed, ready(ids, t, true))));
    expect(Math.max(...costs)).toBeLessThanOrEqual(3200);
    expect(triangles(towerMarks(placed, { kind: "failed" }))).toBe(32 * 44); // four posts and two dashes
  });
});
