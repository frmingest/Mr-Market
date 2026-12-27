// The hour's light for the parts that wear it (S318-AC7, AC8; plan decisions 3 and 8). This is the only place that reads
// the clock for the light: on his device, once at the start, then on each new minute while the page shows, and at once when
// he comes back to it. The time is not kept, logged or sent.
import { useSyncExternalStore } from "react";
import { DAY, type Light, lightAt } from "./dayLight";

/** Test builds only: `?hour=0..23` pins the light, and without it a test sees day, whenever it runs. */
export function pinnedLight(search: string): Light {
  const hour = new URLSearchParams(search).get("hour") ?? "";
  return /^\d{1,2}$/.test(hour) ? lightAt(Number(hour) * 60) : DAY;
}

function read(): Light {
  if (import.meta.env.MODE === "e2e") return pinnedLight(window.location.search);
  const now = new Date();
  return lightAt(now.getHours() * 60 + now.getMinutes());
}

let light: Light = DAY;
let timer: ReturnType<typeof setTimeout> | undefined;
const parts = new Set<() => void>();

/** Reads the clock, tells the parts if the light changed, and waits for the next minute while the page shows. */
function look(): void {
  clearTimeout(timer);
  if (document.hidden) return;
  const next = read();
  if (next.from !== light.from || next.to !== light.to || next.mix !== light.mix) {
    light = next;
    for (const tell of parts) tell();
  }
  timer = setTimeout(look, 60_000 - (Date.now() % 60_000) + 50);
}

export function watchLight(tell: () => void): () => void {
  parts.add(tell);
  if (parts.size === 1) {
    document.addEventListener("visibilitychange", look);
    look();
  }
  return () => {
    parts.delete(tell);
    if (parts.size > 0) return;
    clearTimeout(timer);
    document.removeEventListener("visibilitychange", look);
  };
}

/** Before any part watches, the clock is read here, so the first picture already has the right light. */
export function lightNow(): Light {
  if (parts.size === 0) {
    const next = read();
    if (next.from !== light.from || next.to !== light.to || next.mix !== light.mix) light = next;
  }
  return light;
}

export const useDayLight = (): Light => useSyncExternalStore(watchLight, lightNow);
