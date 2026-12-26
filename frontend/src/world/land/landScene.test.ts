// S103-AC4, AC6, AC14: the land hands each part it draws this company's own facts, at the plan's spots.
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { landPlan } from "../../places/holding-land/plan";

const drawn = vi.hoisted(() => new Map<string, Record<string, unknown>>());
const spy = vi.hoisted(() => (name: string) => (props: Record<string, unknown>) => (drawn.set(name, props), null));
vi.mock("../Daylight", () => ({ Daylight: spy("Daylight") }));
vi.mock("../SkyDome", () => ({ SkyDome: spy("SkyDome") }));
vi.mock("../YardGround", () => ({ YardGround: spy("YardGround") }));
vi.mock("../Towers", () => ({ Towers: spy("Towers") }));
vi.mock("../WhyMarks", () => ({ WhyMarks: spy("WhyMarks") }));
vi.mock("../Walker", () => ({ Walker: spy("Walker") }));
vi.mock("../Dressing", () => ({ Dressing: spy("Dressing") }));
vi.mock("../MrMarket", () => ({ MrMarket: spy("MrMarket") }));
vi.mock("./WallStone", () => ({ WallStone: spy("WallStone") }));

import { landFacts, type LandTower } from "./goLogic";
import LandScene from "./LandScene";

const company = (wall: string | null, mood: string): LandTower => ({ id: "t", name: "Testco", wall: { value: wall }, size: { value: "small" }, mood: { value: mood } });

describe("S103 the land's scene", () => {
  it("S103-AC4, S103-AC6: the stone, the pose and the dressing drawn are this company's, for a known wall, a fund and an unknown", () => {
    // The intrinsic 3D tags are only names here; React warns that a browser does not know them.
    const quiet = vi.spyOn(console, "error").mockImplementation(() => {});
    for (const [wall, kind, mood] of [["timber", "ladder", "gloomy"], ["not_applicable", "bare", "giddy"], [null, "haze", "masked"]] as const) {
      drawn.clear();
      const facts = landFacts(company(wall, mood), false);
      renderToStaticMarkup(createElement(LandScene, { tier: "phone", shadowMapSize: 0, facts, whys: { kind: "off" } }));
      expect(drawn.get("WallStone")).toMatchObject({ stone: { kind }, batchKey: `t:${wall ?? "unknown"}` });
      expect(drawn.get("MrMarket")).toMatchObject({ look: mood, at: landPlan.cart });
      expect(drawn.get("Dressing")).toMatchObject({ pieces: facts.pieces });
      expect(drawn.has("Walker")).toBe(true);
    }
    quiet.mockRestore();
  });
});
