// The Genie's panel rules and its flow (S408-T7), with a made-up api and clock. Made-up companies only.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fetchGenie, fetchReading, sendWish, type Company, type Genie, type ListFetch, type Reading, type WishAnswer } from "../api/genie";
import { genieWords as W } from "../data/words/genie";
import { libraryWords } from "../data/words/library";
import { dayText } from "../data/format";
import { createGenieSession, genieMood, helperLine, linesOf, mayStudy, rowLine, statusText, waitingCount, type GenieApi } from "./geniePanelLogic";

const company = (id: string, over: Partial<Company> = {}): Company => ({ id, name: `Pip ${id}`, state: "can", reason: null, year: 2025, reading_on: null, ...over });
const genie = (companies: Company[], over: Partial<Genie> = {}): Genie => ({ on: true, helper: "ready", companies, ...over });
const reading: Reading = {
  made_on: "2026-12-27",
  model: "qwen3:14b",
  current: true,
  older: false,
  left_out: 0,
  parts: { strong: [{ text: "Cash grew.", facts: [2, 1] }], weak: [], missing: [], ask_next: [] },
  facts: [{ number: 1, text: "Cash one", known: true }, { number: 2, text: "Cash two", known: true }],
};

describe("what the panel says", () => {
  it("S408-AC1: the helper's state in the spec's words; an unknown one is not shown as awake", () => {
    const say = (helper: Genie["helper"]) => helperLine(genie([], { helper }));
    expect([say("ready"), say("busy"), say("unknown")]).toEqual(["Awake", "Awake", "Not heard from yet"]);
    expect(say("something_new" as Genie["helper"])).toBe("Not heard from yet");
  });
  it("S408-AC9: asleep, no Ollama, no model; a wish is only said to wait when one does", () => {
    const say = (helper: Genie["helper"], state: Company["state"]) => helperLine(genie([company("a", { state })], { helper }));
    expect(say("asleep", "asked")).toBe("Your computer is asleep. The wish waits.");
    expect(say("asleep", "can")).toBe("Your computer is asleep.");
    expect(say("no_ollama", "asked")).toBe("Ollama is not running");
    expect(say("no_model", "can")).toBe("The model is missing");
  });
  it("S408-AC11: with no helper key the lamp is cold, whatever the helper last said", () => {
    expect(helperLine(genie([], { on: false }))).toBe("The lamp is cold. No helper is set up.");
    expect(genieMood(genie([], { on: false }))).toBe("cold");
  });
  it("S408-AC1: the picture is awake only for a helper heard to be awake", () => {
    expect((["ready", "busy", "asleep", "no_ollama", "no_model", "unknown"] as const).map((helper) => genieMood(genie([], { helper })))).toEqual(["awake", "awake", "dozing", "dozing", "dozing", "faint"]);
    expect(genieMood("loading")).toBe("faint");
    expect(genieMood("failed")).toBe("faint");
  });
  it("S408-AC2: a row for each state: S110's own reasons, current, waiting", () => {
    const line = (over: Partial<Company>) => rowLine(company("a", over));
    for (const reason of ["not_read", "refused", "not_oslo", "fund", "exchange_unknown"] as const) expect(line({ state: "cannot", reason })).toBe(libraryWords.states[reason]);
    expect(line({ state: "cannot", reason: "too_old", year: 2023 })).toBe("2023, too old");
    expect(line({ state: "current", reading_on: "2026-12-27" })).toBe(`Studied. Nothing new since ${dayText("2026-12-27")}`);
    expect(line({ state: "asked" })).toBe(W.queued);
    expect(line({ state: "running" })).toBe(W.running);
    expect(line({ state: "can" })).toBe("2025");
    expect(line({ state: "cannot", reason: null })).toBe(W.whyUnknown);
    expect(line({ state: "new_thing" as Company["state"] })).toBe(W.whyUnknown);
  });
  it("S408-AC10: a failure says the magic fizzled and why, and only a press asks again", () => {
    for (const reason of ["timeout", "ollama_failed", "cut_short", "bad_shape", "restored"] as const) {
      expect(rowLine(company("a", { state: "failed", reason }))).toBe(`The magic fizzled. ${W.reasons[reason]}`);
    }
    expect(rowLine(company("a", { state: "failed", reason: null }))).toBe(`The magic fizzled. ${W.whyUnknown}`);
  });
  it("S408-AC2: only one that can be studied, or has failed, gets a button, and only with a helper set up", () => {
    const states = ["can", "failed", "cannot", "current", "asked", "running"] as const;
    expect(states.map((state) => mayStudy(genie([]), company("a", { state })))).toEqual([true, true, false, false, false, false]);
    expect(mayStudy(genie([], { on: false }), company("a"))).toBe(false);
  });
  it("S408-AC6: each line carries its own figures, in the order it names them; a number not sent gives nothing", () => {
    expect(linesOf(reading, "strong")).toEqual([{ text: "Cash grew.", figures: [{ text: "Cash two", known: true }, { text: "Cash one", known: true }] }]);
    expect(linesOf({ ...reading, parts: { ...reading.parts, weak: [{ text: "x", facts: [9] }] } }, "weak")).toEqual([{ text: "x", figures: [] }]);
  });
  it("S408-AC6: a figure that is not known is told apart, and so is one that does not say", () => {
    const facts = [{ number: 1, text: "Borrowings: not found", known: false }, { number: 2, text: "Cash" }] as Reading["facts"];
    expect(linesOf({ ...reading, facts }, "strong")[0]!.figures.map((f) => f.known)).toEqual([false, false]);
  });
  it("S408-AC2: a current one with no day says ?, never a sentence cut off", () => {
    expect(rowLine(company("a", { state: "current" }))).toBe("Studied. Nothing new since ?");
  });
  it("S408-AC5: beside an open scroll or the stored ones it does not say nothing is read", () => {
    const list = genie([company("a", { state: "asked" })]);
    const at = (step: "study" | "reading" | "told") => statusText({ list, step, book: null, notice: "", sending: false, stale: false, resulted: false, signedOut: false });
    expect([at("study"), at("reading"), at("told")]).toEqual(["1 waiting. Nothing is read yet.", "1 waiting.", "1 waiting."]);
  });
  it("S408-AC10: the failure words", () => {
    expect([W.reasons.bad_shape, W.reasons.restored]).toEqual(["Answer unreadable.", "Lost on restore."]);
  });
  it("S408-AC5: waiting counts wishes asked and at work", () => {
    expect(waitingCount(genie([company("a", { state: "asked" }), company("b", { state: "running" }), company("c")]))).toBe(2);
    expect(waitingCount("loading")).toBe(0);
  });
});

