// The Genie's panel (S408-T7): the three wishes, the held companies and one stored reading. A modal dialog like the
// library's; no draw call. It only draws what geniePanelLogic returns. Every line is plain text: React escapes it, and
// nothing here makes a link from it.
import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import { fetchGenie, fetchReading, sendWish, type Company, type Genie, type Reading, type WishTarget } from "../api/genie";
import { dayText } from "../data/format";
import { genieWords as W } from "../data/words/genie";
import { GenieFigure } from "./GenieFigure";
import { createGenieSession, genieMood, helperLine, linesOf, mayStudy, rowLine, statusText, type GenieState, type Part, type Step } from "./geniePanelLogic";
import { useModalKeys } from "./useModalKeys";
import "./hud.css";
import "./buildings.css";
import "./genie.css";

export interface GenieActions {
  go: (step: Exclude<Step, "reading">) => void;
  back: () => void;
  open: (id: string) => void;
  wish: (wish: WishTarget) => void;
}

export function GeniePanel({ onClose }: { onClose: () => void }) {
  const [session] = useState(() => createGenieSession({ list: fetchGenie, reading: fetchReading, wish: sendWish }));
  const state = useSyncExternalStore(session.subscribe, session.get, session.get);
  const box = useRef<HTMLDialogElement>(null);
  const left = useRef<{ step: Step; id: string | null }>({ step: "home", id: null });
  useModalKeys(box, onClose);

  useEffect(() => {
    const opener = document.activeElement;
    if (box.current?.open === false) box.current.showModal();
    const seen = () => session.setVisible(document.visibilityState === "visible");
    document.addEventListener("visibilitychange", seen);
    seen();
    session.start();
    return () => {
      document.removeEventListener("visibilitychange", seen);
      session.stop();
      if (opener instanceof HTMLElement && opener.isConnected) opener.focus(); // back where he was
    };
  }, [session]);
  useEffect(() => {
    if (state.signedOut) window.location.reload();
  }, [state.signedOut]);
  // A step starts at its heading; coming back from a scroll, at the button he opened it with.
  const { step } = state;
  const bookId = state.book?.id ?? null;
  useEffect(() => {
    const from = left.current.step === "reading" && step !== "reading" ? box.current?.querySelector<HTMLElement>(`[data-open="${CSS.escape(left.current.id ?? "")}"]`) : null;
    (from ?? box.current?.querySelector<HTMLElement>("#genie-title"))?.focus();
    left.current = { step, id: bookId };
  }, [step, bookId]);

  return (
    <dialog ref={box} className="four-days market-panel genie-panel" role="dialog" tabIndex={-1} aria-labelledby="genie-title" data-testid="genie-panel" onCancel={(e) => {
        e.preventDefault(); // the phone's back gesture: it closes, as Esc does
        onClose();
      }}>
      <GenieView state={state} actions={session} onClose={onClose} />
    </dialog>
  );
}

export function GenieView({ state, actions, onClose }: { state: GenieState; actions: GenieActions; onClose?: () => void }) {
  const { list, step, book } = state;
  const company = typeof list === "string" || !book ? undefined : list.companies.find((c) => c.id === book.id);
  const helper = typeof list === "string" ? null : step !== "reading" || company?.state === "asked" || company?.state === "running" ? helperLine(list) : null;
  return (
    <>
      <header className="market-head">
        <h2 id="genie-title" tabIndex={-1}>
          {step === "reading" && book ? book.name : W.name}
        </h2>
        <span className="library-ways">
          {step === "home" ? null : (
            <button type="button" className="knock-button" onClick={actions.back}>
              {W.back}
            </button>
          )}
          <button type="button" className="knock-button" onClick={onClose}>
            {W.walkOn}
          </button>
        </span>
        {helper === null ? null : (
          <p className="genie-helper" data-testid="genie-helper" data-mood={genieMood(list)}>
            {helper}
          </p>
        )}
        <p className="market-line" role="status" data-testid="genie-line">
          {statusText(state)}
        </p>
      </header>
      {step === "home" ? <Home state={state} actions={actions} /> : null}
      {step === "study" || step === "told" ? typeof list === "string" ? null : <Companies genie={list} told={step === "told"} sending={state.sending} actions={actions} /> : null}
      {step === "reading" && book ? <Scroll book={book} genie={typeof list === "string" ? null : list} company={company} sending={state.sending} actions={actions} /> : null}
    </>
  );
}

function Home({ state, actions }: { state: GenieState; actions: GenieActions }) {
  const { list } = state;
  const cold = typeof list !== "string" && !list.on;
  return (
    <div className="genie-home">
      <GenieFigure mood={genieMood(list)} />
      <div className="genie-wishes" data-testid="genie-wishes">
        <button type="button" className="genie-wish" onClick={() => actions.go("study")}>
          {W.wishes.one}
        </button>
        <button type="button" className="genie-wish" aria-disabled={cold || state.sending} onClick={() => actions.wish({ all: true })}>
          {W.wishes.all}
        </button>
        <button type="button" className="genie-wish" onClick={() => actions.go("told")}>
          {W.wishes.told}
        </button>
        {typeof list !== "string" && list.companies.length === 0 && state.notice !== W.noHoldings ? <p className="genie-empty">{W.noHoldings}</p> : null}
      </div>
    </div>
  );
}

