import { describe, expect, it, vi } from "vitest";
import { fetchWhatChanged, looksLikeAnswer } from "./whatChanged";

const reply = (status: number, body?: unknown) =>
  vi.fn(async () => new Response(body === undefined ? null : JSON.stringify(body), { status }));
const ANSWER = { today: "2026-12-08", since: "2026-12-07", cards: [{ tower: "ash", was: "cheery", now: "gloomy", right: "price", changed: null }] };

describe("api/whatChanged", () => {
  it("S105-AC1: asks since the last look's day, same-origin, a GET with no body", async () => {
    const f = reply(200, ANSWER);
    expect(await fetchWhatChanged("2026-12-07", undefined, f as unknown as typeof fetch)).toEqual(ANSWER);
    const [url, init] = f.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("/api/what-changed?since=2026-12-07");
    expect(init.method ?? "GET").toBe("GET");
    expect(init.body).toBeUndefined();
    expect(init.credentials).toBe("same-origin");
  });
  it("S105-AC2: no last look asks with no since", async () => {
    const f = reply(200, { today: "2026-12-08", since: null, cards: [] });
    await fetchWhatChanged(null, undefined, f as unknown as typeof fetch);
    expect((f.mock.calls[0] as unknown as [string])[0]).toBe("/api/what-changed");
  });
  it("S105-AC2: sample mode's 404, a 401, a 500, a bad body or no network is no answer", async () => {
    for (const f of [reply(404, { detail: "No snapshots in sample mode" }), reply(401), reply(500), reply(200, { cards: "x" })]) {
      expect(await fetchWhatChanged("2026-12-07", undefined, f as unknown as typeof fetch)).toBeNull();
    }
    const down = vi.fn(async () => {
      throw new TypeError("offline");
    });
    expect(await fetchWhatChanged("2026-12-07", undefined, down as unknown as typeof fetch)).toBeNull();
  });
  it("S105-AC2: the shape check wants two days or nulls and cards that name a tower", () => {
    expect(looksLikeAnswer(ANSWER)).toBe(true);
    expect(looksLikeAnswer({ today: null, since: null, cards: [] })).toBe(true);
    expect(looksLikeAnswer({ today: 7, since: null, cards: [] })).toBe(false);
    expect(looksLikeAnswer({ today: null, since: null, cards: [{ tower: 3 }] })).toBe(false);
    expect(looksLikeAnswer(null)).toBe(false);
  });
});
