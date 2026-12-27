// The place registry: the practice yard, the great courtyard (S319) and a company's land (S103). The Book is a panel, zeros in the budget file,
// unregistered.
import budgetsRaw from "../../perf/budgets.json";
import { readBudgets, type PlaceBudget, type Metric, type TierLimits } from "../engine/perf/budgets";
import { courtyardWords } from "./courtyard/words";
import { landWords } from "./holding-land/words";
import { yardWords } from "./practice-yard/words";

export interface PlainView {
  title: string;
  empty: string;
}
export interface Place {
  id: string;
  name: string;
  budgets: Record<Metric, TierLimits>;
  blockAbove: number;
  plainView: PlainView;
}

const file = readBudgets(budgetsRaw);

function fromFile(id: string): Pick<Place, "budgets" | "blockAbove"> {
  const b: PlaceBudget | undefined = file.places[id];
  if (!b) throw new Error(`registry: ${id} has no entry in perf/budgets.json`);
  return { budgets: { draws: b.draws, triangles: b.triangles, bytes: b.bytes }, blockAbove: b.blockAbove };
}

export const places: readonly Place[] = [
  {
    id: "practice-yard",
    name: yardWords.name,
    ...fromFile("practice-yard"),
    plainView: { title: yardWords.name, empty: yardWords.empty },
  },
  {
    // The great courtyard (S319): a computer's town, once its switch opens.
    id: "courtyard",
    name: courtyardWords.name,
    ...fromFile("courtyard"),
    plainView: { title: courtyardWords.name, empty: courtyardWords.empty },
  },
  {
    // One land per company; its screen is named by the company, its Plain view by these (S103 plan decision 12).
    id: "holding-land",
    name: landWords.itsLand,
    ...fromFile("holding-land"),
    plainView: { title: landWords.itsLand, empty: landWords.failed },
  },
];

export function placeById(id: string): Place | undefined {
  return places.find((p) => p.id === id);
}

/** Names of the parts of a place that are missing or malformed. Empty means well-formed. */
export function checkPlace(p: Place): string[] {
  const bad: string[] = [];
  const num = (v: unknown) => typeof v === "number" && Number.isFinite(v) && v >= 0;
  for (const m of ["draws", "triangles", "bytes"] as const) {
    const t = p.budgets?.[m];
    if (!t || !num(t.desktop) || !num(t.phone)) bad.push(m);
  }
  if (!p.plainView || !p.plainView.title || !p.plainView.empty) bad.push("plainView");
  return bad;
}
