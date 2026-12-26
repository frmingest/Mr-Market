// Mr Market and his cart, in the yard and on a company's land (S101-AC1, AC2, AC29; plan decisions 4 to 6 and 9). Draws what cartParts returns:
// plain shapes in a few colour tokens, joined per material by StaticBatch, rebuilt only when the look changes. Still.
import { useMemo } from "react";
import StaticBatch from "../engine/assets/StaticBatch";
import { colours, type ColourToken } from "../engine/look/gameTokens";
import { yardPlan } from "../places/practice-yard/plan";
import type { CartLook } from "./cartLogic";
import { cartParts, type Material, type Part } from "./cartParts";

const TOKEN: Record<Material, ColourToken> = {
  coat: "crierCoat",
  skin: "crierSkin",
  wood: "cartWood",
  slate: "slate",
  cloud: "rainCloud",
  ball: "jugglingBall",
  mist: "fog",
};
const MIST_OPACITY = 0.55;

function Shape({ p, shadows }: { p: Part; shadows: boolean }) {
  const mist = p.material === "mist";
  return (
    <mesh position={p.at as [number, number, number]} rotation={p.turn as [number, number, number]} castShadow={shadows && !mist} receiveShadow={shadows && !mist}>
      {p.shape === "box" ? <boxGeometry args={[p.size[0], p.size[1], p.size[2]]} /> : null}
      {p.shape === "cylinder" ? <cylinderGeometry args={[p.size[0], p.size[0], p.size[1], 16]} /> : null}
      {p.shape === "sphere" ? <sphereGeometry args={[p.size[0], 14, 10]} /> : null}
      <meshStandardMaterial color={colours[TOKEN[p.material]]} transparent={mist} opacity={mist ? MIST_OPACITY : 1} depthWrite={!mist} />
    </mesh>
  );
}

export function MrMarket({
  look,
  shadows,
  at = yardPlan.cart,
}: {
  look: CartLook | null;
  shadows: boolean;
  /** Where he stands: the yard's cart spot, or a company's land's (S103 plan decision 9). */
  at?: { readonly x: number; readonly z: number };
}) {
  const parts = useMemo(() => (look === null ? [] : cartParts(look)), [look]);
  if (look === null) return null;
  const { x, z } = at;
  return (
    <group position={[x, 0, z]} name="mr-market">
      <StaticBatch rebuildKey={look}>
        {parts.map((p) => (
          <Shape key={p.id} p={p} shadows={shadows} />
        ))}
      </StaticBatch>
    </group>
  );
}
