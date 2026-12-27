// What a tower's business reads as (S323, plan "Frontend and 3D"). Edited in place; git is the version.
// "{name}" is the company, "{business}" one of `names`, "{label}" the button's own text, "{day}" a stored day.
export const businessWords = {
  /** The twelve, as the server stores them (a test holds them to the contract). A pick is saved by this name. */
  names: [
    "Energy",
    "Materials",
    "Industrials",
    "Consumer Discretionary",
    "Consumer Staples",
    "Health Care",
    "Financials",
    "Information Technology",
    "Communication Services",
    "Utilities",
    "Real Estate",
    "Diversified Fund",
  ],
  unknown: "Business unknown",
  unread: "Business not read",
  old: "{business}, old",
  /** The button read aloud. */
  spoken: "{label}, change business",
  title: "{name}: business",
  picked: "your pick, {day}",
  yahoo: "Yahoo Finance, {day}",
  useLookedUp: "Use the looked-up one",
  /** The same press with nothing looked up to go back to. */
  clearPick: "Clear my pick",
  notSaved: "Not saved. Try again.",
  back: "Back",
} as const;
