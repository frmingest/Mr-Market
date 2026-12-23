// The Book of Wisdom (S108, plan decision 11). Edited in place; git is the version. Standard 3d-world rule 38.
// "{day}" is the day a page opened, as stored. No count, no praise and no blame in any string (S108-AC11).
export const bookWords = {
  title: "Book of Wisdom",
  reading: "Opening the Book.",
  unreadable: "The Book could not be read.",
  opened: "Opened on {day}.",
  back: "Back",
  /** Said once, when a page opens. */
  cheer: "A new page in your Book.",
  /** The line, then its button. */
  notSaved: "Not saved.",
  again: "Try again",
  /** Each page: its title, and how it opens while it is closed. The moods lesson is S102's own three lines. */
  moods: { title: "Mr Market's moods", how: "Opens when you get all four days right in one play." },
  lookBack: { title: "Look back", how: "Opens with your first look back.", lesson: "Judge your reasons by the business, not the price." },
} as const;
