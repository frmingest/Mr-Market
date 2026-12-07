// The three auth calls (S901-T5 API). Same-origin, cookie only: the page never holds a token.
export type LoginResult = { kind: "ok" } | { kind: "wrong" } | { kind: "locked"; seconds: number | null };

type Fetch = typeof fetch;

const JSON_HEADERS = { "Content-Type": "application/json" };

/** Wrong, empty, unreachable and failing all give "wrong": the screen shows one line for them (S901-AC1). */
export async function login(passphrase: string, fetchFn: Fetch = fetch): Promise<LoginResult> {
  try {
    const res = await fetchFn("/api/auth/login", {
      method: "POST",
      headers: JSON_HEADERS,
      body: JSON.stringify({ passphrase }),
      credentials: "same-origin",
    });
    if (res.status === 204) return { kind: "ok" };
    if (res.status === 429) return { kind: "locked", seconds: await retrySeconds(res) };
    return { kind: "wrong" };
  } catch {
    return { kind: "wrong" };
  }
}

async function retrySeconds(res: Response): Promise<number | null> {
  try {
    const body: unknown = await res.json();
    const n = (body as { retry_after_seconds?: unknown } | null)?.retry_after_seconds;
    if (typeof n === "number" && Number.isFinite(n)) return n;
  } catch {
    // fall through to the header
  }
  const raw = res.headers.get("Retry-After");
  const header = raw === null || raw.trim() === "" ? Number.NaN : Number(raw);
  return Number.isFinite(header) ? header : null; // unknown stays unknown (S901-AC5)
}

/** Ends the server session. The answer does not matter: either way the next page load shows the login screen. */
export async function logout(fetchFn: Fetch = fetch): Promise<void> {
  try {
    await fetchFn("/api/auth/logout", { method: "POST", credentials: "same-origin" });
  } catch {
    // offline: the server session stays; the screen still goes back to sign-in
  }
}
