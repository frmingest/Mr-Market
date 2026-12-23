// Pin your why (S104, plan decision 15). Edited in place; git is the version. Standard 3d-world rule 38.
// "{day}" is the why's day as stored. No price, mood, count or amount in any string (S104-AC11).
export const whyWords = {
  /** The card and the Plain view. */
  none: "No why pinned yet.",
  unreadable: "Your whys could not be read.",
  pinned: "Pinned on {day}.",
  open: "Pin your why",
  openAgain: "Write a new why",
  /** The two lines: the form's labels, and what goes before each line on the card. */
  why: "Why I own it",
  wrongIf: "I'm wrong if",
  /** The three ready lines for "I'm wrong if". Pressing one fills the box; it can still be changed. */
  ready: {
    owes: "It owes much more than it did.",
    earns: "It earns less, year after year.",
    lost: "I can no longer say how it earns.",
  },
  pin: "Pin it",
  back: "Back",
  empty: "Write a line here first.",
  long: "Too long. Keep it to 280 characters.",
  notSaved: "Not saved. Try again.",
  /** Added after `notSaved` when the server says he is signed out: trying again cannot work until he signs in. */
  signedOut: "You are signed out.",
} as const;
