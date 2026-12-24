// The followed companies the browser holds, and the stalls they make (S109-AC7, AC10). Pure, no React, no three.
// "Not read" is never "none": only `ready` says which stalls stand.
import { hasFreshPrice, type Followed } from "../api/market";
import type { WorldLoad } from "./worldLoad";

export type MarketLoad =
  /** Not the real town, or no town yet: nothing is asked for and no marketplace stands (S109-AC12). */
  | { readonly kind: "off" }
  | { readonly kind: "unread" }
  | { readonly kind: "failed" }
  | { readonly kind: "ready"; readonly followed: readonly Followed[] };

export const OFF: MarketLoad = Object.freeze({ kind: "off" });
export const UNREAD: MarketLoad = Object.freeze({ kind: "unread" });
export const FAILED: MarketLoad = Object.freeze({ kind: "failed" });

/** Only the owner's real town has a marketplace. */
export function hasMarket(load: WorldLoad): boolean {
  return load.kind === "ready" && load.world.mode === "real";
}

export interface Stall {
  readonly id: string;
  /** A fresh price: the stall has a board. The server judges what is fresh. */
  readonly board: boolean;
}

/** One stall per followed company in the answer's order (by name); a held one has its tower instead (S109-AC10). */
export function stallsOf(market: MarketLoad): readonly Stall[] {
  if (market.kind !== "ready") return [];
  return market.followed.filter((f) => !f.held).map((f) => ({ id: f.id, board: hasFreshPrice(f) }));
}
