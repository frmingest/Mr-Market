// The storm while the bell's panel is open (S111, plan decision 9): none chosen, or one of the falls. The prices are
// asked for when the bell is first rung, and again after a new town or a failure. Closing the panel ends it. Nothing
// is stored.
import { useEffect, useRef, useState } from "react";
import { fetchStorm } from "../api/storm";
import { stormView, type PriceLoad } from "./stormLogic";
import type { WorldLoad } from "./worldLoad";

const UNASKED: PriceLoad = { kind: "unasked" };

export function useStorm(open: boolean, load: WorldLoad) {
  const [fall, choose] = useState<string | null>(null);
  const [got, setGot] = useState<{ load: WorldLoad; prices: PriceLoad } | null>(null);
  const asked = useRef<WorldLoad | null>(null); // the town whose prices are here or on their way
  useEffect(() => {
    if (!open) return void choose(null);
    if (asked.current === load) return;
    asked.current = load;
    setGot({ load, prices: { kind: "loading" } });
    void fetchStorm().then((prices) => {
      if (asked.current !== load) return;
      if (prices.kind === "failed") asked.current = null; // ask again at the next ring
      setGot({ load, prices });
    });
  }, [open, load]);
  const chosen = open ? fall : null;
  return { on: chosen !== null, view: stormView(load, got?.load === load ? got.prices : UNASKED, chosen), choose };
}
