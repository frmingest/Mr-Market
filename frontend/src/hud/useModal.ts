// One way for a modal form or panel to open and close (S104-AC10, S108-AC11). It opens as a real modal, so Tab and a
// press reach nothing behind it; focus starts on its heading; Esc closes only this one; focus goes back where it was.
import { useEffect, type RefObject } from "react";

export function useModal(box: RefObject<HTMLDialogElement>, heading: RefObject<HTMLElement>, onClose: () => void): void {
  useEffect(() => {
    const opener = document.activeElement;
    const row = opener?.closest("li") ?? null; // where the opener stood, should it be gone by the end
    if (box.current?.open === false) box.current.showModal();
    heading.current?.focus();
    return () => {
      // A covered tower card's button is still hidden here; the card focuses it once it shows.
      if (!(opener instanceof HTMLElement)) return;
      if (!opener.isConnected) row?.querySelector<HTMLButtonElement>("button:not(.business-button)")?.focus(); // never the business line (S323)
      else if (opener.closest("[hidden]") === null) opener.focus();
    };
  }, [box, heading]);

  // Caught on the way down, so an open card or panel under it never hears this Esc.
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.stopPropagation();
      e.preventDefault();
      if (!e.isComposing) onClose();
    };
    // The phone's back gesture: whoever opened it closes it, as Esc does.
    const cancel = (e: Event) => {
      e.preventDefault();
      onClose();
    };
    const dialog = box.current;
    window.addEventListener("keydown", down, true);
    dialog?.addEventListener("cancel", cancel);
    return () => {
      window.removeEventListener("keydown", down, true);
      dialog?.removeEventListener("cancel", cancel);
    };
  }, [box, onClose]);
}
