// Which tower Mr Market shouts, and which of his looks the cart draws (S101 rev 3, plan decision 1). Pure, no three.
// The browser judges nothing about money: the mood is S501's, sent in the world answer. Only the turn through the
// names is decided here, by calendar days of the answer's own date: no clock, no timezone, no amount read.
import type { MoodValue } from "../data/words/mood";

export type CartLook = MoodValue | "empty" | "unreachable";

/** What the turn needs from a tower: its name. Kept small so tests use made-up names only. */
export interface Named {
  readonly name: string;
}

const MOODS: readonly MoodValue[] = ["gloomy", "glum", "cheery", "giddy", "masked", "asleep"];
const DAY_MS = 86_400_000;
const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

/** Whole days from 1970-01-01 to an ISO date (YYYY-MM-DD); null when the text is not a real date. */
export function dayNumber(isoDate: string | null | undefined): number | null {
  if (typeof isoDate !== "string") return null;
  const m = ISO_DATE.exec(isoDate);
  if (!m) return null;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const ms = Date.UTC(y, mo - 1, d);
  const back = new Date(ms);
  if (back.getUTCFullYear() !== y || back.getUTCMonth() !== mo - 1 || back.getUTCDate() !== d) return null;
  return Math.floor(ms / DAY_MS);
}

/** The towers in name order by code units; equal names keep the answer's order. Never throws. */
export function byName<T extends Named>(towers: readonly T[]): T[] {
  return towers
    .map((t, i) => ({ t, i, n: typeof t.name === "string" ? t.name : "" }))
    .sort((a, b) => (a.n < b.n ? -1 : a.n > b.n ? 1 : a.i - b.i))
    .map((x) => x.t);
}

/** S101-AC28: one tower, the next name each calendar day; no date, the first; no towers, null. */
export function cartTower<T extends Named>(towers: readonly T[], asOf: string | null | undefined): T | null {
  if (towers.length === 0) return null;
  const sorted = byName(towers);
  const day = dayNumber(asOf);
  const index = day === null ? 0 : ((day % sorted.length) + sorted.length) % sorted.length;
  return sorted[index];
}

/** A mood value the client knows; anything else reads as Masked, never as a mood (rule 2). */
export function knownMood(value: unknown): MoodValue {
  return MOODS.includes(value as MoodValue) ? (value as MoodValue) : "masked";
}

/** The cart's look: the tower's S501 mood, an empty cart with no towers, or no cart when the answer failed. */
export function cartLook(
  load: "pending" | "ready" | "failed" | "signedOut",
  tower: { readonly mood: { readonly value: unknown } } | null,
): CartLook | null {
  if (load === "failed") return "unreachable";
  if (load !== "ready") return null;
  if (tower === null) return "empty";
  return knownMood(tower.mood.value);
}
