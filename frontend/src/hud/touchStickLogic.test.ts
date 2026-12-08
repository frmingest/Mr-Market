import { describe, expect, it } from "vitest";
import { MIN_TARGET_PX, STICK_RADIUS, readStick } from "./touchStickLogic";

describe("touch stick logic", () => {
  it("S301-AC2: a finger inside the 12 % dead zone gives no wish", () => {
    const v = { x: 9, z: 9 };
    readStick(STICK_RADIUS * 0.1, 0, v);
    expect(v).toEqual({ x: 0, z: 0 });
  });
  it("S301-AC2: dragging up gives a wish toward -z", () => {
    const v = { x: 9, z: 9 };
    readStick(0, -STICK_RADIUS, v);
    expect(v.x).toBeCloseTo(0, 9);
    expect(v.z).toBeCloseTo(-1, 9);
  });
  it("S301-AC2: the knob stays inside the rim", () => {
    const v = { x: 0, z: 0 };
    const k = readStick(500, 0, v);
    expect(k.knobX).toBeCloseTo(STICK_RADIUS, 9);
    expect(k.knobY).toBe(0);
  });
  it("S301-AC2: nothing, NaN or no finger leaves the knob at the centre", () => {
    const v = { x: 9, z: 9 };
    expect(readStick(0, 0, v)).toEqual({ knobX: 0, knobY: 0 });
    expect(readStick(Number.NaN, 3, v)).toEqual({ knobX: 0, knobY: 0 });
    expect(v).toEqual({ x: 0, z: 0 });
  });
  it("S301-AC2: the stick is at least a 44 px target", () => {
    expect(STICK_RADIUS * 2).toBeGreaterThanOrEqual(MIN_TARGET_PX);
  });
});
