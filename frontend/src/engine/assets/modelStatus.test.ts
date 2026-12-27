import { describe, expect, it } from "vitest";
import { newModelStatus } from "./modelStatus";

describe("modelStatus", () => {
  it("S303-AC12: nothing mounted yet is loading, never drawn", () => {
    expect(newModelStatus().state()).toBe("loading");
  });
  it("S303-AC12: drawn only when every mounted group is in", () => {
    const s = newModelStatus();
    s.mount("hero");
    s.mount("horizon");
    s.drawn("hero");
    expect(s.state()).toBe("loading");
    s.drawn("horizon");
    expect(s.state()).toBe("drawn");
  });
  it("S303-AC12: one failed group makes the whole failed, and a late draw does not hide it", () => {
    const s = newModelStatus();
    s.mount("hero");
    s.mount("stall");
    s.failed("stall");
    s.drawn("stall");
    s.drawn("hero");
    expect(s.state()).toBe("failed");
  });
  it("S303-AC12: a fresh visit starts loading again", () => {
    const s = newModelStatus();
    s.mount("hero");
    s.drawn("hero");
    s.reset();
    expect(s.state()).toBe("loading");
  });
});
