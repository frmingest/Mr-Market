// "Your data" (S905): save a copy, bring one back. Edited in place; git is the version. "{day}" is a day as YYYY-MM-DD.
// No value from a file or an answer reaches any line but that day. Each step shows at most 35 words (S905-AC17).
export const yourDataWords = {
  /** The menu item and the panel's name. */
  title: "Your data",
  keepPrivate: "The copy holds your data. Keep it private.",
  save: "Save a copy",
  bring: "Bring a copy back",
  close: "Close",
  saving: "Saving your copy.",
  bringing: "Reading your copy.",
  saved: "Copy saved. Keep it private.",
  saveFailed: "No copy was saved. Try again.",
  saveLost: "No answer. Try again.",
  restored: "Your copy is back. Made {day}.",
  restoredNoDay: "Your copy is back. Day not known.",
  bringLost: "Not known if restored. Close to reload.",
  refused: {
    too_many: "Too many tries. Wait an hour.",
    practice: "Off in the practice town.",
    failed: "That did not work. Nothing changed. Try again.",
    cut_off: "Only part arrived. Nothing changed. Try again.",
    not_empty: "Delete everything first.",
    too_big: "The file is too big. Nothing changed.",
    not_a_file: "I cannot read this file.",
    empty: "The file is empty. Nothing changed.",
    not_a_copy: "This is not a Mr Market copy.",
    broken_copy: "This copy is broken. Nothing changed.",
  },
} as const;
