// The practice yard's words. Edited in place; git is the version. Standard 3d-world rule 38.
export const yardWords = {
  name: "Practice yard",
  empty: "Nothing here yet",
  /** The guide's lines (S201-AC17), one per step, and its Skip button. No line names a key. */
  guide: {
    reach: "Walk up to a tower.",
    read: "Height is size. Colour is the wall.",
    findFog: "Find a tower in fog.",
    fog: "Fog means nobody knows yet.",
    plain: "Open the Plain view to see every tower.",
    skip: "Skip",
  },
  /**
   * Mr Market's four days at Pip's Lemonade (S102, plan decision 3). Practice only, made up. "{mood}" is a mood name
   * from the "What changed?" words, "{n}" a written practice price, "{why}" and "{right}" lines from below.
   * No word counts days, answers or visits (S102-AC6).
   */
  fourDays: {
    open: "Watch his four days",
    title: "Mr Market's four days",
    days: { monday: "Monday", tuesday: "Tuesday", wednesday: "Wednesday", thursday: "Thursday" },
    lastWeek: "Last week he was {mood}: {n} coins a piece.",
    today: "Today he is {mood}.",
    price: "{n} coins",
    ledgerLabel: "Pip's ledger:",
    ledger: {
      same: "Same lemons, same stand, same cups.",
      fridge: "The fridge broke. Pip borrowed to fix it.",
      rain: "A rainy summer. Fewer cups poured.",
    },
    question: "What changed?",
    answers: { price: "Only the price", owes: "It owes more now", made: "It made less this year" },
    caught: "Caught it: {why}",
    missed: "Missed: {why}",
    /** A miss names the right answer on its own line, so no line passes 12 words (S102-AC7). */
    rightWas: "The answer was: {right}.",
    why: {
      monday: "only the price moved. The lemonade is the same.",
      tuesday: "the fridge left Pip owing more. That is business news.",
      wednesday: "fewer cups poured this year. That is business news.",
      thursday: "a high price doesn't change the lemonade.",
    },
    nextDay: "Next day",
    toLessons: "The lessons",
    lessons: [
      "The price fell. The business did not.",
      "A high price doesn't make better lemonade.",
      "If the business changes, that is news.",
    ],
    back: "Back to the yard",
  },
} as const;
