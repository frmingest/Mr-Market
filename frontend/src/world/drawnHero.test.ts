// @vitest-environment node
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const source = (file: string) => readFileSync(resolve(__dirname, file), "utf8");

describe("the drawn hero", () => {
  it("S310-AC12: the Walker and the camera draw from the drawn spot, never the mover's last step", () => {
    const rig = source("CameraRig.tsx");
    expect(rig).toContain("shared.drawn");
    expect(rig).not.toContain("shared.mover");
    const walker = source("Walker.tsx");
    expect(walker).toContain("drawnPose(m, shared.drawn)");
    expect(walker).not.toMatch(/(position\.[xz]|rotation\.y) = m\./);
  });
});
