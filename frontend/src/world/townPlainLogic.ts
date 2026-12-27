// The Plain view's town lines (S302-AC14, AC12, AC5). Pure, no React, no three. One line per tower in the answer's
// order: company, size, wall and the answer's reason for each; a fact the browser cannot read says "unknown" with
// the reason, never a default-good word. Nothing is computed here beyond joining words.
import { shellWords } from "../data/words/shell";
import { SIZE_HEIGHTS, WALL_LOOKS, type TowerFacts } from "./towerLooks";
import type { WorldLoad } from "./worldLoad";
import type { CardWhy } from "../hud/whyFormLogic";
import { whyWords } from "../data/words/why";
import { OFF, whyCard, type WhysLoad } from "./whysLogic";

/** One tower in the list: its line, and its why when the whys are read (S104-AC9). */
export interface TownPlainRow {
  readonly id: string;
  readonly name: string;
  readonly text: string;
  readonly why: CardWhy | null;
}

export interface TownPlain {
  /** One row per tower, in the answer's order; every tower is listed, past the yard's 32 too. */
  readonly rows: readonly TownPlainRow[];
  /** The answer's note when there are no towers, or the failed line; null otherwise. */
  readonly line: string | null;
  /** Said once above the list when the whys could not be read (S104-AC6, AC9); null otherwise. */
  readonly whysLine: string | null;
  /** True when S301's "Nothing here yet" stays: no towers and no failure. */
  readonly showEmpty: boolean;
}

const has = (o: object, k: string | null): k is string => k !== null && Object.prototype.hasOwnProperty.call(o, k);

function fact(value: string | null, known: boolean, reason: string | null | undefined): string {
  const word = known && value !== null ? value.replace(/_/g, " ") : shellWords.townUnknown;
  return typeof reason === "string" && reason !== "" ? `${word} (${reason})` : word;
}

const nameOf = (t: TowerFacts): string => (t.name !== undefined && t.name !== "" ? t.name : shellWords.townUnknown);

/** The one line for one tower. */
export function towerPlainLine(t: TowerFacts): string {
  const size = t.size.value;
  const wall = t.wall.value;
  const name = nameOf(t);
  // Replacer functions: a "$&" in a company name or a reason stays as written.
  return shellWords.townLine
    .replace("{name}", () => name)
    .replace("{size}", () => fact(size, has(SIZE_HEIGHTS, size), t.size.reason))
    .replace("{wall}", () => fact(wall, has(WALL_LOOKS, wall), t.wall.reason));
}

export function townPlain(load: WorldLoad | null, whys: WhysLoad = OFF): TownPlain {
  if (load === null || load.kind === "pending" || load.kind === "signedOut") return { rows: [], line: null, whysLine: null, showEmpty: true };
  if (load.kind === "failed") return { rows: [], line: shellWords.townFailed, whysLine: null, showEmpty: false };
  const towers = load.world.towers;
  if (towers.length === 0) return { rows: [], line: load.world.note, whysLine: null, showEmpty: true };
  const read = whys.kind === "ready";
  return {
    rows: towers.map((t) => ({ id: t.id, name: nameOf(t), text: towerPlainLine(t), why: read ? whyCard(whys, t.id) : null })),
    line: null,
    whysLine: whys.kind === "failed" ? whyWords.unreadable : null,
    showEmpty: false,
  };
}
