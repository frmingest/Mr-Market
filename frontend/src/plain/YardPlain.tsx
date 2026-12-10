// The yard's Plain view: its name and what is in it, as words. It only draws what the logic files return.
import { TownPlain, type TownPlainProps } from "./TownPlain";
import { plainRowsFor } from "./yardPlainLogic";

export function YardPlain({ placeId = "practice-yard", town = null }: { placeId?: string; town?: TownPlainProps | null }) {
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
    </>
  );
}
