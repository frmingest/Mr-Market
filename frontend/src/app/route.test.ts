import { describe, expect, it } from "vitest";
import { routeFor } from "./route";

describe("routeFor", () => {
  it("S301-AC13: signed in, the root opens the yard in 0 taps (the root is the world)", () => {
    expect(routeFor("/")).toBe("world");
  });
  it("S301-AC14: /plain is the Plain page, with or without a closing slash", () => {
    expect(routeFor("/plain")).toBe("plain");
    expect(routeFor("/plain/")).toBe("plain");
  });
  it("S301-AC13: any other path draws the root's world; empty or unknown input too", () => {
    for (const p of ["/anything", "/plainer", "/plain/x", "", "/index.html"]) expect(routeFor(p)).toBe("world");
    expect(routeFor(undefined)).toBe("world");
    expect(routeFor(null)).toBe("world");
  });
});
