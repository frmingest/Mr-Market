// A stored upload asks for the world again and the town is redrawn (S404-AC1, AC6); Esc keeps the towers.
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import type { WorldState } from "../api/world";
import { escKeeps, parseAnswer, redrawsTown } from "../hud/uploadLogic";
import { townPlain } from "./townPlainLogic";
import { townView } from "./townView";
import { worldSource, type LoadDeps, type WorldLoad } from "./worldLoad";
import { yardSpots } from "../places/practice-yard/plan";

describe("after a stored upload", () => {
  const sample = (
    JSON.parse(readFileSync(fileURLToPath(new URL("../../../fixtures/worlds/sample-town.json", import.meta.url)), "utf8")) as Record<string, WorldState>
  )["/world"];
  const town = (n: number): WorldState => ({ ...sample, mode: "real", towers: sample.towers.slice(0, n) });
  const settle = () => new Promise((r) => setTimeout(r, 0));
  /** A world source whose answers the test hands out, one per ask. */
  function rig() {
    const asks: ((n: number | null) => void)[] = [];
    const deps: LoadDeps = {
      fetchWorld: () =>
        new Promise((resolve) => asks.push((n) => resolve(n === null ? { kind: "failed" } : { kind: "ok", world: town(n) }))),
      setTimer: () => 0,
      clearTimer: () => undefined,
    };
    const loads: WorldLoad[] = [];
    const source = worldSource(deps, (l) => loads.push(l));
    const answer = async (i: number, n: number | null) => {
      asks[i](n);
      await settle();
    };
    return { source, asks, loads, answer };
  }
  const drawn = (l: WorldLoad) => [townView(l, yardSpots.towers).towerCount, townPlain(l)] as const;

  it("S404-AC1: a stored upload redraws the town", async () => {
    const r = rig();
    r.source.refresh();
    await r.answer(0, 0);
    const a = parseAnswer(200, { outcome: "stored", holdings_read: 3, zero_skipped: 0, taken_at: "t" });
    expect(redrawsTown(a)).toBe(true);
    r.source.refresh();
    expect(r.loads).toHaveLength(1); // no pending or failed flash while it asks
    await r.answer(1, 3);
    expect(r.loads.map((l) => l.kind)).toEqual(["ready", "ready"]);
    expect(drawn(r.loads[0])[0]).toBe(0);
    expect(drawn(r.loads[1])[0]).toBe(3);
    expect(drawn(r.loads[1])[1]).not.toEqual(drawn(r.loads[0])[1]); // the Plain view too
  });
  it("S404-AC6: a replace redraws the town", async () => {
    expect(redrawsTown(parseAnswer(409, { error: "confirm_needed" }))).toBe(false);
    expect(redrawsTown(parseAnswer(200, { outcome: "stored", holdings_read: 1, zero_skipped: 0, taken_at: "t" }))).toBe(true);
    const r = rig();
    r.source.refresh();
    await r.answer(0, 2);
    r.source.refresh();
    await r.answer(1, 1);
    expect(drawn(r.loads[1])[0]).toBe(1);
  });
  it("S404-AC1: an unchanged, refused or unknown answer asks for no redraw", () => {
    for (const a of [parseAnswer(200, { outcome: "same_file" }), parseAnswer(422, { error: "empty" }), parseAnswer(200, null), parseAnswer(401, {})]) {
      expect(redrawsTown(a), a.kind).toBe(false);
    }
  });
  it("S404-AC1: if the second ask fails twice, the town shows the failure, never the old towers as new", async () => {
    const r = rig();
    r.source.refresh();
    await r.answer(0, 2);
    r.source.refresh();
    await r.answer(1, null);
    await r.answer(2, null);
    expect(r.loads.map((l) => l.kind)).toEqual(["ready", "failed"]);
  });
  it("S404-AC6: a stale answer never draws over a newer one, and nothing lands after the yard closes", async () => {
    const r = rig();
    r.source.refresh();
    r.source.refresh();
    await r.answer(1, 1);
    await r.answer(0, 3);
    expect(r.loads.map((l) => drawn(l)[0])).toEqual([1]);
    r.source.refresh();
    r.source.stop();
    await r.answer(2, 2);
    expect(r.loads).toHaveLength(1);
  });
  it("S404-AC6: Esc keeps the towers only while the question is open", () => {
    expect(escKeeps("Escape", true)).toBe(true);
    expect(escKeeps("Escape", false)).toBe(false);
    expect(escKeeps("Enter", true)).toBe(false);
  });
});
