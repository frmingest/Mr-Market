// The towers' marks for the page (S112, plan "Frontend and 3D"): asked for once for each town answer, in the practice
// town too. An answer for an older town is dropped. Nothing is stored.
import { useEffect, useState } from "react";
import { fetchMarks, type MarksLoad } from "../api/marks";
import type { WorldLoad } from "./worldLoad";

const PENDING: MarksLoad = { kind: "pending" };

export function useMarks(load: WorldLoad): MarksLoad {
  const [got, setGot] = useState<{ load: WorldLoad; marks: MarksLoad } | null>(null);
  useEffect(() => {
    if (load.kind !== "ready") return;
    let current = true;
    void fetchMarks().then((marks) => {
      if (current) setGot({ load, marks });
    });
    return () => {
      current = false;
    };
  }, [load]);
  return got?.load === load ? got.marks : PENDING;
}
