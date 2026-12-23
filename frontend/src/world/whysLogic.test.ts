import { describe, expect, it } from "vitest";
import { fetchWhys, sendWhy, type Why, type WhySent, type WhysFetch } from "../api/whys";
import { whyWords as W } from "../data/words/why";
import { FAILED, OFF, UNREAD, afterFailure, dueWhy, withoutDue, readyWith, saveOnce, storedAfterAll, whyCard, withStored } from "./whysLogic";

const why = (company: string, over: Partial<Why> = {}): Why => ({
  id: `why-${company}`,
  company,
  why: "Queues",
  wrong_if: "No queues",
  written_on: "2026-12-07",
  wall_then: { value: "unsurveyed", reason: "sector not stored" },
  world_rules: "world_rules_v2",
  due: null,
  ...over,
});
const answer = (status: number, body: unknown) => async () => new Response(JSON.stringify(body), { status });

describe("whys", () => {
  it("S104-AC1: card lines with and without a why", () => {
    const load = readyWith([why("a")]);
    expect(whyCard(load, "a")).toEqual({ line: "Pinned on 2026-12-07.", lines: { why: "Queues", wrongIf: "No queues" }, button: W.openAgain });
    expect(whyCard(load, "b")).toEqual({ line: W.none, lines: null, button: W.open });
  });
  it("S104-AC6: not read is never no why", () => {
    expect(whyCard(OFF, "a")).toBeNull();
    expect(whyCard(UNREAD, "a")).toBeNull();
    expect(whyCard(FAILED, "a")).toEqual({ line: W.unreadable, lines: null, button: null });
  });
  it("S104-AC2: a stored why goes on top of the old one at once", () => {
    const was = readyWith([why("a"), why("b")]);
    const now = withStored(was, why("a", { why: "New" }));
    expect(whyCard(now, "a")?.lines?.why).toBe("New");
    expect(whyCard(now, "b")?.lines?.why).toBe("Queues");
    expect(whyCard(was, "a")?.lines?.why).toBe("Queues");
    expect(withStored(UNREAD, why("a"))).toBe(UNREAD);
  });
  it("S104-AC6: a failed read is failed, unless the same town's whys were read before", () => {
    const was = readyWith([why("a")]);
    expect(afterFailure(was, true)).toBe(was);
    expect(afterFailure(was, false)).toBe(FAILED);
    expect(afterFailure(UNREAD, true)).toBe(FAILED);
  });
});

describe("a save with no answer", () => {
  const sent = { why: " Queues\n", wrongIf: "No queues" };
  const ok = (...whys: Why[]) => ({ kind: "ok" as const, whys });
  it("S104-AC8: it was stored after all when a new why holds the very words sent", () => {
    expect(storedAfterAll(readyWith([]), ok(why("a")), "a", sent)).toEqual(why("a"));
    expect(storedAfterAll(readyWith([why("a", { id: "old" })]), ok(why("a")), "a", sent)).toEqual(why("a"));
  });
  it("S104-AC8: anything less is not saved", () => {
    expect(storedAfterAll(readyWith([why("a")]), ok(why("a")), "a", sent)).toBeNull(); // the same old why
    expect(storedAfterAll(readyWith([]), ok(why("a", { why: "Other" })), "a", sent)).toBeNull();
    expect(storedAfterAll(readyWith([]), ok(why("b")), "a", sent)).toBeNull();
    expect(storedAfterAll(readyWith([]), { kind: "failed" }, "a", sent)).toBeNull();
    expect(storedAfterAll(UNREAD, ok(why("a")), "a", sent)).toBeNull();
  });
});

