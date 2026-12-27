// @vitest-environment node
// S311-AC4: a click on a card's plain text must leave focus in the card, or Space would jump behind it.
import { readFileSync, readdirSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

describe("open cards keep Space", () => {
  it("S311-AC4: every dialog's own box can take focus", () => {
    const tags = readdirSync(__dirname)
      .filter((f) => f.endsWith(".tsx") && !f.includes(".test."))
      .flatMap((f) => (readFileSync(resolve(__dirname, f), "utf8").match(/<\w+[^<]*role="(alert)?dialog"[^<]*/g) ?? []).map((tag) => ({ f, tag })));
    expect(tags.map((t) => t.f).sort()).toEqual(["BookPanel.tsx", "BusinessPanel.tsx", "CartSlate.tsx", "FourDaysPanel.tsx", "LibraryPanel.tsx", "LookBack.tsx", "MarketPanel.tsx", "StoneCard.tsx", "TowerCard.tsx", "UploadHoldings.tsx", "WhatChangedCard.tsx", "WhyForm.tsx", "YourDataPanel.tsx"]);
    for (const { f, tag } of tags) expect(tag, f).toContain("tabIndex={-1}");
  });
});
