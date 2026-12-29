// The one formatter (ET-11): exact on decimal strings, null for what is not known.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { dayText, moneyText, twoDecimals, figureText , percentText } from "./format";

const gap = "\u00a0";

describe("the one formatter", () => {
  it("S109-AC4: a price reads with two decimals and its currency", () => {
    expect(moneyText("40", "NOK")).toBe(`40.00${gap}NOK`);
    expect(moneyText("40.5", "USD")).toBe(`40.50${gap}USD`);
    expect(moneyText("1234567.891", "NOK")).toBe(`1${gap}234${gap}567.89${gap}NOK`);
  });
  it("S109-AC4: rounds half away from zero on the digits themselves, so a float's tail never shows", () => {
    const cases: [string, string][] = [
      ["0", "0.00"], ["0.004", "0.00"], ["0.005", "0.01"], ["-0.005", "-0.01"], ["-0.004", "0.00"], ["1.005", "1.01"], ["2.675", "2.68"],
      ["39.9949999", "39.99"], ["39.995", "40.00"], ["999.995", `1${gap}000.00`], ["40.040000915527344", "40.04"], ["007.1", "7.10"],
      ["9007199254740993.015", `9${gap}007${gap}199${gap}254${gap}740${gap}993.02`],
    ];
    for (const [raw, shown] of cases) expect(twoDecimals(raw), raw).toBe(shown);
  });
  it("S109-AC4: what is not a plain amount, or has no currency, is null and never 0", () => {
    for (const bad of [null, undefined, "", " ", "abc", "1e5", "NaN", "Infinity", "1,5", "+4", ".5", "5.", "0x10", "1 000"]) expect(twoDecimals(bad), String(bad)).toBeNull();
    for (const none of [null, undefined, ""]) expect(moneyText("40", none)).toBeNull();
  });
  it("S109-AC4: a price too small for two decimals keeps its digits, so it never reads as 0", () => {
    const cases = [["0.0049", "0.0049"], ["0.00490", "0.0049"], ["000.0001", "0.0001"], ["-0.004", "-0.004"], ["0.005", "0.01"], ["0", "0.00"], ["0.000", "0.00"]];
    for (const [raw, shown] of cases) expect(moneyText(raw, "USD"), raw).toBe(`${shown}${gap}USD`);
  });
  it("S109-AC4: a day reads as stored, in no time zone; a day that does not exist is null", () => {
    expect(dayText("2026-12-01")).toBe(`1${gap}Dec${gap}2026`);
    expect(dayText("2024-02-29")).toBe(`29${gap}Feb${gap}2024`);
    for (const bad of [null, undefined, "", "2026-02-29", "2026-13-01", "2026-12-01T00:00:00Z", "1 Dec"]) expect(dayText(bad), String(bad)).toBeNull();
  });
  it("S110-AC5: figures as people read them", () => {
    const money = [["1234567890", "1 235 million"], ["950000", "0.95 million"], ["-45600000", "-46 million"], ["4000", "4 000"], ["0", "0"], ["0.00", "0"], ["-0", "0"], ["9999", "9 999"], ["9999.5", "10 000"], ["10000", "0.01 million"], ["999999", "1.00 million"], ["1000000", "1.0 million"], ["1250000", "1.3 million"], ["-1250000", "-1.3 million"], ["9999999", "10.0 million"], ["10000000", "10 million"], ["10500000", "11 million"], ["100000000", "100 million"], ["99999999999999999999000000", "99 999 999 999 999 999 999 million"], ["0.4", "0.4"]];
    for (const [raw, shown] of money) expect(figureText(raw, false)?.replaceAll(gap, " "), raw).toBe(shown);
    const shares = [["12345678", "12.3 million"], ["99999999", "100.0 million"], ["100000000", "100 million"], ["1234567", "1.2 million"], ["500", "500"]];
    for (const [raw, shown] of shares) expect(figureText(raw, true)?.replaceAll(gap, " "), raw).toBe(shown);
    for (const bad of [null, undefined, "", "abc", "1e9", "NaN"]) expect(figureText(bad, false), String(bad)).toBeNull();
  });
  it("S109-AC4: no other file prints numbers its own way (ET-11)", () => {
    const root = fileURLToPath(new URL("../", import.meta.url));
    const walk = (d: string): string[] => readdirSync(d).flatMap((n) => (statSync(join(d, n)).isDirectory() ? walk(join(d, n)) : [join(d, n)]));
    // heroPrepare writes shader code and speedCheckLogic a machine's frame rates: neither is an owner's number.
    const hits = walk(root).filter((f) => /\.tsx?$/.test(f) && !/\.test\./.test(f) && !/(heroPrepare|speedCheckLogic)\.ts$/.test(f) && /toLocaleString|Intl\.NumberFormat|\.toFixed\(/.test(readFileSync(f, "utf8")));
    expect(hits).toEqual([]);
  });
});

describe("percentText", () => {
  it("S112-AC14: a fraction as sent reads as a percent, nothing rounded; anything else is null", () => {
    expect(["0.10", "0.1", "0.125", "0", "1", "0.005"].map(percentText)).toEqual(["10%", "10%", "12.5%", "0%", "100%", "0.5%"]);
    for (const bad of [null, undefined, "", "ten", "-0.1", ".5"]) expect(percentText(bad)).toBeNull();
  });
});
