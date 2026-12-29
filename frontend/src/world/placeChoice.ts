// Which place a town opens in (S319-AC1, AC11; plan decision 1). Pure: the device's tier, the world answer, the
// courtyard's code and the switch go in; what to show comes out. Asked again whenever one of them changes, so a town
// that turns real after an upload moves too.
import type { Tier } from "../engine/tier/tier";
import type { WorldLoad } from "./worldLoad";

/** The world answer as the choice needs it. */
export type Answer = "pending" | "failed" | "sample" | "real";
/** The courtyard's own code: on its way (or not asked yet), here, or it could not be loaded or drawn. */
export type Code = "loading" | "ready" | "failed";

export interface Choice {
  /** "waiting" draws no place: a computer's answer or the courtyard's code is still on its way. */
  readonly show: "waiting" | "yard" | "courtyard";
  /** The town's name; null while nobody knows which town it is. */
  readonly named: "yard" | "courtyard" | null;
  /** The courtyard could not open, so the yard stands in and says so. */
  readonly failed: boolean;
  /** The courtyard's code is wanted. A phone and the practice town never ask for it. */
  readonly fetch: boolean;
}

/** An ended session is still an answer on its way: the page is reloading. */
export function answerOf(load: WorldLoad): Answer {
  if (load.kind === "ready") return load.world.mode === "sample" ? "sample" : "real";
  return load.kind === "failed" ? "failed" : "pending";
}

const YARD: Choice = Object.freeze({ show: "yard", named: "yard", failed: false, fetch: false });
const PENDING: Choice = Object.freeze({ show: "waiting", named: null, failed: false, fetch: false });
const ON_ITS_WAY: Choice = Object.freeze({ show: "waiting", named: "courtyard", failed: false, fetch: true });
const HERE: Choice = Object.freeze({ show: "courtyard", named: "courtyard", failed: false, fetch: true });
const BROKEN: Choice = Object.freeze({ show: "yard", named: "yard", failed: true, fetch: false });

const byCode: Readonly<Record<Code, Choice>> = { loading: ON_ITS_WAY, ready: HERE, failed: BROKEN };

export function choosePlace({
  tier,
  answer,
  code,
  open,
  asked = null,
}: {
  tier: Tier;
  answer: Answer;
  code: Code;
  /** The switch (courtyardOpen.ts). */
  open: boolean;
  /** A test build's address may name a place (testPlace.ts); it stands whatever the town. */
  asked?: "yard" | "courtyard" | null;
}): Choice {
  if (asked === "yard") return YARD;
  if (asked === "courtyard") return byCode[code];
  if (tier !== "desktop" || !open) return YARD;
  if (answer === "pending") return PENDING;
  return answer === "real" ? byCode[code] : YARD;
}
