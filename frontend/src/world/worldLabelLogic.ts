// `?labels=off` hides every world plate (3D standard rule 50). Works in every build; changes nothing else. Pure.
export function labelsOn(search: string | null | undefined): boolean {
  if (typeof search !== "string") return true;
  return new URLSearchParams(search).get("labels") !== "off";
}
