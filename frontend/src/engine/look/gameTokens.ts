// The one token file for the world's colours (3d-world rule 17). No hex anywhere else under engine/, world/, places/.
// Starter set for the practice yard shell; later specs add tokens here, never inline.
export const colours = {
  sky: "#cfe3f0",
  ground: "#b9c79a",
  box: "#c9a66b",
  figure: "#e8d9b5",
  outline: "#2b2a28",
  // S302: one look per known wall state, and fog for any unknown (plan decision 3).
  wallBasalt: "#2f3238",
  wallGranite: "#8a9099",
  wallBrick: "#b5452c",
  wallTimber: "#d9a05b",
  wallRotted: "#3f3520",
  wallNotApplicable: "#6f8fb3",
  fog: "#f2f4f6",
} as const;

export type ColourToken = keyof typeof colours;
