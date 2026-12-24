// The one formatter for numbers and days shown to the owner (ET-11; S109 plan decision 14). Pure. Money arrives as a
// decimal string and is rounded here for reading only: digit by digit, never through a float. A value that is not a
// plain decimal or a real day gives null, and the caller says it is not known (rule 2).
const GAP = "\u00a0"; // no-break: an amount or a day never splits over two lines

/** "1234567.005" as "1 234 567.01": two decimals, half away from zero. Null for anything that is not a plain decimal. */
export function twoDecimals(amount: string | null | undefined): string | null {
  const m = typeof amount === "string" ? /^(-?)(\d+)(?:\.(\d+))?$/.exec(amount) : null;
  if (m === null) return null;
  const decimals = m[3] ?? "";
  let cents = BigInt(m[2]! + decimals.padEnd(2, "0").slice(0, 2));
  if (decimals.charAt(2) >= "5") cents += 1n;
  const digits = cents.toString().padStart(3, "0");
  const whole = digits.slice(0, -2).replace(/\B(?=(\d{3})+$)/g, GAP);
  return `${m[1] !== "" && cents !== 0n ? "-" : ""}${whole}.${digits.slice(-2)}`;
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

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** "2026-12-01" as "1 Dec 2026": the day as stored, moved by no time zone. */
export function dayText(day: string | null | undefined): string | null {
  const m = typeof day === "string" ? /^(\d{4})-(\d{2})-(\d{2})$/.exec(day) : null;
  if (m === null) return null;
  const real = new Date(`${day}T00:00:00Z`);
  if (Number.isNaN(real.getTime()) || real.toISOString().slice(0, 10) !== day) return null;
  return [Number(m[3]), MONTHS[Number(m[2]) - 1], m[1]].join(GAP);
}
