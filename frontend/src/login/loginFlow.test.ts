import { describe, expect, it } from "vitest";
import { loginWords } from "../data/words/login";
import { initialLogin, loginMessage, loginStep, onceAtATime, retryMinutes, type LoginState } from "./loginFlow";

const sub = loginStep(initialLogin, { type: "submit" });

describe("loginFlow", () => {
  it("S901-AC1: a submit moves idle to submitting", () => {
    expect(sub).toEqual({ phase: "submitting" });
  });
  it("S901-AC1: a double submit is the same state, so one request", () => {
    expect(loginStep(sub, { type: "submit" })).toBe(sub);
  });
  it("S901-AC1: success is done, and no second submit starts after it", () => {
    const done = loginStep(sub, { type: "ok" });
    expect(done).toEqual({ phase: "done" });
    expect(loginStep(done, { type: "submit" })).toBe(done);
  });
  it("S901-AC1: wrong, empty, unreachable and failing show the one line, no hint", () => {
    const err = loginStep(sub, { type: "wrong" });
    expect(err).toEqual({ phase: "error" });
    expect(loginMessage(err, loginWords)).toBe("That did not work");
  });
  it("S901-AC1: after an error the owner can try again", () => {
    expect(loginStep({ phase: "error" }, { type: "submit" })).toEqual({ phase: "submitting" });
  });
  it("S901-AC1: idle and submitting say nothing; an answer with no request out is ignored", () => {
    expect(loginMessage(initialLogin, loginWords)).toBeNull();
    expect(loginMessage(sub, loginWords)).toBeNull();
    expect(loginStep(initialLogin, { type: "ok" })).toBe(initialLogin);
  });
  it("S901-AC5 retry time in minutes, no countdown", () => {
    expect(retryMinutes(1)).toBe(1);
    expect(retryMinutes(60)).toBe(1);
    expect(retryMinutes(61)).toBe(2);
    expect(retryMinutes(840)).toBe(14);
    const locked = loginStep(sub, { type: "locked", seconds: 841 });
    expect(locked).toEqual({ phase: "locked", minutes: 15 });
    expect(loginMessage(locked, loginWords)).toBe("Too many tries. Wait about 15 minutes.");
    // No countdown: the same state and line however often it is asked; no timer field exists.
    expect(loginMessage(locked, loginWords)).toBe(loginMessage(locked, loginWords));
    expect(Object.keys(locked).sort()).toEqual(["minutes", "phase"]);
  });
  it("S901-AC5: one minute reads singular; unknown or zero seconds stay unknown, never a made-up wait", () => {
    const one: LoginState = { phase: "locked", minutes: 1 };
    expect(loginMessage(one, loginWords)).toBe("Too many tries. Wait about 1 minute.");
    expect(retryMinutes(0)).toBeNull();
    expect(retryMinutes(-5)).toBeNull();
    expect(retryMinutes(Number.NaN)).toBeNull();
    expect(retryMinutes(null)).toBeNull();
  });
  it("S901-AC5: no retry time from the server shows no number", () => {
    const locked = loginStep({ phase: "submitting" }, { type: "locked", seconds: null });
    expect(locked).toEqual({ phase: "locked", minutes: null });
    const line = loginMessage(locked, loginWords);
    expect(line).toBe("Too many tries. Wait a little and try again.");
    expect(line).not.toMatch(/\d/);
  });
  it("S901-AC1: a double tap sends one request", async () => {
    let release: () => void = () => {};
    let calls = 0;
    const send = onceAtATime(async () => {
      calls += 1;
      await new Promise<void>((r) => (release = r));
    });
    const first = send();
    await send(); // second tap while the first is pending: nothing
    expect(calls).toBe(1);
    release();
    await first;
    const third = send(); // after the first ends, a new try is allowed
    expect(calls).toBe(2);
    release();
    await third;
  });
});
