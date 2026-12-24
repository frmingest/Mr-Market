// What the library has read, asked for after each ready real town (S110 plan decision 9). The practice town asks for
// nothing and has no library. Looking never fetches a report: the answer is what the weekend job stored (S110-AC7).
import { useEffect, useMemo, useState } from "react";
import { fetchLibrary } from "../api/library";
import { shared } from "./hookBridge";
import { type LibraryLoad, type LibraryShape, libraryShape } from "./libraryParts";
import { hasMarket } from "./marketLogic";
import type { WorldLoad } from "./worldLoad";

const OFF: LibraryLoad = Object.freeze({ kind: "off" });

export function useLibrary(load: WorldLoad): LibraryShape | null {
  const [library, setLibrary] = useState<LibraryLoad>(OFF);
  useEffect(() => {
    if (!hasMarket(load)) {
      setLibrary(OFF);
      return;
    }
    let live = true;
    setLibrary((was) => (was.kind === "off" ? { kind: "unread" } : was)); // after an upload the books stay until the new answer
    void fetchLibrary().then((r) => {
      if (live) setLibrary(r.kind === "ok" ? { kind: "ready", companies: r.companies } : { kind: "failed" });
    });
    return () => void (live = false);
  }, [load]);
  const shape = useMemo(() => libraryShape(library), [library]);
  useEffect(() => {
    shared.library = shape?.counts ?? null;
  }, [shape]);
  return shape;
}
