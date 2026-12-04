import { describe, expect, it } from "vitest";
import { commitVersion, versionJson, versionJsonFromFile } from "./commitVersion";

const FULL = "0123456789abcdef0123456789abcdef01234567";

describe("commitVersion", () => {
  it("S001-AC9: a full sha gives its first 7 characters", () => {
    expect(commitVersion({ RAILWAY_GIT_COMMIT_SHA: FULL })).toBe("0123456");
  });

  it("S001-AC9: upper case is taken as lower case", () => {
    expect(commitVersion({ RAILWAY_GIT_COMMIT_SHA: "ABCDEF1234567" })).toBe("abcdef1");
  });

  it("S001-AC9: Railway's value wins, then GITHUB_SHA", () => {
    expect(commitVersion({ RAILWAY_GIT_COMMIT_SHA: FULL, GITHUB_SHA: "fedcba9876543" })).toBe("0123456");
    expect(commitVersion({ GITHUB_SHA: "fedcba9876543" })).toBe("fedcba9");
    expect(commitVersion({ RAILWAY_GIT_COMMIT_SHA: "", GITHUB_SHA: "fedcba9876543" })).toBe("fedcba9");
  });

  it("S001-AC9: no or malformed sha gives unknown", () => {
    expect(commitVersion({})).toBe("unknown");
    expect(commitVersion({ RAILWAY_GIT_COMMIT_SHA: "" })).toBe("unknown");
    expect(commitVersion({ RAILWAY_GIT_COMMIT_SHA: "   " })).toBe("unknown");
    expect(commitVersion({ RAILWAY_GIT_COMMIT_SHA: "abc123" })).toBe("unknown"); // 6 characters
    expect(commitVersion({ RAILWAY_GIT_COMMIT_SHA: "ghijklm" })).toBe("unknown"); // not hex
    expect(commitVersion({ RAILWAY_GIT_COMMIT_SHA: `${FULL}0` })).toBe("unknown"); // 41 characters
    expect(commitVersion({ RAILWAY_GIT_COMMIT_SHA: "$RAILWAY_GIT_COMMIT_SHA" })).toBe("unknown");
    expect(commitVersion({ RAILWAY_GIT_COMMIT_SHA: "0123456; rm -rf /" })).toBe("unknown");
  });

  it("S001-AC9: a malformed Railway value does not fall back to a guess", () => {
    expect(commitVersion({ RAILWAY_GIT_COMMIT_SHA: "zzzzzzz", GITHUB_SHA: "fedcba9876543" })).toBe("unknown");
  });

  it('S001-AC9: the version file is exactly {"commit":"<7 chars>"}', () => {
    expect(versionJson("abc1234")).toBe('{"commit":"abc1234"}');
    expect(versionJson("unknown")).toBe('{"commit":"unknown"}');
  });

  it("S001-AC9: the built version file is served as it is", () => {
    expect(versionJsonFromFile('{"commit":"abc1234"}')).toBe('{"commit":"abc1234"}');
    expect(versionJsonFromFile('{"commit":"unknown"}')).toBe('{"commit":"unknown"}');
  });

  it("S001-AC9: a missing or malformed version file gives unknown", () => {
    const unknown = '{"commit":"unknown"}';
    expect(versionJsonFromFile(undefined)).toBe(unknown);
    expect(versionJsonFromFile("")).toBe(unknown);
    expect(versionJsonFromFile("not json")).toBe(unknown);
    expect(versionJsonFromFile("{}")).toBe(unknown);
    expect(versionJsonFromFile('{"commit":42}')).toBe(unknown);
    expect(versionJsonFromFile('{"commit":"abc12"}')).toBe(unknown);
    expect(versionJsonFromFile('{"commit":"<script>"}')).toBe(unknown);
  });
});
