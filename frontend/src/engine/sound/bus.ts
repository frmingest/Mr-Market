// The tiny bus (S315 plan decision 4). Parts of the game say what happened; only this decides whether anything plays.
// Off on every load and never stored (3D standard rule 33). With sound off a cue makes nothing, but outdoors or
// indoors is remembered, so turning sound on later starts the wind.
import { createPlayer, type Player } from "./player";
import type { Cue } from "./soundPlan";

/** "blocked" is off, after a browser that has no audio or refused it (S315-AC6). */
export type SoundState = "off" | "on" | "blocked";

export interface SoundBus {
  state(): SoundState;
  subscribe(listen: () => void): () => void;
  /** The press: on, or off again. */
  toggle(): Promise<void>;
  cue(cue: Cue): void;
  /** A walker under the sky has come (true) or gone (false). */
  outdoors(there: boolean): void;
  hidden(is: boolean): void;
  /** The page goes. */
  end(): void;
}

export function createBus(make: () => AudioContext): SoundBus {
  let state: SoundState = "off";
  let player: Player | null = null;
  /** Counted, so a new walker that comes before the old one goes keeps the wind. */
  let walkers = 0;
  let away = false;
  /** Only the newest press may answer. */
  let press = 0;
  const listeners = new Set<() => void>();
  const say = (next: SoundState) => {
    state = next;
    for (const listen of listeners) listen();
  };
  const drop = () => {
    player?.close();
    player = null;
  };

  return {
    state: () => state,
    subscribe(listen) {
      listeners.add(listen);
      return () => void listeners.delete(listen);
    },
    async toggle() {
      const mine = ++press;
      if (state === "on") {
        player?.pause();
        say("off");
        return;
      }
      try {
        player ??= createPlayer(make);
        player.wind(walkers > 0);
        const going = away ? Promise.resolve() : player.open();
        say("on");
        await going;
      } catch {
        if (mine !== press) return;
        drop();
        say("blocked");
      }
    },
    cue(cue) {
      if (state === "on" && !away) player?.play(cue);
    },
    outdoors(there) {
      walkers = Math.max(0, walkers + (there ? 1 : -1));
      player?.wind(walkers > 0);
    },
    hidden(is) {
      away = is;
      if (state !== "on" || !player) return;
      if (is) player.pause();
      else void player.open().catch(() => (drop(), say("off")));
    },
    end() {
      press += 1;
      drop();
      say("off");
    },
  };
}

/** Falls silent on a hidden page, not an unfocused one, and ends with the page, as signing out leaves it (S315-AC5). */
export function watchPage(bus: SoundBus, doc: EventTarget & { visibilityState: string }, win: EventTarget): () => void {
  const seen = () => bus.hidden(doc.visibilityState === "hidden");
  const gone = () => bus.end();
  seen();
  doc.addEventListener("visibilitychange", seen);
  win.addEventListener("pagehide", gone);
  return () => {
    doc.removeEventListener("visibilitychange", seen);
    win.removeEventListener("pagehide", gone);
  };
}

export const soundBus = createBus(() => {
  if (typeof window === "undefined" || typeof window.AudioContext !== "function") throw new Error("no audio here");
  return new window.AudioContext();
});

export const cue = (c: Cue): void => soundBus.cue(c);
export const outdoors = (there: boolean): void => soundBus.outdoors(there);
