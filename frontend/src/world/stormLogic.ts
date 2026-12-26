// What the storm's panel shows (S111-AC4, AC5, AC9; plan decision 4). Pure. Each tower sits in one group by its stored
// wall word; a word not known here is "Nobody knows". A price line prints the server's numbers: nothing is worked out,
// added up or ordered by size.
import type { Storm } from "../api/storm";
import { asSent } from "../data/format";
import { shellWords } from "../data/words/shell";
import { stormWords as W } from "../data/words/storm";
import type { StormView } from "../hud/StormPanel";
import type { PriceLoad } from "./stormAsk";
import type { WorldLoad } from "./worldLoad";

export type GroupId = keyof typeof W.groups;
export const GROUPS: readonly GroupId[] = ["strong", "middling", "weak", "unknown", "none"];

const BY_WALL: ReadonlyMap<string, GroupId> = new Map([
  ["basalt", "strong"],
  ["granite", "strong"],
  ["brick", "middling"],
  ["timber", "weak"],
  ["rotted", "weak"],
  ["not_applicable", "none"],
]);

export const wallGroup = (word: string | null | undefined): GroupId => BY_WALL.get(word ?? "") ?? "unknown";

/** "80.00 to 52.00 COIN", or "no fresh price" for a tower with no storm price. */
function priceLine(tower: Storm["towers"][number] | undefined, at: number): string {
  const price = asSent(tower?.price, true);
  const after = asSent(tower?.after?.[at]);
  if (price === null || after === null || !tower?.currency) return W.noFresh;
  const currency = tower.currency;
  return W.price.replace("{price}", () => price).replace("{after}", () => after).replace(" {currency}", () => `\u00a0${currency}`);
}

/** The panel for the town, the prices and the fall chosen; with no fall there is nothing to read yet. */
export function stormView(load: WorldLoad, prices: PriceLoad, fall: string | null): StormView {
  if (fall === null) return { fall, groups: [], town: null, noPrices: false, practice: false };
  const towers = load.kind === "ready" ? load.world.towers : [];
  const found = prices.kind === "ok" ? new Map(prices.storm.towers.map((t) => [t.id, t])) : null;
  const at = prices.kind === "ok" ? prices.storm.falls.indexOf(fall) : -1;
  const rows = towers.map((t) => ({
    group: wallGroup(t.wall.value),
    row: { id: t.id, name: t.name || shellWords.townUnknown, price: found ? priceLine(found.get(t.id), at) : null },
  }));
  const groups = GROUPS.map((id) => ({ id, label: W.groups[id], rows: rows.filter((r) => r.group === id).map((r) => r.row) })).filter((g) => g.rows.length > 0);
  // A town that did not load is not an empty town (rule 2).
  const town = load.kind === "failed" ? shellWords.townFailed : load.kind === "ready" && towers.length === 0 ? W.noTowers : null;
  return { fall, groups, town, noPrices: prices.kind === "failed", practice: load.kind === "ready" && load.world.mode === "sample" && prices.kind !== "failed" };
}
