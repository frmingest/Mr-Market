// The yard's Plain view: its name and what is in it, as words. It only draws what the logic files return.
import { TownPlain, type TownPlainProps } from "./TownPlain";
import { plainRowsFor } from "./yardPlainLogic";

export interface CartPlainProps {
  readonly title: string;
  readonly lines: readonly string[];
}

export function YardPlain({
  placeId = "practice-yard",
  town = null,
  cart = null,
}: {
  placeId?: string;
  town?: TownPlainProps | null;
  /** "Mr Market, plain" (S101 plan decision 8); null before the world answer. */
  cart?: CartPlainProps | null;
}) {
  const v = plainRowsFor(placeId);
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
      <TownPlain town={town} emptyLine={v.emptyLine} />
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
    </>
  );
}
