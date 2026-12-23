// The Book as the page holds it (S108-AC5, AC6, AC8, AC9). Read afresh each time it opens, so a page opened on the
// phone shows on the laptop. Nothing is kept in the browser: a page that could not be saved waits in this page's memory.
import { useCallback, useRef, useState } from "react";
import { fetchBook, sendMoods } from "../api/book";
import { NO_SAVE, UNREAD_BOOK, asksForMoods, bookAfter, saveAfter, withMoods, type BookLoad, type PageSave } from "../hud/bookLogic";

export function useBook() {
  const [isOpen, setIsOpen] = useState(false);
  const [book, setBook] = useState<BookLoad>(UNREAD_BOOK);
  const [save, setSave] = useState<PageSave>(NO_SAVE);
  const latest = useRef(book); // a save may be on its way while the Book is closed and read again
  const savedDay = useRef<string | null>(null);
  const asked = useRef(0); // only the newest ask is drawn
  const sending = useRef(false);

  const draw = useCallback((b: BookLoad) => {
    latest.current = b;
    setBook(b);
  }, []);

  const open = useCallback(() => {
    const mine = ++asked.current;
    draw(UNREAD_BOOK);
    setIsOpen(true);
    void fetchBook().then((r) => {
      if (mine !== asked.current) return;
      const b = bookAfter(r, savedDay.current);
      draw(b);
      // A save whose answer was lost was stored after all.
      if (!asksForMoods(b)) setSave((was) => (was.kind === "failed" ? NO_SAVE : was));
    });
  }, [draw]);
  /** Whatever was said about a stored page has been seen; a save that failed stays, to be tried again. */
  const seen = useCallback(() => setSave((was) => (was.kind === "opened" || was.kind === "kept" ? NO_SAVE : was)), []);
  const close = useCallback(() => {
    setIsOpen(false);
    seen();
  }, [seen]);

  /** The look back opened its page after its panel closed: the Book says so when he next opens it. */
  const newPage = useCallback(() => setSave((was) => (was.kind === "none" ? { kind: "opened" } : was)), []);

  const openMoods = useCallback(() => {
    if (sending.current || !asksForMoods(latest.current)) return;
    sending.current = true;
    setSave({ kind: "sending" });
    void sendMoods().then((r) => {
      sending.current = false;
      if (r.kind === "open") {
        savedDay.current = r.day;
        draw(withMoods(latest.current, r.day));
      }
      setSave(saveAfter(r, latest.current));
    });
  }, [draw]);
  return { isOpen, book, save, open, close, openMoods, seen, newPage };
}
