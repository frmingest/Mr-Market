import { describe, it, expect } from "vitest";
import { newStartPolicy } from "./startPolicy";

describe("startPolicy", () => {
  it("S301-AC7: begins on the world", () => {
    expect(newStartPolicy({ webgl: true }).view()).toBe("world");
  });
  it("S301-AC7: no WebGL goes straight to the Plain page, no retry", () => {
    const p = newStartPolicy({ webgl: false });
    expect(p.view()).toBe("plain");
    expect(p.attempts()).toBe(0);
  });
  it("S301-AC7: one failed start retries once and stays on the world", () => {
    const p = newStartPolicy({ webgl: true });
    expect(p.fail()).toBe("retry");
    expect(p.view()).toBe("world");
    expect(p.attempts()).toBe(2);
  });
  it("S301-AC7: two failed starts show the Plain page", () => {
    const p = newStartPolicy({ webgl: true });
    p.fail();
    expect(p.fail()).toBe("plain");
    expect(p.view()).toBe("plain");
  });
  it("S301-AC7: a start that works after the retry stays on the world", () => {
    const p = newStartPolicy({ webgl: true });
    p.fail();
    p.ready();
    expect(p.view()).toBe("world");
    expect(p.fail()).toBe("plain"); // a later failure does not get a third try
  });
  it("S301-AC7: failures after the Plain page never leave it", () => {
    const p = newStartPolicy({ webgl: true });
    p.fail();
    p.fail();
    p.ready();
    expect(p.view()).toBe("plain");
  });
});
