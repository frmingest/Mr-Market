// S112-AC5: he can walk over every mark, and no mark lies under a solid thing. The colliders here are the ones the
// yard really hands the mover: the yard is rendered with its drawn parts left out and the Walker's boxes caught.
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import type { MarksLoad, TowerMark } from "../api/marks";
import { advanceMover, newMover, STEP_S, type Box } from "../engine/move/mover";
import { dressingBoxes } from "../places/practice-yard/dressing";
import { peopleBoxes } from "../places/practice-yard/people";
import { yardPlan, yardSpots } from "../places/practice-yard/plan";
import { yardBoxes } from "./colliders";
import { markFaces, POSTS, towerMarks, type Mark } from "./markParts";
import { PITCH_X, towerLayout } from "./towerLayout";
import { YardScene } from "./YardScene";

const caught = vi.hoisted(() => ({ boxes: [] as readonly unknown[] }));
vi.mock("./Walker", () => ({ Walker: (p: { boxes: readonly unknown[] }) => ((caught.boxes = p.boxes), null) }));
vi.mock("./Daylight", () => ({ Daylight: () => null }));
vi.mock("./SkyDome", () => ({ SkyDome: () => null }));
vi.mock("./YardGround", () => ({ YardGround: () => null }));
vi.mock("./Towers", () => ({ Towers: () => null }));
vi.mock("./WhyMarks", () => ({ WhyMarks: () => null }));
vi.mock("./TowerMarks", () => ({ TowerMarks: () => null }));
vi.mock("./YardBuildings", () => ({ YardBuildings: () => null }));
vi.mock("./Dressing", () => ({ Dressing: () => null }));
vi.mock("./People", () => ({ People: () => null }));
vi.mock("./MrMarket", () => ({ MrMarket: () => null }));
vi.mock("./Rain", () => ({ Rain: () => null }));
vi.spyOn(console, "error").mockImplementation(() => undefined); // the walls' three.js tags mean nothing to react-dom
vi.stubGlobal("window", { matchMedia: () => ({ matches: false }) });

const fact = (value: string) => ({ value, reason: "made up" });
// Every second tower has an unread wall, so both footprints stand in the yard.
const layout = towerLayout(Array.from({ length: 32 }, (_, i) => ({ id: `t${i}`, name: `T${i}`, size: fact("medium"), wall: fact(i % 2 ? "unsurveyed" : "basalt") })));
const TIERS = ["strong", "mixed", "thin", "unknown"] as const;
const marksOf = (tier: TowerMark["returns"]["tier"]): readonly Mark[] => {
  const returns = { tier, good_years: null, years: null, hurdle: null, reason: null, year_end: null };
  const load: MarksLoad = { kind: "ready", marks: { rules_version: "returns_record_v1", as_of: "2026-12-01", towers: layout.placed.map((t) => ({ id: t.id, report: null, returns })) } };
  return towerMarks(layout.placed, load);
};

function moverBoxes(marks: readonly Mark[]): readonly Box[] {
  renderToStaticMarkup(<YardScene spots={yardSpots} tier="desktop" shadowMapSize={1024} towers={layout} towerMarks={marks} cart="gloomy" peopleDrawn onPeopleDrawn={() => undefined} />);
  return caught.boxes as readonly Box[];
}

/** Walks straight from z0 to z1 at x, and says where he got to. */
function walk(x: number, z0: number, z1: number, boxes: readonly Box[]) {
  const m = newMover(x, z0);
  for (let i = 0; i < 120 && m.z > z1; i += 1) advanceMover(m, 0, -1, STEP_S, boxes);
  return { x: m.x, z: m.z };
}

describe("walking over the marks", () => {
  it("S112-AC5: the mover gets the same colliders with marks on as with none", () => {
    const bare = moverBoxes([]);
    expect(bare.length).toBeGreaterThan(40);
    for (const tier of TIERS) expect(moverBoxes(marksOf(tier)), tier).toEqual(bare);
  });
  it("S112-AC5: down every aisle beside every tower he crosses its ring or posts in a straight line", () => {
    for (const tier of TIERS) {
      const boxes = moverBoxes(marksOf(tier));
      for (const t of layout.placed) {
        for (const side of [-1, 1]) {
          const x = t.x + side * (PITCH_X / 2 - 0.14); // over the ring's east or west side, clear of both towers
          const end = walk(x, t.z + POSTS.out, t.z - POSTS.out, boxes);
          expect(end.z, `${tier} ${t.id} ${side}`).toBeLessThanOrEqual(t.z - POSTS.out);
          expect(end.x, `${tier} ${t.id} ${side}`).toBeCloseTo(x, 6);
        }
      }
    }
  });
});

describe("nothing lies on a mark", () => {
  type Rect = Box;
  const rect = (c: { x: number; z: number; w: number; d: number }): Rect => ({ minX: c.x - c.w / 2, maxX: c.x + c.w / 2, minZ: c.z - c.d / 2, maxZ: c.z + c.d / 2 });
  const S = yardPlan.marketStalls;
  const solid: readonly Rect[] = [
    ...yardBoxes(yardPlan), // the two cargo boxes and the four walls
    ...dressingBoxes(), // the props, and the goods of the stall corner
    ...peopleBoxes(yardSpots.people, true),
    rect(yardPlan.cart),
    rect(yardPlan.bell),
    rect(yardPlan.market),
    rect(yardPlan.library),
    ...S.rows.flatMap((z) => Array.from({ length: S.perRow }, (_, i) => rect({ x: S.first + S.step * i, z, w: S.w, d: S.d }))),
  ];

  it("S112-AC5: no ring or post of any of the 32 towers overlaps a solid box, stall, library, person, bell or cargo", () => {
    const under: string[] = [];
    for (const tier of TIERS) {
      for (const m of marksOf(tier)) {
        for (const f of markFaces(m)) {
          const xs = f.points.map((p) => p[0]);
          const zs = f.points.map((p) => p[2]);
          if (solid.some((b) => Math.min(...xs) < b.maxX && Math.max(...xs) > b.minX && Math.min(...zs) < b.maxZ && Math.max(...zs) > b.minZ)) under.push(`${tier} ${m.id}`);
        }
      }
    }
    expect([...new Set(under)]).toEqual([]);
  });
});
