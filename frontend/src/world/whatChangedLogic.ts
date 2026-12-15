// The "What changed?" card's pure logic (S105, plan decisions 6 to 8 and 10). No React, no three, no fetch.
// The server judges (what_changed_v1): this file only picks the cart's card, orders the answers, words the
// result and keeps the last look. It reads no price and no later night (S105-AC6).
import { whatChangedWords as W } from "../data/words/whatChanged";
import { dayNumber } from "./cartLogic";

export type Pick = "price" | "business" | "fog";
export type FactKey = "wall" | "returns_record" | "statement_date" | "thesis_flag" | "analysis_date";
export type CardMood = keyof typeof W.moods;
export type Weekday = keyof typeof W.weekdays;

/** The spec's order of the three answers (S105-AC1). */
export const PICKS: readonly Pick[] = ["price", "business", "fog"];
const FACTS: readonly FactKey[] = ["wall", "returns_record", "statement_date", "thesis_flag", "analysis_date"];
const WEEKDAYS: readonly Weekday[] = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];

/** One card as the route gives it (plan, API contracts). */
export interface WhatChangedCard {
  readonly tower: string;
  readonly was: string;
  readonly now: string;
  readonly right: string;
  readonly changed: { readonly fact: string; readonly value: string | null } | null;
}

/** The route's answer (`WhatChangedV1`). */
export interface WhatChangedAnswer {
  readonly today: string | null;
  readonly since: string | null;
  readonly cards: readonly WhatChangedCard[];
}

/** A card the yard can show: every word it needs is known. */
export interface ShownCard {
  readonly tower: string;
  readonly was: CardMood;
  readonly now: CardMood;
  readonly right: Pick;
  readonly changed: { readonly fact: FactKey; readonly value: string | null } | null;
  readonly weekday: Weekday;
}

const has = (o: object, k: unknown): boolean => typeof k === "string" && Object.prototype.hasOwnProperty.call(o, k);
const isPick = (v: unknown): v is Pick => PICKS.includes(v as Pick);
const isFact = (v: unknown): v is FactKey => FACTS.includes(v as FactKey);
function isSlot(v: unknown): v is 0 | 1 | 2 {
  return v === 0 || v === 1 || v === 2;
}

/** The UTC weekday of a `YYYY-MM-DD` day, or null when it is not a real date. Day 0 (1970-01-01) was a Thursday. */
export function weekday(day: string | null | undefined): Weekday | null {
  const n = dayNumber(day);
  return n === null ? null : WEEKDAYS[(((n + 4) % 7) + 7) % 7];
}

/**
 * The card for the cart's tower of the day (plan decision 6), or null: no answer, no last look, another
 * tower's card, or a card whose words are not all known. Any doubt is "no card" (S105-AC2), never a guess.
 */
export function cardFor(answer: WhatChangedAnswer | null | undefined, cartTowerId: string | null | undefined): ShownCard | null {
  if (!answer || typeof cartTowerId !== "string" || !Array.isArray(answer.cards)) return null;
  const day = weekday(answer.since);
  if (day === null) return null;
  const card = answer.cards.find((c) => c && c.tower === cartTowerId);
  if (!card || !has(W.moods, card.was) || !has(W.moods, card.now) || !isPick(card.right)) return null;
  let changed: ShownCard["changed"] = null;
  if (card.right === "business") {
    const c = card.changed;
    if (!c || !isFact(c.fact) || !(c.value === null || typeof c.value === "string")) return null;
    changed = { fact: c.fact, value: c.value };
  }
  return { tower: card.tower, was: card.was as CardMood, now: card.now as CardMood, right: card.right, changed, weekday: day };
}

/** "He was Cheery on Monday. Now he's Gloomy. What changed?" */
export function questionLine(card: ShownCard): string {
  return W.question.replace("{was}", W.moods[card.was]).replace("{weekday}", W.weekdays[card.weekday]).replace("{now}", W.moods[card.now]);
}

/**
 * Where the right answer sits (plan decision 8): the slot after the last card's, or 0 with none. The other two
 * keep the spec's order. Returns the new slot, to store when the card opens.
 */
export function slotOrder(right: Pick, lastSlot: number | null | undefined): { slot: number; order: Pick[] } {
  const slot = isSlot(lastSlot) ? (lastSlot + 1) % 3 : 0;
  const order = PICKS.filter((p) => p !== right);
  order.splice(slot, 0, right);
  return { slot, order };
}

