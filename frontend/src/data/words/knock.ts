// Knock on a tower (S107, plan decision 3). Edited in place; git is the version. Standard 3d-world rule 38.
// "{name}" is the company's name from the world answer. No price, mood, count or amount in any string (S107-AC5, AC6).
export const knockWords = {
  knockDesktop: "Knock (K)",
  knockPhone: "Knock",
  /** The Knock button's spoken name: this, then the company's name (S107-AC7). */
  knockOn: "Knock on {name}",
  walkOn: "Walk on",
  walls: {
    basalt: "Basalt walls, the strongest.",
    granite: "Granite walls, strong.",
    brick: "Brick walls, middling.",
    timber: "Timber walls, weak.",
    rotted: "Rotted walls, the weakest.",
    not_applicable: "No walls to judge.",
  },
  sizes: {
    great: "A great tower.",
    medium: "A medium tower.",
    small: "A small tower.",
    tiny: "A tiny tower.",
  },
  wallsUnknown: "Walls: unknown.",
  sizeUnknown: "Size: unknown.",
  /** A fact the answer gives no reason for. */
  noReason: "not known",
  /** Only on the tower on Mr Market's cart today (S107-AC5). */
  cart: "Mr Market shouts its price at his cart.",
} as const;
