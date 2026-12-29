// Asks for the world answer when the yard opens (S302-AC12, plan decision 6), and again when `refetch` is called after a
// stored upload (S404-AC1, AC6). A 401 reloads the page, and the server answers a signed-out page load with the sign-in
// page (S301 plan decision 5).
import { useCallback, useEffect, useRef, useState } from "react";
import { fetchWorld } from "../api/world";
import { PENDING, worldSource, type WorldLoad, type WorldSource } from "./worldLoad";

export function useWorld(): { load: WorldLoad; refetch: () => void } {
  const [load, setLoad] = useState<WorldLoad>(PENDING);
  const source = useRef<WorldSource | null>(null);
  useEffect(() => {
    const s = worldSource(
      {
        fetchWorld: (signal) => fetchWorld(signal),
        setTimer: (fn, ms) => window.setTimeout(fn, ms),
        clearTimer: (h) => window.clearTimeout(h as number),
      },
      (r) => {
        if (r.kind === "signedOut") window.location.reload();
        setLoad(r);
      },
    );
    source.current = s;
    s.refresh();
    return () => s.stop();
  }, []);
  const refetch = useCallback(() => source.current?.refresh(), []);
  return { load, refetch };
}
