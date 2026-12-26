// Mr Market himself as parts, for one pose (S316-AC1, AC2, AC3; plan decision 1). Pure, no three. His own frame: feet on
// y = 0, facing +z. A town crier of our own: yellow coat, three-cornered hat, ginger moustache. The pose table says how he
// stands and what his face does; nothing here knows a mood's name, a price or a company.
import type { Arms, CartPose } from "./cartPoses";
import { ball, box, capsule, carry, drum, type Joint, part, type Part, turned, tube, type Vec3 } from "./cartShapes";

/** The whole figure is grown by this once built. */
const GROW = 1.1;
const HIPS: Vec3 = [0, 0.35, 0];
const NECK = 1.02;
const SHOULDER = { x: 0.27, y: 0.93 } as const;
/** Upper arm and forearm, metres each. */
const ARM = 0.23;
/** A slump of the pose table bends this short, wide body by a little over half. */
const LEAN = 0.55;

/** Each arm's turn at the shoulder and at the elbow, for his left (+x); the right mirrors it. */
const ARMS: Readonly<Record<Arms, readonly [shoulder: Vec3, elbow: Vec3]>> = {
  down: [[-0.45, 0, 0.1], [-0.2, 0, 0]],
  pockets: [[0.25, 0, 0.45], [-0.75, 0, -0.75]],
  akimbo: [[0.1, 0, 0.95], [-0.35, 0, -1.75]],
  raised: [[-0.25, 0, 2.15], [0, 0, 0.55]],
  folded: [[-1.1, 0, 0.3], [-0.35, 0, -1.45]],
};
const SIDES = [["left", 1], ["right", -1]] as const;

function arms(kind: Arms): Part[] {
  return SIDES.flatMap(([name, s]) => {
    const [shoulder, elbow] = ARMS[kind].map(([x, y, z]): Vec3 => [x, y, z * s]) as [Vec3, Vec3];
    const forearm = [
      part(`forearm-${name}`, capsule(0.085, ARM, 6), "crierCoat", [0, -ARM / 2, 0]),
      part(`cuff-${name}`, drum(0.115, 0.125, 0.09, 6), "crierTrim", [0, -ARM - 0.02, 0]),
      part(`hand-${name}`, ball(0.1, 6, 5), "crierSkin", [0, -ARM - 0.13, 0]),
    ];
    const whole = [...carry(forearm, { turn: elbow, move: [0, -ARM, 0] }), part(`arm-${name}`, capsule(0.095, ARM, 6), "crierCoat", [0, -ARM / 2, 0])];
    return carry(whole, { turn: shoulder, move: [s * SHOULDER.x, SHOULDER.y, 0] });
  });
}

/** The tricorn: a crown, and one turned-up brim with a pale edge for each of its three sides. */
function hat(): Part[] {
  const brims = [Math.PI / 3, -Math.PI / 3, Math.PI].flatMap((turn, i) => {
    const flap = [
      part(`brim-${i}`, { kind: "cutout", start: [-0.45, 0], curves: [[0, 0.42, 0.45, 0], [0, -0.1, -0.45, 0]], depth: 0.035 }, "crierHat", [0, 0, 0.235], [0.28, 0, 0]),
      part(`brim-edge-${i}`, { kind: "cutout", start: [-0.46, 0], curves: [[0, 0.45, 0.46, 0], [0, 0.385, -0.46, 0]], depth: 0.05 }, "crierTrim", [0, 0, 0.228], [0.28, 0, 0]),
    ];
    return carry(flap, { turn: [0, turn, 0], move: [0, 0.53, -0.02] });
  });
  const feather = {
    kind: "cutout",
    start: [0, 0],
    curves: [[0.15, 0.17, 0.07, 0.34], [-0.02, 0.45, -0.17, 0.45], [-0.07, 0.31, -0.08, 0.18], [-0.08, 0.07, 0, 0]],
    depth: 0.05,
  } as const;
  return [
    part("hat-crown", turned([[0.27, 0], [0.24, 0.12], [0.17, 0.19], [0, 0.2]], 10), "crierHat", [0, 0.53, -0.02]),
    ...brims,
    part("feather", feather, "crierTrim", [0.2, 0.6, 0.02], [-0.5, 0.75, -0.25]),
  ];
}

