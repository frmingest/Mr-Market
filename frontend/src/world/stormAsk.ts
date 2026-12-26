// Asks for the storm prices at each ring of the bell (S111-AC5): a tab left open for days never shows old prices as fresh.
// Pure but for the asking. An answer that comes after the panel closed, or after a later ring, is dropped.
import type { Storm } from "../api/storm";
import type { WorldLoad } from "./worldLoad";

export type PriceAnswer = { kind: "failed" } | { kind: "ok"; storm: Storm };
export type PriceLoad = { kind: "unasked" } | { kind: "loading" } | PriceAnswer;
export interface TownPrices {
  readonly load: WorldLoad;
  readonly prices: PriceLoad;
}

export function stormAsker(fetchPrices: () => Promise<PriceAnswer>, show: (got: TownPrices) => void) {
  let turn = 0;
  return {
    ring(load: WorldLoad): void {
      const mine = (turn += 1);
      show({ load, prices: { kind: "loading" } });
      void fetchPrices().then((prices) => {
        if (mine === turn) show({ load, prices });
      });
    },
    end(): void {
      turn += 1;
    },
  };
}
