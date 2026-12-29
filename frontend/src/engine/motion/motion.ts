// Reduced motion and the loop count (S301-AC14, S301-AC8). Pure: the caller passes the preference.
// An unknown preference counts as reduced: the safe side.

export function loopsAllowed(reduced: boolean | undefined): boolean {
  return reduced === false;
}

export function fadeMs(reduced: boolean | undefined, ms: number): number {
  return reduced === false ? ms : 0;
}

export interface LoopCounter {
  /** Starts a named loop. Returns false and counts nothing under reduced motion. */
  start(name: string): boolean;
  stop(name: string): void;
  /** Named loops running now; 0 while reduced motion is on. */
  count(): number;
}

export function newLoopCounter(reduced: () => boolean | undefined): LoopCounter {
  const names = new Set<string>();
  return {
    start(name) {
      if (!loopsAllowed(reduced())) return false;
      names.add(name);
      return true;
    },
    stop(name) {
      names.delete(name);
    },
    count: () => (loopsAllowed(reduced()) ? names.size : 0),
  };
}
