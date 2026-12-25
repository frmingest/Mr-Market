// The storm while the bell's panel is open (S111, plan decision 9): none chosen, or one of the falls. The prices are
// asked for at every ring. Closing the panel ends it. Nothing is stored.
import { useEffect, useState } from "react";
import { fetchStorm } from "../api/storm";
import { stormAsker, type TownPrices } from "./stormAsk";
import { stormView } from "./stormLogic";
import type { WorldLoad } from "./worldLoad";

export function useStorm(open: boolean, load: WorldLoad) {
  const [fall, choose] = useState<string | null>(null);
  const [got, setGot] = useState<TownPrices | null>(null);
  const [asker] = useState(() => stormAsker(fetchStorm, setGot));
  useEffect(() => {
    if (!open) return void choose(null);
    asker.ring(load);
    return asker.end;
  }, [asker, open, load]);
  const chosen = open ? fall : null;
  return { on: chosen !== null, view: stormView(load, got?.load === load ? got.prices : { kind: "unasked" }, chosen), choose };
}
