// S103: going in and coming back, the rules (AC1, AC2, AC4, AC6, AC12, AC14).
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { Why } from "../../api/whys";
import { newView } from "../../engine/camera/view";
import { advanceMover, newMover } from "../../engine/move/mover";
import { TowerCard } from "../../hud/TowerCard";
import { LAND_PLANTS, LAND_STALL, STALL_TOWER } from "../../places/holding-land/dressing";
import { landPlan, landSpots } from "../../places/holding-land/plan";
import { HORIZON } from "../../places/practice-yard/dressing";
import { PLINTH } from "../towerShape";
import { yardWords } from "../../places/practice-yard/words";
import { yardBoxes } from "../colliders";
import { knockCard, knockTarget } from "../knockLogic";
import { towerLayout } from "../towerLayout";
import type { TowerFacts } from "../towerLooks";
import { UNREAD } from "../whysLogic";
import { arrive, cardButtons, isDark, keepMarks, keepTower, landFacts, landWalk, leftSpot, lostLand, onHisStep, putBack, type LandTower } from "./goLogic";
import { nearestSpot } from "./landLogic";
import { IN_THE_YARD, placeMove } from "./placeMove";

const fact = (value: string | null) => ({ value, reason: "why" });
const tower = (wall: string | null, size: string | null): TowerFacts => ({ id: "t", name: "Testco", wall: fact(wall), size: fact(size) });
const at = (wall: string | null, size: string | null, mood: unknown = "glum"): LandTower => ({ ...tower(wall, size), mood: { value: mood } });
const nothing = () => {};
const buttons = (open: boolean, onLand: boolean, other = false) =>
  cardButtons({ open, onLand, goIn: nothing, goOut: nothing, other: other ? { label: yardWords.fourDays.open, onClick: nothing } : null });

