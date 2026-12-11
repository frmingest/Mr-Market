// Mr Market's words for one tower: his shouted line, the screen reader's sentence, and the worth panel's lines, which
// the Plain view repeats (S101-AC5, AC27; plan decisions 2, 7 and 8). Pure. Every value is shown as the world answer
// stored it: nothing is compared, converted or formatted here (S401-AC4).
import { cartWords } from "../data/words/cart";
import { moodWords, type MoodValue } from "../data/words/mood";

interface Money {
  readonly amount: string | null;
  readonly currency?: string | null;
  readonly as_of?: string | null;
  readonly reason?: string | null;
}
interface Range {
  readonly low?: string | null;
  readonly middle?: string | null;
  readonly high?: string | null;
  readonly currency?: string | null;
  readonly as_of?: string | null;
  readonly reason?: string | null;
}
export interface CartTowerFacts {
  readonly name: string;
  /** S501's mood value; one the client does not know reads as Masked (rule 2). */
  readonly mood: { readonly value: MoodValue | string; readonly reason?: string | null };
  readonly price: Money;
  readonly worth_range: Range;
}

const fill = (text: string, values: Record<string, string>): string =>
  text.replace(/\{(\w+)\}/g, (whole, key: string) => (key in values ? values[key] : whole));

/** True for a non-empty stored string. A call, so no amount is ever compared in this file. */
const present = (v: string | null | undefined): v is string => typeof v === "string" && v.trim() !== "";

/** A mood value the client knows, else Masked: never a mood, never a throw. */
export const moodOf = (v: unknown): MoodValue =>
  typeof v === "string" && Object.prototype.hasOwnProperty.call(moodWords, v) ? (v as MoodValue) : "masked";

const reasonOr = (r: string | null | undefined) => (present(r) ? r : cartWords.weigh.noReason);
const dateOr = (d: string | null | undefined) => (present(d) ? d : cartWords.weigh.noDate);

/** "9 COIN": the stored amount and currency side by side; null when no amount is stored. */
export function priceText(p: Money): string | null {
  if (!present(p.amount)) return null;
  return present(p.currency) ? `${p.amount} ${p.currency}` : p.amount;
}

/** His shouted line for the slate (AC1, AC2, AC29). */
export function shoutLine(t: CartTowerFacts): string {
  const v = moodOf(t.mood.value);
  const price = priceText(t.price);
  if (v === "asleep") return cartWords.shout.asleep;
  if (v === "masked") return price === null ? cartWords.shout.maskedNoPrice : fill(cartWords.shout.masked, { price });
  // A mood always has a price (S501); without one, say nothing made up.
  return price === null ? cartWords.shout.maskedNoPrice : fill(cartWords.shout[v], { price });
}

/** AC27: "Mr Market", the tower's name, then S501's spoken text: the label, then the reason, else the line. */
export function spokenText(t: CartTowerFacts): string {
  const w = moodWords[moodOf(t.mood.value)];
  const tail = present(t.mood.reason) ? t.mood.reason : w.line;
  return `${cartWords.name}, ${t.name}: ${w.label}. ${tail}`;
}

/** AC5: price and date; the three worth guesses with currency and date; S501's label. A missing part shows its reason. */
export function weighLines(t: CartTowerFacts): string[] {
  const price = priceText(t.price);
  const r = t.worth_range;
  const priceLine =
    price === null
      ? fill(cartWords.weigh.noPrice, { reason: reasonOr(t.price.reason ?? t.mood.reason) })
      : fill(cartWords.weigh.price, { price, date: dateOr(t.price.as_of) });
  const worthLine =
    present(r.low) && present(r.middle) && present(r.high)
      ? fill(cartWords.weigh.worth, { low: r.low, middle: r.middle, high: r.high, currency: present(r.currency) ? ` ${r.currency}` : "", date: dateOr(r.as_of) })
      : fill(cartWords.weigh.noWorth, { reason: reasonOr(r.reason ?? t.mood.reason) });
  return [t.name, priceLine, worthLine, moodWords[moodOf(t.mood.value)].label];
}
