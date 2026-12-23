// Watches the yard's canvas for a lost picture and acts on engine/start/lostPicture.ts (S312-AC6, plan decision 7).
// The state lives here, outside the canvas, so a fresh drawing keeps the count.
import { useCallback, useEffect, useRef, useState } from "react";
import { newLostPicture, pictureBack, pictureLost, waitMore } from "../engine/start/lostPicture";
import { shared } from "./hookBridge";

const LOOK_MS = 250;

/** `shown` is false while the Plain view covers the yard. `drawing` is a new key for each fresh canvas; `watch` takes each
 * canvas as it is made; `onPlain` gives up on 3D. */
export function useLostPicture(shown: boolean, onPlain: () => void): { lost: boolean; drawing: number; watch: (canvas: HTMLCanvasElement) => void } {
  const [state, setState] = useState(newLostPicture);
  const now = useRef(state);
  const canvas = useRef<HTMLCanvasElement | null>(null);
  const put = useCallback((next: typeof state) => {
    now.current = next;
    shared.pictureLost = next.lost;
    setState(next);
  }, []);

  const watch = useCallback(
    (made: HTMLCanvasElement) => {
      canvas.current = made;
      put(pictureBack(now.current));
      // A canvas taken off the page also loses its picture (fiber frees it): only the one on the page counts.
      const current = () => canvas.current === made && made.isConnected;
      made.addEventListener("webglcontextlost", () => {
        if (current()) put(pictureLost(now.current));
      });
      made.addEventListener("webglcontextrestored", () => {
        if (current()) put(pictureBack(now.current));
      });
    },
    [put],
  );

  const { lost } = state;
  useEffect(() => {
    if (!lost) return;
    // The Plain view took the canvas away: the way back makes a new one, so there is nothing to wait for.
    if (!shown) return put(pictureBack(now.current));
    const id = window.setInterval(() => {
      const { state: next, action } = waitMore(now.current, document.visibilityState === "visible" ? LOOK_MS : 0);
      put(next);
      if (action === "plain") onPlain();
    }, LOOK_MS);
    return () => window.clearInterval(id);
  }, [lost, shown, put, onPlain]);

  return { lost, drawing: state.redraws, watch };
}
