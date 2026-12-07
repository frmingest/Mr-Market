// The thumb stick, on the phone tier only (S301-AC2). It draws the knob and reports a wish; it holds no rule.
// No three here (hud/ imports none). Pointer events with capture, so a drag that leaves the base keeps going.
import { useRef, useState } from "react";
import type { PointerEvent } from "react";
import type { Vec2 } from "../engine/move/input";
import { shellWords } from "../data/words/shell";
import { STICK_RADIUS, readStick } from "./touchStickLogic";
import "./hud.css";

export function TouchStick({ wish }: { wish: Vec2 }) {
  const base = useRef<HTMLDivElement>(null);
  const pointer = useRef<number | null>(null);
  const [knob, setKnob] = useState({ x: 0, y: 0 });

  const move = (e: PointerEvent<HTMLDivElement>) => {
    const r = base.current?.getBoundingClientRect();
    if (!r) return;
    const k = readStick(e.clientX - (r.left + r.width / 2), e.clientY - (r.top + r.height / 2), wish);
    setKnob({ x: k.knobX, y: k.knobY });
  };
  const end = (e: PointerEvent<HTMLDivElement>) => {
    if (pointer.current !== e.pointerId) return;
    pointer.current = null;
    wish.x = 0;
    wish.z = 0;
    setKnob({ x: 0, y: 0 });
  };

  return (
    <div
      ref={base}
      className="touch-stick"
      role="group"
      aria-label={shellWords.walkHint}
      data-testid="touch-stick"
      style={{ width: STICK_RADIUS * 2, height: STICK_RADIUS * 2 }}
      onPointerDown={(e) => {
        if (pointer.current !== null) return;
        pointer.current = e.pointerId;
        e.currentTarget.setPointerCapture(e.pointerId);
        move(e);
      }}
      onPointerMove={(e) => {
        if (pointer.current === e.pointerId) move(e);
      }}
      onPointerUp={end}
      onPointerCancel={end}
      onLostPointerCapture={end}
    >
      <div className="touch-stick-knob" style={{ transform: `translate(${knob.x}px, ${knob.y}px)` }} />
    </div>
  );
}
