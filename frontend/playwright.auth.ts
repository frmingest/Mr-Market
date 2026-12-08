/** Where the setup project saves the signed-in cookie jar. Gitignored; no CI artifact path covers it (S601-AC11). */
export const AUTH_FILE = "playwright/.auth/owner.json";
/** MM_FAKE_API=1: the mocked fixture world (nightly, or a local run with no server). There is no login to sign in to. */
export const FAKE_API = !!process.env.MM_FAKE_API;
