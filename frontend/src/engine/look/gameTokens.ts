// The one token file for the world's colours (3d-world rule 17). No hex anywhere else under engine/, world/, places/.
// Starter set for the practice yard shell; later specs add tokens here, never inline.
export const colours = {
  sky: "#cfe3f0",
  ground: "#b9c79a",
  box: "#c9a66b",
  figure: "#e8d9b5",
  outline: "#2b2a28",
} as const;

export type ColourToken = keyof typeof colours;
