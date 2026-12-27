// S323-AC6: the business travels from the page to the tower card. As in marksWiring.test.tsx, the page is rendered with a
// card already knocked open, and here with the businesses already read: the button's words are the logic's own.
import { renderToStaticMarkup } from "react-dom/server";
import { afterAll, describe, expect, it, vi } from "vitest";
import WorldPage from "./WorldPage";

vi.mock("./StartGuard", () => ({ StartGuard: () => null, webglSupported: () => true }));
vi.mock("./useReach", () => {
  const none = () => undefined;
  return {
    useReach: () => ({
      shapes: null, panels: {}, storm: { on: false }, stands: null, peopleDrawn: false, setPeopleDrawn: none,
      land: { id: null, name: null, move: null, facts: null, busy: false, phase: "idle", tower: null, spot: null, failed: false, focusKnock: false, skip: none, goOut: none, goIn: none, sceneDrawn: none, placeHero: none, cannotShow: none, knockFocused: none },
      onLand: false, near: null, inside: { open: null, lookIn: none, close: none },
      card: { id: "a", title: "A Company", walls: { head: "Granite walls, strong.", reason: "made up" }, size: { head: "A medium tower.", reason: "made up" }, cart: null },
      knock: none, closeCard: none, cardExtra: [], fourDays: false, closeFourDays: none, spotOpen: false, setSpotOpen: none, marks: { kind: "off" },
    }),
  };
});
vi.mock("./useBusinesses", async () => {
  const { UNREAD, afterRead, businessLabel, spokenLabel } = await import("./businessLogic");
  const read = afterRead(UNREAD, { kind: "ok", companies: [{ id: "a", business: "Energy", origin: "picked", on: "2026-12-27", old: false, looked_up: null }] }, false);
  const of = (id: string) => {
    const label = businessLabel(read, id);
    return label === null ? null : { label, spoken: spokenLabel(label), press: () => undefined };
  };
  return { useBusinesses: () => ({ of, panel: null }) };
});
vi.stubGlobal("window", { matchMedia: () => ({ matches: false }), devicePixelRatio: 1, innerWidth: 1280, innerHeight: 800, location: { search: "" }, addEventListener: () => undefined, removeEventListener: () => undefined });
vi.stubGlobal("localStorage", { getItem: () => null, setItem: () => undefined });
afterAll(() => vi.unstubAllGlobals());

describe("from the page to the card", () => {
  it("S323-AC6: the page's open card has one button, spoken with what pressing does", () => {
    const html = renderToStaticMarkup(<WorldPage />);
    expect(html.match(/, change business/g)).toHaveLength(1);
    expect(html).toContain('aria-label="Energy, change business">Energy</button>');
  });
});
