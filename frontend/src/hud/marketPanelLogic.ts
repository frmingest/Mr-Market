// The marketplace panel's own rules (S109-AC2 to AC6; plan decision 13). Pure, no React. Every outside word is passed on as
// plain text; the server judges what may be followed and what a fresh price is.
import type { Followed, Refusal } from "../api/market";
import { dayText, moneyText } from "../data/format";
import { marketWords as W } from "../data/words/market";

export const MIN_TEXT = 2;
export const MAX_TEXT = 40;

/** The text to send, or null when the server would refuse its length: then nothing is sent (S109-AC3). */
export function textToSend(typed: string): string | null {
  const text = typed.trim();
  const length = [...text].length; // characters as the server counts them
  return length < MIN_TEXT || length > MAX_TEXT ? null : text;
}

/** "40.00 NOK" and "1 Dec 2026", or that there is no price and why. Never 0, never an amount without its currency and day. */
export function priceParts(f: Followed): { money: string; day: string } | { money: null; line: string } {
  const money = moneyText(f.price.amount, f.price.currency);
  const day = dayText(f.price.as_of);
  if (money !== null && day !== null) return { money, day };
  const reason = f.price.reason;
  return { money: null, line: W.noPrice.replace("{reason}", () => (typeof reason === "string" && reason !== "" ? reason : W.noReason)) };
}

/** The one line for a press that did not work. `lost` is the line when no answer came. */
export function refusalLine(r: Refusal, lost: string): string {
  if (r.kind === "refused" && Object.prototype.hasOwnProperty.call(W.refused, r.code)) return W.refused[r.code as keyof typeof W.refused];
  return lost;
}
