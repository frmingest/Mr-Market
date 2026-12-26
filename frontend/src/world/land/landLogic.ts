// What a land says (S103 plan decisions 9 to 11). Pure, no React, no three.
// The nearest spot, each spot's plate, the wall stone's card and the Plain view's rows. Facts are the world answer's,
// shown as stored: nothing is computed or formatted, and an unknown wall gets no place and no date (rule 2).
import { cartWords } from "../../data/words/cart";
import { knockWords } from "../../data/words/knock";
import { shellWords } from "../../data/words/shell";
import type { LandSpot } from "../../places/holding-land/plan";
import { weighLines, type CartTowerFacts } from "../../plain/cartLines";
import { landWords } from "../../places/holding-land/words";
import { knockCard } from "../knockLogic";
import { REACH } from "../nearestTower";
import type { TowerFacts } from "../towerLooks";
import { wallStone } from "./wallStone";

export type SpotId = LandSpot["id"];

/** The spot whose ground is closest, within S302's reach of its edge, or null. Ties go to the first listed. */
export function nearestSpot(pos: { readonly x: number; readonly z: number } | null, spots: readonly LandSpot[]): SpotId | null {
  if (!pos || !Number.isFinite(pos.x) || !Number.isFinite(pos.z)) return null;
  let best: SpotId | null = null;
  let bestD = Infinity;
  for (const s of spots) {
    const d = Math.hypot(Math.max(Math.abs(pos.x - s.x) - s.w / 2, 0), Math.max(Math.abs(pos.z - s.z) - s.d / 2, 0));
    if (d <= REACH && d < bestD) {
      best = s.id;
      bestD = d;
    }
  }
  return best;
}

export interface Plate {
  readonly spot: SpotId;
  readonly name: string;
  /** The act, with its key on a desktop only. */
  readonly act: string;
}

const keyed = (act: string, phone: boolean): string => (phone ? act : landWords.keyed.replace("{act}", () => act));

/** One spot's plate (S103-AC15). The keep's door is the yard's knock, under the company's name. */
export function spotPlate(spot: SpotId, phone: boolean, company: string | undefined): Plate {
  switch (spot) {
    case "door":
      return { spot, name: company || shellWords.townUnknown, act: phone ? knockWords.knockPhone : knockWords.knockDesktop };
    case "stone":
      return { spot, name: landWords.stone, act: keyed(landWords.readIt, phone) };
    case "cart":
      return { spot, name: cartWords.name, act: keyed(cartWords.weighIt, phone) };
    case "gate":
      return { spot, name: landWords.gate, act: keyed(landWords.goOut, phone) };
  }
}

/** The answer's tower, with the wall fact's date and source. */
export interface LandTower extends TowerFacts {
  readonly wall: TowerFacts["wall"] & { readonly as_of?: string | null; readonly source?: string | null };
}

export interface StoneCardLines {
  readonly walls: string;
  /** Among five; null for a fund or an unknown wall. */
  readonly place: string | null;
  readonly reason: string;
  /** Null for a fund or an unknown wall. */
  readonly dated: string | null;
}

const stored = (v: string | null | undefined): string => (typeof v === "string" && v.trim() !== "" ? v : knockWords.noReason);

/** The wall stone's card (S103-AC5). The wall words and the reason are the yard card's own. */
export function stoneCard(t: LandTower): StoneCardLines {
  const { walls } = knockCard(t, false);
  const stone = wallStone(t.wall.value);
  const ladder = stone.kind === "ladder";
  return {
    walls: walls.head,
    place: ladder ? landWords.places[stone.rung]! : null,
    reason: stored(walls.reason),
    dated: ladder ? landWords.dated.replace("{date}", () => stored(t.wall.as_of)) : null,
  };
}

export interface LandRow {
  readonly id: "walls" | "place" | "wallReason" | "source" | "dated" | "size" | "sizeReason";
  readonly text: string;
}

export interface LandPlainLines {
  readonly name: string;
  readonly rows: readonly LandRow[];
  /** The button that opens S101's worth lines; no price stands before it. */
  readonly weigh: string;
  readonly back: string;
}

/** What the Plain page needs for one land: its rows, and S101's worth lines behind "Weigh it" (S103-AC10). */
export function landPage(t: LandTower & CartTowerFacts): LandPlainLines & { readonly id: string; readonly weighed: readonly string[] } {
  return { id: t.id, ...landPlain(t), weighed: weighLines(t) };
}

/** The land in the Plain view (S103-AC10): the card's words, the source, then the size. */
export function landPlain(t: LandTower): LandPlainLines {
  const { title, size } = knockCard(t, false);
  const card = stoneCard(t);
  const rows: readonly (LandRow | null)[] = [
    { id: "walls", text: card.walls },
    card.place === null ? null : { id: "place", text: card.place },
    { id: "wallReason", text: card.reason },
    { id: "source", text: landWords.source.replace("{source}", () => stored(t.wall.source)) },
    card.dated === null ? null : { id: "dated", text: card.dated },
    { id: "size", text: size.head },
    { id: "sizeReason", text: stored(size.reason) },
  ];
  return { name: title, rows: rows.filter((r) => r !== null), weigh: cartWords.weighIt, back: landWords.allTowers };
}