/** An api whose answers are set by the test, and what it was asked. */
function fake(first: Genie) {
  const state = { list: { kind: "ok", genie: first } as ListFetch, wish: { kind: "asked", asked: 1 } as WishAnswer, reads: 0, wishes: [] as unknown[], signals: [] as AbortSignal[] };
  const api: GenieApi = {
    list: async (signal) => (state.reads++, state.signals.push(signal!), state.list),
    reading: async () => ({ kind: "ok", reading }),
    wish: async (w) => (state.wishes.push(w), state.wish),
  };
  return { api, state };
}
const tick = (ms = 0) => vi.advanceTimersByTimeAsync(ms);

describe("the panel's flow", () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());
  const two = genie([company("a", { state: "asked" }), company("b", { state: "asked" }), company("c", { state: "current", reading_on: "2026-12-20" })]);

  it("S408-AC1: opening reads the list once and asks for nothing", async () => {
    const { api, state } = fake(genie([company("a")]));
    const s = createGenieSession(api);
    s.start();
    await tick(10_000);
    expect([state.reads, state.wishes]).toEqual([1, []]);
    expect(s.get().step).toBe("home");
  });
  it("S408-AC5: two waiting is said before the first result, and results show unasked", async () => {
    const { api, state } = fake(genie([company("a"), company("b"), company("c", { state: "current", reading_on: "2026-12-20" })]));
    const s = createGenieSession(api);
    s.start();
    await tick();
    state.wish = { kind: "asked", asked: 2 };
    state.list = { kind: "ok", genie: two };
    s.wish({ all: true });
    await tick();
    expect(state.wishes).toEqual([{ all: true }]);
    expect(s.status()).toBe("2 waiting. Nothing is read yet.");
    state.list = { kind: "ok", genie: genie([company("a", { state: "current", reading_on: "2026-12-27" }), company("b", { state: "running" })]) };
    await tick(3000);
    expect(s.status()).toBe("Studied: Pip a. 1 waiting.");
    expect(state.wishes).toHaveLength(1);
  });
  it("S408-AC5: a double press sends once", async () => {
    const { api, state } = fake(genie([company("a")]));
    const s = createGenieSession(api);
    s.start();
    await tick();
    s.wish({ all: true });
    s.wish({ all: true });
    s.wish({ company: "a" });
    await tick();
    expect(state.wishes).toHaveLength(1);
  });
  it("S408-AC5: none to ask says so; none held says upload first and sends nothing", async () => {
    const { api, state } = fake(genie([company("a", { state: "current" })]));
    const s = createGenieSession(api);
    s.start();
    await tick();
    state.wish = { kind: "refused", error: "nothing_new" };
    s.wish({ all: true });
    await tick();
    expect(s.status()).toBe("Nothing new to study");
    state.list = { kind: "ok", genie: genie([]) };
    const empty = createGenieSession(api);
    empty.start();
    await tick();
    empty.wish({ all: true });
    await tick();
    expect(empty.status()).toBe("Upload holdings first");
    expect(state.wishes).toHaveLength(1);
  });
  it("S408-AC2: a single wish for one already current says the reading's day", async () => {
    const { api, state } = fake(genie([company("a", { reading_on: "2026-12-20" })]));
    const s = createGenieSession(api);
    s.start();
    await tick();
    state.wish = { kind: "refused", error: "nothing_new" };
    s.wish({ company: "a" });
    await tick();
    expect(s.status()).toBe(`Studied. Nothing new since ${dayText("2026-12-20")}`);
  });
  it("S408-AC11: a wish refused as off says the lamp is cold; a lost one says it did not arrive", async () => {
    const { api, state } = fake(genie([company("a")]));
    const s = createGenieSession(api);
    s.start();
    await tick();
    state.wish = { kind: "refused", error: "off" };
    s.wish({ company: "a" });
    await tick();
    expect(s.status()).toBe(W.cold);
    state.wish = { kind: "failed" };
    s.wish({ company: "a" });
    await tick();
    expect(s.status()).toBe(W.notSent);
  });
  it("S408-AC9: it looks every three seconds only while something waits and the tab is seen", async () => {
    const { api, state } = fake(two);
    const s = createGenieSession(api);
    s.start();
    await tick();
    await tick(2999);
    expect(state.reads).toBe(1);
    await tick(1);
    expect(state.reads).toBe(2);
    s.setVisible(false);
    await tick(30_000);
    expect(state.reads).toBe(2);
    s.setVisible(true);
    await tick(3000);
    expect(state.reads).toBe(3);
    state.list = { kind: "ok", genie: genie([company("a", { state: "current" })]) };
    await tick(3000);
    await tick(30_000);
    expect(state.reads).toBe(4);
  });
  it("S408-AC14: closing cancels the next look and the one on its way", async () => {
    const { api, state } = fake(two);
    const s = createGenieSession(api);
    s.start();
    await tick();
    s.stop();
    await tick(30_000);
    expect(state.reads).toBe(1);
    expect(state.signals[0]!.aborted).toBe(true);
  });
  it("S408-AC6: the next look does not cancel a scroll still on its way; closing does", async () => {
    const { api } = fake(genie([company("a", { state: "running", reading_on: "2026-12-20" })]));
    let signal: AbortSignal | undefined;
    api.reading = (_, cancel) => ((signal = cancel), new Promise(() => undefined));
    const s = createGenieSession(api);
    s.start();
    await tick();
    s.open("a");
    await tick(6000);
    expect(signal!.aborted).toBe(false);
    s.stop();
    expect(signal!.aborted).toBe(true);
  });
  it("S408-AC9: a look that fails keeps the last state, says so, and looks again", async () => {
    const { api, state } = fake(two);
    const s = createGenieSession(api);
    s.start();
    await tick();
    state.list = { kind: "failed" };
    await tick(3000);
    expect(s.get().list).toEqual(two);
    expect(s.status()).toContain(W.stale);
    state.list = { kind: "ok", genie: two };
    await tick(3000);
    expect(s.status()).not.toContain(W.stale);
  });
  it("S408-AC1: a first look that fails says the lamp did not answer; going on looks again", async () => {
    const { api, state } = fake(genie([company("a")]));
    state.list = { kind: "failed" };
    const s = createGenieSession(api);
    s.start();
    await tick();
    expect(s.get().list).toBe("failed");
    state.list = { kind: "ok", genie: genie([company("a")]) };
    s.go("study");
    await tick();
    expect(waitingCount(s.get().list)).toBe(0);
    expect(typeof s.get().list).toBe("object");
  });
  it("S408-AC6: opening a company reads its stored reading; back returns to the list it came from", async () => {
    const { api } = fake(genie([company("a", { state: "current", reading_on: "2026-12-27" })]));
    const s = createGenieSession(api);
    s.start();
    await tick();
    s.go("told");
    s.open("a");
    await tick();
    expect(s.get().step).toBe("reading");
    expect(s.get().book).toEqual({ id: "a", name: "Pip a", reading });
    s.back();
    expect(s.get().step).toBe("told");
    s.back();
    expect(s.get().step).toBe("home");
  });
});

