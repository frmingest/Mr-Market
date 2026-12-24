// The keys of a building's open panel (S109-AC1, S110-AC1): Esc closes it, Tab goes round inside it, and no key press
// reaches the yard behind it, so no hero walks.
import { useEffect, useRef, type RefObject } from "react";

export function useModalKeys(box: RefObject<HTMLElement | null>, onClose: () => void): void {
  const close = useRef(onClose);
  close.current = onClose;
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      e.stopPropagation();
      if (e.key === "Escape" && !e.isComposing) {
        e.preventDefault();
        close.current();
      }
      if (e.key !== "Tab" || !box.current) return;
      const stops = [...box.current.querySelectorAll<HTMLElement>("button, input, a[href]")];
      const at = stops.indexOf(document.activeElement as HTMLElement);
      const last = stops.length - 1;
      const next = e.shiftKey ? (at <= 0 ? last : -1) : at === last || !box.current.contains(document.activeElement) ? 0 : -1;
      if (next < 0) return;
      e.preventDefault();
      stops[next]?.focus();
    };
    window.addEventListener("keydown", down, true);
    return () => window.removeEventListener("keydown", down, true);
  }, [box]);
}
