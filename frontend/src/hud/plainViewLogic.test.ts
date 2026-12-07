import { describe, expect, it } from "vitest";
import { isPlainViewKey, nextView } from "./plainViewLogic";

const ev = (over: Partial<Parameters<typeof isPlainViewKey>[0]> = {}) => ({ code: "KeyV", key: "v", ...over });

describe("plainViewLogic", () => {
  it("S301-AC11: V opens the Plain view, by its place on the board and by its letter", () => {
    expect(isPlainViewKey(ev(), "BODY")).toBe(true);
    expect(isPlainViewKey({ code: "", key: "V" }, "BODY")).toBe(true);
    expect(isPlainViewKey({ code: undefined, key: "v" }, undefined)).toBe(true);
  });
  it("S301-AC11: other keys, a held key, and a key with Ctrl, Alt or Meta do not toggle", () => {
    expect(isPlainViewKey({ code: "KeyW", key: "w" }, "BODY")).toBe(false);
    expect(isPlainViewKey({ code: "", key: "" }, "BODY")).toBe(false);
    expect(isPlainViewKey({}, "BODY")).toBe(false);
    expect(isPlainViewKey(ev({ repeat: true }), "BODY")).toBe(false);
    expect(isPlainViewKey(ev({ ctrlKey: true }), "BODY")).toBe(false);
    expect(isPlainViewKey(ev({ altKey: true }), "BODY")).toBe(false);
    expect(isPlainViewKey(ev({ metaKey: true }), "BODY")).toBe(false);
  });
  it("S301-AC11: typing V into a field never toggles", () => {
    expect(isPlainViewKey(ev(), "INPUT")).toBe(false);
    expect(isPlainViewKey(ev(), "TEXTAREA")).toBe(false);
    expect(isPlainViewKey(ev(), "SELECT")).toBe(false);
  });
  it("S301-AC11: the same control twice goes to the Plain view, then back to the yard", () => {
    expect(nextView("yard")).toBe("plain");
    expect(nextView(nextView("yard"))).toBe("yard");
  });
});
