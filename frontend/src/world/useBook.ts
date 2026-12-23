// The Book as the page holds it (S108-AC5, AC6, AC8, AC9). Read afresh each time it opens, so a page opened on the
// phone shows on the laptop. Nothing is kept in the browser: a page that could not be saved waits in this page's memory.
import { useCallback, useRef, useState } from "react";
import { fetchBook, sendMoods } from "../api/book";
import { FAILED_BOOK, NO_SAVE, UNREAD_BOOK, asksForMoods, saveAfter, withMoods, type BookLoad, type PageSave } from "../hud/bookLogic";

export function useBook() {
  const [isOpen, setIsOpen] = useState(false);
  const [book, setBook] = useState<BookLoad>(UNREAD_BOOK);
  const [save, setSave] = useState<PageSave>(NO_SAVE);
  const asked = useRef(0); // only the newest ask is drawn
  const sending = useRef(false);

  const open = useCallback(() => {
    const mine = ++asked.current;
    setBook(UNREAD_BOOK);
    setIsOpen(true);
    void fetchBook().then((r) => {
      if (mine !== asked.current) return;
      setBook(r.kind === "ok" ? { kind: "ready", days: r.days } : FAILED_BOOK);
      // A save whose answer was lost was stored after all.
      if (r.kind === "ok" && r.days.moods !== null) setSave((was) => (was.kind === "failed" ? NO_SAVE : was));
    });
  }, []);
  /** Whatever was said about a stored page has been seen; a save that failed stays, to be tried again. */
  const seen = useCallback(() => setSave((was) => (was.kind === "opened" || was.kind === "kept" ? NO_SAVE : was)), []);
  const close = useCallback(() => {
    setIsOpen(false);
    seen();
  }, [seen]);

  const openMoods = useCallback(() => {
    if (sending.current || !asksForMoods(book)) return;
    sending.current = true;
    setSave({ kind: "sending" });
    void sendMoods().then((r) => {
      sending.current = false;
      setSave(saveAfter(r));
      if (r.kind === "open") setBook((was) => withMoods(was, r.day));
    });
  }, [book]);
  return { isOpen, book, save, open, close, openMoods, seen };
}
