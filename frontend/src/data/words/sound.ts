// The sound button's words (S315-AC2, AC6). A phone has no M key. Edited in place; git is the version.
export const soundWords = {
  off: "Sound: off (M)",
  on: "Sound: on (M)",
  offPhone: "Sound: off",
  onPhone: "Sound: on",
  none: "No sound in this browser",
  /** Said to a screen reader only, after a press or M. */
  saidOn: "Sound on",
  saidOff: "Sound off",
} as const;
