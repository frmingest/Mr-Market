// The test hook (S301-AC8, plan decision 6 and 7). Loaded only by a dynamic import when MODE is not
// "production", written inline at the call site so the bundler drops the chunk:
// `if (import.meta.env.MODE !== "production") await import("./testHook")`.
// Frozen, read-only, holds no fact. This is the only file that reads the failure flag.
import type { ModelsState } from "../assets/modelStatus";

export interface HookSource {
  ready(): boolean;
  /** The id of the place drawn now. */
  place(): string;
  /** Shapes and pictures in the 3D library's memory (S103 plan decision 14); counts only. Optional for older sources. */
  memory?(): { geometries: number; textures: number };
  stats(): { draws: number; triangles: number } | null;
  position(): { x: number; z: number };
  /** Metres the figure's feet are above the ground (S311 plan decision 8). Optional for older sources. */
  height?(): number;
  activeLoops(): number;
  /** Towers drawn in the yard (S302-AC11, plan decision 7); null before the world answer. A count, never a fact. */
  towerCount(): number | null;
  /** The yard's models (S303 plan decision 10): a status id like `place`, never a fact. */
  models(): string;
  /** The camera's view round the hero: radians and metres (S310 plan decision 10); never a fact. */
  view(): { yaw: number; pitch: number; distance: number };
  /** Mr Market's look (S101 plan decision 10): a look id, never a name or a number. Optional for older sources. */
  cart?(): string;
  /** The "What changed?" card (S105 plan, Frontend): a state id, never a fact. Optional for older sources. */
  card?(): string;
  /** The open tower card's tower id (S107 plan decision 9): an id, never a fact. Optional for older sources. */
  knocked?(): string | null;
  /** Poles, flags and cracked seals on the towers (S104-AC6, S108-AC2): three counts, never a word of a why. Optional for older sources. */
  whyMarks?(): { poles: number; flags: number; seals: number } | null;
  /** Ravens and returns rings on the towers (S112-AC10): counts, never a company's record. Optional for older sources. */
  marks?(): { ravens: number; wide: number; narrow: number; ditch: number; posts: number } | null;
  /** The marketplace (S109-AC7): stalls standing and boards among them; null when none is drawn. Optional for older sources. */
  market?(): { stalls: number; boards: number } | null;
  /** The library (S110-AC2): places on its shelf and books among them; null when none is drawn. Optional for older sources. */
  library?(): { places: number; books: number } | null;
  /** The phone draws at half rate (S312 plan decision 5): a yes or no, never a fact. Optional for older sources. */
  resting?(): boolean;
}
export interface Hook {
  readonly ready: boolean;
  readonly place: string;
  /** Null before a frame or when the source gives no usable counts. */
  memory(): Readonly<{ geometries: number; textures: number }> | null;
  stats(): { draws: number; triangles: number } | null;
  position(): Readonly<{ x: number; z: number }> | null;
  /** Metres above the ground, or null when the source gives no usable number. */
  height(): number | null;
  /** Null when the source gives no usable count, so a broken source never reads as a passing 0. */
  activeLoops(): number | null;
  /** Null before the answer or when the source gives no usable count. */
  towerCount(): number | null;
  /** "loading", "drawn" or "failed"; anything else from the source reads as "loading", never "drawn". */
  models(): ModelsState;
  /** A frozen copy of the view, or null when any part of it is not a finite number. Read-only: no setter. */
  view(): Readonly<{ yaw: number; pitch: number; distance: number }> | null;
  /** One of the cart's eight look ids, or "none" before the answer or when the source gives no known id. */
  cart(): string;
  /** "none", "open" or "answered"; anything else from the source, or no source, reads as "none". */
  card(): string;
  /** The open tower card's tower id, or null when none is open or the source gives no usable id. */
  knocked(): string | null;
  /** Null before the whys are read or when the source gives no usable counts. */
  whyMarks(): Readonly<{ poles: number; flags: number; seals: number }> | null;
  /** Null before a town or when the source gives no usable counts. */
  marks(): Readonly<{ ravens: number; wide: number; narrow: number; ditch: number; posts: number }> | null;
  /** Null where no marketplace stands or when the source gives no usable counts. */
  market(): Readonly<{ stalls: number; boards: number }> | null;
  /** Null where no library stands or when the source gives no usable counts. */
  library(): Readonly<{ places: number; books: number }> | null;
  /** True while a phone rests; false on desktop, and when the source gives no usable answer. */
  resting(): boolean;
}

