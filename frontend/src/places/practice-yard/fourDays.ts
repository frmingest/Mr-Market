// Mr Market's four days at Pip's Lemonade (S102, plan decisions 1 and 2). Pure, no React, no three.
// Practice only: every value is written here, never computed or fetched (constitution rules 1 and 9). Last week and
// the guesses are the sample town's Pip's Lemonade; S102-AC5's test checks they agree and that each mood is its zone.
import { cartWords } from "../../data/words/cart";
import { whatChangedWords } from "../../data/words/whatChanged";
import { yardWords } from "./words";

type Mood = "gloomy" | "glum" | "cheery" | "giddy";
export type DayKey = keyof typeof yardWords.fourDays.days;
export type Answer = keyof typeof yardWords.fourDays.answers;
type Ledger = keyof typeof yardWords.fourDays.ledger;

/** The tower whose card opens the four days, in practice only (S102-AC1). */
export const PIP_ID = "pip";

export const LAST_WEEK = { mood: "cheery", price: "5", low: "3.5", middle: "4.5", high: "6" } as const satisfies {
  mood: Mood;
  price: string;
  low: string;
  middle: string;
  high: string;
};

export interface Day {
  readonly day: DayKey;
  readonly mood: Mood;
  readonly price: string;
  readonly ledger: Ledger;
  readonly right: Answer;
}

export const DAYS: readonly Day[] = [
  { day: "monday", mood: "gloomy", price: "3", ledger: "same", right: "price" },
  { day: "tuesday", mood: "gloomy", price: "3", ledger: "fridge", right: "owes" },
  { day: "wednesday", mood: "gloomy", price: "3", ledger: "rain", right: "made" },
  { day: "thursday", mood: "giddy", price: "7", ledger: "same", right: "price" },
];

/** The answers, in the one order every day shows them (S102-AC2). */
export const ANSWERS: readonly Answer[] = ["price", "owes", "made"];

const W = yardWords.fourDays;
const fill = (t: string, k: string, v: string) => t.replace(`{${k}}`, () => v);

export interface DayLines {
  readonly heading: string;
  readonly lastWeek: string;
  readonly today: string;
  readonly shout: string;
  readonly ledger: string;
  readonly question: string;
  readonly answers: readonly { readonly key: Answer; readonly label: string }[];
  /** "Next day", or on the last day "The lessons". */
  readonly next: string;
}

const isDay = (i: number): boolean => Number.isInteger(i) && i >= 0 && i < DAYS.length;

/** One day's lines, or null for a day that is not one of the four. */
export function dayLines(i: number): DayLines | null {
  if (!isDay(i)) return null;
  const d = DAYS[i]!;
  const coins = fill(W.price, "n", d.price);
  return {
    heading: W.days[d.day],
    lastWeek: fill(fill(W.lastWeek, "mood", whatChangedWords.moods[LAST_WEEK.mood]), "n", LAST_WEEK.price),
    today: fill(W.today, "mood", whatChangedWords.moods[d.mood]),
    shout: fill(cartWords.shout[d.mood], "price", coins),
    ledger: `${W.ledgerLabel} ${W.ledger[d.ledger]}`,
    question: W.question,
    answers: ANSWERS.map((key) => ({ key, label: W.answers[key] })),
    next: i === DAYS.length - 1 ? W.toLessons : W.nextDay,
  };
}

/** The line for a pick: Caught it, or Missed plus a second line naming the right answer. Null for a bad day or an unknown pick. */
export function judge(
  i: number,
  pick: unknown,
): { readonly right: boolean; readonly line: string; readonly answer: string | null } | null {
  if (!isDay(i) || typeof pick !== "string" || !(ANSWERS as readonly string[]).includes(pick)) return null;
  const d = DAYS[i]!;
  const why = W.why[d.day];
  if (pick === d.right) return { right: true, line: fill(W.caught, "why", why), answer: null };
  return { right: false, line: fill(W.missed, "why", why), answer: fill(W.rightWas, "right", W.answers[d.right]) };
}

/** True only for four right first picks, one per day, in order (S108-AC6): one of the 81 ways to answer. */
export function cleanRun(picks: readonly unknown[]): boolean {
  return picks.length === DAYS.length && DAYS.every((d, i) => picks[i] === d.right);
}

/** Only Pip's Lemonade's card, and only in practice, opens the four days (S102-AC1). */
export function opensFourDays(towerId: string | null | undefined, practice: boolean): boolean {
  return practice === true && towerId === PIP_ID;
}
