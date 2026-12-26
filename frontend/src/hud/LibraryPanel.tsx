// The library's panel (S110-AC1, AC3 to AC6, AC9; plan decision 9): the companies he holds and what is read, then one
// company's figures year by year. A modal dialog like the marketplace's; no draw call. It only reads what is stored.
import { useEffect, useRef, useState } from "react";
import { fetchBook, type Book, type Place } from "../api/library";
import { dayText } from "../data/format";
import { libraryWords as W } from "../data/words/library";
import { figureRows, placeLine, sourceLink, yearHead } from "./libraryPanelLogic";
import { useModalKeys } from "./useModalKeys";
import "./hud.css";
import "./buildings.css";

export interface LibraryPanelProps {
  /** The companies held in name order; "loading" or "failed" while they are not known. */
  companies: readonly Place[] | "loading" | "failed";
  /** One year at a time (S110-AC10). */
  phone: boolean;
  /** Looking in again is the way back from a list that did not load. */
  onReread: () => void;
  onClose: () => void;
}

export function LibraryPanel({ companies, phone, onReread, onClose }: LibraryPanelProps) {
  const [open, setOpen] = useState<{ id: string; name: string; book: Book | "loading" | "failed" } | null>(null);
  const box = useRef<HTMLDialogElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const reread = useRef(companies === "failed" ? onReread : null);
  const asked = useRef(0);
  const left = useRef<string | null>(null); // the book he comes back from: the list opens at its button
  useModalKeys(box, onClose);

  useEffect(() => {
    if (box.current?.open === false) box.current.showModal();
    reread.current?.();
    reread.current = null;
    return () => void (asked.current += 1);
  }, []);
  // A book starts at its heading; the list, on the way back, at the button he pressed.
  const openId = open?.id ?? null;
  useEffect(() => {
    const from = openId === null ? box.current?.querySelector<HTMLElement>(`[data-book="${CSS.escape(left.current ?? "")}"]`) : null;
    (from ?? heading.current)?.focus();
    left.current = openId;
  }, [openId]);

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
      {open === null ? <Shelf companies={companies} onOpen={show} /> : typeof open.book === "string" ? null : <Figures key={open.id} book={open.book} phone={phone} />}
    </dialog>
  );
}

function Shelf({ companies, onOpen }: { companies: LibraryPanelProps["companies"]; onOpen: (p: Place) => void }) {
  if (typeof companies === "string" || companies.length === 0) {
    return <p data-testid="library-none">{companies === "loading" ? W.loading : companies === "failed" ? W.unread : W.none}</p>;
  }
  return (
    <ul className="market-rows library-shelf" data-testid="library-list">
      {companies.map((p) => (
        <li key={p.id}>
          <span>
            <span className="market-name">{p.name}</span>
            <span className="market-price">{placeLine(p)}</span>
          </span>
          {p.state === "read" ? (
            <button type="button" className="knock-button" data-book={p.id} aria-label={`${W.open}: ${p.name}`} onClick={() => onOpen(p)}>
              {W.open}
            </button>
          ) : null}
        </li>
      ))}
    </ul>
  );
}

export function Figures({ book, phone }: { book: Book; phone: boolean }) {
  const [at, setAt] = useState(0);
  const shown = phone ? { ...book, years: book.years.slice(at, at + 1) } : book;
  const day = dayText(book.published_on);
  const link = sourceLink(book.link);
  return (
    <>
      {book.newer_refused ? <p>{W.newerRefused}</p> : null}
      {phone && book.years.length > 1 ? (
        <p className="library-years">
          {book.years.map((y, i) => (
            <button key={y.year_end} type="button" className="knock-button" aria-pressed={i === at} onClick={() => setAt(i)}>
              {yearHead(y).year}
            </button>
          ))}
        </p>
      ) : null}
      <div className="library-figures">
        <table data-testid="library-figures">
          <thead>
            <tr>
              <td />
              {shown.years.map((y) => {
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
            {figureRows(shown).map((r) => (
              <tr key={r.line}>
                <th scope="row">{r.line}</th>
                {r.values.map((v, i) => (
                  <td key={shown.years[i]!.year_end}>{v}</td>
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
