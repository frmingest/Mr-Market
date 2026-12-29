import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fetchWorld, looksLikeWorld, type WorldFetch, type WorldState } from "../api/world";
import { ATTEMPTS, PENDING, TIMEOUT_MS, loadWorld, type LoadDeps } from "./worldLoad";

const world: WorldState = {
  as_of: "2026-12-01",
  mode: "sample",
  note: "Practice town",
  places: [],
  rules_version: { world_rules: "v1", mood: "mood_v1" },
  towers: [
    {
      id: "PIPLEM",
      name: "Pip's Lemonade",
      size: { value: "small", source: "rules v1", as_of: "2026-12-01" },
      wall: { value: "brick", source: "rules v1", as_of: "2026-12-01" },
      mood: { value: "masked", reason: "No worth guess yet" },
      worth_range: { low: null, middle: null, high: null, reason: "not stored" },
      price: { amount: null, reason: "no price" },
    },
  ],
};

const deps = (results: Array<WorldFetch | "hang">): LoadDeps & { calls: number } => {
  const d = {
    calls: 0,
    fetchWorld: (signal: AbortSignal) => {
      const r = results[d.calls++] ?? { kind: "failed" };
      if (r === "hang") return new Promise<WorldFetch>((res) => signal.addEventListener("abort", () => res({ kind: "failed" })));
      return Promise.resolve(r);
    },
    setTimer: (fn: () => void, ms: number) => setTimeout(fn, ms),
    clearTimer: (h: unknown) => clearTimeout(h as ReturnType<typeof setTimeout>),
  };
  return d;
};

describe("world load", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it("S302-AC12: starts pending", () => {
    expect(PENDING).toEqual({ kind: "pending" });
  });

  it("S302-AC12: an answer on the first try is ready, one call", async () => {
    const d = deps([{ kind: "ok", world }]);
    await expect(loadWorld(d)).resolves.toEqual({ kind: "ready", world });
    expect(d.calls).toBe(1);
  });

  it("S302-AC12: a failure retries once, then succeeds", async () => {
    const d = deps([{ kind: "failed" }, { kind: "ok", world }]);
    await expect(loadWorld(d)).resolves.toEqual({ kind: "ready", world });
    expect(d.calls).toBe(2);
  });

  it("S302-AC12: two failures are failed, never a third try", async () => {
    const d = deps([{ kind: "failed" }, { kind: "failed" }, { kind: "ok", world }]);
    await expect(loadWorld(d)).resolves.toEqual({ kind: "failed" });
    expect(d.calls).toBe(ATTEMPTS);
    expect(ATTEMPTS).toBe(2);
  });

  it("S302-AC12: a 10 s timeout counts as a failure and retries once", async () => {
    expect(TIMEOUT_MS).toBe(10_000);
    const d = deps(["hang", "hang"]);
    const p = loadWorld(d);
    await vi.advanceTimersByTimeAsync(TIMEOUT_MS - 1);
    expect(d.calls).toBe(1);
    await vi.advanceTimersByTimeAsync(1);
    expect(d.calls).toBe(2);
    await vi.advanceTimersByTimeAsync(TIMEOUT_MS);
    await expect(p).resolves.toEqual({ kind: "failed" });
  });

  it("S302-AC12: a timeout then an answer is ready", async () => {
    const d = deps(["hang", { kind: "ok", world }]);
    const p = loadWorld(d);
    await vi.advanceTimersByTimeAsync(TIMEOUT_MS);
    await expect(p).resolves.toEqual({ kind: "ready", world });
  });

  it("S302-AC12: signed out stops at once, no retry", async () => {
    const d = deps([{ kind: "signedOut" }, { kind: "ok", world }]);
    await expect(loadWorld(d)).resolves.toEqual({ kind: "signedOut" });
    expect(d.calls).toBe(1);
  });
});

describe("fetch world", () => {
  const res = (status: number, body: unknown) =>
    Promise.resolve(new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } }));

  it("S302-AC12: asks /api/world same-origin and returns the answer", async () => {
    const f = vi.fn(() => res(200, world));
    await expect(fetchWorld(undefined, f as unknown as typeof fetch)).resolves.toEqual({ kind: "ok", world });
    expect(f).toHaveBeenCalledWith("/api/world", expect.objectContaining({ credentials: "same-origin" }));
  });

  it("S302-AC12: 401 is signed out", async () => {
    await expect(fetchWorld(undefined, (() => res(401, {})) as unknown as typeof fetch)).resolves.toEqual({ kind: "signedOut" });
  });

  it("S302-AC12: 500, 304, a bad body and a network error are failed", async () => {
    for (const r of [() => res(500, {}), () => res(304, {}), () => res(200, { towers: "x" }), () => Promise.reject(new Error("offline"))])
      await expect(fetchWorld(undefined, r as unknown as typeof fetch)).resolves.toEqual({ kind: "failed" });
  });

  it("the shape check refuses an unknown mode or a tower without facts", () => {
    expect(looksLikeWorld(world)).toBe(true);
    expect(looksLikeWorld({ ...world, mode: "demo" })).toBe(false);
    expect(looksLikeWorld({ ...world, towers: [{ id: "X", name: "X" }] })).toBe(false);
    expect(looksLikeWorld(null)).toBe(false);
  });
});
