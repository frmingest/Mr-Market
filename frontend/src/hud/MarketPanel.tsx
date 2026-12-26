// The marketplace's panel (S109-AC1 to AC6; plan decision 13): find a company, follow it, stop following. A modal
// dialog over everything, so nothing behind it can be pressed; no draw call. Nothing is sent while he types, only on a
// press. While it is open every key press stops here, so no hero walks. An answer that comes after it closed still reaches the page.
import { useEffect, useRef, useState, type FormEvent } from "react";
import { followCompany, searchCompanies, stopFollowing, type Followed, type Listing, type Refusal } from "../api/market";
import { marketWords as W } from "../data/words/market";
import { priceParts, refusalLine, textToSend } from "./marketPanelLogic";
import { useModalKeys } from "./useModalKeys";
import "./hud.css";
import "./buildings.css";

export interface MarketPanelProps {
  /** The followed companies in the answer's order; "loading" or "failed" while they are not known. */
  followed: readonly Followed[] | "loading" | "failed";
  phone: boolean;
  onFollowed: (item: Followed) => void;
  onStopped: (id: string) => void;
  /** A press got no answer: what is stored is not known, so the page reads the list again. */
  onUnsure: () => void;
  onClose: () => void;
}

export function MarketPanel({ followed, phone, onFollowed, onStopped, onUnsure, onClose }: MarketPanelProps) {
  const [typed, setTyped] = useState("");
  const [found, setFound] = useState<readonly Listing[]>([]);
  const [line, setLine] = useState("");
  const [busy, setBusy] = useState(false);
  const box = useRef<HTMLDialogElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const reread = useRef(followed === "failed" ? onUnsure : null);

  // A phone starts on the heading, so its keyboard does not cover the list before he asks for it. Looking in again is
  // the way back from a list that did not load.
  useEffect(() => {
    if (box.current?.open === false) box.current.showModal();
    (phone ? heading : input).current?.focus();
  }, [phone]);
  useEffect(() => {
    reread.current?.();
    reread.current = null;
  }, []);

  useModalKeys(box, onClose);

  /** One press at a time. The buttons stay enabled to the eye and the keyboard, so focus is never dropped. */
  async function send<T extends { kind: string }>(ask: () => Promise<T | Refusal>, lost: string, done: (a: T) => string, changes: boolean): Promise<void> {
    if (busy) return;
    setBusy(true);
    setLine(W.sending);
    const a = await ask();
    setBusy(false);
    if (a.kind === "signedOut") return window.location.reload();
    const no = a.kind === "refused" || a.kind === "failed";
    setLine(no ? refusalLine(a as Refusal, lost) : done(a as T));
    if (a.kind === "failed" && changes) onUnsure(); // a lost search stored nothing
  }

  const find = (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setFound([]);
    const text = textToSend(typed);
    if (text === null) return setLine(W.refused.length);
    void send(
      () => searchCompanies(text),
      W.noAnswer,
      (a) => {
        setFound(a.listings);
        return a.listings.length === 0 ? W.noMatch : "";
      },
      false,
    );
  };
  // The pressed button goes with its row, so focus moves to the heading, which is always in sight: the list stays put.
  const follow = (l: Listing) =>
    void send(
      () => followCompany(l.symbol),
      W.notFollowed,
      (a) => {
        heading.current?.focus({ preventScroll: true });
        onFollowed(a.item);
        return W.followed.replace("{name}", () => a.item.name);
      },
      true,
    );
  const stop = (f: Followed) =>
    void send(
      () => stopFollowing(f.id),
      W.notStopped,
      () => {
        heading.current?.focus({ preventScroll: true });
        onStopped(f.id);
        return W.stopped.replace("{name}", () => f.name);
      },
      true,
    );

  const here = Array.isArray(followed) ? (followed as readonly Followed[]) : [];
  return (
    <dialog ref={box} className="four-days market-panel" role="dialog" tabIndex={-1} aria-labelledby="market-title" data-testid="market-panel" onCancel={(e) => {
        e.preventDefault(); // the phone's back gesture: the page closes the panel, as Esc does
        onClose();
      }}>
      <header className="market-head">
        <h2 id="market-title" ref={heading} tabIndex={-1}>
          {W.name}
        </h2>
        <button type="button" className="knock-button" onClick={onClose}>
          {W.walkOn}
        </button>
        <p className="market-line" role="status" data-testid="market-line">
          {line}
        </p>
      </header>
      <div className="market-body">
        <section className="market-counter">
          <form noValidate autoComplete="off" onSubmit={find}>
            <label htmlFor="market-text">{W.label}</label>
            <div className="market-find">
              <input id="market-text" ref={input} type="text" value={typed} spellCheck={false} autoComplete="off" autoCapitalize="off" enterKeyHint="search" onChange={(e) => setTyped(e.target.value)} />
              <button type="submit" className="knock-button" aria-disabled={busy}>
                {W.find}
              </button>
            </div>
          </form>
          {found.length > 0 ? (
            <ul className="market-rows" data-testid="market-found">
              {found.map((l) => (
                <li key={l.symbol}>
                  <span>
                    <span className="market-name">
                      {l.name}
                      <Comma />
                    </span>
                    <span className="market-listing">
                      {l.symbol}, {l.market}
                    </span>
                  </span>
                  {here.some((f) => f.symbol === l.symbol) ? (
                    <span className="market-already">{W.refused.followed}</span>
                  ) : (
                    <button type="button" className="knock-button" aria-label={`${W.follow}: ${l.name}`} aria-disabled={busy} onClick={() => follow(l)}>
                      {W.follow}
                    </button>
                  )}
                </li>
              ))}
            </ul>
          ) : null}
        </section>
        <section className="market-stalls">
          <h3>{W.yours}</h3>
          {here.length > 0 ? (
            <ul className="market-cards" data-testid="market-followed">
              {here.map((f) => (
                <li key={f.id}>
                  <span className="market-name">{f.name}</span>
                  <Price of={f} />
                  {f.held ? <span className="market-held">{W.refused.held}</span> : null}
                  <button type="button" className="knock-button" aria-label={`${W.stop}: ${f.name}`} aria-disabled={busy} onClick={() => stop(f)}>
                    {W.stop}
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <div className="market-empty">
              {typeof followed === "string" ? null : <StallPicture />}
              <p data-testid="market-none">{followed === "loading" ? W.loading : followed === "failed" ? W.unread : W.none}</p>
            </div>
          )}
        </section>
      </div>
    </dialog>
  );
}

/** Two things on two lines still read as "name, symbol" aloud. */
const Comma = () => <span className="sr-only">, </span>;

/** The price chalked on the stall's board; with no price there is no board, as in the yard. */
function Price({ of }: { of: Followed }) {
  const price = priceParts(of);
  if (price.money === null) return <span className="market-mist">{price.line}</span>;
  return (
    <span className="market-board">
      <span className="market-money">
        {price.money}
        <Comma />
      </span>
      {price.day}
    </span>
  );
}

/** Seven stripes of cloth, wider at the foot, each with a round hem. */
const STRIPES = [0, 1, 2, 3, 4, 5, 6].map((i) => `M${50 + i * 20} 10h20L${50 + i * 28} 46a14 9 0 0 1-28 0z`);

/** An empty stall, as the ones in the yard: what a followed company gets. Only a picture. */
function StallPicture() {
  return (
    <svg className="market-picture" viewBox="0 0 240 150" aria-hidden="true" focusable="false">
      <ellipse className="ground" cx="120" cy="138" rx="112" ry="11" />
      <path className="dark" d="M38 50h8v88h-8zM194 50h8v88h-8z" />
      <path className="slate" d="M84 66h72v24H84z" />
      <path className="wood" d="M80 62h80v4H80zM80 90h80v4H80zM80 62h4v32h-4zM156 62h4v32h-4zM30 98h180v9H30z" />
      <path className="dark" d="M40 107h160v28H40z" />
      <path className="wood" d="M44 110h152v3H44zM44 120h152v3H44z" />
      {STRIPES.map((d, i) => (
        <path key={d} className={i % 2 === 0 ? "cloth" : "cream"} d={d} />
      ))}
    </svg>
  );
}
