// The followed companies and the marketplace they make (S109 plan decision 13). Asked for after each ready real town;
// the practice town asks for none and has no marketplace. A follow or a stop changes the stalls at once, from the
// server's own answer; a press with no answer reads the list again.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { fetchMarket, type Followed } from "../api/market";
import type { TownSpots } from "../engine/place/townSpots";
import { shared } from "./hookBridge";
import { FAILED, OFF, UNREAD, hasMarket, listOf, withFollowed, withoutFollowed, type MarketLoad } from "./marketLogic";
import { marketShape } from "./marketParts";
import type { WorldLoad } from "./worldLoad";

export function useMarket(load: WorldLoad, spots: TownSpots) {
  const [market, setMarket] = useState<MarketLoad>(OFF);
  const asked = useRef(0); // only the newest ask is drawn, and none that a press overtook
  const reread = useCallback(() => {
    const mine = ++asked.current;
    void fetchMarket().then((r) => {
      if (mine === asked.current) setMarket(r.kind === "ok" ? { kind: "ready", followed: r.followed } : FAILED);
    });
  }, []);
  useEffect(() => {
    if (!hasMarket(load)) {
      setMarket(OFF);
      return;
    }
    setMarket((was) => (was.kind === "off" ? UNREAD : was)); // after an upload the stalls stay until the new answer
    reread();
    return () => void (asked.current += 1);
  }, [load, reread]);
  const onFollowed = useCallback(
    (item: Followed) => {
      setMarket((was) => withFollowed(was, item));
      reread();
    },
    [reread],
  );
  const onStopped = useCallback(
    (id: string) => {
      setMarket((was) => withoutFollowed(was, id));
      reread();
    },
    [reread],
  );
  const hall = useMemo(() => marketShape(market, spots), [market, spots]);
  useEffect(() => {
    shared.market = hall?.counts ?? null;
  }, [hall]);
  const panel = useMemo(() => ({ followed: listOf(market), onFollowed, onStopped, onUnsure: reread }), [market, onFollowed, onStopped, reread]);
  return { hall, panel };
}
