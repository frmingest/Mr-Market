// S112-AC15: the lines travel from the page to the tower card. Walking to a tower takes CI minutes (the @slow
// journey does it), so here the page is rendered with a card already knocked open and the marks already read.
import { renderToStaticMarkup } from "react-dom/server";
import { afterAll, describe, expect, it, vi } from "vitest";
import WorldPage from "./WorldPage";

vi.mock("./StartGuard", () => ({ StartGuard: () => null, webglSupported: () => true }));
vi.mock("./useReach", async () => {
  const marks = {
    kind: "ready",
    marks: { rules_version: "returns_record_v1", as_of: "2026-12-01", towers: [{ id: "a", report: { published_on: "2026-11-20", new: true }, returns: { tier: "mixed", good_years: 4, years: 5, hurdle: "0.10", reason: null, year_end: "2025-12-31" } }] },
  };
  const none = () => undefined;
  return {
    useReach: () => ({
      shapes: null, panels: {}, storm: { on: false }, stands: null, peopleDrawn: false, setPeopleDrawn: none,
      land: { id: null, name: null, move: null, facts: null, busy: false, phase: "idle", tower: null, spot: null, failed: false, focusKnock: false, skip: none, goOut: none, goIn: none, sceneDrawn: none, placeHero: none, cannotShow: none, knockFocused: none },
      onLand: false, near: null, inside: { open: null, lookIn: none, close: none },
      card: { id: "a", title: "A Company", walls: { head: "Granite walls, strong.", reason: "made up" }, size: { head: "A medium tower.", reason: "made up" }, cart: null },
      knock: none, closeCard: none, cardExtra: [], fourDays: false, closeFourDays: none, spotOpen: false, setSpotOpen: none, marks,
    }),
  };
});
vi.stubGlobal("window", { matchMedia: () => ({ matches: false }), devicePixelRatio: 1, innerWidth: 1280, innerHeight: 800, location: { search: "" }, addEventListener: () => undefined, removeEventListener: () => undefined });
vi.stubGlobal("localStorage", { getItem: () => null, setItem: () => undefined });
afterAll(() => vi.unstubAllGlobals());

describe("from the page to the card", () => {
  it("S112-AC15, S112-AC2, S112-AC14: the page's card reads the raven's line and the record's, after the wall's", () => {
    const html = renderToStaticMarkup(<WorldPage />).replace(/\u00a0/g, " ");
    const added = html.slice(html.indexOf('data-testid="tower-card-marks"'), html.indexOf("tower-card-buttons"));
    expect(added).toContain("New yearly report, published 20 Nov 2026");
    expect(added).toContain("Returns record (proxy): 4 of 5 years at 10% or better");
    expect(html.indexOf("tower-card-marks")).toBeGreaterThan(html.indexOf("tower-card-walls"));
  });
});
