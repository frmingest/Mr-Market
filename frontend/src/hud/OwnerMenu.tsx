// The owner menu, top right (S404-T3; moved out of UploadHoldings by S108, plan decision 10). It holds what it is given,
// then the Book of Wisdom. It shows only in the real town; whoever mounts it decides that.
import type { ReactNode, RefObject } from "react";
import { bookWords } from "../data/words/book";
import { uploadWords } from "../data/words/upload";
import "./hud.css";

export function OwnerMenu({
  button,
  open,
  onOpen,
  onBook,
  said,
  children,
}: {
  /** The Menu button is never disabled or removed, so focus can always go back to it. */
  button: RefObject<HTMLButtonElement>;
  open: boolean;
  onOpen: (open: boolean) => void;
  onBook?: () => void;
  children: ReactNode;
  /** Shown under the button whether the list is open or not. */
  said?: ReactNode;
}) {
  const openBook = () => {
    button.current?.focus(); // the list closes with its button, so the Book hands focus back to Menu
    onOpen(false);
    onBook?.();
  };
  return (
    <div className="upload-menu" data-testid="upload-menu">
      <button ref={button} type="button" className="upload-menu-button" aria-expanded={open} onClick={() => onOpen(!open)}>
        {uploadWords.menu}
      </button>
      {said}
      {open ? (
        <div className="upload-menu-list">
          {children}
          <button type="button" onClick={openBook}>
            {bookWords.title}
          </button>
        </div>
      ) : null}
    </div>
  );
}
