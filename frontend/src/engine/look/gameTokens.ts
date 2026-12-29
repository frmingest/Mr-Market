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
  // S101: Mr Market and his cart (plan decision 4). Mist is the fog token, see-through.
  crierCoat: "#d99a2b",
  crierSkin: "#f0c3a0",
  cartWood: "#8a5a35",
  slate: "#33363b",
  rainCloud: "#9aa1a8",
  jugglingBall: "#4f8fc4",
  // S316: his trim, waistcoat, hair, hat and nose, and the cart's brass, pale and dark boards and chalk. The coat above is
  // yellow, darker than the why flag's. No red or green (3D rule 14).
  crierTrim: "#f6e3b0",
  crierVest: "#35506b",
  crierHair: "#a3532a",
  crierHat: "#2c3f57",
  crierNose: "#e3a585",
  crierShoe: "#2e2620",
  brass: "#d8b154",
  woodLight: "#b98250",
  woodDark: "#6a3f22",
  chalkMark: "#e9e6da",
  // S307: a keep's plinth and door (plan decision 6).
  towerPlinth: "#77736b",
  towerDoor: "#4a3423",
  // S317: a window's stone frame and its dark slit, the same on every read tower.
  windowFrame: "#aca89f",
  windowSlit: "#2a2622",
  // S313: a tower whose walls are not surveyed: bare chalk, and the scaffold round it.
  wallUnsurveyed: "#ddd3bd",
  scaffold: "#7a5230",
  // S307: the yard wall's stone, and the ground's two grass tones and its path (plan decision 6).
  yardStone: "#9b968a",
  groundLight: "#c8d4a2",
  groundDark: "#9cb07f",
  groundPath: "#c9b48a",
  // S309: the sky dome, deep blue overhead to pale at the horizon, and the sun's warm light (plan decision 1).
  skyTop: "#5f9ad6",
  skyHorizon: "#dfeaf0",
  sunWarm: "#fff1dc",
  // S318: the other three lights of his day. Day is `sky`, `ground`, `sunWarm`, `skyTop` and `skyHorizon` above.
  morningSky: "#d6dfe8",
  morningGround: "#aeb79b",
  morningSun: "#f6e3cd",
  morningTop: "#7fa3cf",
  morningLow: "#f1e4da",
  eveningSky: "#e3cfd2",
  eveningGround: "#b8ab92",
  eveningSun: "#ffc592",
  eveningTop: "#5f78b8",
  eveningLow: "#ffc79a",
  nightSky: "#8a9ad8",
  nightGround: "#aaa3aa",
  nightMoon: "#b4c4ff",
  nightTop: "#15234a",
  nightLow: "#46609a",
  // S318: the light in a window, the same on every tower with windows.
  windowLamp: "#ffbc61",
  // S104: the pole on every tower, and the flag on one with a why (plan decision 9; 3D rule 14).
  whyPole: "#4a4640",
  whyFlag: "#f4c430",
  // S109: the marketplace's striped cloth. No wall word and no mood wears it.
  marketCloth: "#2f7d7a",
  marketCream: "#f3e7cf",
  // S108: the cracked seal: blue wax on a pale paper tag, so it is never taken for a coin (plan decision 13; 3D rule 14).
  sealWax: "#2b5fae",
  sealPaper: "#f3ecd9",
  // S110: the library's roof, and the one cloth every book wears. No wall word and no mood wears them.
  libraryRoof: "#7462a3",
  bookCloth: "#a5478a",
  // S111: the storm bell's bronze (3D rule 14: brown, not red or green). Not the why flag's yellow.
  bellBronze: "#a9823f",
  // S111: the sky and light of a storm he started (never of a fact), the dome's tint, and the rain. No cloud.
  stormSky: "#a9b4c4",
  stormGround: "#939886",
  stormSun: "#d3dded",
  stormTint: "#8b868a",
  rain: "#dbe7f3",
  // S319: the courtyard's paving, two near tones (dark enough that a pale post still reads in the evening), and the roofs of the castle's plain shapes (the model's are blue).
  cobble: "#b4b0a4",
  cobbleDark: "#9a9488",
  castleRoof: "#3f6291",
  // S319: the courtyard's round wall, a light warm stone no wall word wears.
  courtStone: "#dab79b",
  // S112: the returns ring and the raven (3D rule 14: blue water, brown earth, pale posts; no red or green, and no
  // colour stands alone: the shapes differ). The raven is the same on every tower.
  water: "#4f8fc4",
  waterDeep: "#2b5a86",
  waterBank: "#ded6bd",
  ditchBed: "#6a4a30",
  ditchBank: "#a98a5e",
  markPost: "#e4dac0",
  ravenBlack: "#171a22",
  ravenBeak: "#d3c9ae",
} as const;

export type ColourToken = keyof typeof colours;
