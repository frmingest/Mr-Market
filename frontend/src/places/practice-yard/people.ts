// Where the four people stand (S314-AC9, AC10; plan decision 3). Pure, no three, and it reads no world answer: the
// same places in every town. Metres, yard axes; `turn` is radians about the vertical, 0 facing south (+z).
import type { Box } from "../../engine/move/mover";

export type PersonId = "guard" | "scout" | "oracle" | "partner";

export interface Person {
  /** Also the figure's node in people.glb. */
  readonly id: PersonId;
  readonly x: number;
  readonly z: number;
  readonly turn: number;
}

/** Side of each person's square footprint, metres. */
export const PERSON_SIDE = 0.8;

const person = (id: PersonId, x: number, z: number, turn: number): Person => Object.freeze({ id, x, z, turn });

/** The guard and the scout by the path's north end; the two advisors near the start. */
export const PEOPLE: readonly Person[] = Object.freeze([
  person("guard", -1.9, -4.6, 0.25),
  person("scout", 1.9, -4.6, -0.25),
  person("oracle", -3, 5.3, 0.75),
  person("partner", -4.9, 5.9, 0.95),
]);

/** The two he can talk to (S314-AC3). */
export type AdvisorId = Extract<PersonId, "oracle" | "partner">;
export const ADVISORS: readonly AdvisorId[] = Object.freeze(["oracle", "partner"]);

/** The footprints as mover boxes, only while the figures are drawn: no invisible obstacle (S314-AC5). */
export function peopleBoxes(people: readonly Person[], drawn: boolean): Box[] {
  const h = PERSON_SIDE / 2;
  return drawn ? people.map((p) => ({ minX: p.x - h, maxX: p.x + h, minZ: p.z - h, maxZ: p.z + h })) : [];
}
