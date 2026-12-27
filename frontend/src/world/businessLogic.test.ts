// S323-AC5, AC6: what the button and the panel read, the practice town without either, and the calls behind them.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { fetchBusinesses, sendBusiness, type Business } from "../api/businesses";
import { businessWords as W } from "../data/words/business";
import { OFF, UNREAD, afterRead, businessLabel, sourceLine, spokenLabel, takeBackLabel, withStored } from "./businessLogic";

const row = (over: Partial<Business> = {}): Business => ({ id: "a", business: "Consumer Staples", origin: "looked_up", on: "2026-12-20", old: false, looked_up: "Consumer Staples", ...over });
const ready = (...rows: Business[]) => afterRead(UNREAD, { kind: "ok", companies: rows }, false);
const spaces = (s: string | null) => s?.replace(/\u00a0/g, " ") ?? null;
const answer = (status: number, body: unknown) => (async () => new Response(JSON.stringify(body), { status })) as typeof fetch;

describe("a tower's business", () => {
  it("S323-AC6: the card says it in words: the name, spoken with what pressing does", () => {
    expect(businessLabel(ready(row()), "a")).toBe("Consumer Staples");
    expect(spokenLabel("Consumer Staples")).toBe("Consumer Staples, change business");
  });
  it("S323-AC6: unknown says so, and so does a company the answer does not list", () => {
    expect(businessLabel(ready(row({ business: null, origin: null, on: null, looked_up: null })), "a")).toBe("Business unknown");
    expect(businessLabel(ready(), "a")).toBe("Business unknown");
  });
  it("S323-AC6: an old lookup adds old, as the server says; a pick is never old there", () => {
    expect(businessLabel(ready(row({ old: true })), "a")).toBe("Consumer Staples, old");
    expect(businessLabel(ready(row({ origin: "picked", old: false })), "a")).toBe("Consumer Staples");
  });
  it("S323-AC6: a failed read says not read; no button before the first answer", () => {
    expect(businessLabel(afterRead(UNREAD, { kind: "failed" }, false), "a")).toBe("Business not read");
    expect(businessLabel(UNREAD, "a")).toBeNull();
  });
  it("S323-AC6: the practice town has none, whatever answers", () => {
    expect(businessLabel(OFF, "a")).toBeNull();
    expect(afterRead(OFF, { kind: "ok", companies: [row()] }, false)).toBe(OFF);
    expect(withStored(OFF, row())).toBe(OFF);
  });
  it("S323-AC6: whose it is and the day: your pick, or Yahoo Finance; nothing when unknown", () => {
    expect(spaces(sourceLine(row()))).toBe("Yahoo Finance, 20 Dec 2026");
    expect(spaces(sourceLine(row({ origin: "picked", on: "2026-12-27" })))).toBe("your pick, 27 Dec 2026");
    expect(sourceLine(row({ business: null, origin: null }))).toBeNull();
    expect(sourceLine(row({ on: null }))).toBe("Yahoo Finance");
    expect(sourceLine(undefined)).toBeNull();
  });
  it("S323-AC5: a stored pick shows at once, and a later failed read does not take it away", () => {
    const picked = row({ business: "Energy", origin: "picked" });
    expect(businessLabel(withStored(ready(row()), picked), "a")).toBe("Energy");
    expect(businessLabel(afterRead(withStored(ready(row()), picked), { kind: "failed" }, true), "a")).toBe("Energy");
    const afterFailed = withStored(afterRead(UNREAD, { kind: "failed" }, false), picked);
    expect([businessLabel(afterFailed, "a"), businessLabel(afterFailed, "b")]).toEqual(["Energy", "Business not read"]);
  });
  it("S323-AC5: a pick is taken back to the looked-up one, or only cleared when nothing was looked up", () => {
    expect(takeBackLabel(row({ origin: "picked" }))).toBe("Use the looked-up one");
    expect(takeBackLabel(row({ origin: "picked", looked_up: null }))).toBe("Clear my pick");
    expect(takeBackLabel(row())).toBeNull();
    expect(takeBackLabel(row({ business: null, origin: null, on: null, looked_up: null }))).toBeNull();
    expect(takeBackLabel(undefined)).toBeNull();
  });
  it("S323-AC5: the twelve offered are the contract's twelve", () => {
    const contract = JSON.parse(readFileSync(resolve(__dirname, "../../../contract/openapi.json"), "utf8"));
    expect([...W.names]).toEqual(contract.components.schemas.BusinessV1.properties.business.anyOf[0].enum);
  });
  it("S323-AC5: a pick and its undoing are sent as the name, or null; anything but the row is a failed save", async () => {
    const sent: [string, string][] = [];
    const keeps = (async (url: string, init: RequestInit) => {
      sent.push([url, String(init.body)]);
      return new Response(JSON.stringify(row()), { status: 200 });
    }) as unknown as typeof fetch;
    expect((await sendBusiness("a", "Energy", keeps)).kind).toBe("stored");
    await sendBusiness("a", null, keeps);
    expect(sent).toEqual([["/api/businesses/a", '{"business":"Energy"}'], ["/api/businesses/a", '{"business":null}']]);
    for (const bad of [answer(500, { error: "failed" }), answer(401, {}), answer(200, { odd: true }), (async () => Promise.reject(new TypeError("offline"))) as typeof fetch])
      expect(await sendBusiness("a", "Energy", bad)).toEqual({ kind: "failed" });
  });
  it("S323-AC6: a bad answer is a failed read, never an unknown business", async () => {
    for (const bad of [answer(404, {}), answer(200, { companies: [{ id: "a" }] }), answer(200, {})])
      expect(await fetchBusinesses(bad)).toEqual({ kind: "failed" });
    expect(await fetchBusinesses(answer(200, { companies: [row()] }))).toEqual({ kind: "ok", companies: [row()] });
  });
});
