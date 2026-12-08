// The Plain view control's rules (S301-AC11): which key toggles, and where a toggle goes. Pure.

export type View = "yard" | "plain";

export interface KeyLike {
  code?: string;
  key?: string;
  repeat?: boolean;
  altKey?: boolean;
  ctrlKey?: boolean;
  metaKey?: boolean;
}

const FIELDS = new Set(["INPUT", "TEXTAREA", "SELECT"]);

/** V toggles. A letter is matched by its place on the board first, then by its character; a held key and a chord do not. */
export function isPlainViewKey(e: KeyLike, targetTag: string | undefined): boolean {
  if (e.repeat || e.altKey || e.ctrlKey || e.metaKey) return false;
  if (typeof targetTag === "string" && FIELDS.has(targetTag.toUpperCase())) return false;
  if (typeof e.code === "string" && e.code.startsWith("Key")) return e.code === "KeyV";
  return e.key === "v" || e.key === "V";
}

export function nextView(v: View): View {
  return v === "yard" ? "plain" : "yard";
}
