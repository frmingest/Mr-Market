// The marketplace's panel (S109-AC1 to AC6; plan decision 13): find a company, follow it, stop following. A modal
// dialog over everything, so nothing behind it can be pressed; no draw call. Nothing is sent while he types, only on a
// press. While it is open every key press stops here, so no hero walks. An answer that comes after it closed still reaches the page.
import { useEffect, useRef, useState, type FormEvent } from "react";
import { followCompany, searchCompanies, stopFollowing, type Followed, type Listing, type Refusal } from "../api/market";
import { marketWords as W } from "../data/words/market";
import { priceLine, refusalLine, textToSend } from "./marketPanelLogic";
import "./hud.css";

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
  const close = useRef(onClose);
  close.current = onClose;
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

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      e.stopPropagation();
      if (e.key === "Escape" && !e.isComposing) {
        e.preventDefault();
        close.current();
      }
      if (e.key !== "Tab" || !box.current) return;
      const stops = [...box.current.querySelectorAll<HTMLElement>("button, input")];
      const at = stops.indexOf(document.activeElement as HTMLElement);
      const last = stops.length - 1;
      const next = e.shiftKey ? (at <= 0 ? last : -1) : at === last || !box.current.contains(document.activeElement) ? 0 : -1;
      if (next < 0) return;
      e.preventDefault();
      stops[next]?.focus();
    };
    window.addEventListener("keydown", down, true);
    return () => window.removeEventListener("keydown", down, true);
  }, []);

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
                {l.name}, {l.symbol}, {l.market}
              </span>
              {here.some((f) => f.symbol === l.symbol) ? (
                <span>{W.refused.followed}</span>
              ) : (
                <button type="button" className="knock-button" aria-label={`${W.follow}: ${l.name}`} aria-disabled={busy} onClick={() => follow(l)}>
                  {W.follow}
                </button>
              )}
            </li>
          ))}
        </ul>
      ) : null}
      <h3>{W.yours}</h3>
      {here.length > 0 ? (
        <ul className="market-rows" data-testid="market-followed">
          {here.map((f) => (
            <li key={f.id}>
              <span>
                {f.name}
                <span className="market-price">{priceLine(f)}</span>
                {f.held ? <span className="market-held">{W.refused.held}</span> : null}
              </span>
              <button type="button" className="knock-button" aria-label={`${W.stop}: ${f.name}`} aria-disabled={busy} onClick={() => stop(f)}>
                {W.stop}
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p data-testid="market-none">{followed === "loading" ? W.loading : followed === "failed" ? W.unread : W.none}</p>
      )}
    </dialog>
  );
}
