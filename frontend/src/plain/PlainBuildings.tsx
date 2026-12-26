// The yard's two buildings, two advisors and storm bell in the Plain view: a button each, opening the same panel as in
// the yard (S109-AC13, S110-AC10, S314-AC7, S111-AC11). The advisors are there whether or not their figures have drawn.
import { useEffect, useRef } from "react";
import { libraryWords } from "../data/words/library";
import { marketWords } from "../data/words/market";
import { peopleWords } from "../data/words/people";
import { stormWords } from "../data/words/storm";
import { ADVISORS, type AdvisorId } from "../places/practice-yard/people";

type Building = "market" | "library";
/** What the page can hold open: a building, an advisor or the bell. */
type Inside = Building | AdvisorId | "bell";
export interface PlainBuildingsProps {
  readonly buildings: { readonly market: boolean; readonly library: boolean };
  readonly inside: { readonly open: Inside | null; readonly ask: (b: Inside) => void };
}

const NAMES: Record<Building, string> = { market: marketWords.name, library: libraryWords.name };

export function PlainBuildings({ buildings, inside }: PlainBuildingsProps) {
  const pressed = useRef<HTMLButtonElement | null>(null);
  useEffect(() => {
    if (inside.open === null) pressed.current?.focus(); // back from the panel: focus is where he left
  }, [inside.open]);
  const buttons: readonly (readonly [Inside, string])[] = [
    ...(["market", "library"] as const).filter((b) => buildings[b]).map((b) => [b, marketWords.lookIn.replace("{name}", NAMES[b])] as const),
    ...ADVISORS.map((a) => [a, peopleWords.talkTo.replace("{name}", peopleWords.names[a])] as const),
    ["bell", stormWords.name] as const,
  ];
  return buttons.map(([id, label]) => (
    <button
      key={id}
      type="button"
      className="plain-four-days"
      onClick={(e) => {
        pressed.current = e.currentTarget;
        inside.ask(id);
      }}
    >
      {label}
    </button>
  ));
}
