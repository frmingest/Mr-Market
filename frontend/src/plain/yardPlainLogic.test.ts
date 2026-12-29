import { describe, expect, it } from "vitest";
import { plainRowsFor } from "./yardPlainLogic";

describe("yardPlainLogic", () => {
  it("S301-AC14: the yard's Plain view names the place and says it is empty", () => {
    expect(plainRowsFor("practice-yard")).toEqual({ title: "Practice yard", rows: [], emptyLine: "Nothing here yet" });
  });
  it("S301-AC15: the empty line shows exactly when there are no rows", () => {
    const v = plainRowsFor("practice-yard");
    expect(v.rows.length === 0).toBe(v.emptyLine !== null);
  });
  it("S301-AC14: an unknown place draws ?, never an empty-good page", () => {
    expect(plainRowsFor("nowhere")).toEqual({ title: "?", rows: [], emptyLine: "?" });
    expect(plainRowsFor(undefined)).toEqual({ title: "?", rows: [], emptyLine: "?" });
  });
});
