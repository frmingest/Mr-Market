// The storm bell (S111). Edited in place; git is the version. "{name}" is the bell's name, "{fall}" the share chosen.
export const stormWords = {
  name: "Storm bell",
  ringDesktop: "Ring it (K)",
  ringPhone: "Ring it",
  /** The plate button's spoken name. */
  ringSpoken: "Ring the {name}",
  ask: "A rehearsal. How far do prices fall?",
  fell: "Prices fell {fall}. No wall moved.",
  /** The three falls, by the server's own word for each (S111 plan, API contracts). */
  falls: [
    { id: "0.20", label: "20%" },
    { id: "0.35", label: "35%" },
    { id: "0.50", label: "50%" },
  ],
  /** By the stored wall word, not by who owes (plan decision 5). */
  groups: { strong: "Strong walls", middling: "Middling walls", weak: "Weak walls", unknown: "Nobody knows", none: "No walls" },
  price: "{price} to {after} {currency}",
  noFresh: "no fresh price",
  noPrices: "No prices came",
  noTowers: "No towers yet",
  uneven: "Real storms are uneven.",
  nothing: "You don't have to do anything.",
  end: "End the storm",
} as const;
