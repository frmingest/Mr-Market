// The one sound control, and the M key (S315-AC1, AC2, AC8). It stands beside the page in App.tsx, so it is the same
// button in the yard, on a land and in the Plain view. Off on every load. It also hears the page hide and go.
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { soundWords } from "../data/words/sound";
import { soundBus, watchPage, type SoundState } from "../engine/sound/bus";
import { isSoundKey } from "../engine/sound/soundPlan";
import "./sound.css";

/** How long "No sound in this browser" stands over the hint, in ms. */
const LINE_MS = 5000;

export function SoundButtonView({ state, phone, said, onToggle }: { state: SoundState; phone: boolean; /** The change to tell; null: nothing (yet, or no longer). */ said: SoundState | null; onToggle: () => void }) {
  const on = state === "on";
  return (
    <>
      {/* A pointer press leaves focus where it was, so Space still jumps after turning sound on (S311). */}
      <button type="button" className="sound-button" aria-pressed={on} data-testid="sound-button" onMouseDown={(e) => e.preventDefault()} onClick={onToggle}>
        {phone ? (on ? soundWords.onPhone : soundWords.offPhone) : on ? soundWords.on : soundWords.off}
      </button>
      {/* Stays in the tree, so its line is said. Only a refusal is seen; on and off are for a screen reader, whose focus may be elsewhere. */}
      <p className={`sound-line${said === "blocked" ? "" : " sound-said"}`} role="status" data-testid="sound-line">
        {said === null ? null : said === "blocked" ? soundWords.none : said === "on" ? soundWords.saidOn : soundWords.saidOff}
      </p>
    </>
  );
}

const toggle = () => void soundBus.toggle();

export function SoundButton() {
  const state = useSyncExternalStore(soundBus.subscribe, soundBus.state, soundBus.state);
  const phone = useMemo(() => window.matchMedia("(pointer: coarse)").matches, []);
  const [said, setSaid] = useState<SoundState | null>(null);
  const was = useRef(state);
  useEffect(() => {
    if (was.current === state) return; // the first look is not a change
    was.current = state;
    setSaid(state);
    const id = window.setTimeout(() => setSaid(null), LINE_MS);
    return () => window.clearTimeout(id);
  }, [state]);
  useEffect(() => watchPage(soundBus, document, window), []);
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (!isSoundKey({ code: e.code, key: e.key, repeat: e.repeat, altKey: e.altKey, ctrlKey: e.ctrlKey, metaKey: e.metaKey, target: e.target as HTMLElement | null })) return;
      e.preventDefault();
      toggle();
    };
    window.addEventListener("keydown", down);
    return () => window.removeEventListener("keydown", down);
  }, []);
  return <SoundButtonView state={state} phone={phone} said={said} onToggle={toggle} />;
}
