import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it } from "vitest";
import { initialQuality } from "../engine/tier/quality";
import { resetShared, shared } from "./hookBridge";
import { yardSpots } from "../places/practice-yard/plan";

describe("the quality step's memory", () => {
  afterEach(() => resetShared(yardSpots.arrival));

  it("S312-AC4: what was learned lives with the visit, so the Plain view and back keeps it", () => {
    const learned = { ...initialQuality("phone", "production"), step: 1, slowTimes: [2, 0] };
    shared.quality = learned;
    // Opening the Plain view resets the frame numbers and nothing else (WorldPage's effect on `open`).
    shared.frameStats.reset();
    expect(shared.quality).toBe(learned);
    resetShared(yardSpots.arrival);
    expect(shared.quality).toBeNull();
  });

  it("S312-AC4: the probe, which leaves the page with the yard, holds no step of its own", () => {
    const source = readFileSync(new URL("./PerfProbe.tsx", import.meta.url), "utf8");
    expect(source).toContain("shared.quality ??= initialQuality(");
    expect(source).not.toMatch(/useRef<QualityState>|useRef\(initialQuality/);
  });
});