function changedWhat(changed: ShownCard["changed"]): string {
  if (!changed) return W.what.otherWord.wall;
  const { fact, value } = changed;
  switch (fact) {
    case "wall":
      if (value === null) return W.what.intoFog.wall;
      return has(W.walls, value) ? W.what.wall.replace("{value}", W.walls[value as keyof typeof W.walls]) : W.what.otherWord.wall;
    case "returns_record": {
      if (value === null) return W.what.intoFog.returnsRecord;
      const tier = value.toLowerCase();
      return has(W.returnsTiers, tier)
        ? W.what.returnsRecord.replace("{value}", W.returnsTiers[tier as keyof typeof W.returnsTiers])
        : W.what.otherWord.returnsRecord;
    }
    case "statement_date":
      return value === null ? W.what.intoFog.statementDate : W.what.newReport;
    case "thesis_flag":
      return value === null ? W.what.intoFog.thesisFlag : W.what.thesisFlag;
    case "analysis_date":
      return value === null ? W.what.intoFog.analysisDate : W.what.newAnalysis;
  }
}

/** The one result line after a pick (S105-AC3, S105-AC4). The frame's raw words never reach it. */
export function resultLine(card: ShownCard, pick: Pick): string {
  const caught = pick === card.right;
  let what: string;
  if (card.right === "fog") what = W.what.fog;
  else if (card.right === "business") what = changedWhat(card.changed);
  else what = caught ? W.what.price : W.what.same.replace("{weekday}", W.weekdays[card.weekday]);
  return (caught ? W.caught : W.missed).replace("{what}", what);
}

// --- The last look: one browser key, a day and a slot, nothing sent (plan decision 7) ---

export const LAST_LOOK_KEY = "mm.lastLook";

export interface LastLook {
  readonly day: string;
  readonly slot: number | null;
}

/** The two calls the last look needs from browser storage. */
export interface LookStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

const browserStorage = (): LookStorage => window.localStorage;

/** A stored value as a last look; anything else is no last look (so no card, S105-AC2). */
export function parseLastLook(raw: string | null): LastLook | null {
  if (raw === null) return null;
  let v: unknown;
  try {
    v = JSON.parse(raw);
  } catch {
    return null;
  }
  if (typeof v !== "object" || v === null || Array.isArray(v)) return null;
  const o = v as { day?: unknown; slot?: unknown };
  if (typeof o.day !== "string" || dayNumber(o.day) === null) return null;
  if (!(o.slot === null || o.slot === undefined || isSlot(o.slot))) return null;
  return { day: o.day, slot: isSlot(o.slot) ? o.slot : null };
}

export function loadLastLook(storage: () => LookStorage = browserStorage): LastLook | null {
  try {
    return parseLastLook(storage().getItem(LAST_LOOK_KEY));
  } catch {
    return null;
  }
}

/** Writes the one key. Blocked or full storage never throws. */
export function saveLastLook(look: LastLook, storage: () => LookStorage = browserStorage): void {
  try {
    storage().setItem(LAST_LOOK_KEY, JSON.stringify({ day: look.day, slot: look.slot }));
  } catch {
    // Keep going: the next load simply has no last look.
  }
}

/** After a 200, the day moves to the answer's `today`; the slot stays. A bad `today` keeps the old look. */
export function lookMoved(last: LastLook | null, today: string | null | undefined): LastLook | null {
  if (typeof today !== "string" || dayNumber(today) === null) return last;
  return { day: today, slot: last?.slot ?? null };
}

/** When a card opens, its slot is kept; closing or answering writes nothing more (S105-AC7). */
export function lookOpened(last: LastLook, slot: number): LastLook {
  return { day: last.day, slot: isSlot(slot) ? slot : null };
}

/** What one 200 from the route does: the look to store (null: write nothing), and the card with its answer order. */
export interface CardStart {
  readonly save: LastLook | null;
  readonly card: ShownCard | null;
  readonly order: readonly Pick[];
}

/**
 * After a 200 (plan decisions 6 to 8): the day moves to `today`, and a counted change for the cart's tower opens
 * its card with the right answer one slot on. An answer for another day than the last look's opens nothing.
 */
export function startCard(answer: WhatChangedAnswer, last: LastLook | null, cartTowerId: string | null | undefined): CardStart {
  const moved = lookMoved(last, answer.today);
  const save = moved && (moved.day !== last?.day || moved.slot !== last?.slot) ? moved : null;
  const card = last && moved && answer.since === last.day ? cardFor(answer, cartTowerId) : null;
  if (!card || !moved) return { save, card: null, order: [] };
  const { slot, order } = slotOrder(card.right, last?.slot);
  return { save: lookOpened(moved, slot), card, order };
}
