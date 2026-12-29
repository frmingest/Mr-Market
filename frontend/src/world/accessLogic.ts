// What the canvas is called and what the polite live region says (S301-AC14; player-experience rule 27). Pure.

/** The canvas's accessible name: the place, "Practice" while the town is made up (S302-AC5), then how to move. */
export function canvasName(place: string | undefined, hint: string | undefined, practice?: string): string {
  return [place, practice, hint]
    .map((s) => (s ?? "").trim())
    .filter((s) => s !== "")
    .map((s) => s.replace(/\.$/, ""))
    .join(". ")
    .concat((hint ?? "").trim().endsWith(".") ? "." : "");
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

/** An announcer whose memory starts over when the place changes, so each arrival is said once (S103-AC15). */
export function newPlaceAnnouncer(): { say(place: string, text: string | undefined): string | null } {
  let at: string | null = null;
  let announcer = newAnnouncer();
  return {
    say(place, text) {
      if (place !== at) {
        at = place;
        announcer = newAnnouncer();
      }
      return announcer.say(text);
    },
  };
}
