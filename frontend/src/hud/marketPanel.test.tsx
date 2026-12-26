// The marketplace's panel and its presses (S109-AC2 to AC6, AC10, AC11), drawn to text; the browser test walks up to it.
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { followCompany, searchCompanies, stopFollowing, type Followed } from "../api/market";
import { marketWords as W } from "../data/words/market";
import { KnockPlate } from "./KnockPlate";
import { MarketPanel, type MarketPanelProps } from "./MarketPanel";
import { priceParts, refusalLine, textToSend } from "./marketPanelLogic";

const pip: Followed = { id: "f1", name: "Pip's Lemonade", symbol: "PIP.OL", market: "Oslo", held: false, price: { amount: "40", currency: "SEK", as_of: "2026-12-01", source: "made up", reason: null } };
const noop = () => undefined;
const draw = (followed: MarketPanelProps["followed"]) => renderToStaticMarkup(<MarketPanel followed={followed} phone={false} onFollowed={noop} onStopped={noop} onUnsure={noop} onClose={noop} />);
const answer = (status: number, body: unknown = null) => {
  const sent: { url: string; init: RequestInit }[] = [];
  const f = (async (url: string, init: RequestInit) => {
    sent.push({ url, init });
    return new Response(status === 204 ? null : JSON.stringify(body), { status });
  }) as unknown as typeof fetch;
  return { f, sent };
};
const down = (async () => {
  throw new Error("offline");
}) as unknown as typeof fetch;

