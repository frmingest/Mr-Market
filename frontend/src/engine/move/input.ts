// Keys and the touch stick, as a wish vector for the mover (S301-AC2; 3D standard rule 34), Shift to run, and when a
// key counts (S310-AC9, S310 plan decision 3).
// Up is -z, right is +x. Writes into the object it is given: no allocation per frame.

export const DEAD_ZONE = 0.12;

export interface Vec2 {
  x: number;
  z: number;
}

export interface Keys {
  up: boolean;
  down: boolean;
  left: boolean;
  right: boolean;
  /** Shift is held: the Walker asks for the run speed (S306). */
  run: boolean;
  /** Space is held (S311). */
  jump: boolean;
  /** Space was pressed since the last mover step: a tap shorter than a frame still jumps. The Walker clears it. */
  jumpTap: boolean;
}

/** Which name a key event goes by: letters and Space by their place on the board (code), arrows by key. Missing fields give "". */
export function keyIdOf(code: string | undefined, key: string | undefined): string {
  if (typeof code === "string" && (code.startsWith("Key") || code === "Space")) return code;
  return typeof key === "string" ? key : "";
}

export function newKeys(): Keys {
  return { up: false, down: false, left: false, right: false, run: false, jump: false, jumpTap: false };
}

// `key` is KeyboardEvent.key for arrows and KeyboardEvent.code for letters: W, A, S, D match by position, so any layout works.
function set(k: Keys, key: string, on: boolean): boolean {
  switch (key) {
    case "ArrowUp":
    case "KeyW":
      k.up = on;
      return true;
    case "ArrowDown":
    case "KeyS":
      k.down = on;
      return true;
    case "ArrowLeft":
    case "KeyA":
      k.left = on;
      return true;
    case "ArrowRight":
    case "KeyD":
      k.right = on;
      return true;
    case "Shift":
      // Either Shift key; never ours to stop, so the browser keeps its own Shift (S306 plan decision 2).
      k.run = on;
      return false;
    case "Space":
      // Going down is ours, or the page would scroll; coming up is not, or a focused button would lose its click (S311-AC4).
      k.jump = on;
      if (on) k.jumpTap = true;
      return on;
    default:
      return false;
  }
}

// Source: Aladdin frontend/src/game3d/useKeys.ts at 7ced1af (fields, modifiers, release rules).
const FIELD_TAGS: ReadonlySet<string> = new Set(["INPUT", "TEXTAREA", "SELECT"]);

/** What the Walker reads off a key-down event to judge it; a KeyboardEvent fits. */
export interface KeyDownFacts {
  readonly altKey?: boolean;
  readonly ctrlKey?: boolean;
  readonly metaKey?: boolean;
  /** The element the key went to, if any: its tag and whether it is editable. */
  readonly target?: { readonly tagName?: string; readonly isContentEditable?: boolean } | null;
}

/**
 * True if a key down must move nothing (S310-AC9): Ctrl, Alt or Cmd held, or typed into a text field, a list or an
 * editable element. A key up is never judged: letting go always counts.
 */
export function ignoreKeyDown(e: KeyDownFacts): boolean {
  if (e.altKey || e.ctrlKey || e.metaKey) return true;
  const t = e.target;
  if (!t) return false;
  if (t.isContentEditable === true) return true;
  return typeof t.tagName === "string" && FIELD_TAGS.has(t.tagName.toUpperCase());
}

const SPACE_OWNERS = "button, a[href], summary, [role=button], [role=dialog], [role=alertdialog]";

/** True if a Space going down belongs to what has focus: a button, a link or anything in an open dialog (S311-AC4). */
export function ownsSpace(target: { closest?(selectors: string): unknown } | null | undefined): boolean {
  return typeof target?.closest === "function" && target.closest(SPACE_OWNERS) !== null;
}

/** Window events after which every key counts as let go (S310-AC9). A hidden `visibilitychange` counts too. */
export const RELEASE_EVENTS: readonly string[] = Object.freeze(["blur", "contextmenu", "pointerlockchange"]);

/** Returns true if the key is one of ours (the caller may then stop its default). */
export function keyDown(k: Keys, key: string): boolean {
  return set(k, key, true);
}

export function keyUp(k: Keys, key: string): boolean {
  return set(k, key, false);
}

export function releaseAll(k: Keys): void {
  k.up = k.down = k.left = k.right = k.run = k.jump = k.jumpTap = false;
}

/** Held keys to a wish of length 0 or 1. Opposite keys cancel. */
export function keysToVector(k: Keys, out: Vec2): Vec2 {
  const x = (k.right ? 1 : 0) - (k.left ? 1 : 0);
  const z = (k.down ? 1 : 0) - (k.up ? 1 : 0);
  const len = Math.hypot(x, z);
  if (len === 0) {
    out.x = 0;
    out.z = 0;
  } else {
    out.x = x / len;
    out.z = z / len;
  }
  return out;
}

/**
 * Stick drag (`dx` right, `dy` down, in pixels) to a wish. `radius` is the rim in pixels.
 * Inside the 12 % dead zone it is zero; past it, strength rises from 0 so there is no jump; at the rim and beyond it is 1.
 */
export function stickToVector(dx: number, dy: number, radius: number, out: Vec2): Vec2 {
  out.x = 0;
  out.z = 0;
  if (!(radius > 0) || !Number.isFinite(dx) || !Number.isFinite(dy)) return out;
  const len = Math.hypot(dx, dy);
  const frac = len / radius;
  if (frac <= DEAD_ZONE) return out;
  const strength = Math.min(1, (frac - DEAD_ZONE) / (1 - DEAD_ZONE));
  out.x = (dx / len) * strength;
  out.z = (dy / len) * strength;
  return out;
}

/**
 * Turns a wish from screen terms (up is -z, right is +x) into the yard's terms for a view turned by `yaw` radians
 * (S304-AC4): up walks away from the camera, right walks to the screen's right. In place; no allocation.
 */
export function rotateWish(wish: Vec2, yaw: number): Vec2 {
  if (!Number.isFinite(yaw) || yaw === 0) return wish;
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  const x = wish.x * c + wish.z * s;
  const z = -wish.x * s + wish.z * c;
  wish.x = x;
  wish.z = z;
  return wish;
}
