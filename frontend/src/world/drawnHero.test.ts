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
    expect(walker).not.toMatch(/(position\.[xyz]|rotation\.y) = m\./);
  });
  it("S310-AC13: camera, Walker and courtyard are joined: tall things bring it in, and too near he is not drawn", () => {
    expect(source("CameraRig.tsx")).toContain("clearShare(head, at, shared.sight)");
    expect(source("CameraRig.tsx")).toContain("shared.heroHidden = heroHiddenAt(");
    expect(source("Walker.tsx")).toContain("g.visible = !shared.heroHidden");
    expect(source("courtyard/CourtyardScene.tsx")).toContain("shared.sight = [...courtyardTall, ...towersTall(");
  });
  it("S311-AC5: a jump lifts the hero's own group from the drawn height; the blob shadow is outside it", () => {
    const walker = source("Walker.tsx");
    expect(walker).toContain("lifted.current.position.y = at.y");
    const [, inside] = walker.match(/<group ref=\{lifted\}>([\s\S]*?)<\/group>/) ?? [];
    expect(inside).toContain("<Hero");
    expect(inside).toContain("<Figure />");
    expect(inside).not.toContain("blobShadow ?");
    expect(source("CameraRig.tsx")).toContain("focusHeight(hero.y, reduced)");
  });
  it("S311-AC7: the Walker lands the hero when the yard goes away (the Plain view)", () => {
    expect(source("Walker.tsx")).toMatch(/drop\(\);\s*land\(shared\.mover\)/);
  });
});
