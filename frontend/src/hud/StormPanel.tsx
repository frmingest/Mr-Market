// The storm bell's panel (S111-AC2, AC4, AC6, AC8, AC9, AC11; plan decision 9): three falls, the towers by their walls,
// and "End the storm". A modal dialog, so the hero stands; the yard behind it is left clear for the rain. It only draws:
// world/stormLogic says what. It counts, ranks and stores nothing.
import { useRef } from "react";
import { stormWords as W } from "../data/words/storm";
import { PracticeBadge } from "./PracticeBadge";
import { useModal } from "./useModal";
import "./hud.css";
import "./storm.css";

export interface StormView {
  /** The fall chosen, the server's own word for it; null before he presses one. */
  readonly fall: string | null;
  /** Only the groups with a tower in them. */
  readonly groups: ReadonlyArray<{
    readonly id: string;
    readonly label: string;
    readonly rows: ReadonlyArray<{ readonly id: string; readonly name: string; readonly price: string | null }>;
  }>;
  /** Said in place of the groups: no towers, or a town that did not load. */
  readonly town: string | null;
  /** The answer with the storm prices failed. */
  readonly noPrices: boolean;
  /** Made-up prices show, so the panel itself says "Practice": the page's own badge is outside the dialog (ET-12). */
  readonly practice: boolean;
}

export function StormPanel({ view, onFall, onClose }: { view: StormView; onFall: (fall: string) => void; onClose: () => void }) {
  const box = useRef<HTMLDialogElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  useModal(box, heading, onClose);
  const chosen = W.falls.find((f) => f.id === view.fall) ?? null;
  return (
    <dialog ref={box} className="storm-panel" aria-label={W.name} data-testid="storm-panel">
      <h2 ref={heading} tabIndex={-1}>
        <span role="status">{chosen ? W.fell.replace("{fall}", chosen.label) : W.ask}</span>
      </h2>
      <PracticeBadge show={view.practice} />
      <div className="storm-falls">
        {W.falls.map((f) => (
          <button key={f.id} type="button" className="knock-button" aria-pressed={f.id === view.fall} onClick={() => onFall(f.id)}>
            {f.label}
          </button>
        ))}
      </div>
      {chosen && view.groups.length > 0 ? (
        <div className="storm-groups">
          {view.groups.map((g) => (
            <details key={g.id}>
              <summary>
                <span>{g.label}</span> <span className="storm-count">{g.rows.length}</span>
              </summary>
              <ul>
                {g.rows.map((r) => (
                  <li key={r.id}>
                    <span>{r.name}</span> {r.price === null ? null : <span className="storm-price">{r.price}</span>}
                  </li>
                ))}
              </ul>
            </details>
          ))}
        </div>
      ) : null}
      <div className="storm-foot">
        <div aria-live="polite">
          {chosen && view.town ? <p>{view.town}</p> : null}
          {chosen && view.noPrices ? <p>{W.noPrices}</p> : null}
        </div>
        {chosen ? (
          <>
            <p>{W.uneven}</p>
            <p className="storm-nothing">{W.nothing}</p>
          </>
        ) : null}
        <button type="button" className="knock-button storm-end" onClick={onClose}>
          {W.end}
        </button>
      </div>
    </dialog>
  );
}
