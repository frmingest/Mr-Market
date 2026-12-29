// What the library has read, asked for after each ready real town (S110 plan decision 9). The practice town asks for
// nothing and has no library. Looking never fetches a report: the answer is what the weekend job stored (S110-AC7).
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { fetchLibrary, type Place } from "../api/library";
import type { LibrarySpot } from "../engine/place/townSpots";
import { shared } from "./hookBridge";
import { type LibraryLoad, libraryShape } from "./libraryParts";
import { hasMarket } from "./marketLogic";
import type { WorldLoad } from "./worldLoad";

const OFF: LibraryLoad = Object.freeze({ kind: "off" });

/** The list as the panel shows it: a list not read is never an empty one. */
export const shelfOf = (l: LibraryLoad): readonly Place[] | "loading" | "failed" => (l.kind === "ready" ? l.companies : l.kind === "failed" ? "failed" : "loading");

export function useLibrary(load: WorldLoad, home: LibrarySpot) {
  const [library, setLibrary] = useState<LibraryLoad>(OFF);
  const asked = useRef(0); // only the newest ask is drawn
  const reread = useCallback(() => {
    const mine = ++asked.current;
    void fetchLibrary().then((r) => {
      if (mine === asked.current) setLibrary(r.kind === "ok" ? { kind: "ready", companies: r.companies } : { kind: "failed" });
    });
  }, []);
  useEffect(() => {
    if (!hasMarket(load)) {
      setLibrary(OFF);
      return;
    }
    setLibrary((was) => (was.kind === "off" ? { kind: "unread" } : was)); // after an upload the books stay until the new answer
    reread();
    return () => void (asked.current += 1);
  }, [load, reread]);
  const shape = useMemo(() => libraryShape(library, home), [library, home]);
  useEffect(() => {
    shared.library = shape?.counts ?? null;
  }, [shape]);
  return { shape, companies: shelfOf(library), reread };
}
