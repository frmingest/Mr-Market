// The land's scene is its own chunk (3D standard rule 24): asked for when a tower's card opens, drawn on arrival.
// A browser may remember a file that failed and refuse it for the rest of the visit, so a second try asks for the
// same file under a new address (S103-AC9). Two askers share one fetch, and what arrived is kept.

/** The script a failed import names in its message, or null: then only the plain import can be tried again. */
export function fileOf(error: unknown): string | null {
  return /https?:\/\/[^\s'"?#]+\.js/.exec(error instanceof Error ? error.message : "")?.[0] ?? null;
}

export function retrying<T>(first: () => Promise<T>, from: (url: string) => Promise<T>): () => Promise<T> {
  let asked: Promise<T> | null = null;
  let file: string | null = null;
  let tries = 0;
  return () =>
    (asked ??= (file === null ? first() : from(`${file}?again=${++tries}`)).catch((error: unknown) => {
      asked = null;
      file ??= fileOf(error);
      throw error;
    }));
}

type LandModule = typeof import("./LandScene");

export const loadLandScene = retrying<LandModule>(
  () => import("./LandScene"),
  (url) => import(/* @vite-ignore */ url) as Promise<LandModule>,
);
