// The one token file for the world's colours (3d-world rule 17). No hex anywhere else under engine/, world/, places/.
// Starter set for the practice yard shell; later specs add tokens here, never inline.
export const colours = {
  sky: "#cfe3f0",
  ground: "#b9c79a",
  box: "#c9a66b",
  figure: "#e8d9b5",
  outline: "#2b2a28",
  // S302: one look per known wall state, and fog for any unknown (plan decision 3).
  wallBasalt: "#3d4047",
  wallGranite: "#9a9fa6",
  wallBrick: "#a5523a",
  wallTimber: "#b8894f",
  wallRotted: "#5e6b3a",
  wallNotApplicable: "#e6e1d3",
  fog: "#bfc4c9",
} as const;

export type ColourToken = keyof typeof colours;
