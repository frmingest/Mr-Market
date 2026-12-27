// The towers and every mark on them in one group of the town's scale (S319 plan decision 4): the yard's own drawings,
// given positions divided by the scale, so a courtyard tower, its flag, raven, ring, scaffold, mist and stones are all
// twice the yard's size and say the same. The walls' patterns lie on the tower's own axes (masonry.ts), so they grow
// with it.
import { useMemo } from "react";
import type { TowerSpots } from "../engine/place/townSpots";
import type { Mark } from "./markParts";
import { inDrawScale, type PlacedTower } from "./towerLayout";
import { TowerMarks } from "./TowerMarks";
import { Towers } from "./Towers";
import { WhyMarks } from "./WhyMarks";
import type { WhyMark } from "./whyMarks";

export function TownTowers({
  placed,
  scale,
  whyMarks,
  towerMarks,
  shadows,
}: {
  /** Where the towers stand, in metres. */
  placed: readonly PlacedTower[];
  scale: TowerSpots["scale"];
  /** Both already at the drawn scale. */
  whyMarks: readonly WhyMark[];
  towerMarks: readonly Mark[];
  shadows: boolean;
}) {
  const drawn = useMemo(() => inDrawScale(placed, scale), [placed, scale]);
  return (
    <group scale={scale}>
      <Towers placed={drawn} shadows={shadows} />
      <WhyMarks marks={whyMarks} />
      <TowerMarks marks={towerMarks} shadows={shadows} />
    </group>
  );
}
