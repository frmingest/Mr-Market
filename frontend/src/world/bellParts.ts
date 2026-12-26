// The storm bell as plain parts (S111-AC1, plan decision 6): two posts on stone feet, a beam and a bell with its
// clapper. Pure, no three. Metres. It joins the yard's one solid piece, so the real town draws nothing more. It says
// nothing about any company and is the same in every town.
import { yardPlan } from "../places/practice-yard/plan";
import type { BuildingShape, Part } from "./marketParts";

const HOME = yardPlan.bell;
const POST = 0.5; // each post's centre, from the middle
const FOOT = 0.12;
const BEAM = 2.1;
/** Sides of each round piece of the bell: enough to read as round, about 40 triangles each. */
const SIDES = 10;

export function bellParts(): Part[] {
  const { x, z, d } = HOME;
  return [
    ...[-POST, POST].flatMap((dx): Part[] => [
      { size: [0.2, FOOT, d], at: [x + dx, 0, z], colour: "towerPlinth" },
      { size: [0.16, BEAM - FOOT, 0.16], at: [x + dx, FOOT, z], colour: "cartWood" },
    ]),
    { size: [1.2, 0.16, 0.24], at: [x, BEAM, z], colour: "cartWood" },
    { size: [1.2, 0.08, 0.44], at: [x, BEAM + 0.16, z], colour: "towerDoor" },
    { size: [0.1, 0.16, 0.1], at: [x, 1.94, z], colour: "slate" },
    // The bell, narrow at the crown and flared at the lip.
    { size: [0.3, 0.14, 0.3], at: [x, 1.8, z], colour: "bellBronze", round: { sides: SIDES, top: 0.55 } },
    { size: [0.52, 0.42, 0.52], at: [x, 1.38, z], colour: "bellBronze", round: { sides: SIDES, top: 0.62 } },
    { size: [0.72, 0.14, 0.72], at: [x, 1.24, z], colour: "bellBronze", round: { sides: SIDES, top: 0.74 } },
    { size: [0.13, 0.2, 0.13], at: [x, 1.05, z], colour: "slate" },
  ];
}

const bell = bellParts();
/** The bell as the yard takes it: solid parts and one footprint. */
export const BELL_SHAPE: BuildingShape = Object.freeze({
  solid: bell,
  mist: [],
  boxes: [{ minX: HOME.x - HOME.w / 2, maxX: HOME.x + HOME.w / 2, minZ: HOME.z - HOME.d / 2, maxZ: HOME.z + HOME.d / 2 }],
});
