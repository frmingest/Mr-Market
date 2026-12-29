// What a tower's business reads as, on the card, in the Plain view and in the panel (S323-AC5, AC6). Pure. The
// server says what is known, whose it is and what is old (plan decision 6): nothing here judges a day or a name.
import type { Business, BusinessesFetch } from "../api/businesses";
import { dayText } from "../data/format";
import { businessWords as W } from "../data/words/business";

/** `off`: the practice town, or no town yet. Rows a pick stored stay shown even when a read failed. */
export type BusinessLoad =
  | { readonly kind: "off" }
  | { readonly kind: "unread" | "ready" | "failed"; readonly rows: ReadonlyMap<string, Business> };

export const OFF: BusinessLoad = { kind: "off" };
export const UNREAD: BusinessLoad = { kind: "unread", rows: new Map() };

const byId = (companies: readonly Business[]) => new Map(companies.map((c) => [c.id, c]));

/** A read's answer. With `keep`, a failed one leaves what was read before (after a pick). */
export function afterRead(was: BusinessLoad, r: BusinessesFetch, keep: boolean): BusinessLoad {
  if (was.kind === "off") return was;
  if (r.kind === "ok") return { kind: "ready", rows: byId(r.companies) };
  return keep && was.kind === "ready" ? was : { kind: "failed", rows: was.rows };
}

export function withStored(was: BusinessLoad, row: Business): BusinessLoad {
  return was.kind === "off" ? was : { kind: was.kind, rows: new Map(was.rows).set(row.id, row) };
}

/** The button's text; null where there is no button: the practice town, and until the first read answers. */
export function businessLabel(load: BusinessLoad, id: string): string | null {
  if (load.kind === "off") return null;
  const row = load.rows.get(id);
  if (row === undefined) return load.kind === "unread" ? null : load.kind === "failed" ? W.unread : W.unknown;
  const name = row.business;
  if (name === null) return W.unknown;
  return row.old ? W.old.replace("{business}", () => name) : name;
}

export const spokenLabel = (label: string): string => W.spoken.replace("{label}", () => label);

/** What the press that takes a pick back says; null with no pick. With nothing looked up it only clears. */
export function takeBackLabel(row: Business | undefined): string | null {
  if (row?.origin !== "picked") return null;
  return row.looked_up === null ? W.clearPick : W.useLookedUp;
}

/** Whose it is and its day, "your pick" or "Yahoo Finance"; null when nothing is known. */
export function sourceLine(row: Business | undefined): string | null {
  if (row === undefined || row.business === null || row.origin === null) return null;
  const line = row.origin === "picked" ? W.picked : W.yahoo;
  const day = dayText(row.on);
  return day === null ? line.replace(", {day}", "") : line.replace("{day}", () => day);
}
