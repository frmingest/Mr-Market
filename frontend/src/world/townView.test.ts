import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { WorldState } from "../api/world";
import { guideTown, townView } from "./townView";
import { yardSpots } from "../places/practice-yard/plan";

const sample: WorldState = JSON.parse(
  readFileSync(new URL("../../../fixtures/worlds/sample-town.json", import.meta.url), "utf8"),
)["/world"];

const withTowers = (n: number): WorldState => ({
  ...sample,
  towers: Array.from({ length: n }, (_, i) => ({ ...sample.towers[i % sample.towers.length]!, id: `X${i}` })),
});

describe("town view", () => {
  it("S302-AC11: the sample town draws 30 towers and needs no line", () => {
    const v = townView({ kind: "ready", world: sample }, yardSpots.towers);
    expect(v.towerCount).toBe(30);
    expect(v.layout.placed).toHaveLength(30);
    expect(v.line).toBeNull();
  });

  it("S302-AC11: past 32, 32 stand and one line says how many more are in the Plain view", () => {
    const v = townView({ kind: "ready", world: withTowers(35) }, yardSpots.towers);
    expect(v.towerCount).toBe(32);
    expect(v.line).toBe("3 more in the Plain view");
  });

  it("S302-AC12: pending draws no tower, shows no line and no count yet", () => {
    expect(townView({ kind: "pending" }, yardSpots.towers)).toMatchObject({ towerCount: null, line: null, practice: false });
    expect(townView({ kind: "pending" }, yardSpots.towers).layout.placed).toHaveLength(0);
  });

  it("S302-AC12: failed draws no tower and shows the plain line", () => {
    const v = townView({ kind: "failed" }, yardSpots.towers);
    expect(v.line).toBe("The town could not be fetched");
    expect(v.towerCount).toBe(0);
    expect(v.layout.placed).toHaveLength(0);
  });

  it("S302-AC13: an empty town shows the answer's note as the one line", () => {
    const v = townView({ kind: "ready", world: { ...sample, mode: "real", towers: [], note: "No holdings are stored yet, so there are no towers." } }, yardSpots.towers);
    expect(v.towerCount).toBe(0);
    expect(v.line).toBe("No holdings are stored yet, so there are no towers.");
  });

  it("sample mode is marked practice; real mode is not", () => {
    expect(townView({ kind: "ready", world: sample }, yardSpots.towers).practice).toBe(true);
    expect(townView({ kind: "ready", world: { ...sample, mode: "real" } }, yardSpots.towers).practice).toBe(false);
  });

  it("S201-AC17: the town says whether any clear tower and any fog tower stand", () => {
    const fog = { value: null, reason: "no price" };
    const known = sample.towers[0]!;
    const mixed = { ...sample, towers: [known, { ...known, id: "F", size: fog }] };
    expect(townView({ kind: "ready", world: mixed }, yardSpots.towers)).toMatchObject({ anyClear: true, anyFog: true });
    expect(townView({ kind: "ready", world: { ...sample, towers: [known] } }, yardSpots.towers)).toMatchObject({ anyClear: true, anyFog: false });
    expect(townView({ kind: "ready", world: { ...sample, towers: [{ ...known, size: fog }] } }, yardSpots.towers)).toMatchObject({ anyClear: false, anyFog: true });
    for (const load of [{ kind: "pending" }, { kind: "failed" }] as const) {
      expect(townView(load, yardSpots.towers)).toMatchObject({ anyClear: false, anyFog: false });
    }
  });
});

describe("the town as the guide sees it", () => {
  const seen = (load: Parameters<typeof townView>[0]) => guideTown(load, townView(load, yardSpots.towers));
  it("S201-AC17: pending and signed out are loading, a failed answer is failed", () => {
    expect(seen({ kind: "pending" }).status).toBe("loading");
    expect(seen({ kind: "signedOut" }).status).toBe("loading");
    expect(seen({ kind: "failed" }).status).toBe("failed");
  });
  it("S201-AC17: no towers is empty; the sample town is ready with clear and fog towers", () => {
    expect(seen({ kind: "ready", world: withTowers(0) }).status).toBe("empty");
    expect(seen({ kind: "ready", world: sample })).toEqual({ status: "ready", anyClear: true, anyFog: true });
  });
});
