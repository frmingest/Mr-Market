// S309-AC6: while the props file loads or after it fails, S301's plain boxes draw in place of the cargo piles, and the
// boxes' colliders never depend on that file. The e2e in journeys/models.spec.ts fails the file in a browser; this
// test pins the wiring that decides what draws in that case (plan decision 3).
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { yardPlan } from "../places/practice-yard/plan";
import { yardBoxes } from "./colliders";

const src = (f: string) => readFileSync(new URL(f, import.meta.url), "utf8");

describe("S309-AC6: plain boxes stand in for the cargo piles", () => {
  it("S309-AC6: the props group's load guard falls back to the plain boxes, every other group to nothing", () => {
    expect(src("./Dressing.tsx")).toContain('fallback={group === "props" ? boxes : null}');
  });
  it("S309-AC6: the yard hands Dressing exactly S301's two boxes, drawn 1.5 m tall in the box colour", () => {
    const scene = src("./YardScene.tsx");
    expect(scene).toMatch(/<Dressing[^>]*boxes=\{<PlainBoxes boxes=\{boxes\.slice\(0, solid\)\}/);
    expect(scene).toContain("const BOX_HEIGHT = 1.5;");
    expect(scene).toContain("color={colours.box}");
    expect(yardBoxes(yardPlan).length - 4).toBe(yardPlan.colliders.length);
  });
  it("S309-AC6: the mover always gets the boxes, whatever the file does", () => {
    const scene = src("./YardScene.tsx");
    expect(scene).toMatch(/const walkBoxes = useMemo\(\(\) => \[\.\.\.boxes,/);
    expect(scene).not.toMatch(/walkBoxes[^\n]*models|walkBoxes[^\n]*CARGO/);
  });
});
