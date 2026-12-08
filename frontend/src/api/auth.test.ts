import { describe, expect, it, vi } from "vitest";
import { login, logout } from "./auth";

const reply = (status: number, body?: unknown, headers: Record<string, string> = {}) =>
  vi.fn(async () => new Response(body === undefined ? null : JSON.stringify(body), { status, headers }));

describe("api/auth", () => {
  it("S901-AC1: login posts the passphrase as JSON to the same origin; 204 is ok", async () => {
    const f = reply(204);
    expect(await login("ab".repeat(9), f as unknown as typeof fetch)).toEqual({ kind: "ok" });
    const [url, init] = f.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("/api/auth/login");
    expect(init.method).toBe("POST");
    expect(init.credentials).toBe("same-origin");
    expect(JSON.parse(init.body as string)).toEqual({ passphrase: "ab".repeat(9) });
  });
  it("S901-AC1: wrong (401), a failing server (500) and an unreachable server are all 'wrong'", async () => {
    expect(await login("x", reply(401, { detail: "That did not work" }) as unknown as typeof fetch)).toEqual({ kind: "wrong" });
    expect(await login("x", reply(500) as unknown as typeof fetch)).toEqual({ kind: "wrong" });
    const down = vi.fn(async () => {
      throw new TypeError("offline");
    });
    expect(await login("x", down as unknown as typeof fetch)).toEqual({ kind: "wrong" });
  });
  it("S901-AC1: an empty passphrase is still sent, so the server counts it", async () => {
    const f = reply(401);
    await login("", f as unknown as typeof fetch);
    expect(f).toHaveBeenCalledTimes(1);
  });
  it("S901-AC5: a 429 carries retry_after_seconds; the Retry-After header is the fallback", async () => {
    expect(await login("x", reply(429, { retry_after_seconds: 300 }) as unknown as typeof fetch)).toEqual({ kind: "locked", seconds: 300 });
    expect(await login("x", reply(429, undefined, { "Retry-After": "90" }) as unknown as typeof fetch)).toEqual({ kind: "locked", seconds: 90 });
    expect(await login("x", reply(429) as unknown as typeof fetch)).toEqual({ kind: "locked", seconds: null });
  });
  it("S901-AC6: logout posts to the logout route and does not throw when offline or signed out", async () => {
    const f = reply(204);
    await logout(f as unknown as typeof fetch);
    const [url, init] = f.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("/api/auth/logout");
    expect(init.method).toBe("POST");
    await expect(logout(reply(401) as unknown as typeof fetch)).resolves.toBeUndefined();
    const down = vi.fn(async () => {
      throw new TypeError("offline");
    });
    await expect(logout(down as unknown as typeof fetch)).resolves.toBeUndefined();
  });
});
