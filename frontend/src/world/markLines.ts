// The words for one tower's raven and returns record (S112-AC2, AC6, AC9; plan decision 11). Pure, no React, no three.
// The server judges; this only says it. No answer is never a number, and a day that cannot be read is not printed.
import type { MarksLoad, TowerMark } from "../api/marks";
import { dayText, percentText } from "../data/format";
import { marksWords } from "../data/words/marks";
import type { MarkText } from "../hud/MarkLines";

const only = (head: string): MarkText => ({ raven: null, head, reason: null, details: null });

function record(r: TowerMark["returns"], rule: string): Omit<MarkText, "raven"> {
  if (r.reason === "bank" || r.reason === "fund") return only(marksWords[r.reason]);
  const hurdle = percentText(r.hurdle);
  const day = dayText(r.year_end);
  const details = [...(day === null ? [] : [marksWords.yearEnd.replace("{day}", day)]), marksWords.rule.replace("{rule}", () => rule), marksWords.leases, marksWords.limits, marksWords.wet, marksWords.dry];
  if (r.reason !== null || r.good_years === null || r.years === null || hurdle === null) {
    // No year of any report: there is nothing to open.
    return { head: marksWords.unknown, reason: r.reason === null ? null : marksWords.reasons[r.reason], details: day === null ? null : details };
  }
  const head = marksWords.record.replace("{good}", String(r.good_years)).replace("{years}", String(r.years)).replace("{hurdle}", hurdle);
  return { head, reason: null, details };
}

export function markText(load: MarksLoad, id: string): MarkText {
  if (load.kind !== "ready") return only(load.kind === "pending" ? marksWords.reading : marksWords.failed);
  const mark = load.marks.towers.find((t) => t.id === id);
  if (mark === undefined) return only(marksWords.unknown);
  const day = mark.report?.new === true ? dayText(mark.report.published_on) : null;
  return { raven: day === null ? null : marksWords.raven.replace("{day}", day), ...record(mark.returns, load.marks.rules_version) };
}

/** For the Plain view: with no answer, one line above the list, and nothing under the towers. */
export function plainMarks(load: MarksLoad): { readonly line: string | null; readonly of: (id: string) => MarkText | null } {
  if (load.kind !== "ready") return { line: markText(load, "").head, of: () => null };
  return { line: null, of: (id) => markText(load, id) };
}
