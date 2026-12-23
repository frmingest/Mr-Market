// Look back (S108, plan decisions 11 and 12). Edited in place; git is the version. Standard 3d-world rule 38.
// "{day}" is a day as stored. Every answer reads the same: no praise, no blame, no price, mood or worth (S108-AC3, AC11).
export const lookBackWords = {
  /** The card and the Plain view, while a look back is due. */
  cracked: "Your seal cracked. Look back?",
  open: "Look back",
  /** The wall on the why's day, and today. The wall's own words are S107's. */
  then: "Then",
  now: "Now",
  statement: "Statement: {day}.",
  noStatement: "No statement date.",
  choices: { stands: "My why still stands", broke: "My why broke", too_soon: "Too soon to tell" },
  kept: "Kept with your why.",
  /** The server refused: answered on another day or device, or a newer why is pinned. */
  closed: "This look back is closed.",
} as const;