describe("the marketplace's panel", () => {
  it("S109-AC1: the plate says Look in with its key, and without it on a phone; a tower's plate still says Knock", () => {
    const plate = (building: boolean, phone: boolean) => renderToStaticMarkup(<KnockPlate name="Marketplace" kind={building ? "market" : "tower"} phone={phone} cardOpen={false} onKnock={noop} />);
    expect(plate(true, false)).toContain(">Look in (K)<");
    expect(plate(true, true)).toContain(">Look in<");
    expect(plate(true, true)).toContain('aria-label="Look in: Marketplace"');
    expect(plate(false, true)).not.toContain("Look in");
  });
  it("S109-AC3: 2 to 40 characters after trimming are sent; anything else is refused with one line", () => {
    expect(textToSend(" pip ")).toBe("pip");
    expect(textToSend("é".repeat(40))).toBe("é".repeat(40));
    for (const bad of ["", " ", "p", " p ", "p".repeat(41), "🍋"]) expect(textToSend(bad), bad).toBeNull();
    expect(textToSend("🍋🍋")).toBe("🍋🍋");
  });
  it("S109-AC4: a followed company reads as name, price, currency and day", () => {
    expect(draw([pip]).replace(/\u00a0/g, " ").replace(/&#x27;/g, "'").replace(/<[^>]*>/g, "")).toContain("Pip's Lemonade40.00 SEK, 1 Dec 2026");
  });
  it("S109-AC4: a price that is missing, or lacks its currency or day, is said to be missing with the reason, never 0", () => {
    const none = { ...pip, price: { amount: null, reason: "price is older than 10 days" } };
    expect(priceParts(none)).toEqual({ money: null, line: "No price: price is older than 10 days" });
    expect(priceParts({ ...pip, price: { amount: null } })).toEqual({ money: null, line: "No price: not known" });
    expect(priceParts({ ...pip, price: { ...pip.price, currency: null } })).toEqual({ money: null, line: "No price: not known" });
    expect(priceParts({ ...pip, price: { ...pip.price, as_of: null } })).toEqual({ money: null, line: "No price: not known" });
  });
  it("S109-AC16: a price is chalked on a board; with none there is no board, but mist; following none draws an empty stall", () => {
    expect(draw([pip])).toContain("market-board");
    const none = draw([{ ...pip, price: { amount: null } }]);
    expect(none).toContain("market-mist");
    expect(none).not.toContain("market-board");
    expect(draw([])).toContain("market-picture");
    for (const f of ["loading", "failed", [pip]] as const) expect(draw(f)).not.toContain("market-picture");
  });
  it("S109-AC10: a followed company he now holds keeps its row and says so", () => {
    expect(draw([{ ...pip, held: true }])).toContain("One of your towers");
    expect(draw([pip])).not.toContain("One of your towers");
  });
  it("S109-AC6: every followed company has Stop following, named for it", () => {
    expect(draw([pip])).toContain("Stop following: Pip&#x27;s Lemonade");
  });
  it("S109-AC1: a list not read, a failed one and an empty one read differently", () => {
    const lines = (["loading", "failed", []] as const).map((f) => /data-testid="market-none">([^<]*)</.exec(draw(f))![1]);
    expect(lines).toEqual([W.loading, W.unread, W.none]);
  });
  it("S109-AC11: markup in a name is text", () => {
    const html = draw([{ ...pip, name: '<img src=x onerror="alert(1)">' }]);
    expect(html).not.toContain("<img");
    expect(html).toContain("&lt;img");
  });
  it("S109-AC13: the panel has 35 fixed words or fewer, whatever it shows", () => {
    const count = (lines: readonly string[]) => lines.join(" ").replace(/\{\w+\}/g, " ").trim().split(/\s+/).length;
    const most = (lines: readonly string[]) => Math.max(...lines.map((l) => count([l])));
    const always = count([W.name, W.walkOn, W.label, W.find, W.yours]);
    const found = count([W.follow, W.refused.followed]);
    const list = Math.max(most([W.none, W.loading, W.unread]), count([W.stop, W.refused.held, W.noPrice, W.noReason]));
    const line = most([W.sending, W.followed, W.stopped, W.noMatch, W.noAnswer, W.notFollowed, W.notStopped, ...Object.values(W.refused)]);
    expect(always + found + list + line).toBeLessThanOrEqual(35);
  });
  it("S109-AC5: each refusal has the spec's line; an unknown code or a lost answer says only that it did not work", () => {
    const said = (code: string) => refusalLine({ kind: "refused", code }, "lost");
    expect(["held", "followed", "full", "search_again", "wait"].map(said)).toEqual(["One of your towers", "Already here", "Twelve is the most", "Search again", "Wait a little"]);
    expect(said("no_price")).toBe(W.refused.no_price);
    for (const odd of ["no_answer", "toString", "<b>"]) expect(said(odd)).toBe("lost");
    expect(refusalLine({ kind: "failed" }, "lost")).toBe("lost");
  });
});

describe("the marketplace's presses", () => {
  it("S109-AC2: a search sends the text in the body and hands on the rows in the source's order", async () => {
    const listings = [{ name: "Pip's Lemonade", symbol: "PIP.OL", market: "Oslo" }, { name: "Demo Fund", symbol: "DEMO", market: "US" }];
    const a = answer(200, { listings });
    expect(await searchCompanies("pip", a.f)).toEqual({ kind: "found", listings });
    expect(a.sent[0]!.url).toBe("/api/market/search");
    expect(a.sent[0]!.init.body).toBe('{"text":"pip"}');
  });
  it("S109-AC4, S109-AC5: a follow gives the stored company, or the server's code", async () => {
    expect(await followCompany("PIP.OL", answer(201, pip).f)).toEqual({ kind: "followed", item: pip });
    expect(await followCompany("PIP.OL", answer(409, { error: "held" }).f)).toEqual({ kind: "refused", code: "held" });
    expect(await followCompany("PIP.OL", answer(422, { error: "no_price" }).f)).toEqual({ kind: "refused", code: "no_price" });
  });
  it("S109-AC6: a stop asks with confirm; one already gone is stopped too", async () => {
    const a = answer(204);
    expect(await stopFollowing("a/b", a.f)).toEqual({ kind: "stopped" });
    expect(a.sent[0]!.url).toBe("/api/market/followed/a%2Fb?confirm=true");
    expect(a.sent[0]!.init.method).toBe("DELETE");
    expect(await stopFollowing("x", answer(404, {}).f)).toEqual({ kind: "stopped" });
  });
  it("S109-AC2, S109-AC4: a bad body, a server error or no answer is a failure; a lost sign-in is told apart", async () => {
    for (const f of [answer(200, {}).f, answer(200, { listings: [{ name: 1 }] }).f, answer(502, { error: "no_answer" }).f, answer(500).f, down]) {
      expect(await searchCompanies("pip", f)).toEqual({ kind: "failed" });
    }
    for (const f of [answer(201, {}).f, answer(502, { error: "no_answer" }).f, down]) expect(await followCompany("PIP.OL", f)).toEqual({ kind: "failed" });
    expect(await stopFollowing("x", down)).toEqual({ kind: "failed" });
    expect(await searchCompanies("pip", answer(401).f)).toEqual({ kind: "signedOut" });
  });
});
