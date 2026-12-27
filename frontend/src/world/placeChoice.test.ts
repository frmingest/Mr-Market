import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { answerOf, choosePlace, type Answer, type Code } from "./placeChoice";

const ANSWERS: Answer[] = ["pending", "failed", "sample", "real"];
const CODES: Code[] = ["loading", "ready", "failed"];
const computer = (answer: Answer, code: Code = "loading") => choosePlace({ tier: "desktop", answer, code, open: true });

describe("S319-AC1: who gets the courtyard", () => {
  it("S319-AC1: a computer with the real town gets the courtyard once its code is here", () => {
    expect(computer("real", "ready")).toEqual({ show: "courtyard", named: "courtyard", failed: false, fetch: true });
  });
  it("S319-AC1: until the answer and the code arrive, a computer waits; nobody knows the town before the answer", () => {
    expect(computer("pending")).toEqual({ show: "waiting", named: null, failed: false, fetch: false });
    expect(computer("pending", "ready")).toMatchObject({ show: "waiting", named: null });
    expect(computer("real", "loading")).toEqual({ show: "waiting", named: "courtyard", failed: false, fetch: true });
  });
  it("S319-AC1: the sample town and a failed answer open the yard and ask for no courtyard file", () => {
    for (const answer of ["sample", "failed"] as const)
      for (const code of CODES) expect(computer(answer, code)).toEqual({ show: "yard", named: "yard", failed: false, fetch: false });
  });
  it("S319-AC1: a phone walks the yard whatever the answer, and asks for no courtyard file", () => {
    for (const answer of ANSWERS)
      for (const code of CODES) expect(choosePlace({ tier: "phone", answer, code, open: true })).toEqual({ show: "yard", named: "yard", failed: false, fetch: false });
  });
  it("S319-AC1: with the switch shut every computer opens the yard, as before", () => {
    for (const answer of ANSWERS) expect(choosePlace({ tier: "desktop", answer, code: "ready", open: false })).toMatchObject({ show: "yard", fetch: false });
  });
  it("S319-AC1: asked again after an upload, a town that turned real moves to the courtyard", () => {
    expect(computer("sample", "loading").show).toBe("yard");
    expect(computer("real", "loading").show).toBe("waiting");
    expect(computer("real", "ready").show).toBe("courtyard");
  });
  it("S319-AC1: a test build's address may name the place, whatever the switch", () => {
    expect(choosePlace({ tier: "desktop", answer: "real", code: "ready", open: true, asked: "yard" })).toMatchObject({ show: "yard", fetch: false });
    expect(choosePlace({ tier: "desktop", answer: "sample", code: "ready", open: false, asked: "courtyard" }).show).toBe("courtyard");
    expect(choosePlace({ tier: "desktop", answer: "sample", code: "loading", open: false, asked: "courtyard" }).show).toBe("waiting");
  });
  it("S319-AC1: an ended session is still on its way; no answer is never a real town", () => {
    expect(answerOf({ kind: "signedOut" })).toBe("pending");
    expect(answerOf({ kind: "pending" })).toBe("pending");
    expect(answerOf({ kind: "failed" })).toBe("failed");
    expect(answerOf({ kind: "ready", world: { mode: "sample" } as never })).toBe("sample");
    expect(answerOf({ kind: "ready", world: { mode: "real" } as never })).toBe("real");
  });
});

describe("S319-AC11: failure never shuts him out", () => {
  it("S319-AC11: code that fails to load or draw opens the yard and says so", () => {
    expect(computer("real", "failed")).toEqual({ show: "yard", named: "yard", failed: true, fetch: false });
  });
});

describe("S319-AC1: a phone opens no new place without its own measured row (3D standard rule 4)", () => {
  it("S319-AC1: the performance table holds no phone row for the courtyard, and no phone opens it", () => {
    const table = readFileSync(new URL("../../../docs/3d/perf-table.md", import.meta.url), "utf8");
    expect(table.split("\n").filter((l) => /^\|[^|]*\|\s*Courtyard[^|]*\|[^|]*phone/i.test(l))).toEqual([]);
    for (const answer of ANSWERS) expect(choosePlace({ tier: "phone", answer, code: "ready", open: true }).show).toBe("yard");
  });
});
