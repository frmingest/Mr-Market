// The start policy (S301-AC14, plan decision 13). Pure, in memory, nothing stored.
// The world is the default. No WebGL goes straight to the Plain page. A failed start retries once;
// a second failure shows the Plain page, and nothing brings the world back in this visit.

export type StartView = "world" | "plain";
export interface StartPolicy {
  view(): StartView;
  /** Starts tried so far (0 when WebGL is off). */
  attempts(): number;
  /** A start failed. "retry" means try once more; "plain" means show the Plain page. */
  fail(): "retry" | "plain";
  /** The world reported ready. Ignored once the Plain page is showing. */
  ready(): void;
}

export const MAX_STARTS = 2;

export function newStartPolicy(env: { webgl: boolean }): StartPolicy {
  let view: StartView = env.webgl ? "world" : "plain";
  let attempts = env.webgl ? 1 : 0;
  let up = false;
  return {
    view: () => view,
    attempts: () => attempts,
    fail() {
      if (view === "plain") return "plain";
      if (up || attempts >= MAX_STARTS) {
        view = "plain";
        return "plain";
      }
      attempts += 1;
      return "retry";
    },
    ready() {
      if (view === "world") up = true;
    },
  };
}
