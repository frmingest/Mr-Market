// Pure rules of the login screen (S901-AC1, AC5). No fetch, no DOM: the component only draws what this returns.
export type LoginState =
  | { phase: "idle" }
  | { phase: "submitting" }
  | { phase: "error" }
  | { phase: "locked"; minutes: number | null }
  | { phase: "done" };

export type LoginAction =
  | { type: "submit" }
  | { type: "ok" }
  | { type: "wrong" }
  | { type: "locked"; seconds: number | null };

export const initialLogin: LoginState = { phase: "idle" };

/** Round up to whole minutes, never under 1. Unknown or bad seconds stay null: no number is invented. */
export function retryMinutes(seconds: number | null): number | null {
  if (seconds === null || !Number.isFinite(seconds) || seconds <= 0) return null;
  return Math.max(1, Math.ceil(seconds / 60));
}

/** Wrap an async submit so a second call while the first is pending does nothing (S901-AC1 double tap). */
export function onceAtATime<A extends unknown[]>(run: (...args: A) => Promise<void>): (...args: A) => Promise<void> {
  let pending = false;
  return async (...args: A) => {
    if (pending) return;
    pending = true;
    try {
      await run(...args);
    } finally {
      pending = false;
    }
  };
}

/** One submit in flight: a submit while submitting, or after success, returns the same state object. */
export function loginStep(state: LoginState, action: LoginAction): LoginState {
  if (action.type === "submit") return state.phase === "submitting" || state.phase === "done" ? state : { phase: "submitting" };
  if (state.phase !== "submitting") return state; // a late answer with no request out is ignored
  if (action.type === "ok") return { phase: "done" };
  if (action.type === "locked") return { phase: "locked", minutes: retryMinutes(action.seconds) };
  return { phase: "error" };
}

/** The line for role=alert, or null when there is nothing to say. `words` carries {n} in lockedMany. */
export function loginMessage(
  state: LoginState,
  words: { failed: string; lockedMany: string; lockedOne: string; lockedUnknown: string },
): string | null {
  if (state.phase === "error") return words.failed;
  if (state.phase === "locked" && state.minutes === null) return words.lockedUnknown;
  if (state.phase === "locked") return state.minutes === 1 ? words.lockedOne : words.lockedMany.replace("{n}", String(state.minutes));
  return null;
}
