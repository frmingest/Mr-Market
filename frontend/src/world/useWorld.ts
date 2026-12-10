// Asks for the world answer once when the yard opens (S302-AC6, plan decision 6). A 401 reloads the page,
// and the server answers a signed-out page load with the sign-in page (S301 plan decision 5).
import { useEffect, useState } from "react";
import { fetchWorld } from "../api/world";
import { loadWorld, PENDING, type WorldLoad } from "./worldLoad";

export function useWorld(): WorldLoad {
  const [load, setLoad] = useState<WorldLoad>(PENDING);
  useEffect(() => {
    let live = true;
    void loadWorld({
      fetchWorld: (signal) => fetchWorld(signal),
      setTimer: (fn, ms) => window.setTimeout(fn, ms),
      clearTimer: (h) => window.clearTimeout(h as number),
    }).then((r) => {
      if (!live) return;
      if (r.kind === "signedOut") window.location.reload();
      setLoad(r);
    });
    return () => {
      live = false;
    };
  }, []);
  return load;
}
