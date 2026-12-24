// The Book as the page holds it (S108-AC5, AC8, AC9). Read afresh each time it opens, so a page opened on the phone
// shows on the laptop. Nothing is kept in the browser.
import { useCallback, useRef, useState } from "react";
import { fetchBook } from "../api/book";
import { FAILED_BOOK, UNREAD_BOOK, type BookLoad } from "../hud/bookLogic";

export function useBook() {
  const [isOpen, setIsOpen] = useState(false);
  const [book, setBook] = useState<BookLoad>(UNREAD_BOOK);
  const asked = useRef(0); // only the newest ask is drawn
  const open = useCallback(() => {
    const mine = ++asked.current;
    setBook(UNREAD_BOOK);
    setIsOpen(true);
    void fetchBook().then((r) => {
      if (mine === asked.current) setBook(r.kind === "ok" ? { kind: "ready", days: r.days } : FAILED_BOOK);
    });
  }, []);
  const close = useCallback(() => setIsOpen(false), []);
  return { isOpen, book, open, close };
}
