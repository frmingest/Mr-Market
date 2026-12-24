// The library's panel (S110-AC1, AC3 to AC6, AC9; plan decision 9): the companies he holds and what is read, then one
// company's figures year by year. A modal dialog like the marketplace's; no draw call. It only reads what is stored.
import { useEffect, useRef, useState } from "react";
import { fetchBook, type Book, type Place } from "../api/library";
import { dayText } from "../data/format";
import { libraryWords as W } from "../data/words/library";
import { figureRows, newswebLink, placeLine, yearHead } from "./libraryPanelLogic";
import { useModalKeys } from "./useModalKeys";
import "./hud.css";

export interface LibraryPanelProps {
  /** The companies held in name order; "loading" or "failed" while they are not known. */
  companies: readonly Place[] | "loading" | "failed";
  /** Looking in again is the way back from a list that did not load. */
  onReread: () => void;
  onClose: () => void;
}

export function LibraryPanel({ companies, onReread, onClose }: LibraryPanelProps) {
  const [open, setOpen] = useState<{ id: string; name: string; book: Book | "loading" | "failed" } | null>(null);
  const box = useRef<HTMLDialogElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const reread = useRef(companies === "failed" ? onReread : null);
  const asked = useRef(0);
  useModalKeys(box, onClose);

  useEffect(() => {
    if (box.current?.open === false) box.current.showModal();
    reread.current?.();
    reread.current = null;
    return () => void (asked.current += 1);
  }, []);
  // A new page of the panel starts at its heading.
  useEffect(() => heading.current?.focus(), [open?.id]);

  const show = (p: Place) => {
    const mine = ++asked.current;
    setOpen({ id: p.id, name: p.name, book: "loading" });
    void fetchBook(p.id).then((a) => {
      if (mine !== asked.current) return;
      if (a.kind === "signedOut") return window.location.reload();
      setOpen({ id: p.id, name: p.name, book: a.kind === "ok" ? a.book : "failed" });
    });
  };
  const back = () => {
    asked.current += 1;
    setOpen(null);
  };

  return (
    <dialog ref={box} className="four-days market-panel library-panel" role="dialog" tabIndex={-1} aria-labelledby="library-title" data-testid="library-panel" onCancel={(e) => {
        e.preventDefault(); // the phone's back gesture: the page closes the panel, as Esc does
        onClose();
      }}>
      <header className="market-head">
        <h2 id="library-title" ref={heading} tabIndex={-1}>
          {open ? open.name : W.name}
        </h2>
        <span className="library-ways">
          {open ? (
            <button type="button" className="knock-button" onClick={back}>
              {W.back}
            </button>
          ) : null}
          <button type="button" className="knock-button" onClick={onClose}>
            {W.walkOn}
          </button>
        </span>
        <p className="market-line" role="status" data-testid="library-line">
          {open?.book === "loading" ? W.opening : open?.book === "failed" ? W.unread : null}
        </p>
      </header>
      {open === null ? <Shelf companies={companies} onOpen={show} /> : typeof open.book === "string" ? null : <Figures book={open.book} />}
    </dialog>
  );
}

function Shelf({ companies, onOpen }: { companies: LibraryPanelProps["companies"]; onOpen: (p: Place) => void }) {
  if (typeof companies === "string" || companies.length === 0) {
    return <p data-testid="library-none">{companies === "loading" ? W.loading : companies === "failed" ? W.unread : W.none}</p>;
  }
  return (
    <ul className="market-rows" data-testid="library-list">
      {companies.map((p) => (
        <li key={p.id}>
          <span>
            {p.name}
            <span className="market-price">{placeLine(p)}</span>
          </span>
          {p.state === "read" ? (
            <button type="button" className="knock-button" aria-label={`${W.open}: ${p.name}`} onClick={() => onOpen(p)}>
              {W.open}
            </button>
          ) : null}
        </li>
      ))}
    </ul>
  );
}

export function Figures({ book }: { book: Book }) {
  const day = dayText(book.published_on);
  const link = newswebLink(book.link);
  return (
    <>
      {book.newer_refused ? <p>{W.newerRefused}</p> : null}
      <div className="library-figures">
        <table data-testid="library-figures">
          <thead>
            <tr>
              <td />
              {book.years.map((y) => {
                const { year, currency } = yearHead(y);
                return (
                  <th key={y.year_end} scope="col">
                    {year} <span className="library-currency">{currency}</span>
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {figureRows(book).map((r) => (
              <tr key={r.line}>
                <th scope="row">{r.line}</th>
                {r.values.map((v, i) => (
                  <td key={book.years[i]!.year_end}>{v}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="library-source">
        {day === null ? null : <span>{W.published.replace("{day}", day)}</span>}
        {link === null ? null : (
          <a className="knock-button" href={link} target="_blank" rel="noopener noreferrer">
            {W.link}
          </a>
        )}
      </p>
    </>
  );
}
