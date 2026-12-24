// What to do when the browser drops the 3D picture (S312-AC6, plan decision 7). Pure, in memory, nothing stored.
// The browser has 3 seconds of visible time to give it back. Then the yard is drawn afresh, twice a visit at most;
// after that the Plain view opens for the rest of the visit.

export const GIVE_BACK_MS = 3000;
export const MAX_REDRAWS = 2;

export interface LostPicture {
  lost: boolean;
  /** Visible time since the loss, or since the last fresh drawing was asked for. */
  waitedMs: number;
  /** Fresh drawings asked for in this visit. */
  redraws: number;
}
export type LostAction = "wait" | "redraw" | "plain";

export function newLostPicture(): LostPicture {
  return { lost: false, waitedMs: 0, redraws: 0 };
}

export function pictureLost(s: LostPicture): LostPicture {
  return s.lost ? s : { ...s, lost: true, waitedMs: 0 };
}

/** The browser gave the picture back, or a fresh one was made. */
export function pictureBack(s: LostPicture): LostPicture {
  return s.lost ? { ...s, lost: false, waitedMs: 0 } : s;
}

/** Counts visible time; a time that is not a positive number counts as none. */
export function waitMore(s: LostPicture, visibleMs: number): { state: LostPicture; action: LostAction } {
  if (!s.lost) return { state: s, action: "wait" };
  const waitedMs = s.waitedMs + (Number.isFinite(visibleMs) && visibleMs > 0 ? visibleMs : 0);
  if (waitedMs < GIVE_BACK_MS) return { state: { ...s, waitedMs }, action: "wait" };
  if (s.redraws >= MAX_REDRAWS) return { state: { ...s, lost: false, waitedMs: 0 }, action: "plain" };
  return { state: { ...s, waitedMs: 0, redraws: s.redraws + 1 }, action: "redraw" };
}
