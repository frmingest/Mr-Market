import { expect, test } from "@playwright/test";

// Inner tests for the slow-step gate (S601-AC12). No page, no server: only the tags matter.
test("an ordinary test, not tagged slow", () => {
  expect(1).toBe(1);
});

test("a slow test", { tag: "@slow" }, () => {
  expect(1).toBe(1);
});
