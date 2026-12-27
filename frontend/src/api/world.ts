// One call for the world answer (S302-AC12, plan decision 6). Same-origin, cookie only.
// The answer's shape is S401's fixed contract (types.gen.ts). The browser judges nothing in it.
import type { components } from "./types.gen";

export type WorldState = components["schemas"]["WorldStateV1"];
export type WorldTower = components["schemas"]["Tower"];

export type WorldFetch =
  | { kind: "ok"; world: WorldState }
  | { kind: "signedOut" }
  | { kind: "failed" };

type Fetch = typeof fetch;

/** 200 with the answer's shape: ok. 401: signed out. Anything else, a bad body or a network error: failed. */
export async function fetchWorld(signal?: AbortSignal, fetchFn: Fetch = fetch): Promise<WorldFetch> {
  try {
    const res = await fetchFn("/api/world", {
      credentials: "same-origin",
      headers: { Accept: "application/json" },
      signal,
    });
    if (res.status === 401) return { kind: "signedOut" };
    if (res.status !== 200) return { kind: "failed" };
    const body: unknown = await res.json();
    return looksLikeWorld(body) ? { kind: "ok", world: body } : { kind: "failed" };
  } catch {
    return { kind: "failed" };
  }
}

/** Enough of the contract to draw safely: a known mode, a note and a list of towers with ids and facts. */
export function looksLikeWorld(body: unknown): body is WorldState {
  if (typeof body !== "object" || body === null) return false;
  const b = body as Record<string, unknown>;
  if (b.mode !== "real" && b.mode !== "sample") return false;
  if (typeof b.note !== "string" || !Array.isArray(b.towers)) return false;
  return b.towers.every((t: unknown) => {
    if (typeof t !== "object" || t === null) return false;
    const r = t as Record<string, unknown>;
    return typeof r.id === "string" && typeof r.name === "string" && isFact(r.size) && isFact(r.wall);
  });
}

function isFact(f: unknown): boolean {
  if (typeof f !== "object" || f === null) return false;
  const v = (f as Record<string, unknown>).value;
  return v === null || typeof v === "string";
}