const num = (n: unknown): n is number => typeof n === "number" && Number.isFinite(n);
const MODEL_STATES: readonly string[] = ["loading", "drawn", "failed"];
const CARD_STATES: readonly string[] = ["none", "open", "answered"];
const CART_LOOKS: readonly string[] = ["gloomy", "glum", "cheery", "giddy", "masked", "asleep", "empty", "unreachable"];

export function buildHook(src: HookSource): Hook {
  const hook: Hook = {
    get ready() {
      return src.ready() === true;
    },
    get place() {
      return src.place();
    },
    memory() {
      const m = src.memory?.();
      return m && num(m.geometries) && num(m.textures) && m.geometries >= 0 && m.textures >= 0 ? Object.freeze({ geometries: m.geometries, textures: m.textures }) : null;
    },
    stats() {
      const s = src.stats();
      return s && num(s.draws) && num(s.triangles) ? { draws: s.draws, triangles: s.triangles } : null;
    },
    position() {
      const p = src.position();
      return num(p.x) && num(p.z) ? Object.freeze({ x: p.x, z: p.z }) : null;
    },
    height() {
      const y = src.height?.();
      return num(y) ? y : null;
    },
    activeLoops() {
      const n = src.activeLoops();
      return num(n) && n >= 0 ? n : null;
    },
    towerCount() {
      const n = src.towerCount();
      return num(n) && Number.isInteger(n) && n >= 0 ? n : null;
    },
    models() {
      const s = src.models();
      return MODEL_STATES.includes(s) ? (s as ModelsState) : "loading";
    },
    view() {
      const v = src.view();
      return num(v.yaw) && num(v.pitch) && num(v.distance) ? Object.freeze({ yaw: v.yaw, pitch: v.pitch, distance: v.distance }) : null;
    },
    cart() {
      const s = src.cart?.();
      return typeof s === "string" && CART_LOOKS.includes(s) ? s : "none";
    },
    card() {
      const s = src.card?.();
      return typeof s === "string" && CARD_STATES.includes(s) ? s : "none";
    },
    knocked() {
      const k = src.knocked?.();
      return typeof k === "string" && k !== "" ? k : null;
    },
    whyMarks() {
      const m = src.whyMarks?.();
      return m && num(m.poles) && num(m.flags) && num(m.seals) ? Object.freeze({ poles: m.poles, flags: m.flags, seals: m.seals }) : null;
    },
    marks() {
      const m = src.marks?.();
      return m && [m.ravens, m.wide, m.narrow, m.ditch, m.posts].every(num) ? Object.freeze({ ravens: m.ravens, wide: m.wide, narrow: m.narrow, ditch: m.ditch, posts: m.posts }) : null;
    },
    market() {
      const m = src.market?.();
      return m && num(m.stalls) && num(m.boards) ? Object.freeze({ stalls: m.stalls, boards: m.boards }) : null;
    },
    library() {
      const l = src.library?.();
      return l && num(l.places) && num(l.books) ? Object.freeze({ places: l.places, books: l.books }) : null;
    },
    resting() {
      return src.resting?.() === true;
    },
  };
  return Object.freeze(hook);
}

/** Puts the hook on the window object once, non-writable and non-configurable. A second install throws. */
export function installHook(target: object, hook: Hook): void {
  if (Object.prototype.hasOwnProperty.call(target, "__mm")) throw new Error("the test hook is already installed");
  Object.defineProperty(target, "__mm", { value: hook, writable: false, configurable: false, enumerable: false });
}

/** Reads `?mmFail=start` from a search string. Anything else is no failure. */
export function readFailFlag(search: string): "start" | null {
  return new URLSearchParams(search).get("mmFail") === "start" ? "start" : null;
}
