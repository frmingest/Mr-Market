// The "Your data" calls (S905 plan, "API contracts"). Same-origin, cookie only. The answers are read by
// hud/yourDataLogic. The copy is held in memory only long enough to hand it to the browser as a file.
import { parseBring, parseSave, URL_CHANGE, URL_COPY, type ChangeAnswer, type SaveAnswer } from "../hud/yourDataLogic";

export type Saved = Exclude<SaveAnswer, { kind: "copy" }> | { kind: "copy"; name: string; blob: Blob };

export async function saveCopy(fetchFn: typeof fetch = fetch): Promise<Saved> {
  try {
    const res = await fetchFn(URL_COPY, { credentials: "same-origin", cache: "no-store" });
    const blob = res.status === 200 ? await res.blob() : null;
    const head = blob ? await blob.slice(0, 80).text() : "";
    const a = parseSave(res.status, res.headers.get("Content-Disposition"), head);
    if (a.kind !== "copy") return a;
    return blob ? { ...a, blob } : { kind: "no", act: "save", code: "failed" };
  } catch {
    return { kind: "no", act: "save", code: "lost" };
  }
}

/** Hands the copy to the browser as a download, under the server's name (plan decision 12). */
export function download(blob: Blob, name: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  document.body.append(link);
  link.click();
  link.remove();
  // Some browsers read the address after the click returns.
  window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

async function change(init: RequestInit, fetchFn: typeof fetch): Promise<{ status: number; body: unknown }> {
  try {
    const res = await fetchFn(URL_CHANGE, { ...init, credentials: "same-origin" });
    let body: unknown = null;
    try {
      body = await res.json();
    } catch {
      // an empty or odd body: parsed as unknown unless the status alone says
    }
    return { status: res.status, body };
  } catch {
    return { status: 0, body: null };
  }
}

export async function bringBack(file: File, fetchFn: typeof fetch = fetch): Promise<ChangeAnswer> {
  const { status, body } = await change({ method: "POST", headers: { "Content-Type": "application/octet-stream" }, body: file }, fetchFn);
  return parseBring(status, body);
}
