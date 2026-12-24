// The followed companies and the marketplace they make (S109 plan decision 13). Asked for after each ready real town;
// the practice town asks for none and has no marketplace.
import { useEffect, useMemo, useState } from "react";
import { fetchMarket } from "../api/market";
import { shared } from "./hookBridge";
import { FAILED, OFF, UNREAD, hasMarket, type MarketLoad } from "./marketLogic";
import { marketShape, type MarketShape } from "./marketParts";
import type { WorldLoad } from "./worldLoad";

export function useMarket(load: WorldLoad): { hall: MarketShape | null } {
  const [market, setMarket] = useState<MarketLoad>(OFF);
  useEffect(() => {
    if (!hasMarket(load)) return setMarket(OFF);
    let current = true; // only the newest ask is drawn
    setMarket((was) => (was.kind === "off" ? UNREAD : was)); // after an upload the stalls stay until the new answer
    void fetchMarket().then((r) => {
      if (current) setMarket(r.kind === "ok" ? { kind: "ready", followed: r.followed } : FAILED);
    });
    return () => void (current = false);
  }, [load]);
  const hall = useMemo(() => marketShape(market), [market]);
  useEffect(() => {
    shared.market = hall?.counts ?? null;
  }, [hall]);
  return { hall };
}
