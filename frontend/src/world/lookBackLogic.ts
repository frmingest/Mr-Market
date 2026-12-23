// The look back's two walls and his words, from the stored why and the world answer on screen (S108-AC3, plan decision
// 12). Pure. Nothing is judged: no line says better or worse, and no price, mood, worth or gain is read.
import type { Seal } from "../api/lookBack";
import type { Why } from "../api/whys";
import { knockWords } from "../data/words/knock";
import { lookBackWords as W } from "../data/words/lookBack";
import type { LookBackView, WallSaid } from "../hud/lookBackView";
import { WALL_LOOKS } from "./towerLooks";
import { whyLines } from "./whysLogic";

export interface WallFact {
  readonly value: string | null;
  readonly reason?: string | null;
  readonly as_of?: string | null;
}

/** An open look back: the why and seal as they were when it opened, so the panel stays while the whys are read again. */
export interface LookBackFor {
  readonly why: Why;
  readonly seal: Seal;
  readonly name: string;
}

const NO_WALL: WallFact = Object.freeze({ value: null });

/** The wall in the card's own words. A word the browser does not know is unknown (rule 2). */
export function wallSaid(f: WallFact): WallSaid {
  const known = f.value !== null && Object.prototype.hasOwnProperty.call(WALL_LOOKS, f.value);
  const day = f.as_of;
  return {
    head: known ? knockWords.walls[f.value as keyof typeof knockWords.walls] : knockWords.wallsUnknown,
    reason: typeof f.reason === "string" && f.reason !== "" ? f.reason : knockWords.noReason,
    statement: typeof day === "string" && day !== "" ? W.statement.replace("{day}", () => day) : W.noStatement,
  };
}

/** `now` is the tower's wall in the world answer, or undefined when the answer no longer lists it. */
export function lookBackView(at: LookBackFor, now: WallFact | undefined): LookBackView {
  return { name: at.name, why: whyLines(at.why), then: wallSaid(at.why.wall_then), now: wallSaid(now ?? NO_WALL) };
}
