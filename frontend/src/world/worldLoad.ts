// Loading the world answer once (S302-AC6, plan decision 6). Pure apart from the fetch and timer it is given.
// Pending first; a failure or a 10 s timeout retries once, then failed. A 401 is signed out: the caller reloads,
// and the server sends the sign-in page. Nothing is stored or cached, so no older answer is ever drawn.
import type { WorldFetch, WorldState } from "../api/world";

export const TIMEOUT_MS = 10_000;
export const ATTEMPTS = 2; // the first try and one retry

export type WorldLoad =
  | { kind: "pending" }
  | { kind: "ready"; world: WorldState }
  | { kind: "failed" }
  | { kind: "signedOut" };

export const PENDING: WorldLoad = Object.freeze({ kind: "pending" });

export interface LoadDeps {
  fetchWorld(signal: AbortSignal): Promise<WorldFetch>;
  setTimer(fn: () => void, ms: number): unknown;
  clearTimer(handle: unknown): void;
}

/** One attempt, cut off after `timeoutMs`. A timeout counts as failed. */
async function attempt(deps: LoadDeps, timeoutMs: number): Promise<WorldFetch> {
  const ctrl = new AbortController();
  let timedOut = false;
  const handle = deps.setTimer(() => {
    timedOut = true;
    ctrl.abort();
  }, timeoutMs);
  const timeout = new Promise<WorldFetch>((resolve) => ctrl.signal.addEventListener("abort", () => resolve({ kind: "failed" })));
  try {
    const result = await Promise.race([deps.fetchWorld(ctrl.signal), timeout]);
    return timedOut ? { kind: "failed" } : result;
  } finally {
    deps.clearTimer(handle);
  }
}

export async function loadWorld(deps: LoadDeps, timeoutMs: number = TIMEOUT_MS): Promise<WorldLoad> {
  for (let i = 0; i < ATTEMPTS; i++) {
    const r = await attempt(deps, timeoutMs);
    if (r.kind === "ok") return { kind: "ready", world: r.world };
    if (r.kind === "signedOut") return { kind: "signedOut" };
  }
  return { kind: "failed" };
}
