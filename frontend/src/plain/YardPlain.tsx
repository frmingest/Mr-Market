// The yard's Plain view: its name and what is in it, as words. It only draws what the logic files return.
import { useState, type ReactNode } from "react";
import { FourDaysPanel } from "../hud/FourDaysPanel";
import { yardWords } from "../places/practice-yard/words";
import { TownPlain, type BusinessOf, type MarksPlainProps, type TownPlainProps } from "./TownPlain";
import { plainRowsFor } from "./yardPlainLogic";

export interface CartPlainProps {
  readonly title: string;
  readonly lines: readonly string[];
}

export function YardPlain({
  placeId = "practice-yard",
  town = null,
  cart = null,
  fourDays = false,
  onWhy,
  onLand,
  onLookBack,
  children,
  marks,
  businessOf,
}: {
  /** Each company's business button (S323-AC12). */
  businessOf?: BusinessOf;
  /** The ravens and returns records under each tower (S112-AC2, AC6). */
  marks?: MarksPlainProps | null;
  placeId?: string;
  town?: TownPlainProps | null;
  /** "Mr Market, plain" (S101 plan decision 8); null before the world answer. */
  cart?: CartPlainProps | null;
  /** The practice town: Mr Market's four days at Pip's Lemonade can be played here (S102-AC1, plan decision 6). */
  fourDays?: boolean;
  /** Opens the why form for a tower (S104-AC9). */
  onWhy?: (id: string, name: string) => void;
  /** Opens a company's land; absent while lands are closed (S103-AC10). */
  onLand?: ((id: string) => void) | undefined;
  /** Opens the look back due on a tower's why (S108-AC2). */
  onLookBack?: (id: string, name: string) => void;
  /** The ways into the yard's buildings: above the towers, or a long list would bury them. */
  children?: ReactNode;
}) {
  const v = plainRowsFor(placeId);
  const [playing, setPlaying] = useState(false);
  return (
    <>
      <h1>{v.title}</h1>
      {v.rows.length > 0 ? (
        <ul>
          {v.rows.map((r) => (
            <li key={r}>{r}</li>
          ))}
        </ul>
      ) : null}
      {children}
      <TownPlain town={town} emptyLine={v.emptyLine} onWhy={onWhy} onLookBack={onLookBack} onLand={onLand} marks={marks} businessOf={businessOf} />
      {cart !== null ? (
        <section aria-labelledby="cart-plain-title" data-testid="cart-plain">
          <h2 id="cart-plain-title">{cart.title}</h2>
          <ul>
            {cart.lines.map((l, i) => (
              <li key={i}>{l}</li>
            ))}
          </ul>
        </section>
      ) : null}
      {fourDays ? (
        <button type="button" className="plain-four-days" onClick={() => setPlaying(true)} aria-expanded={playing}>
          {yardWords.fourDays.open}
        </button>
      ) : null}
      {fourDays && playing ? <FourDaysPanel inline onClose={() => setPlaying(false)} /> : null}
    </>
  );
}
