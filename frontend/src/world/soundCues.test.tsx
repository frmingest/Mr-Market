import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { STEP_S, placeMover, type Box } from "../engine/move/mover";
import { BookPanel } from "../hud/BookPanel";
import { turnsAPage } from "../hud/bookLogic";
import { TowerCard } from "../hud/TowerCard";
import { yardPlan, yardSpots } from "../places/practice-yard/plan";
import { resetShared, shared } from "./hookBridge";
import { Walker } from "./Walker";

// A fake bus watching the card, the Book and the Walker (S315 plan, test plan). There is no page in this test, so
// effects run as the component is drawn and the frame callback is kept and called by hand.
const heard = vi.hoisted(() => ({ cues: [] as string[], outdoors: [] as boolean[] }));
const hooks = vi.hoisted(() => ({ cleanups: [] as Array<() => void>, frame: null as null | ((s: unknown, delta: number) => void) }));
vi.mock("../engine/sound/bus", () => ({ cue: (c: string) => heard.cues.push(c), outdoors: (there: boolean) => heard.outdoors.push(there) }));
vi.mock("react", async (original) => ({
  ...(await original<typeof import("react")>()),
  useEffect: (effect: () => unknown) => {
    const off = effect();
    if (typeof off === "function") hooks.cleanups.push(off as () => void);
  },
}));
vi.mock("@react-three/fiber", () => ({ useFrame: (f: (s: unknown, delta: number) => void) => void (hooks.frame = f) }));
vi.mock("./Hero", () => ({ Hero: () => null }));
vi.mock("./Figure", () => ({ Figure: () => null }));
vi.mock("./ModelGuard", () => ({ ModelGuard: () => null }));

const keys: Record<string, (e: unknown) => void> = {};
const press = (code: string, key: string, down = true) => keys[down ? "keydown" : "keyup"]({ code, key, target: null, preventDefault() {} });

beforeEach(() => {
  heard.cues.length = 0;
  heard.outdoors.length = 0;
  hooks.cleanups.length = 0;
  vi.stubGlobal("window", { addEventListener: (name: string, f: (e: unknown) => void) => void (keys[name] = f), removeEventListener() {} });
  vi.stubGlobal("document", { addEventListener() {}, removeEventListener() {}, activeElement: null, body: null, visibilityState: "visible" });
  resetShared(yardSpots.arrival);
});

/** A Walker on the ground, as the yard or a land mounts it. */
function walker(boxes: readonly Box[] = [], path?: typeof yardPlan) {
  vi.spyOn(console, "error").mockImplementation(() => {}); // three's element names mean nothing to react-dom
  renderToStaticMarkup(<Walker boxes={boxes} blobShadow path={path} />);
  vi.mocked(console.error).mockRestore();
  return (frames: number) => {
    for (let i = 0; i < frames; i += 1) hooks.frame!(null, STEP_S);
  };
}
const count = (cue: string) => heard.cues.filter((c) => c === cue).length;

describe("the Walker says when", () => {
  it("S315-AC10: outdoors while it stands, indoors when it goes", () => {
    walker();
    expect(heard.outdoors).toEqual([true]);
    for (const off of hooks.cleanups) off();
    expect(heard.outdoors).toEqual([true, false]);
  });
  it("S315-AC10: walking the yard's path sounds the path, off it the grass", () => {
    const run = walker([], yardPlan);
    shared.stick.z = -1;
    run(61); // 6 m north along the path
    expect(count("stepPath")).toBeGreaterThanOrEqual(2);
    expect(count("stepGrass")).toBe(0);
    heard.cues.length = 0;
    placeMover(shared.mover, yardPlan.spawn.x + 5, yardPlan.spawn.z);
    run(1);
    expect(heard.cues, "put somewhere else: no step").toEqual([]);
    run(60);
    expect(count("stepGrass")).toBeGreaterThanOrEqual(2);
    expect(count("stepPath")).toBe(0);
  });
  it("S315-AC10: on a land every step is grass", () => {
    const run = walker();
    shared.stick.z = -1;
    run(61);
    expect(count("stepGrass")).toBeGreaterThanOrEqual(2);
    expect(heard.cues.every((c) => c === "stepGrass")).toBe(true);
  });
  it("S315-AC10: running strides are longer", () => {
    const run = walker();
    press("ShiftLeft", "Shift");
    shared.stick.z = -1;
    run(61); // 11 m: four strides of 2.75 m, the last maybe still to be drawn
    expect(count("stepGrass")).toBeGreaterThanOrEqual(3);
    expect(count("stepGrass")).toBeLessThanOrEqual(4);
  });
  it("S315-AC10: none standing or against a wall, and one landing from a jump", () => {
    const at = yardPlan.spawn.z;
    const run = walker([{ minX: -20, maxX: 20, minZ: at - 2, maxZ: at - 0.35 }]);
    run(30);
    shared.stick.z = -1;
    run(30);
    expect(heard.cues).toEqual([]);
    press("Space", " ");
    run(1);
    press("Space", " ", false);
    run(60);
    expect(heard.cues).toEqual(["land"]);
  });
  it("S315-AC10: a move between places takes no step", () => {
    const run = walker();
    shared.stick.z = -1;
    run(10);
    heard.cues.length = 0;
    shared.moving = true;
    placeMover(shared.mover, 0.4, 0.4);
    run(5);
    expect(heard.cues).toEqual([]);
  });
});

describe("the card and the Book say when", () => {
  const card = { id: "pip", title: "Pip", walls: { head: "Walls", reason: "" }, size: { head: "Size", reason: "" }, cart: null };
  it("S315-AC10: a tower's card opening knocks once; no card, no knock", () => {
    renderToStaticMarkup(<TowerCard card={null} onClose={() => {}} />);
    expect(heard.cues).toEqual([]);
    renderToStaticMarkup(<TowerCard card={card} onClose={() => {}} />);
    expect(heard.cues).toEqual(["knock"]);
  });
  it("S315-AC10: a card still open after the Plain view does not knock again; knocking anew does", () => {
    renderToStaticMarkup(<TowerCard card={null} onClose={() => {}} />);
    renderToStaticMarkup(<TowerCard card={card} onClose={() => {}} />);
    renderToStaticMarkup(<TowerCard card={card} onClose={() => {}} />); // the yard mounts again
    expect(heard.cues).toEqual(["knock"]);
    renderToStaticMarkup(<TowerCard card={null} onClose={() => {}} />);
    renderToStaticMarkup(<TowerCard card={card} onClose={() => {}} />);
    expect(heard.cues).toEqual(["knock", "knock"]);
  });
  it("S315-AC10: the Book opening turns a page, once", () => {
    const book = { kind: "ready", days: { moods: "2026-12-23", look_back: null } } as const;
    renderToStaticMarkup(<BookPanel book={book} onClose={() => {}} />);
    expect(heard.cues).toEqual(["page"]);
    heard.cues.length = 0;
    renderToStaticMarkup(<BookPanel book={book} onClose={() => {}} initialPage="moods" />);
    expect(heard.cues).toEqual(["page"]);
  });
  it("S315-AC10: each page turned to sounds; going back does not", () => {
    expect(turnsAPage(undefined, null)).toBe(true); // the Book opens
    expect(turnsAPage(null, "moods")).toBe(true);
    expect(turnsAPage("moods", "look_back")).toBe(true);
    expect(turnsAPage("moods", null)).toBe(false);
    expect(turnsAPage("moods", "moods")).toBe(false); // the same page drawn again
  });
});
