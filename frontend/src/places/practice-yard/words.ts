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
} as const;
