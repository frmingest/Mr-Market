// The Plain page: the place's facts as words, with no 3D. It is the page for no WebGL and for two failed starts, and
// the Plain view the player opens from the yard (S301-AC7, AC11). The Plain view button is not here: it lives in the
// world page, so one control serves both views.
import { PlainBuildings, type PlainBuildingsProps } from "./PlainBuildings";
import type { TownPlainProps } from "./TownPlain";
import { YardPlain, type CartPlainProps } from "./YardPlain";
import "./plain.css";

export function PlainPage({
  placeId = "practice-yard",
  town = null,
  cart = null,
  fourDays = false,
  onWhy,
  onLookBack,
  buildings,
  inside,
}: {
  placeId?: string;
  town?: TownPlainProps | null;
  cart?: CartPlainProps | null;
  fourDays?: boolean;
  onWhy?: (id: string, name: string) => void;
  onLookBack?: (id: string, name: string) => void;
  /** The marketplace and the library, where they stand (S109-AC13, S110-AC10). */
  buildings?: PlainBuildingsProps["buildings"];
  inside?: PlainBuildingsProps["inside"];
}) {
  return (
    <main className="plain">
      <YardPlain placeId={placeId} town={town} cart={cart} fourDays={fourDays} onWhy={onWhy} onLookBack={onLookBack}>
        {buildings && inside ? <PlainBuildings buildings={buildings} inside={inside} /> : null}
      </YardPlain>
    </main>
  );
}
