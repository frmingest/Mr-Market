// The people in the yard (S314). Edited in place; git is the version. "{name}" is an advisor's role name (R14).
export const peopleWords = {
  names: { oracle: "The Oracle", partner: "The Partner" },
  talkDesktop: "Talk (K)",
  talkPhone: "Talk",
  /** The button's spoken name, and the Plain view's button (S314-AC7). */
  talkTo: "Talk to {name}",
  another: "Another",
  walkOn: "Walk on",
  /** The spec's table "What they say" (S314-AC4): general sayings, not quotations. No company, amount or price of today. */
  lines: {
    oracle: [
      "The price is his opinion. The business is yours.",
      "You can ignore him every day. He never minds.",
      "Not knowing is fine. Pretending to know is not.",
      "Read one report. It beats watching a hundred prices.",
      "Good walls are built before the storm.",
    ],
    partner: [
      "What would prove you wrong? Write that down first.",
      "Turn it round: how could this business fail?",
      "Owing a lot makes small trouble big.",
      "If you can't explain it to a child, keep reading.",
      "Being busy is not the same as thinking.",
    ],
  },
} as const;
