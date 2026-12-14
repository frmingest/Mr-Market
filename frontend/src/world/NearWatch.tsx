// Tells the guide what the figure stands next to, in the frame the figure gets there (S201-AC18, plan decision 6).
// Mounted after the scene, so its frame callback runs after the walker's and reads this frame's spot.
// A poll beside the frame loop fell behind long frames on a slow software renderer (nightly #255).
import { useFrame } from "@react-three/fiber";
import { useMemo } from "react";
import { shared } from "./hookBridge";
import { nearTracker, type NearKind } from "./nearWatch";
import type { PlacedTower } from "./towerLayout";

export function NearWatch({ placed, onChange }: { placed: readonly PlacedTower[]; onChange: (near: NearKind) => void }) {
  const seen = useMemo(() => nearTracker(), []);
  useFrame(() => {
    const now = seen(shared.mover, placed);
    if (now !== null) onChange(now);
  });
  return null;
}
