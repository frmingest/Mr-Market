// The whys the browser holds, and a tower's why as its card shows it (S104-AC1, AC6; plan decision 8). Pure.
// "Not read" is never "no why": only `ready` says a tower has none and offers the button.
import type { Seal } from "../api/lookBack";
import type { Why, WhySent, WhysFetch } from "../api/whys";
import { lookBackWords } from "../data/words/lookBack";
import { whyWords as W } from "../data/words/why";
import { cleanLine, type CardWhy, type WhyDraft } from "../hud/whyFormLogic";

export type WhysLoad =
  /** Not the real town, or no town yet: nothing is asked for and nothing is shown. */
  | { readonly kind: "off" }
  | { readonly kind: "unread" }
  | { readonly kind: "failed" }
  | { readonly kind: "ready"; readonly whys: ReadonlyMap<string, Why> };

export const OFF: WhysLoad = Object.freeze({ kind: "off" });
export const UNREAD: WhysLoad = Object.freeze({ kind: "unread" });
export const FAILED: WhysLoad = Object.freeze({ kind: "failed" });

/** The answer holds one current why per company. */
export function readyWith(whys: readonly Why[]): WhysLoad {
  return { kind: "ready", whys: new Map(whys.map((w) => [w.company, w])) };
}

/** The same load with a why just stored on top. Whys not read stay not read. */
export function withStored(load: WhysLoad, why: Why): WhysLoad {
  if (load.kind !== "ready") return load;
  return { kind: "ready", whys: new Map(load.whys).set(why.company, why) };
}

/** A failed ask keeps what was read before only when no town changed since (`keep`). */
export function afterFailure(load: WhysLoad, keep: boolean): WhysLoad {
  return keep && load.kind === "ready" ? load : FAILED;
}

/**
 * After a save with no answer, the why it stored after all, or null. A pinned why is never removed, so sending the
 * same words twice must not happen. It counts only when it is new since `before` and holds the very words sent.
 */
export function storedAfterAll(before: WhysLoad, now: WhysFetch, company: string, sent: WhyDraft): Why | null {
  if (before.kind !== "ready" || now.kind !== "ok") return null;
  const w = now.whys.find((x) => x.company === company);
  if (w === undefined || w.id === before.whys.get(company)?.id) return null;
  return w.why === cleanLine(sent.why) && w.wrong_if === cleanLine(sent.wrongIf) ? w : null;
}

export interface SaveDeps {
  send(company: string, why: string, wrongIf: string): Promise<WhySent>;
  read(): Promise<WhysFetch>;
}

/**
 * One press of "Pin it" (S104-AC8). `unsure` holds each company whose last save got no answer, with the whys as they
 * were before it. While one is unsure, the server is asked first, and nothing is sent until it says what it holds.
 */
export async function saveOnce(deps: SaveDeps, unsure: Map<string, WhysLoad>, now: WhysLoad, company: string, d: WhyDraft): Promise<WhySent> {
  const lost: WhySent = { kind: "failed", signedOut: false };
  const before = unsure.get(company);
  if (before !== undefined) {
    const held = await deps.read();
    if (held.kind !== "ok") return lost;
    unsure.delete(company);
    const why = storedAfterAll(before, held, company, d);
    if (why !== null) return { kind: "stored", why };
  }
  const r = await deps.send(company, d.why, d.wrongIf);
  if (r.kind !== "failed" || r.signedOut) return r;
  const first = before ?? now;
  unsure.set(company, first);
  const why = storedAfterAll(first, await deps.read(), company, d);
  if (why === null) return r;
  unsure.delete(company);
  return { kind: "stored", why };
}

/** The why part of one tower's card, or null when there is nothing to say yet. */
export function whyCard(load: WhysLoad, company: string): CardWhy | null {
  if (load.kind === "off" || load.kind === "unread") return null;
  if (load.kind === "failed") return { line: W.unreadable, lines: null, button: null };
  const w = load.whys.get(company);
  if (w === undefined) return { line: W.none, lines: null, button: W.open };
  const said = { ...whyLines(w), button: W.openAgain };
  return dueSeal(w) === null ? said : { ...said, lookBack: { line: lookBackWords.cracked, button: lookBackWords.open } };
}

/** A why's own part: its day and its two lines, with no button. */
export function whyLines(w: Why): CardWhy {
  return { line: W.pinned.replace("{day}", () => w.written_on), lines: { why: w.why, wrongIf: w.wrong_if }, button: null };
}

/** The look back the server says is due, or null; a word the browser does not know is none (S108-AC2). */
export function dueSeal(w: Why): Seal | null {
  return w.due === "six" || w.due === "twelve" ? w.due : null;
}

/** A company's current why with the look back due on it, or null. */
export function dueWhy(load: WhysLoad, company: string): { readonly why: Why; readonly seal: Seal } | null {
  const why = load.kind === "ready" ? load.whys.get(company) : undefined;
  const seal = why === undefined ? null : dueSeal(why);
  return why === undefined || seal === null ? null : { why, seal };
}

/** The same whys with one no longer due, as the server has just kept or refused its look back. */
export function withoutDue(load: WhysLoad, whyId: string): WhysLoad {
  if (load.kind !== "ready") return load;
  return { kind: "ready", whys: new Map([...load.whys].map(([c, w]) => [c, w.id === whyId ? { ...w, due: null } : w])) };
}