function face(p: CartPose): Part[] {
  const masked = p.props.includes("mask");
  const smiles = p.moustache > 0;
  // Drooping ends stand a little proud, so a bowed head does not hide them in the coat.
  const proud = Math.max(0, -p.moustache) * 0.7;
  return [
    part("head", ball(0.34, 11, 8), "crierSkin", [0, 0.3, 0], [0, 0, 0], [1.05, 0.95, 0.95]),
    part("nose", ball(0.085, 7, 5), "crierNose", [0, 0.27, 0.34]),
    part("hair", ball(0.345, 10, 6), "crierHair", [0, 0.33, -0.07], [0, 0, 0], [1.06, 0.92, 0.95]),
    part("hair-tail", ball(0.09, 6, 4), "crierHair", [0, 0.12, -0.36], [0.5, 0, 0], [1, 1.7, 1]),
    part("ribbon", box(0.2, 0.06, 0.05), "crierVest", [0, 0.2, -0.39]),
    ...SIDES.flatMap(([name, s]) => [
      part(`ear-${name}`, ball(0.07, 5, 4), "crierSkin", [s * 0.35, 0.28, 0], [0, 0, 0], [0.7, 1, 1]),
      // Behind a mask only two dark slits show.
      masked
        ? part(`eye-${name}`, ball(0.05, 6, 4), "crierShoe", [s * 0.13, 0.345, 0.345], [0, 0, 0], [1.2, 0.6, 0.4])
        : part(`eye-${name}`, ball(0.048, 6, 4), "crierShoe", [s * 0.13, 0.34, 0.3], [0, 0, 0], [0.85, p.eyes, 0.5]),
      ...(masked ? [] : [part(`glint-${name}`, box(0.02, 0.02, 0.01), "crierTrim", [s * 0.13 + 0.015, 0.365, 0.326])]),
      part(`brow-${name}`, box(0.045, 0.14, 0.045), "crierHair", [s * 0.135, 0.445 + (smiles ? 0.03 : 0), 0.305], [0, 0, Math.PI / 2 - s * p.brow]),
      part(`whisker-${name}`, ball(0.1, 5, 4), "crierHair", [s * 0.31, 0.2, 0.07], [0, 0, 0], [0.6, 1.3, 1]),
      part(
        `moustache-${name}`,
        tube([[0, 0.185, 0.36], [s * 0.1, 0.165, 0.36], [s * 0.21, 0.17 + p.moustache * 0.3, 0.31 + proud * 0.8], [s * 0.28, 0.17 + p.moustache, 0.27 + proud]], 0.045, 4),
        "crierHair",
      ),
      part(`moustache-end-${name}`, ball(0.04, 5, 4), "crierHair", [s * 0.28, 0.17 + p.moustache, 0.27 + proud]),
    ]),
    ...(smiles ? [part("mouth", ball(0.05, 6, 4), "crierShoe", [0, 0.105, 0.315], [0, 0, 0], p.onCart ? [1.5, 0.9, 0.4] : [0.7, 0.7, 0.4])] : []),
    ...(masked ? [part("mask", ball(0.352, 10, 5), "crierTrim", [0, 0.33, 0.02], [0, 0, 0], [1.06, 0.36, 0.98])] : []),
  ];
}

function coat(): Part[] {
  return [
    part("coat", turned([[0.36, 0.3], [0.35, 0.36], [0.27, 0.62], [0.285, 0.82], [0.22, 0.98], [0.1, 1.04]], 12), "crierCoat"),
    part("coat-hem", turned([[0.368, 0.295], [0.372, 0.34], [0.352, 0.345]], 12), "crierTrim"),
    part("coat-under", turned([[0, 0.34], [0.3, 0.32]], 8), "crierShoe"),
    part("waistcoat", turned([[0.3, 0.5], [0.285, 0.62], [0.297, 0.82], [0.23, 0.98]], 12), "crierVest", [0, 0, 0.012], [0, 0, 0], [0.62, 1, 1.02]),
    part("collar", turned([[0.2, 0.98], [0.26, 1.04], [0.2, 1.08]], 10), "crierTrim"),
    ...SIDES.flatMap(([name, s]) => [
      part(`bow-${name}`, box(0.14, 0.1, 0.05), "crierTrim", [s * 0.08, 0.93, 0.26], [0.2, 0, s * -0.5]),
      part(`lapel-${name}`, box(0.055, 0.5, 0.03), "crierTrim", [s * 0.19, 0.67, 0.235], [-0.04, s * 0.6, s * 0.03]),
    ]),
    ...[0.55, 0.67, 0.79].map((y, i) => part(`button-${i}`, box(0.045, 0.045, 0.06), "brass", [0, y, 0.302])),
  ];
}

const legs = (): Part[] =>
  SIDES.flatMap(([name, s]) => [
    part(`leg-${name}`, drum(0.085, 0.075, 0.26, 6), "crierTrim", [s * 0.13, 0.2, 0]),
    part(`shoe-${name}`, ball(0.11, 7, 5), "crierShoe", [s * 0.135, 0.077, 0.05], [0, 0, 0], [0.95, 0.7, 1.5]),
    part(`buckle-${name}`, box(0.09, 0.05, 0.02), "brass", [s * 0.135, 0.12, 0.18], [-0.5, 0, 0]),
  ]);

/** Him, standing on y = 0 at the middle of his own frame. */
export function crierParts(p: CartPose): Part[] {
  // A bowed head pushes the hat back a little, so his brows and eyes still show.
  const worn = carry(hat(), { about: [0, 0.45, 0], turn: [-Math.max(0, p.headDown + p.bodyLean - 0.3) * 0.75, 0, 0] });
  const head = carry([...face(p), ...worn], { turn: [p.headDown * LEAN, 0, p.arms === "akimbo" ? 0.12 : 0], move: [0, NECK, 0.02] });
  const upper = carry([...coat(), ...arms(p.arms), ...head], { about: HIPS, turn: [p.bodyLean * LEAN, 0, 0] });
  const grow: Joint = { grow: GROW };
  return carry([...legs(), ...upper], grow);
}
