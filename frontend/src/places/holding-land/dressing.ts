// The land's plants, props and Pip's stall as data (S103 plan, "Frontend and 3D"): pieces of files the yard already
// loads, so a land fetches no new model. Pure, no three. Fixed positions, the same for every company (S103-AC14).
import type { DressingGroup, DressingPiece } from "../../engine/assets/modelFiles";

/** The one practice company whose land has the stall (D-028). A test holds it to the yard's own Pip. */
export const STALL_TOWER = "pip";

const Q = Math.PI / 2;
const PLANT = 1.4;
const TUFT = 1.2;
const PROP = 4.5;
const FLAG = 4;
const CLOTH = 1;
const PALLET_TOP = 0.3;

function piece(group: DressingGroup, node: string, x: number, z: number, turn: number, scale: number, solid?: number, y = 0): DressingPiece {
  return Object.freeze({ group, node, x, y, z, turn, scale, ...(solid ? { solid: Object.freeze({ w: solid, d: solid }) } : {}) });
}

/** Corners and side walls, away from the four spots. */
export const LAND_PLANTS: readonly DressingPiece[] = Object.freeze([
  piece("plants", "bush_3_a", -13.8, 13.8, 0, PLANT, 1.5),
  piece("plants", "bush_2_a", -12.2, 14.6, Q, PLANT, 0.8),
  piece("plants", "grass_1_a", -11, 13, 0, TUFT),
  piece("plants", "bush_3_a", 13.8, 13.8, Q, PLANT, 1.5),
  piece("plants", "rock_3_a", 14.4, 11.4, 0, PLANT, 1.4),
  piece("plants", "grass_2_a", -14.5, 3, 0, TUFT),
  piece("plants", "grass_1_a", 14.5, -2, Q, TUFT),
  piece("plants", "rock_2_a", -14.3, -5, 0, 2),
  piece("props", "barrel", 9.5, -12.5, 0, PROP, 1),
  piece("props", "crate_A_big", 11, -12, Q, PROP, 1),
  piece("props", "flag_blue", -9.5, -14.5, 0, FLAG, 1.2),
  piece("props", "flag_yellow", 14.3, -14.5, 0, FLAG, 1.2),
]);

/** Pip's market goods, west of the stone: goods, never money (S303-AC5). */
export const LAND_STALL: readonly DressingPiece[] = Object.freeze([
  piece("stall", "pallet", -11, -5, 0, CLOTH, 1.6),
  piece("stall", "textiles_stack_large", -11, -5, 0, CLOTH, 1.7, PALLET_TOP),
  piece("stall", "textiles_stack_small", -12.8, -2.4, 0, CLOTH, 1.7),
  piece("stall", "textiles_A", -9, -2.8, 0, CLOTH, 1),
  piece("stall", "textiles_C", -9.1, -5.6, Q, CLOTH, 1.6),
  piece("stall", "crate_B_big", -12.6, -0.4, 0, PROP, 1),
  piece("stall", "barrel", -9, -0.2, 0, PROP, 1),
  piece("stall", "sack", -10.4, 0.2, Q, PROP, 0.8),
]);

const WITH_STALL: readonly DressingPiece[] = Object.freeze([...LAND_PLANTS, ...LAND_STALL]);

/** The land's pieces. The stall stands only on Pip's practice land; an unknown company has none. */
export function landDressing(towerId: string | null | undefined, practice: boolean): readonly DressingPiece[] {
  return practice === true && towerId === STALL_TOWER ? WITH_STALL : LAND_PLANTS;
}
