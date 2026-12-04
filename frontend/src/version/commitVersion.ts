// The commit the app was built from, as 7 characters. Pure: the build passes its environment in (S001-AC9).
// Unknown stays "unknown": a missing or malformed value is never turned into a guess (constitution rule 2).

export type BuildEnv = Readonly<Record<string, string | undefined>>;

const SHA = /^[0-9a-f]{7,40}$/;

/** Railway's commit first, then CI's. The first value that is set decides; if it is malformed the answer is "unknown". */
export function commitVersion(env: BuildEnv): string {
  const raw = [env.RAILWAY_GIT_COMMIT_SHA, env.GITHUB_SHA].find((v) => v !== undefined && v.trim() !== "");
  const sha = raw?.trim().toLowerCase() ?? "";
  return SHA.test(sha) ? sha.slice(0, 7) : "unknown";
}

/** The exact body of GET /version. */
export function versionJson(commit: string): string {
  return JSON.stringify({ commit });
}

/** What preview serves: the commit named in the built version.json. A missing, unreadable or malformed file gives "unknown". */
export function versionJsonFromFile(text: string | undefined): string {
  try {
    const commit: unknown = JSON.parse(text ?? "").commit;
    return versionJson(typeof commit === "string" && /^[0-9a-f]{7}$/.test(commit) ? commit : "unknown");
  } catch {
    return versionJson("unknown");
  }
}
