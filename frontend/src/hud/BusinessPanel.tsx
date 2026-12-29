// The panel that changes a company's business (S323-AC5, AC12): twelve names, a press picks. One panel for the yard
// and the Plain view. It is a modal, as S104-AC10 asks: focus starts on its heading, Esc closes it alone and focus
// goes back, and nothing behind it can be pressed. It only draws what it is handed.
import { useRef } from "react";
import { businessWords as W } from "../data/words/business";
import type { BusinessPanelView } from "./businessView";
import { useModal } from "./useModal";
import "./hud.css";
import "./business.css";

export function BusinessPanel({ view }: { view: BusinessPanelView }) {
  const box = useRef<HTMLDialogElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  useModal(box, heading, view.close);
  // Not `disabled` while sending: a disabled button drops focus out of the panel.
  const busy = view.sending;
  return (
    <dialog ref={box} className="four-days business-panel" role="dialog" tabIndex={-1} aria-labelledby="business-panel-title" data-testid="business-panel">
      <h2 id="business-panel-title" ref={heading} tabIndex={-1}>
        {view.title}
      </h2>
      {view.source !== null ? <p data-testid="business-source">{view.source}</p> : null}
      <div className="business-names">
        {W.names.map((name) => (
          <button key={name} type="button" className="knock-button" aria-pressed={view.current === name} aria-disabled={busy} onClick={() => view.pick(name)}>
            {name}
          </button>
        ))}
      </div>
      <p className="business-problem" role="status" data-testid="business-problem">
        {view.problem}
      </p>
      <div className="business-actions">
        {view.takeBack !== null ? (
          <button type="button" className="knock-button" aria-disabled={busy} onClick={() => view.pick(null)}>
            {view.takeBack}
          </button>
        ) : null}
        <button type="button" className="knock-button" onClick={view.close}>
          {W.back}
        </button>
      </div>
    </dialog>
  );
}
