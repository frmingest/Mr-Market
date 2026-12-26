// Going in and coming back, the rules (S103-AC1, AC2, AC12, AC14; plan decisions 1, 3, 5, 6, 13). Pure, no React, no
// three. world/land/useLand.ts holds the move and its timers; this says where the hero stands, what the card offers,
// what stands on the land and when the screen is still dark.
import { startDistance, resetView, type View } from "../../engine/camera/view";
import { placeMover, type MoverState } from "../../engine/move/mover";
import type { DressingPiece } from "../../engine/assets/modelFiles";
import { landDressing } from "../../places/holding-land/dressing";
import { landColliders, landPlan, type LandBox } from "../../places/holding-land/plan";
import { landWords } from "../../places/holding-land/words";
import { HORIZON } from "../../places/practice-yard/dressing";
import { besideCart } from "../cartParts";
import { knownMood, type CartLook } from "../cartLogic";
import { towerById } from "../knockLogic";
import { towerLayout, type PlacedTower } from "../towerLayout";
import type { TowerFacts } from "../towerLooks";
import { whyMarks, type WhyMark } from "../whyMarks";
import type { WhysLoad } from "../whysLogic";
import type { MoveState } from "./placeMove";
import { plankBoxes, stoneKey, wallStone, type WallStone } from "./wallStone";

export const LAND_PLACE_ID = "holding-land";

/** Where the hero stood in the yard and how he looked, kept to put both back exactly (S103-AC2). */
export interface LeftSpot {
  readonly x: number;
  readonly z: number;
  readonly heading: number;
  readonly view: Readonly<View>;
}

export function leftSpot(m: Readonly<MoverState>, v: Readonly<View>): LeftSpot {
  return { x: m.x, z: m.z, heading: m.heading, view: { yaw: v.yaw, pitch: v.pitch, distance: v.distance } };
}

function stand(m: MoverState, x: number, z: number, heading: number): void {
  placeMover(m, x, z);
  m.heading = m.fromHeading = heading;
}

export function putBack(left: LeftSpot, m: MoverState, v: View): void {
  stand(m, left.x, left.z, left.heading);
  v.yaw = left.view.yaw;
  v.pitch = left.view.pitch;
  v.distance = left.view.distance;
}

/** On the land's spawn, facing the keep (north, -z; the mover's own start faces south), with the land's start view. */
export function arrive(m: MoverState, v: View, aspect: number): void {
  stand(m, landPlan.spawn.x, landPlan.spawn.z, Math.PI);
  resetView(v, aspect, landPlan.startPitch);
  v.distance = startDistance(aspect);
}

/** The company's tower as the yard draws it, standing where the land's keep stands, its side 1.5 times (S103-AC14). */
export function keepTower(t: TowerFacts): PlacedTower {
  const p = towerLayout([t]).placed[0]!;
  const { x, z, scale } = landPlan.keep;
  return { ...p, x, z, side: p.side * scale };
}

/** A company as its land needs it: the tower's facts and Mr Market's mood for it, as the answer gives them. */
export interface LandTower extends TowerFacts {
  readonly mood: { readonly value: unknown };
}

/** Everything a land draws that differs between companies. */
export interface LandFacts {
  readonly keep: PlacedTower;
  readonly stone: WallStone;
  readonly stoneKey: string;
  /** His pose for this company: masked for a mood this app does not know, never a mood (S103-AC6). */
  readonly look: CartLook;
  /** The yard's horizon, the land's plants and props, and on Pip's practice land the stall. */
  readonly pieces: readonly DressingPiece[];
}

export function landFacts(t: LandTower, practice: boolean): LandFacts {
  return {
    keep: keepTower(t),
    stone: wallStone(t.wall.value),
    stoneKey: stoneKey(t.id, t.wall.value),
    look: knownMood(t.mood.value),
    pieces: [...HORIZON, ...landDressing(t.id, practice)],
  };
}

/** What the hero walks round inside the wall: the keep, the stone and its plank, the cart and him
 * beside it, the gate's posts and the dressing's solid pieces. The mover's south wall is whole, so between the posts he stops at the land's edge. */
export function landWalk({ keep, stone, look, pieces }: Pick<LandFacts, "keep" | "stone" | "look" | "pieces">): readonly LandBox[] {
  const solid = pieces.flatMap((p) => (p.solid ? [{ x: p.x, z: p.z, ...p.solid }] : []));
  const { cart } = landPlan;
  const by = besideCart(look, cart.w / 2);
  const him = by ? [{ x: cart.x + (by.minX + by.maxX) / 2, z: cart.z + (by.minZ + by.maxZ) / 2, w: by.maxX - by.minX, d: by.maxZ - by.minZ }] : [];
  return [...landColliders(keep.side), ...plankBoxes(stone), ...him, ...solid];
}

/** "Mr Market is on this tower's step today" is the yard's news: on a land the keep's card never says it (S103-AC14). */
export function onHisStep(onLand: boolean, cartId: string | null, cardId: string): boolean {
  return !onLand && cartId === cardId;
}

/** The keep's own mark, at the group's origin as the keep is drawn: its why flag, or the bare pole (S103-AC14). */
export function keepMarks(keep: PlacedTower, whys: WhysLoad): readonly WhyMark[] {
  return whyMarks([{ ...keep, x: 0, z: 0 }], whys);
}

export interface CardButton {
  readonly label: string;
  readonly onClick: () => void;
}

/** The card's extra buttons: "Go in" in the yard or "Go out" on a land (no way in while lands are closed, S103-AC12),
 * then the card's other one, such as Pip's four days, in both places. */
export function cardButtons({
  open,
  onLand,
  goIn,
  goOut,
  other,
}: {
  open: boolean;
  onLand: boolean;
  goIn: () => void;
  goOut: () => void;
  other: CardButton | null;
}): readonly CardButton[] {
  const door: CardButton | null = onLand ? { label: landWords.goOut, onClick: goOut } : open ? { label: landWords.goIn, onClick: goIn } : null;
  return [door, other].filter((b) => b !== null);
}

/** The land you are on, or on the way to, can no longer be shown: the answer failed, or has no such company (S103-AC9).
 * An answer still on its way (null) decides nothing. */
export function lostLand(state: Pick<MoveState, "land" | "next">, failed: boolean, towers: readonly TowerFacts[] | null): boolean {
  const target = state.next ?? state.land;
  return target !== null && (failed || (towers !== null && towerById(towers, target) === null));
}

/** Which scene has drawn, and for which move. */
export interface Drawn {
  readonly move: number;
  readonly land: string | null;
}

/** A cut has no fade and no loading phase: the cover stays until the new scene has drawn, so no half scene shows. */
export function isDark(state: Pick<MoveState, "phase" | "move" | "land">, drawn: Drawn): boolean {
  if (state.phase === "loading") return true;
  return state.phase === "idle" && (drawn.move !== state.move || drawn.land !== state.land);
}
