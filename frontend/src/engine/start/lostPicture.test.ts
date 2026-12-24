import { describe, expect, it } from "vitest";
import { newLostPicture, pictureBack, pictureLost, waitMore, type LostPicture } from "./lostPicture";

/** Waits in 250 ms looks until something is to be done; returns it and the visible time it took. */
function waitItOut(from: LostPicture): { state: LostPicture; action: string; ms: number } {
  let state = from;
  for (let ms = 250; ms <= 10_000; ms += 250) {
    const next = waitMore(state, 250);
    state = next.state;
    if (next.action !== "wait") return { state, action: next.action, ms };
  }
  return { state, action: "wait", ms: 10_000 };
}

describe("a lost picture", () => {
  it("S312-AC6: given back in time, nothing is redrawn and the wait starts again next time", () => {
    let s = waitMore(pictureLost(newLostPicture()), 2900).state;
    s = pictureBack(s);
    expect(s).toEqual({ lost: false, waitedMs: 0, redraws: 0 });
    expect(waitMore(pictureLost(s), 2900).action).toBe("wait");
  });

  it("S312-AC6: after 3 visible seconds it is drawn afresh", () => {
    const out = waitItOut(pictureLost(newLostPicture()));
    expect(out).toMatchObject({ action: "redraw", ms: 3000 });
    expect(out.state.redraws).toBe(1);
  });

  it("S312-AC6: hidden time and nonsense do not count", () => {
    let s = pictureLost(newLostPicture());
    for (const ms of [0, -5000, Number.NaN, Number.POSITIVE_INFINITY]) {
      const next = waitMore(s, ms);
      expect(next.action).toBe("wait");
      s = next.state;
    }
    expect(s.waitedMs).toBe(0);
  });

  it("S312-AC6: two fresh drawings a visit, then the Plain view", () => {
    let s = newLostPicture();
    const actions: string[] = [];
    for (let i = 0; i < 3; i++) {
      const out = waitItOut(pictureLost(s));
      actions.push(out.action);
      s = pictureBack(out.state);
    }
    expect(actions).toEqual(["redraw", "redraw", "plain"]);
  });

  it("S312-AC6: a fresh drawing that never comes up counts as the next loss", () => {
    const first = waitItOut(pictureLost(newLostPicture()));
    const second = waitItOut(first.state);
    expect([second.action, waitItOut(second.state).action]).toEqual(["redraw", "plain"]);
  });

  it("S312-AC6: with no loss nothing happens, and a second loss event changes nothing", () => {
    const s = newLostPicture();
    expect(waitMore(s, 60_000)).toEqual({ state: s, action: "wait" });
    const lost = waitMore(pictureLost(s), 1000).state;
    expect(pictureLost(lost)).toBe(lost);
  });
});
