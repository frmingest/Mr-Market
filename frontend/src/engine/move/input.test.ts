import { describe, expect, it } from "vitest";
import {
  DEAD_ZONE,
  RELEASE_EVENTS,
  ignoreKeyDown,
  keyDown,
  keyIdOf,
  keyUp,
  keysToVector,
  newKeys,
  releaseAll,
  stickToVector,
  rotateWish,
} from "./input";

const out = () => ({ x: 9, z: 9 });

describe("keys", () => {
  it("S301-AC2: letters go by code, arrows by key, and a bare event gives nothing", () => {
    expect(keyIdOf("KeyW", "z")).toBe("KeyW");
    expect(keyIdOf("ArrowUp", "ArrowUp")).toBe("ArrowUp");
    expect(keyIdOf(undefined, undefined)).toBe("");
    expect(keyIdOf(undefined, "ArrowLeft")).toBe("ArrowLeft");
  });

  it("S301-AC2: W, A, S and D (by key code) walk like the arrows", () => {
    const v = out();
    for (const [code, x, z] of [["KeyW", 0, -1], ["KeyS", 0, 1], ["KeyA", -1, 0], ["KeyD", 1, 0]] as const) {
      const k = newKeys();
      expect(keyDown(k, code)).toBe(true);
      keysToVector(k, v);
      expect(v).toEqual({ x, z });
      expect(keyUp(k, code)).toBe(true);
      keysToVector(k, v);
      expect(v).toEqual({ x: 0, z: 0 });
    }
  });

  it("S301-AC2: a letter's printed character does not count, only its place on the board", () => {
    const k = newKeys();
    expect(keyDown(k, "w")).toBe(false);
    expect(keyDown(k, "KeyQ")).toBe(false);
    expect(k).toEqual(newKeys());
  });

  it("S301-AC2: W with the up arrow is still one step, and W with S cancels", () => {
    const k = newKeys();
    const v = out();
    keyDown(k, "KeyW");
    keyDown(k, "ArrowUp");
    keysToVector(k, v);
    expect(v).toEqual({ x: 0, z: -1 });
    keyDown(k, "KeyS");
    keysToVector(k, v);
    expect(v).toEqual({ x: 0, z: 0 });
  });

  it("S301-AC2: an arrow key gives a unit vector for that way", () => {
    const k = newKeys();
    const v = out();
    keyDown(k, "ArrowRight");
    keysToVector(k, v);
    expect(v).toEqual({ x: 1, z: 0 });
    keyUp(k, "ArrowRight");
    keyDown(k, "ArrowUp");
    keysToVector(k, v);
    expect(v.x).toBe(0);
    expect(v.z).toBe(-1);
  });

  it("S301-AC2: two keys together walk the diagonal at the same speed", () => {
    const k = newKeys();
    const v = out();
    keyDown(k, "ArrowDown");
    keyDown(k, "ArrowLeft");
    keysToVector(k, v);
    expect(Math.hypot(v.x, v.z)).toBeCloseTo(1, 9);
    expect(v.x).toBeLessThan(0);
    expect(v.z).toBeGreaterThan(0);
  });

  it("S301-AC2: opposite keys cancel, and no key is zero", () => {
    const k = newKeys();
    const v = out();
    keysToVector(k, v);
    expect(v).toEqual({ x: 0, z: 0 });
    keyDown(k, "ArrowLeft");
    keyDown(k, "ArrowRight");
    keysToVector(k, v);
    expect(v).toEqual({ x: 0, z: 0 });
  });

  it("S301-AC2: other keys are ignored and a lost key-up can be cleared", () => {
    const k = newKeys();
    const v = out();
    expect(keyDown(k, "v")).toBe(false);
    expect(keyDown(k, "ArrowUp")).toBe(true);
    keyUp(k, "ArrowUp");
    keysToVector(k, v);
    expect(v).toEqual({ x: 0, z: 0 });
  });
});

