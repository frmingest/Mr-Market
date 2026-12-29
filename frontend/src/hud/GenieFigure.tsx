// The Genie's picture (S408 plan decision 17): our own drawing, smoke and brass. A round-bellied brass lamp in an arched
// niche, and a smoke scholar in round brass spectacles who rises from its spout. Colours from look.css, by class.
// Cold: the lamp alone. Faint (not heard from): a wisp with no face. Dozing: eyes shut. Awake: eyes open.
import type { Mood } from "./geniePanelLogic";

export function GenieFigure({ mood }: { mood: Mood }) {
  return (
    <svg className="genie-figure" viewBox="0 0 200 250" aria-hidden="true" focusable="false" data-testid="genie-figure" data-mood={mood}>
      <path className="niche" d="M8 244V100a92 92 0 0 1 184 0v144z" />
      <path className="niche-rim" d="M16 244V100a84 84 0 0 1 168 0v144" />
      <path className="star" d="M40 62l3 8 8 3-8 3-3 8-3-8-8-3 8-3zM166 52l2 5 5 2-5 2-2 5-2-5-5-2 5-2zM168 138l2 4 4 2-4 2-2 4-2-4-4-2 4-2z" />
      {mood === "cold" ? null : mood === "faint" ? (
        <g className="genie-smoke">
          <path className="wisp" d="M38 180C20 160 62 152 56 132S84 108 96 116s2 24-10 18" />
          <path className="wisp thin" d="M46 172c22-8 30-20 26-34" />
        </g>
      ) : (
        <g className="genie-smoke" transform="translate(3 9) scale(0.95)">
          {/* The tail: from the spout up into the body. */}
          <path className="smoke" d="M34 184c-14-22 16-30 24-40 10-12 2-28 18-40l62 30c-6 24-34 22-52 30-20 9-24 14-32 27z" />
          <path className="curl" d="M42 180c4-22 30-22 42-32s10-20 6-26M56 172c10-14 42-10 54-34" />
          {/* A round puff of a body, a head, and a scholar's flat cap with a brass tassel. */}
          <path className="smoke" d="M66 132c-14-2-16-20-2-24 0-14 18-20 27-12 8-9 24-9 32 0 10-8 28-2 27 12 14 4 12 22-3 24-2 12-20 16-28 8-8 9-24 9-31 0-8 7-21 4-22-8z" />
          <path className="smoke" d="M82 72c0-20 15-32 32-32s32 12 32 32-15 31-32 31-32-11-32-31z" />
          <path className="cap" d="M94 46v-12h40v12q-20-8-40 0zM114 12l44 16-44 16-44-16z" />
          <path className="tassel" d="M114 28q30 2 34 14v14" />
          <path className="tuft" d="M144 56h8l2 12h-12z" />
          {/* The scroll of figures he is reading. */}
          <path className="scroll" d="M84 116h60v30H84z" />
          <path className="roll" d="M82 114v34M146 114v34" />
          <path className="ink" d="M92 125h30M92 132h44M92 139h22" />
          {/* Spectacles of brass, for reading figures. */}
          <path className="specs" d="M90 72a11 11 0 1 0 22 0a11 11 0 1 0-22 0M116 72a11 11 0 1 0 22 0a11 11 0 1 0-22 0M112 70q2-3 4 0M90 70l-6-4M138 70l6-4" />
          {mood === "awake" ? <path className="eye" d="M98 73a3 3.5 0 1 0 6 0a3 3.5 0 1 0-6 0M124 73a3 3.5 0 1 0 6 0a3 3.5 0 1 0-6 0" /> : <path className="shut" d="M95 73q6 5 12 0M121 73q6 5 12 0" />}
          <path className="shut" d={mood === "awake" ? "M106 88q8 6 16 0" : "M108 89h12"} />
        </g>
      )}
      <ellipse className="glow" cx="106" cy="232" rx="66" ry="9" />
      {/* The lamp: spout to the left, loop handle to the right, on a stepped foot. */}
      <path className="handle" d="M144 196c32-20 48 18 6 24" />
      <path className="brass" d="M66 196C58 190 44 190 30 180l8-4c14 8 30 6 46 6h48c20 0 30 10 22 22-8 14-26 20-48 20s-38-8-44-20z" />
      <path className="brass" d="M84 182c2-10 14-14 24-14s22 4 24 14zM103 164a5 5 0 1 0 10 0a5 5 0 1 0-10 0M90 222h36l12 12H78z" />
      <path className="band" d="M68 200q40 12 90 0M76 234h64" />
      <path className="shine" d="M80 190q14-4 30-3" />
    </svg>
  );
}
