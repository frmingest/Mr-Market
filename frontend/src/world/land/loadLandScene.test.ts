// S103-AC9: a land whose scene file failed once can still be fetched later in the same visit.
import { describe, expect, it } from "vitest";
import { fileOf, retrying } from "./loadLandScene";

const URL_ = "http://town.test/assets/LandScene-abc.js";
const chrome = () => new TypeError(`Failed to fetch dynamically imported module: ${URL_}`);

describe("S103 the land's scene file", () => {
  it("S103-AC9: after a failure each new try asks under a new address, and what arrives is kept", async () => {
    const asked: string[] = [];
    let up = false;
    const load = retrying(
      async () => {
        asked.push("first");
        throw chrome();
      },
      async (url) => {
        asked.push(url);
        if (!up) throw chrome();
        return "scene";
      },
    );
    await expect(load()).rejects.toThrow("Failed to fetch");
    await expect(load()).rejects.toThrow("Failed to fetch");
    up = true;
    expect(await load()).toBe("scene");
    expect(await load()).toBe("scene");
    expect(asked).toEqual(["first", `${URL_}?again=1`, `${URL_}?again=2`]);
  });

  it("S103-AC9: two askers share one fetch, and one that works is asked for once", async () => {
    let n = 0;
    const load = retrying(async () => ++n, async () => -1);
    expect(await Promise.all([load(), load()])).toEqual([1, 1]);
    expect(await load()).toBe(1);
  });

  it("S103-AC9: a message that names no file tries the plain import again", async () => {
    let n = 0;
    const load = retrying(
      async () => {
        if (++n === 1) throw new TypeError("Importing a module script failed.");
        return "scene";
      },
      async () => "wrong",
    );
    await expect(load()).rejects.toThrow();
    expect(await load()).toBe("scene");
    expect(fileOf(new TypeError(`error loading dynamically imported module: ${URL_}?again=3`))).toBe(URL_);
    expect(fileOf("odd")).toBeNull();
  });
});
