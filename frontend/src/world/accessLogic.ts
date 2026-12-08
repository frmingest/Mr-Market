// What the canvas is called and what the polite live region says (S301-AC7; player-experience rule 27). Pure.

/** The canvas's accessible name: the place, then how to move. */
export function canvasName(place: string | undefined, hint: string | undefined): string {
  const p = (place ?? "").trim();
  const h = (hint ?? "").trim();
  if (p && h) return `${p}. ${h}`;
  return p || h;
}

export interface Announcer {
  /** The text to put in the live region, or null when it was already said or is empty. */
  say(text: string | undefined): string | null;
}

export function newAnnouncer(): Announcer {
  const said = new Set<string>();
  return {
    say(text) {
      const t = (text ?? "").trim();
      if (!t || said.has(t)) return null;
      said.add(t);
      return t;
    },
  };
}