describe("S103 going in and coming back", () => {
  it("S103-AC1: Go in lands on the spawn, facing the keep, with the land's start view", () => {
    const m = newMover(3, -4);
    m.heading = 1;
    m.vx = 2;
    const v = newView();
    v.yaw = 2;
    arrive(m, v, 1440 / 900);
    expect({ x: m.x, z: m.z, vx: m.vx }).toEqual({ x: landPlan.spawn.x, z: landPlan.spawn.z, vx: 0 });
    // The mover's way is (sin, cos): north is -z, toward the keep.
    expect(Math.cos(m.heading)).toBeCloseTo(-1);
    expect(m.fromHeading).toBe(m.heading);
    expect(landPlan.keep.z).toBeLessThan(m.z);
    expect(v).toEqual({ yaw: 0, pitch: landPlan.startPitch, distance: 7 });
    arrive(m, v, 390 / 844);
    expect(v.distance).toBe(11);
  });

  it("S103-AC2: leave restores spot, heading and view", () => {
    const m = newMover(1.5, -6.25);
    m.heading = m.fromHeading = 0.7;
    const v = newView();
    v.yaw = -1.1;
    v.pitch = 0.9;
    v.distance = 4;
    const left = leftSpot(m, v);
    arrive(m, v, 1);
    advanceMover(m, 1, 1, 1 / 60, []);
    v.yaw = 3;
    putBack(left, m, v);
    expect({ x: m.x, z: m.z, heading: m.heading, from: m.fromHeading, y: m.y }).toEqual({ x: 1.5, z: -6.25, heading: 0.7, from: 0.7, y: 0 });
    expect(v).toEqual({ yaw: -1.1, pitch: 0.9, distance: 4 });
  });

  it("S103-AC2: the gate's plate shows next to the gate and not at arrival", () => {
    const spots = landSpots(2.4);
    expect(nearestSpot(landPlan.spawn, spots)).toBeNull();
    expect(nearestSpot({ x: 0, z: 14 }, spots)).toBe("gate");
  });

  it("S103-AC14: the yard's look: the same wall, size and unknown marks, 1.5 times the side", () => {
    for (const [wall, size] of [["granite", "great"], ["unsurveyed", "tiny"], [null, null], ["nonsense", "nonsense"]] as const) {
      const yard = towerLayout([tower(wall, size)]).placed[0]!;
      const keep = keepTower(tower(wall, size));
      expect(keep).toEqual({ ...yard, x: landPlan.keep.x, z: landPlan.keep.z, side: yard.side * 1.5 });
    }
    expect(keepTower(tower(null, null)).fog).toBe(true);
  });

  it("S103-AC14: the door opens the same card, with no cart line", () => {
    const keep = keepTower(tower("brick", "small"));
    // Just south of the keep's face.
    expect(knockTarget({ x: 0, z: keep.z + keep.side / 2 + 1.9 }, [keep])?.id).toBe("t");
    expect(knockTarget(landPlan.spawn, [keep])).toBeNull();
    // The company Mr Market stands by today: his line is on its yard card and not on its land's.
    const his = tower("brick", "small");
    expect(knockCard(his, onHisStep(false, "t", "t")).cart).not.toBeNull();
    expect(knockCard(his, onHisStep(true, "t", "t")).cart).toBeNull();
    expect(onHisStep(false, "other", "t")).toBe(false);
    expect(onHisStep(false, null, "t")).toBe(false);
  });

  it("S103-AC14: the keep wears its own why mark: a flag when a why is pinned, a bare pole when not, none while unread", () => {
    const keep = keepTower(tower("brick", "small"));
    const why = { company: "t" } as Why;
    const on = { x: 0, z: 0, y: keep.height, id: "t" };
    expect(keepMarks(keep, { kind: "ready", whys: new Map([["t", why]]) })).toMatchObject([{ ...on, kind: "flag" }]);
    expect(keepMarks(keep, { kind: "ready", whys: new Map([["other", why]]) })).toMatchObject([{ ...on, kind: "bare" }]);
    expect(keepMarks(keep, UNREAD)).toEqual([]);
    // S108-AC2: the seal of a why that is due hangs on the keep's face, at the group's own origin, so the scale fits it.
    const due = { ...why, due: "six" } as Why;
    expect(keepMarks(keep, { kind: "ready", whys: new Map([["t", due]]) })).toMatchObject([{ seal: true, front: PLINTH.side / 2 }]);
  });

  it("S103-AC14: he walks round everything solid that is drawn: keep, stone and its plank, cart, posts, dressing", () => {
    const facts = landFacts(at("granite", "small"), false);
    const walk = landWalk(facts);
    const solids = facts.pieces.filter((p) => p.solid);
    expect(solids.length).toBeGreaterThan(5);
    expect(walk).toHaveLength(5 + 1 + 1 + solids.length);
    expect(walk).toContainEqual({ x: landPlan.stone.x + 0.85, z: landPlan.stone.z, w: 0.5, d: 0.5 }); // the plank
    for (const p of solids) expect(walk).toContainEqual({ x: p.x, z: p.z, ...p.solid });
    // Walking north from the spawn he stops at the keep's face; walking south, at the open gate's edge.
    const boxes = yardBoxes({ size: landPlan.size, wall: landPlan.wall, colliders: walk });
    const m = newMover(landPlan.spawn.x, landPlan.spawn.z);
    for (let i = 0; i < 600; i++) advanceMover(m, 0, -1, 1 / 60, boxes);
    expect(m.z).toBeCloseTo(landPlan.keep.z + facts.keep.side / 2 + 0.35);
    for (let i = 0; i < 900; i++) advanceMover(m, 0, 1, 1 / 60, boxes);
    expect(m.z).toBeGreaterThan(15);
    expect(m.z).toBeLessThan(16);
    // From the path, west to the stone: the plank stops him 0.35 m short of its end.
    const w = newMover(0, landPlan.stone.z);
    for (let i = 0; i < 600; i++) advanceMover(w, -1, 0, 1 / 60, boxes);
    expect(w.x).toBeCloseTo(landPlan.stone.x + landPlan.stone.w / 2 + 0.5 + 0.35);
  });

  it("S103-AC14: from the path he stops short of Mr Market where he stands, and of the handle alone where he does not", () => {
    const stop = (mood: string, z: number) => {
      const boxes = yardBoxes({ size: landPlan.size, wall: landPlan.wall, colliders: landWalk(landFacts(at("brick", "small", mood), false)) });
      const m = newMover(0, z);
      for (let i = 0; i < 600; i++) advanceMover(m, 1, 0, 1 / 60, boxes);
      return m.x + 0.35;
    };
    const { x, z, w } = landPlan.cart;
    for (const mood of ["gloomy", "glum", "cheery", "masked"]) expect(stop(mood, z + 0.35), mood).toBeLessThan(x - 1.1 - 0.28); // his body's west side
    for (const mood of ["giddy", "asleep"]) expect(stop(mood, z + 0.7), mood).toBeCloseTo(x - w / 2); // on the cart, or behind his shutters
    for (const mood of ["cheery", "asleep"]) expect(stop(mood, z), mood).toBeCloseTo(x - 1.65); // the handle
  });

  it("S103-AC4: an unknown wall and a fund have no plank to walk into", () => {
    for (const wall of [null, "unsurveyed", "nonsense", "not_applicable"]) {
      const facts = landFacts(at(wall, "small"), false);
      expect(landWalk(facts), String(wall)).toHaveLength(5 + 1 + facts.pieces.filter((p) => p.solid).length);
    }
  });

  it("S103-AC6: the pose is the company's mood; one this app does not know is masked, never a mood", () => {
    for (const mood of ["gloomy", "glum", "cheery", "giddy", "masked", "asleep"]) expect(landFacts(at("brick", "small", mood), true).look).toBe(mood);
    for (const mood of [null, "", "thrilled", 3]) expect(landFacts(at("brick", "small", mood), true).look, String(mood)).toBe("masked");
  });

  it("S103-AC14: the yard's horizon and the land's plants for every company; the stall only on Pip's practice land", () => {
    const plain = landFacts(at("brick", "small"), true).pieces;
    expect(plain).toEqual([...HORIZON, ...LAND_PLANTS]);
    const pip = { ...at("brick", "small"), id: STALL_TOWER };
    expect(landFacts(pip, true).pieces).toEqual([...HORIZON, ...LAND_PLANTS, ...LAND_STALL]);
    expect(landFacts(pip, false).pieces).toEqual(plain);
    // The horizon stands outside this smaller wall too.
    for (const p of HORIZON) expect(Math.max(Math.abs(p.x), Math.abs(p.z)), p.node).toBeGreaterThan(landPlan.size / 2 + landPlan.wall.thickness);
  });

  it("S103-AC1: the yard card says Go in, a land's says Go out, and Pip has both buttons in both places", () => {
    expect(buttons(true, false).map((b) => b.label)).toEqual(["Go in"]);
    expect(buttons(true, true).map((b) => b.label)).toEqual(["Go out"]);
    expect(buttons(true, false, true).map((b) => b.label)).toEqual(["Go in", yardWords.fourDays.open]);
    expect(buttons(true, true, true).map((b) => b.label)).toEqual(["Go out", yardWords.fourDays.open]);
    const card = knockCard({ ...tower("granite", "tiny"), name: "Pip's Lemonade" }, false);
    const html = renderToStaticMarkup(createElement(TowerCard, { card, onClose: nothing, extra: buttons(true, false, true) }));
    expect(html).toContain("Go in");
    expect(html).toContain(yardWords.fourDays.open);
  });

  it("S103-AC12: closed shows no button: no Go in while lands are closed, and the other button stays", () => {
    expect(buttons(false, false)).toEqual([]);
    expect(buttons(false, false, true).map((b) => b.label)).toEqual([yardWords.fourDays.open]);
    const card = knockCard(tower("granite", "tiny"), false);
    const html = renderToStaticMarkup(createElement(TowerCard, { card, onClose: nothing, extra: buttons(false, false) }));
    expect(html).not.toContain("Go in");
  });

  it("S103-AC1: the old scene's last frame is not the new scene's: ready counts only from the place being loaded", () => {
    const entered = placeMove(IN_THE_YARD, { type: "enter", land: "t" });
    const dark = placeMove(entered, { type: "fadeDone", move: 1, phase: "fadingOut" });
    expect(placeMove(dark, { type: "ready", move: 1, land: null })).toBe(dark);
    expect(placeMove(dark, { type: "ready", move: 1, land: "t" }).phase).toBe("fadingIn");
  });

  it("S103-AC1: a cut stays covered until the new scene has drawn, and a fade is covered while loading", () => {
    const at = (phase: "idle" | "loading" | "fadingIn" | "fadingOut", move: number, land: string | null) => ({ phase, move, land });
    const nothingYet = { move: 0, land: null };
    expect(isDark(at("idle", 0, null), nothingYet)).toBe(false); // the first load is the start's own
    expect(isDark(at("idle", 1, "t"), nothingYet)).toBe(true); // the cut's first commit
    expect(isDark(at("idle", 1, "t"), { move: 1, land: null })).toBe(true); // the old scene's last frame does not count
    expect(isDark(at("idle", 1, "t"), { move: 1, land: "t" })).toBe(false);
    expect(isDark(at("loading", 1, "t"), { move: 1, land: "t" })).toBe(true);
    expect(isDark(at("fadingOut", 1, null), nothingYet)).toBe(false);
    expect(isDark(at("fadingIn", 1, "t"), { move: 1, land: "t" })).toBe(false);
  });

  it("S103-AC9: a land is lost when the answer fails or has no such company, and never while it is awaited", () => {
    const here = { land: "t", next: null };
    const goingThere = { land: null, next: "t" };
    const others = [{ ...tower("brick", "small"), id: "other" }];
    for (const s of [here, goingThere]) {
      expect(lostLand(s, true, null)).toBe(true);
      expect(lostLand(s, false, others)).toBe(true);
      expect(lostLand(s, false, [])).toBe(true);
      expect(lostLand(s, false, null)).toBe(false);
      expect(lostLand(s, false, [tower("brick", "small")])).toBe(false);
    }
    for (const failed of [true, false]) expect(lostLand({ land: null, next: null }, failed, others)).toBe(false);
  });
});
