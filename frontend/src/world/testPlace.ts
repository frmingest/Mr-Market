// What a test build's address may ask (S319 plan, test plan): `?place=courtyard` or `?place=yard`, and `?at=x,z` to
// start the hero near a thing. Pure. Only test builds call it (useTownPlace.ts).
export interface TestPlace {
  readonly place: "yard" | "courtyard" | null;
  readonly at: { readonly x: number; readonly z: number } | null;
}

export const NOT_ASKED: TestPlace = Object.freeze({ place: null, at: null });

/** Anything it does not know is not asked. */
export function testPlace(search: string): TestPlace {
  const query = new URLSearchParams(search);
  const place = query.get("place");
  const at = (query.get("at") ?? "").split(",").map((n) => (n.trim() === "" ? Number.NaN : Number(n)));
  return {
    place: place === "yard" || place === "courtyard" ? place : null,
    at: at.length === 2 && at.every(Number.isFinite) ? { x: at[0]!, z: at[1]! } : null,
  };
}