function Companies({ genie, told, sending, actions }: { genie: Genie; told: boolean; sending: boolean; actions: GenieActions }) {
  const shown = told ? genie.companies.filter((c) => c.reading_on !== null) : genie.companies;
  if (shown.length === 0) return <p className="genie-empty">{genie.companies.length === 0 ? W.noHoldings : W.nothingYet}</p>;
  return (
    <ul className="market-rows genie-rows" data-testid={told ? "genie-told" : "genie-list"}>
      {shown.map((c) => (
        <li key={c.id} data-testid="genie-row" data-state={c.state}>
          <span>
            <span className="market-name">{c.name}</span>
            <span className="genie-row-line">{told ? dayText(c.reading_on) : rowLine(c)}</span>
          </span>
          <span className="genie-row-ways">
            {!told && mayStudy(genie, c) ? <StudyButton company={c} sending={sending} actions={actions} /> : null}
            {c.reading_on === null ? null : (
              <button type="button" className="knock-button" data-open={c.id} aria-label={`${W.open}: ${c.name}`} onClick={() => actions.open(c.id)}>
                {W.open}
              </button>
            )}
          </span>
        </li>
      ))}
    </ul>
  );
}

function StudyButton({ company, sending, actions }: { company: Company; sending: boolean; actions: GenieActions }) {
  // The button goes once its wish is in: focus it held moves to the row's next button, else to the panel's title.
  const key = useRef<HTMLButtonElement>(null);
  useLayoutEffect(() => {
    const node = key.current!;
    return () => {
      if (document.activeElement !== node) return;
      const next = node.parentElement?.querySelector<HTMLElement>("button:not(.genie-study)");
      (next ?? node.closest("dialog")?.querySelector<HTMLElement>("#genie-title"))?.focus();
    };
  }, []);
  return (
    <button ref={key} type="button" className="knock-button genie-study" aria-label={`${W.study}: ${company.name}`} aria-disabled={sending} onClick={() => actions.wish({ company: company.id })}>
      {W.study}
    </button>
  );
}

function Scroll({ book, genie, company, sending, actions }: { book: NonNullable<GenieState["book"]>; genie: Genie | null; company: Company | undefined; sending: boolean; actions: GenieActions }) {
  const { reading } = book;
  if (typeof reading === "string") return <p className="genie-empty">{reading === "loading" ? W.opening : reading === "failed" ? W.lost : W.nothingYet}</p>;
  // Why it stands as it does, when that is not plain from the scroll: it waits, it fizzled, or it cannot be studied.
  const note = company && company.state !== "current" && company.state !== "can" ? rowLine(company) : null;
  return (
    <div className="genie-reading" data-testid="genie-reading">
      <div className="genie-by">
        <p>
          <strong>{W.byAi}</strong>
          <span className="genie-stamp">
            <span>{reading.model}</span> <span>{dayText(reading.made_on)}</span>
          </span>
        </p>
        <p>{W.check}</p>
      </div>
      {reading.older ? <p className="genie-older">{W.older}</p> : null}
      {reading.parts.strong.length + reading.parts.weak.length === 0 ? <p className="genie-older">{W.nonePassed}</p> : null}
      {note === null && (reading.current || !genie || !company || !mayStudy(genie, company)) ? null : (
        <p className="genie-again">
          {note === null ? null : <span>{note}</span>}
          {!reading.current && genie && company && mayStudy(genie, company) ? <StudyButton company={company} sending={sending} actions={actions} /> : null}
        </p>
      )}
      <div className="genie-parts">
        {(Object.keys(W.parts) as Part[]).map((part) => (
          <PartOf key={part} reading={reading} part={part} />
        ))}
      </div>
      {reading.left_out > 0 ? <p className="genie-left">{W.leftOut.replace("{n}", String(reading.left_out))}</p> : null}
    </div>
  );
}

function PartOf({ reading, part }: { reading: Reading; part: Part }) {
  const lines = linesOf(reading, part);
  return (
    <section data-testid={`genie-part-${part}`}>
      <h3>{W.parts[part]}</h3>
      {lines.length === 0 ? (
        <p className="genie-none">{W.none}</p>
      ) : (
        <ul>
          {lines.map((line, i) => (
            <li key={i}>
              <p>{line.text}</p>
              {line.figures.length === 0 ? null : (
                <ul className="genie-figures">
                  {line.figures.map((f, j) => (
                    <li key={j} data-known={f.known}>
                      {f.text}
                    </li>
                  ))}
                </ul>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
