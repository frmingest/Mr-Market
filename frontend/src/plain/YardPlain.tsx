// The yard's Plain view: its name and what is in it, as words. It only draws what yardPlainLogic returns.
import { plainRowsFor } from "./yardPlainLogic";

export function YardPlain({ placeId = "practice-yard" }: { placeId?: string }) {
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
      {v.emptyLine !== null ? <p>{v.emptyLine}</p> : null}
    </>
  );
}
