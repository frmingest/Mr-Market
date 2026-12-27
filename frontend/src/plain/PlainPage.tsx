// The Plain page: the place's facts as words, with no 3D. It is the page for no WebGL and for two failed starts, and
// the Plain view the player opens from the yard (S301-AC14, AC15). The Plain view button is not here: it lives in the
// world page, so one control serves both views.
import { useEffect, useRef } from "react";
import { LandPlain, type LandPlainProps } from "./LandPlain";
import { PlainBuildings, type PlainBuildingsProps } from "./PlainBuildings";
import type { BusinessOf, MarksPlainProps, TownPlainProps } from "./TownPlain";
import { YardPlain, type CartPlainProps } from "./YardPlain";
import "./plain.css";

export function PlainPage({
  placeId = "practice-yard",
  town = null,
  cart = null,
  fourDays = false,
  onWhy,
  land = null,
  onLand,
  onBack,
  onLookBack,
  buildings,
  inside,
  marks,
  opening = null,
  businessOf,
}: {
  /** Said instead of any place while nobody knows which town it is (S319-AC1): no name and nothing about its towers. */
  opening?: string | null;
  /** Each company's business button (S323-AC12). */
  businessOf?: BusinessOf;
  /** The towers' ravens and returns records (S112). */
  marks?: MarksPlainProps | null;
  placeId?: string;
  town?: TownPlainProps | null;
  cart?: CartPlainProps | null;
  fourDays?: boolean;
  onWhy?: (id: string, name: string) => void;
  /** The land you are on, or null in the yard: the same place the 3D view shows (S103-AC10). */
  land?: LandPlainProps | null;
  onLand?: ((id: string) => void) | undefined;
  onBack?: () => void;
  onLookBack?: (id: string, name: string) => void;
  /** The marketplace and the library, where they stand (S109-AC13, S110-AC10). */
  buildings?: PlainBuildingsProps["buildings"];
  inside?: PlainBuildingsProps["inside"];
}) {
  // A move inside this page takes the button away with it, so focus goes to the new page's name, and back to the
  // company's own button. Opening the page moves no focus: the Plain view button keeps it (S301-AC15).
  const page = useRef<HTMLElement>(null);
  const was = useRef(land?.id ?? null);
  const now = land?.id ?? null;
  useEffect(() => {
    const from = was.current;
    was.current = now;
    if (from === now) return;
    const buttons = [...(page.current?.querySelectorAll<HTMLElement>("[data-land]") ?? [])];
    (now === null ? buttons.find((b) => b.dataset.land === from) : page.current?.querySelector<HTMLElement>("h1"))?.focus();
  }, [now]);
  if (opening !== null)
    return (
      <main className="plain" ref={page}>
        <h1>{opening}</h1>
      </main>
    );
  return (
    <main className="plain" ref={page}>
      {land !== null ? (
        <LandPlain key={land.id} land={land} onBack={() => onBack?.()} />
      ) : (
        <YardPlain placeId={placeId} town={town} cart={cart} fourDays={fourDays} onWhy={onWhy} onLookBack={onLookBack} onLand={onLand} marks={marks} businessOf={businessOf}>
          {buildings && inside ? <PlainBuildings buildings={buildings} inside={inside} /> : null}
        </YardPlain>
      )}
    </main>
  );
}