describe("the three requests", () => {
  const give = (status: number, body: unknown) => (async () => new Response(JSON.stringify(body), { status })) as unknown as typeof fetch;
  const offline = (async () => Promise.reject(new Error("offline"))) as unknown as typeof fetch;

  it("S408-AC1: a bad or partial list is a failure, never an empty town", async () => {
    const good = genie([company("a")]);
    expect(await fetchGenie(undefined, give(200, good))).toEqual({ kind: "ok", genie: good });
    expect(await fetchGenie(undefined, give(401, {}))).toEqual({ kind: "signedOut" });
    for (const f of [offline, give(404, {}), give(500, {}), give(200, null), give(200, {}), give(200, { ...good, companies: [{ id: "a" }] }), give(200, { ...good, on: "yes" })]) {
      expect(await fetchGenie(undefined, f)).toEqual({ kind: "failed" });
    }
  });
  it("S408-AC6: a reading is checked whole; none stored is told apart", async () => {
    expect(await fetchReading("a", undefined, give(200, reading))).toEqual({ kind: "ok", reading });
    expect(await fetchReading("a", undefined, give(404, { error: "no_reading" }))).toEqual({ kind: "none" });
    for (const f of [offline, give(500, {}), give(200, {}), give(200, { ...reading, parts: { strong: [] } }), give(200, { ...reading, facts: null })]) {
      expect(await fetchReading("a", undefined, f)).toEqual({ kind: "failed" });
    }
  });
  it("S408-AC5: a wish is json, and each answer has its kind", async () => {
    let sent: RequestInit | undefined;
    const f = (async (_: string, init: RequestInit) => ((sent = init), new Response(JSON.stringify({ asked: 2 }), { status: 202 }))) as unknown as typeof fetch;
    expect(await sendWish({ all: true }, f)).toEqual({ kind: "asked", asked: 2 });
    expect(sent).toMatchObject({ method: "POST", body: '{"all":true}', headers: { "Content-Type": "application/json" } });
    expect(await sendWish({ all: true }, give(409, { error: "off" }))).toEqual({ kind: "refused", error: "off" });
    expect(await sendWish({ all: true }, give(401, {}))).toEqual({ kind: "signedOut" });
    for (const g of [offline, give(500, {}), give(202, {}), give(409, {})]) expect(await sendWish({ all: true }, g)).toEqual({ kind: "failed" });
  });
});
