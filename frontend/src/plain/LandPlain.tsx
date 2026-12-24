// A company's land in the Plain view (S103-AC10; plan decision 12): the stone's words, the source and the size as rows,
// then "Weigh it", which opens S101's worth lines, and the way back to the town. It only draws what the world page
// hands in. No price shows before "Weigh it" (S103-AC6).
import { useState } from "react";

export interface LandPlainProps {
  readonly id: string;
  readonly name: string;
  readonly rows: readonly { readonly id: string; readonly text: string }[];
  /** The buttons' words. */
  readonly weigh: string;
  readonly back: string;
  /** S101's worth lines, shown only once asked for. */
  readonly weighed: readonly string[];
}

export function LandPlain({ land, onBack }: { land: LandPlainProps; onBack: () => void }) {
  const [weighing, setWeighing] = useState(false);
  return (
    <div className="plain-land" data-testid="land-plain">
      <h1 tabIndex={-1}>{land.name}</h1>
      <ul>
        {land.rows.map((r) => (
          <li key={r.id} className={r.id.endsWith("Reason") ? "plain-land-reason" : undefined}>{r.text}</li>
        ))}
      </ul>
      <button type="button" aria-expanded={weighing} onClick={() => setWeighing((w) => !w)}>
        {land.weigh}
      </button>
      {weighing ? (
        <ul data-testid="land-plain-weighed">
          {land.weighed.map((l, i) => (
            <li key={i}>{l}</li>
          ))}
        </ul>
      ) : null}
      <button type="button" onClick={onBack}>
        {land.back}
      </button>
    </div>
  );
}
