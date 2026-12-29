import { describe, expect, it } from "vitest";
import { TOUCH_MOUSE_GRACE_MS, isTouchEcho, newGesture, newTouches, touchCount, touchEnd, touchMove, touchStart } from "./viewGestures";

describe("view gestures", () => {
  it("S310-AC5: one finger drags by how far it moved", () => {
    const t = newTouches();
    const g = newGesture();
    expect(touchStart(t, 7, 100, 200)).toBe(true);
    touchMove(t, 7, 130, 190, g);
    expect(g).toEqual({ kind: "drag", dx: 30, dy: -10, before: 0, after: 0 });
    touchMove(t, 7, 140, 190, g);
    expect(g.dx).toBe(10);
  });

  it("S310-AC13: two fingers pinch: the distance before and after the move", () => {
    const t = newTouches();
    const g = newGesture();
    touchStart(t, 1, 100, 100);
    touchStart(t, 2, 200, 100);
    touchMove(t, 2, 250, 100, g);
    expect(g).toEqual({ kind: "pinch", dx: 0, dy: 0, before: 100, after: 150 });
  });

  it("S310-AC5: a third finger is ignored; a lifted finger leaves the other dragging from where it is, with no jump", () => {
    const t = newTouches();
    const g = newGesture();
    touchStart(t, 1, 100, 100);
    touchStart(t, 2, 200, 100);
    expect(touchStart(t, 3, 300, 300)).toBe(false);
    expect(touchCount(t)).toBe(2);
    touchMove(t, 3, 0, 0, g);
    expect(g.kind).toBe("none");
    touchMove(t, 1, 110, 100, g); // a pinch step moves finger 1 to 110
    touchEnd(t, 2);
    expect(touchCount(t)).toBe(1);
    touchMove(t, 1, 115, 100, g);
    expect(g).toEqual({ kind: "drag", dx: 5, dy: 0, before: 0, after: 0 });
  });

  it("S310-AC5: a repeat, an unknown finger or a bad position changes nothing", () => {
    const t = newTouches();
    const g = newGesture();
    touchStart(t, 1, 10, 10);
    expect(touchStart(t, 1, 50, 50)).toBe(false);
    expect(touchStart(t, 2, NaN, 0)).toBe(false);
    touchMove(t, 1, Infinity, 0, g);
    expect(g.kind).toBe("none");
    touchMove(t, 1, 20, 10, g);
    expect(g.dx).toBe(10); // still from 10, untouched by the bad move
    touchEnd(t, 99);
    expect(touchCount(t)).toBe(1);
    touchEnd(t, 1);
    expect(touchCount(t)).toBe(0);
  });

  it("S310-AC5: gestures write into the objects they are given", () => {
    const t = newTouches();
    const g = newGesture();
    touchStart(t, 1, 0, 0);
    expect(touchMove(t, 1, 1, 1, g)).toBe(g);
  });

  it("S310-AC3: a mouse event within 800 ms of a touch is the browser's echo, and is ignored", () => {
    expect(TOUCH_MOUSE_GRACE_MS).toBe(800);
    expect(isTouchEcho(1000, 900)).toBe(true);
    expect(isTouchEcho(1799, 1000)).toBe(true);
    expect(isTouchEcho(1800, 1000)).toBe(false);
    expect(isTouchEcho(5, Number.NEGATIVE_INFINITY)).toBe(false);
  });
});
