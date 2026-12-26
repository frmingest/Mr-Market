// The one formatter for numbers and days shown to the owner (ET-11; S109 plan decision 14). Pure. Money arrives as a
// decimal string and is rounded here for reading only: digit by digit, never through a float. A value that is not a
// plain decimal or a real day gives null, and the caller says it is not known (rule 2).
const GAP = "\u00a0"; // no-break: an amount or a day never splits over two lines

/** The decimal `amount` over ten to the power `shift`, to `places` decimals, half away from zero; null if not a decimal. */
function rounded(amount: string | null | undefined, shift: number, places: number): string | null {
  const m = typeof amount === "string" ? /^(-?)(\d+)(?:\.(\d+))?$/.exec(amount) : null;
  if (m === null) return null;
  const decimals = m[3] ?? "";
  const over = 10n ** BigInt(shift + decimals.length);
  const n = (BigInt(m[2]! + decimals) * 10n ** BigInt(places) * 2n + over) / (over * 2n);
  const digits = n.toString().padStart(places + 1, "0");
  const whole = digits.slice(0, digits.length - places).replace(/\B(?=(\d{3})+$)/g, GAP);
  return `${m[1] !== "" && n !== 0n ? "-" : ""}${whole}${places > 0 ? `.${digits.slice(-places)}` : ""}`;
}

/** "1234567.005" as "1 234 567.01": two decimals, half away from zero. Null for anything that is not a plain decimal. */
export function twoDecimals(amount: string | null | undefined): string | null {
  return rounded(amount, 0, 2);
}

/** Two decimals, but a real amount never reads as 0.00: one that would keeps its own digits, "0.0049". */
function shownAmount(amount: string | null | undefined): string | null {
  const n = twoDecimals(amount);
  return n === "0.00" && /[1-9]/.test(amount!) ? amount!.replace(/^(-?)0+(?=\d)/, "$1").replace(/0+$/, "") : n;
}

/** An amount and its currency, as in "40.00 NOK". An amount with no currency says nothing, so it is null. */
export function moneyText(amount: string | null | undefined, currency: string | null | undefined): string | null {
  const n = shownAmount(amount);
  return n === null || typeof currency !== "string" || currency === "" ? null : `${n}${GAP}${currency}`;
}

/** A report's figure as people read it (S110-AC5, S110 plan decision 5): "1 235 million", "0.95 million", "4 000", "0".
 * From 10 to 100 million shares keep one decimal and money none. A real amount too small for a whole number keeps its own digits. */
export function figureText(amount: string | null | undefined, isShares: boolean): string | null {
  const whole = rounded(amount, 0, 0);
  if (whole === null) return null;
  const size = BigInt(/\d+/.exec(amount!)![0]); // the part before the point: enough to pick the step
  if (size < 10_000n) return whole === "0" ? amount!.replace(/^-?0+(?:\.0*)?$/, "0") : whole;
  const places = size >= 100_000_000n ? 0 : size >= 10_000_000n ? (isShares ? 1 : 0) : size >= 1_000_000n ? 1 : 2;
  return `${rounded(amount, 6, places)}${GAP}million`;
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** "2026-12-01" as "1 Dec 2026": the day as stored, moved by no time zone. */
export function dayText(day: string | null | undefined): string | null {
  const m = typeof day === "string" ? /^(\d{4})-(\d{2})-(\d{2})$/.exec(day) : null;
  if (m === null) return null;
  const real = new Date(`${day}T00:00:00Z`);
  if (Number.isNaN(real.getTime()) || real.toISOString().slice(0, 10) !== day) return null;
  return [Number(m[3]), MONTHS[Number(m[2]) - 1], m[1]].join(GAP);
}

/** A price as stored (S111-AC5): every decimal it was sent with, never rounded, thousands apart. With `trim`, noughts
 * past the second decimal are dropped. Null for anything that is not a plain decimal. */
export function asSent(amount: string | null | undefined, trim = false): string | null {
  const m = typeof amount === "string" ? /^(\d+)\.(\d{2,})$/.exec(amount) : null;
  if (m === null) return null;
  const decimals = trim ? m[2]!.replace(/(?<=\d\d)0+$/, "") : m[2]!;
  return `${m[1]!.replace(/\B(?=(\d{3})+$)/g, GAP)}.${decimals}`;
}

/** A fraction as sent, "0.10", as "10%": the point moved two places, nothing rounded. Null for anything else. */
export function percentText(fraction: string | null | undefined): string | null {
  const m = typeof fraction === "string" ? /^(\d+)(?:\.(\d+))?$/.exec(fraction) : null;
  if (m === null) return null;
  const decimals = (m[2] ?? "").padEnd(2, "0");
  const whole = (m[1]! + decimals.slice(0, 2)).replace(/^0+(?=\d)/, "");
  const rest = decimals.slice(2).replace(/0+$/, "");
  return `${whole}${rest === "" ? "" : `.${rest}`}%`;
}
