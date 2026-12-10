import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import type { components } from "./types.gen";
import { moodWords } from "../data/words/mood";

type MoodValue = components["schemas"]["MoodFact"]["value"];
type Version = components["schemas"]["RulesVersion"]["mood"];

const SIX: MoodValue[] = ["gloomy", "glum", "cheery", "giddy", "masked", "asleep"];

describe("S501-AC22: the mood in the client types", () => {
  it("S501-AC22: client types hold the six moods and the version", () => {
    const generated = readFileSync(resolve(__dirname, "types.gen.ts"), "utf8");
    const block = generated.slice(generated.indexOf("MoodFact: {"));
    for (const m of SIX) expect(block).toContain(`"${m}"`);
    const version: Version = "mood_v1"; // required string: a missing version does not compile
    expect(version).toBe("mood_v1");
    expect(generated).toMatch(/RulesVersion: \{[\s\S]*?\n\s+mood: string;/);
    // The words file is keyed by the generated type, so a seventh mood or a missing one fails tsc.
    expect(Object.keys(moodWords).sort()).toEqual([...SIX].sort());
  });
});
