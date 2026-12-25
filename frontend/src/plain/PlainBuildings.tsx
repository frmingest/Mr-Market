// The yard's two buildings in the Plain view: a button each, opening the same panel as in the yard (S109-AC13, S110-AC10).
import { useEffect, useRef } from "react";
import { libraryWords } from "../data/words/library";
import { marketWords } from "../data/words/market";

type Building = "market" | "library";
/** What the page can hold open: a building, or an advisor (S314). */
type Inside = Building | "oracle" | "partner";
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
  return (["market", "library"] as const)
    .filter((b) => buildings[b])
    .map((b) => (
      <button
        key={b}
        type="button"
        className="plain-four-days"
        onClick={(e) => {
          pressed.current = e.currentTarget;
          inside.ask(b);
        }}
      >
        {marketWords.lookIn.replace("{name}", NAMES[b])}
      </button>
    ));
}
