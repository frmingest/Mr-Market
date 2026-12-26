import { Matrix4, Vector3 } from "three";
import { describe, expect, it } from "vitest";
import type { CartLook } from "./cartLogic";
import { crierMatrix, crierMotion, heStands, newCrierMatrix, newCrierMotion } from "./crierMotion";

const LOOKS: readonly CartLook[] = ["gloomy", "glum", "cheery", "giddy", "masked", "asleep", "empty", "unreachable"];
/** A minute at 60 frames a second. */
const minute = Array.from({ length: 3600 }, (_, i) => i / 60);
const most = (look: CartLook, key: "lift" | "lean" | "stretch" | "float") => Math.max(...minute.map((t) => Math.abs(crierMotion(look, t, false, newCrierMotion())[key])));

describe("Mr Market's small movements", () => {
  it("S316-AC5: he moves a little: everyone breathes, Cheery sways, Giddy bounces and his balls rise and fall", () => {
    for (const look of LOOKS.filter(heStands)) {
      expect(most(look, "stretch"), look).toBeGreaterThan(0.005);
      expect(most(look, "stretch"), look).toBeLessThanOrEqual(0.02);
      expect(most(look, "lean") > 0, look).toBe(look === "cheery");
      expect(most(look, "lift") > 0, look).toBe(look === "giddy");
      expect(most(look, "float") > 0, look).toBe(look === "giddy");
      expect(most(look, "lean"), look).toBeLessThanOrEqual((4 * Math.PI) / 180);
      expect(Math.max(most(look, "lift"), most(look, "float")), look).toBeLessThanOrEqual(0.15);
    }
    for (const t of minute) expect(crierMotion("giddy", t, false, newCrierMotion()).lift, "never into the deck").toBeGreaterThanOrEqual(0);
  });

  it("S316-AC5: no foot leaves its place but Giddy's", () => {
    const matrix = new Matrix4();
    for (const look of LOOKS.filter(heStands)) {
      for (const t of minute) {
        const motion = crierMotion(look, t, false, newCrierMotion());
        matrix.fromArray(crierMatrix(motion, newCrierMatrix()));
        const foot = new Vector3(0.15, 0, 0.1).applyMatrix4(matrix);
        expect(foot.distanceTo(new Vector3(0.15, look === "giddy" ? motion.lift : 0, 0.1)), look).toBeLessThan(1e-9);
      }
    }
    matrix.fromArray(crierMatrix(newCrierMotion(), newCrierMatrix()));
    expect(matrix.equals(new Matrix4()), "still is still").toBe(true);
  });

  it("S316-AC5: nothing moves under reduced motion, when that wish is unknown, or where he does not stand", () => {
    const still = newCrierMotion();
    for (const t of [0.3, 1, 7.7]) {
      for (const look of LOOKS) for (const reduced of [true, undefined]) expect({ ...crierMotion(look, t, reduced, newCrierMotion()) }, look).toEqual(still);
      for (const look of ["asleep", "empty", "unreachable"] as const) expect(crierMotion(look, t, false, newCrierMotion()), look).toEqual(still);
    }
    expect(heStands(null)).toBe(false);
  });
});
