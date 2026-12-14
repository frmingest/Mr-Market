import { describe, expect, it } from "vitest";
import { nearTracker } from "./nearWatch";
import type { PlacedTower } from "./towerLayout";

const tower = (x: number, fog: boolean) => ({ id: `T${x}`, x, z: 0, side: 2, fog }) as unknown as PlacedTower;
const placed = [tower(0, false), tower(10, true)];

describe("near watch", () => {
  it("S201-AC18: says what the figure stands next to on the first look, then only when it changes", () => {
    const seen = nearTracker();
    expect(seen({ x: 0, z: 9 }, placed)).toBe("none");
    expect(seen({ x: 0, z: 8 }, placed)).toBeNull();
    expect(seen({ x: 0, z: 2.5 }, placed)).toBe("clear");
    expect(seen({ x: 0.5, z: 2.5 }, placed)).toBeNull();
    expect(seen({ x: 5, z: 2.5 }, placed)).toBe("none");
    expect(seen({ x: 10, z: 2.5 }, placed)).toBe("fog");
    expect(seen({ x: 10, z: 9 }, placed)).toBe("none");
  });

  it("S201-AC18: a step through reach between two looks is not lost to a slow poll: every frame is a look", () => {
    // Clear, then straight to fog in one frame: both changes are reported, in order.
    const seen = nearTracker();
    const said = [{ x: 0, z: 2 }, { x: 10, z: 2 }, { x: 10, z: 20 }].map((p) => seen(p, placed));
    expect(said).toEqual(["clear", "fog", "none"]);
  });

  it("S201-AC18: a new town is looked at afresh", () => {
    const seen = nearTracker();
    expect(seen({ x: 0, z: 2 }, placed)).toBe("clear");
    expect(seen({ x: 0, z: 2 }, [tower(0, true)])).toBe("fog");
    expect(seen({ x: 0, z: 2 }, [])).toBe("none");
  });
});