describe("stick", () => {
  it("S301-AC2: the dead zone is 12 %", () => {
    expect(DEAD_ZONE).toBe(0.12);
  });

  it("S301-AC2: a drag inside the dead zone gives zero", () => {
    const v = out();
    stickToVector(11, 0, 100, v); // 11 %
    expect(v).toEqual({ x: 0, z: 0 });
    stickToVector(0, 12, 100, v); // exactly 12 %: still zero
    expect(v).toEqual({ x: 0, z: 0 });
  });

  it("S301-AC2: past the dead zone it walks, from zero up, with no jump", () => {
    const v = out();
    stickToVector(13, 0, 100, v);
    expect(v.x).toBeGreaterThan(0);
    expect(v.x).toBeLessThan(0.05);
    stickToVector(0, 56, 100, v); // half way between 12 and 100
    expect(v.z).toBeCloseTo(0.5, 6);
  });

  it("S301-AC2: a drag past the rim is held at full strength; direction kept", () => {
    const v = out();
    stickToVector(300, 400, 100, v);
    expect(Math.hypot(v.x, v.z)).toBeCloseTo(1, 9);
    expect(v.x / v.z).toBeCloseTo(0.75, 9);
  });

  it("S301-AC2: a bad radius or non-finite drag gives zero", () => {
    const v = out();
    for (const r of [0, -5, Number.NaN]) {
      stickToVector(50, 50, r, v);
      expect(v).toEqual({ x: 0, z: 0 });
    }
    stickToVector(Number.NaN, 5, 100, v);
    expect(v).toEqual({ x: 0, z: 0 });
  });

  it("S304-AC4: up walks away from the camera and right to the screen's right, at any turn of the view", () => {
    for (const deg of [0, 45, 90, -90, 180, -135, 17]) {
      const a = (deg * Math.PI) / 180;
      const yaw = a; // the view's yaw is in radians (S310 plan decision 4)
      // the camera stands at (sin, cos) times its distance from the figure, so away from it is (-sin, -cos)
      const up = rotateWish({ x: 0, z: -1 }, yaw);
      expect(up.x).toBeCloseTo(-Math.sin(a), 9);
      expect(up.z).toBeCloseTo(-Math.cos(a), 9);
      const right = rotateWish({ x: 1, z: 0 }, yaw);
      // the screen's right is the away way turned a quarter clockwise seen from above
      expect(right.x).toBeCloseTo(Math.cos(a), 9);
      expect(right.z).toBeCloseTo(-Math.sin(a), 9);
      const half = rotateWish({ x: 0.3, z: -0.4 }, yaw);
      expect(Math.hypot(half.x, half.z)).toBeCloseTo(0.5, 9); // a part-tilted stick keeps its strength
    }
  });

  it("S304-AC4: the start view and a bad yaw leave the wish as it is, in place", () => {
    const w = { x: 0.2, z: -0.7 };
    expect(rotateWish(w, 0)).toBe(w);
    expect(w).toEqual({ x: 0.2, z: -0.7 });
    rotateWish(w, NaN);
    expect(w).toEqual({ x: 0.2, z: -0.7 });
  });
});

describe("S310 keys that count", () => {
  it("S310-AC9: Shift alone gives no wish and is not ours to stop", () => {
    const k = newKeys();
    const v = out();
    expect(keyIdOf("ShiftLeft", "Shift")).toBe("Shift");
    expect(keyIdOf("ShiftRight", "Shift")).toBe("Shift");
    expect(keyDown(k, "Shift")).toBe(false);
    expect(k.run).toBe(true);
    keysToVector(k, v);
    expect(v).toEqual({ x: 0, z: 0 });
    expect(keyUp(k, "Shift")).toBe(false);
    expect(k.run).toBe(false);
  });

  it("S310-AC9: a key down in a field or with a modifier moves nothing; a key up always counts", () => {
    for (const mod of [{ ctrlKey: true }, { altKey: true }, { metaKey: true }]) expect(ignoreKeyDown(mod)).toBe(true);
    for (const tagName of ["INPUT", "textarea", "SELECT"]) expect(ignoreKeyDown({ target: { tagName } })).toBe(true);
    expect(ignoreKeyDown({ target: { tagName: "DIV", isContentEditable: true } })).toBe(true);
    expect(ignoreKeyDown({ target: { tagName: "CANVAS" } })).toBe(false);
    expect(ignoreKeyDown({ target: { tagName: "BODY", isContentEditable: false } })).toBe(false);
    expect(ignoreKeyDown({ target: null })).toBe(false);
    expect(ignoreKeyDown({})).toBe(false);
    // The Walker only judges downs: a W let go in a field still stands the hero.
    const k = newKeys();
    keyDown(k, "KeyW");
    expect(keyUp(k, "KeyW")).toBe(true);
    expect(k.up).toBe(false);
  });

  it("S310-AC9: blur, the right-click menu and a lock change are the release events, and release-all stands the hero", () => {
    expect([...RELEASE_EVENTS].sort()).toEqual(["blur", "contextmenu", "pointerlockchange"]);
    const k = newKeys();
    const v = out();
    keyDown(k, "Shift");
    keyDown(k, "ArrowUp");
    keyDown(k, "KeyD");
    releaseAll(k);
    expect(k).toEqual(newKeys());
    keysToVector(k, v);
    expect(v).toEqual({ x: 0, z: 0 });
  });
});