describe("one press of Pin it", () => {
  const d = { why: "Queues", wrongIf: "No queues" };
  const none: WhysFetch = { kind: "ok", whys: [] };
  const held: WhysFetch = { kind: "ok", whys: [why("a")] };
  const lost: WhySent = { kind: "failed", signedOut: false };
  const stored: WhySent = { kind: "stored", why: why("a") };
  /** Answers in turn; `sent` counts the writes. */
  const line = (sends: WhySent[], reads: WhysFetch[]) => {
    const l = { sent: 0, send: async () => sends[l.sent++]!, read: async () => reads.shift()! };
    return l;
  };
  it("S104-AC8: after a lost answer and a failed look, a retry looks first and never sends the same words twice", async () => {
    const unsure = new Map();
    const l = line([lost], [{ kind: "failed" }, { kind: "failed" }, held]);
    expect(await saveOnce(l, unsure, readyWith([]), "a", d)).toEqual(lost);
    expect(await saveOnce(l, unsure, readyWith([]), "a", d)).toEqual(lost); // still no answer: nothing is sent
    expect(await saveOnce(l, unsure, readyWith([why("a")]), "a", d)).toEqual(stored); // judged by what was held before
    expect(l.sent).toBe(1);
    expect(unsure.size).toBe(0);
  });
  it("S104-AC8: when the server holds nothing new, the retry sends", async () => {
    const l = line([lost, stored], [none, none]);
    const unsure = new Map();
    expect(await saveOnce(l, unsure, readyWith([]), "a", d)).toEqual(lost);
    expect(await saveOnce(l, unsure, readyWith([]), "a", d)).toEqual(stored);
    expect(l.sent).toBe(2);
  });
  it("S104-AC8: a refusal or a signed-out answer is certain, so nothing is looked up", async () => {
    for (const r of [{ kind: "refused", code: "why_long" }, { kind: "failed", signedOut: true }] as WhySent[]) {
      const unsure = new Map();
      expect(await saveOnce(line([r], []), unsure, readyWith([]), "a", d)).toEqual(r);
      expect(unsure.size).toBe(0);
    }
  });
});

describe("the calls", () => {
  it("S104-AC6: only a whole answer is read; anything else is a failure", async () => {
    expect(await fetchWhys(answer(200, { whys: [why("a")] }))).toEqual({ kind: "ok", whys: [why("a")] });
    for (const f of [answer(500, { error: "failed" }), answer(401, {}), answer(200, {}), answer(200, null), answer(200, { whys: [{ id: "a" }] })]) {
      expect(await fetchWhys(f)).toEqual({ kind: "failed" });
    }
    expect(await fetchWhys(() => Promise.reject(new Error("offline")))).toEqual({ kind: "failed" });
  });
  it("S104-AC7: the words go in the body, never in the address", async () => {
    const seen: [string, RequestInit][] = [];
    const r = await sendWhy("a", "Queues & more", "No queues", async (url, init) => {
      seen.push([String(url), init!]);
      return new Response(JSON.stringify(why("a")), { status: 201 });
    });
    expect(r).toEqual({ kind: "stored", why: why("a") });
    expect(seen[0]![0]).toBe("/api/whys");
    expect(seen[0]![1].signal, "a stalled save ends (S104-AC8)").toBeInstanceOf(AbortSignal);
    expect(JSON.parse(String(seen[0]![1].body))).toEqual({ company: "a", why: "Queues & more", wrong_if: "No queues" });
  });
  it("S104-AC8: every other answer is not saved", async () => {
    const send = (f: typeof fetch) => sendWhy("a", "x", "y", f);
    expect(await send(answer(422, { error: "why_long" }))).toEqual({ kind: "refused", code: "why_long" });
    expect(await send(answer(401, { detail: "Sign in first" }))).toEqual({ kind: "failed", signedOut: true });
    for (const f of [answer(500, { error: "failed" }), answer(404, { error: "not_held" }), answer(403, {}), answer(201, { id: 1 }), async () => new Response("<html>", { status: 502 })]) {
      expect(await send(f)).toEqual({ kind: "failed", signedOut: false });
    }
    expect(await send(() => Promise.reject(new Error("offline")))).toEqual({ kind: "failed", signedOut: false });
  });
});

describe("a look back that is due", () => {
  it("S108-AC2: the card and the Plain view say so only for a why the server says is due", () => {
    const load = readyWith([why("a", { due: "six" }), why("b"), why("c", { due: "nine" as never })]);
    expect(whyCard(load, "a")?.lookBack).toEqual({ line: "Your seal cracked. Look back?", button: "Look back" });
    for (const c of ["b", "c", "none"]) expect(whyCard(load, c)?.lookBack, c).toBeUndefined();
    expect(dueWhy(load, "a")).toMatchObject({ seal: "six", why: { company: "a" } });
    for (const c of ["b", "c", "none"]) expect(dueWhy(load, c), c).toBeNull();
    for (const l of [OFF, UNREAD, FAILED]) expect(dueWhy(l, "a")).toBeNull();
  });
  it("S108-AC4: once kept its seal goes, and no other why's does", () => {
    const load = withoutDue(readyWith([why("a", { due: "six" }), why("b", { due: "twelve" })]), "why-a");
    expect(dueWhy(load, "a")).toBeNull();
    expect(whyCard(load, "a")?.lines).not.toBeNull();
    expect(dueWhy(load, "b")?.seal).toBe("twelve");
    expect(withoutDue(FAILED, "why-a")).toBe(FAILED);
  });
});
