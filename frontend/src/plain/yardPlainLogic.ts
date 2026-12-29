// The Plain view's content, from the registry (S301-AC14, AC15). The yard holds no fact yet, so it has no rows:
// the view says so. Sprint 2's facts become rows here, built from the same plan as the world. Pure.
import { placeById } from "../places/registry";

export interface PlainContent {
  title: string;
  rows: readonly string[];
  /** Shown when there are no rows; null when there are. "?" for a place that is not in the registry. */
  emptyLine: string | null;
}

export function plainRowsFor(placeId: string | undefined): PlainContent {
  const place = placeId === undefined ? undefined : placeById(placeId);
  if (!place) return { title: "?", rows: [], emptyLine: "?" };
  const rows: readonly string[] = [];
  return { title: place.plainView.title, rows, emptyLine: rows.length === 0 ? place.plainView.empty : null };
}
