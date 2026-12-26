// Mr Market and his cart, in the yard and on a company's land (S101-AC1, AC2, AC29; S316-AC1 to AC7). Draws what cartLayers
// returns: the cart, the man, what floats by him and mist, one draw each, rebuilt only when the look changes. He moves as
// crierMotion says; the cart never does.
import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import type { Group } from "three";
import { colours } from "../engine/look/gameTokens";
import { yardPlan } from "../places/practice-yard/plan";
import type { CartLook } from "./cartLogic";
import { cartLayers, crierStance } from "./cartParts";
import { crierMotion, heStands, newCrierMotion } from "./crierMotion";
import { reducedMotion, shared } from "./hookBridge";
import { partGeometry } from "./partGeometry";

const LOOP = "mr-market";
const MIST_OPACITY = 0.55;

function useLayers(look: CartLook | null) {
  const drawn = useMemo(() => {
    if (look === null) return null;
    const { cart, man, floating, mist } = cartLayers(look);
    return { cart: partGeometry(cart), man: partGeometry(man), floating: partGeometry(floating), mist: partGeometry(mist) };
  }, [look]);
  useEffect(
    () => () => {
      if (drawn) for (const g of Object.values(drawn)) g?.dispose();
    },
    [drawn],
  );
  return drawn;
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
  const drawn = useLayers(look);
  const man = useRef<Group>(null);
  const floating = useRef<Group>(null);
  const seconds = useRef(0);
  const motion = useMemo(newCrierMotion, []);
  const stands = heStands(look);
  useEffect(() => () => shared.loops.stop(LOOP), []);
  useFrame((_, delta) => {
    const reduced = reducedMotion();
    if (stands && reduced === false) shared.loops.start(LOOP);
    else shared.loops.stop(LOOP);
    if (!man.current || !floating.current) return;
    seconds.current += delta;
    const { lift, lean, stretch, float } = crierMotion(look, seconds.current, reduced, motion);
    // He leans by a slide that grows with height, so his feet stay where they are.
    man.current.matrix.set(1, Math.tan(lean), 0, 0, 0, 1 + stretch, 0, lift, 0, 0, 1, 0, 0, 0, 0, 1);
    man.current.matrixWorldNeedsUpdate = true;
    floating.current.position.y = float;
  });
  if (!drawn) return null;
  const { spot, turn } = crierStance(look);
  const paint = <meshStandardMaterial vertexColors roughness={0.85} />;
  return (
    <group position={[at.x, 0, at.z]} name="mr-market">
      {drawn.cart && (
        <mesh geometry={drawn.cart} castShadow={shadows} receiveShadow={shadows}>
          {paint}
        </mesh>
      )}
      <group position={[spot[0], spot[1], spot[2]]} rotation={[0, turn, 0]}>
        <group ref={man} matrixAutoUpdate={false}>
          {drawn.man && (
            <mesh geometry={drawn.man} castShadow={shadows} receiveShadow={shadows}>
              {paint}
            </mesh>
          )}
        </group>
        <group ref={floating}>{drawn.floating && <mesh geometry={drawn.floating}>{paint}</mesh>}</group>
      </group>
      {drawn.mist && (
        <mesh geometry={drawn.mist}>
          <meshStandardMaterial color={colours.fog} transparent opacity={MIST_OPACITY} depthWrite={false} />
        </mesh>
      )}
    </group>
  );
}
