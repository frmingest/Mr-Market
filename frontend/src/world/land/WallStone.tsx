// The wall stone on a company's land (S103-AC4; plan decision 7): five courses with one plank at the company's own, a
// bare stone for a fund, and one stone in haze when the wall is unknown. Draws what wallStone.ts returns, joined per
// colour by StaticBatch and rebuilt when the company or its word changes. The haze is see-through, so it stays out.
import { useMemo } from "react";
import StaticBatch from "../../engine/assets/StaticBatch";
import { colours } from "../../engine/look/gameTokens";
import { landPlan } from "../../places/holding-land/plan";
import { stoneParts, type StonePart, type WallStone as Stone } from "./wallStone";

/** See-through, and still plain to see on the pale grass of a small phone. */
const HAZE_OPACITY = 0.78;

function Part({ p, shadows }: { p: StonePart; shadows: boolean }) {
  return (
    <mesh position={p.at as [number, number, number]} castShadow={shadows && !p.haze} receiveShadow={shadows && !p.haze}>
      <boxGeometry args={[p.size[0], p.size[1], p.size[2]]} />
      <meshStandardMaterial color={colours[p.colour]} transparent={p.haze} opacity={p.haze ? HAZE_OPACITY : 1} depthWrite={!p.haze} />
    </mesh>
  );
}

export function WallStone({ stone, batchKey, shadows }: { stone: Stone; batchKey: string; shadows: boolean }) {
  const parts = useMemo(() => stoneParts(stone), [stone]);
  const { x, z } = landPlan.stone;
  return (
    <group position={[x, 0, z]} name="wall-stone">
      <StaticBatch rebuildKey={batchKey}>
        {parts.filter((p) => !p.haze).map((p) => <Part key={p.id} p={p} shadows={shadows} />)}
      </StaticBatch>
      {parts.filter((p) => p.haze).map((p) => <Part key={p.id} p={p} shadows={shadows} />)}
    </group>
  );
}
