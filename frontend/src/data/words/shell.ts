// Shared shell words. Edited in place; git is the version. Standard 3d-world rule 38.
export const shellWords = {
  plainView: "Plain view",
  walkHint: "Walk with the arrow keys or the stick.",
  // S310-AC10: the view's controls and keys on desktop; S304's phone line below is unchanged.
  viewHintDesktop: "Click to look around (Q, E, R, F); Esc lets go. Scroll to come closer (+, -).",
  // S311-AC6: these two are in the desktop canvas name only; the visible yard is already over its word budget.
  runHintDesktop: "Hold Shift to run.",
  jumpHintDesktop: "Press Space to jump.",
  viewHintPhone: "Drag the yard to look around. Pinch to come closer.",
  overlay: { draws: "draw calls", triangles: "triangles", fps: "fps" },
  // S312-AC6: the browser dropped the 3D picture.
  pictureLost: "The picture stopped. Drawing it again.",
  /** It kept stopping, so the Plain view opened by itself. */
  pictureGone: "The 3D picture stopped. Reload to try again.",
  // S302-AC5: on screen the whole time the town is made up.
  practice: "Practice",
  // S302-AC12 and AC11: plain lines in the yard.
  townFailed: "The town could not be fetched",
  /** "{n}" is the number of towers past the yard's 32. */
  townOverflow: "{n} more in the Plain view",
  // S302-AC14: one Plain-view line per tower. "{name}", "{size}" and "{wall}" are filled from the answer.
  townLine: "{name}. Size: {size}. Wall: {wall}.",
  /** A fact the answer does not know; the answer's reason follows in brackets. */
  townUnknown: "unknown",
} as const;
