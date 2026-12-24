// A company's land's words (S103, plan decision 11). Edited in place; git is the version. Standard 3d-world rule 38.
// Wall and size words stay in data/words/knock.ts, and "Weigh it" in data/words/cart.ts: never written again here.
// No price, worth guess or mood word in any string (S103-AC6).
export const landWords = {
  goIn: "Go in",
  goOut: "Go out",
  itsLand: "Its land",
  allTowers: "Back to all towers",
  /** The wall stone's act (S103-AC5). */
  readIt: "Read it",
  /** An act on a desktop plate, with its key. */
  keyed: "{act} (K)",
  /** The plates' names for the spots that have none of their own. */
  stone: "Wall stone",
  gate: "Gate",
  /** A wall's place among five, strongest first, in the server's order. */
  places: ["Strongest of five wall kinds.", "Second strongest of five wall kinds.", "Middle of five wall kinds.", "Second weakest of five wall kinds.", "Weakest of five wall kinds."],
  /** "{date}" is the wall fact's date as stored, or "not known". */
  dated: "Figures dated {date}",
  /** In the Plain view only. "{source}" is the wall fact's source as stored, or "not known". */
  source: "Source: {source}",
  /** The yard's phone hint says "Drag the yard"; this ground is not the yard. */
  viewHintPhone: "Drag to look around. Pinch to come closer.",
  failed: "That land could not be shown.",
} as const;
