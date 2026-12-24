import { describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { bringBack, deleteEverything, saveCopy } from "../api/myData";
import { yourDataWords as W } from "../data/words/yourData";
import { UploadHoldings } from "./UploadHoldings";
import { YourDataPanel } from "./YourDataPanel";
import { answerLine, canDelete, clearMarks, parseBring, parseDelete, parseSave, reloadsOnClose, stepWords, type Step } from "./yourDataLogic";

const HEAD = '{\n"format": "mr-market-copy-v1",\n"made_at": "2026-12-23T10:00:00+00:00",';
const NAMED = 'attachment; filename="mr-market-2026-12-23.json"';
const answering = (res: () => Response) => (async () => res()) as unknown as typeof fetch;
const down = (async () => {
  throw new Error("down");
}) as unknown as typeof fetch;

describe("saving a copy", () => {
  it("S905-AC13: the item shows in the real town only", () => {
    expect(renderToStaticMarkup(<UploadHoldings show={false} initiallyOpen />)).toBe("");
    const open = renderToStaticMarkup(<UploadHoldings show initiallyOpen />);
    expect(open).toContain(">Your data<");
    expect(renderToStaticMarkup(<UploadHoldings show />)).not.toContain(">Your data<");
  });
  it("S905-AC13: a copy is saved under the header's name, and the panel says to keep it private", async () => {
    const a = await saveCopy(answering(() => new Response(HEAD + "}", { status: 200, headers: { "Content-Disposition": NAMED } })));
    expect(a.kind).toBe("copy");
    expect(a.kind === "copy" && a.name).toBe("mr-market-2026-12-23.json");
    expect(answerLine(a)).toBe("Copy saved. Keep it private.");
    expect(renderToStaticMarkup(<YourDataPanel onClose={() => undefined} />)).toContain("Keep it private.");
  });
  it("S905-AC16: a failed copy saves no file", async () => {
    const cases: [number, string, string | null][] = [
      [200, "<html>", NAMED],
      [200, "", NAMED],
      [200, '{"format": "other"}', NAMED],
      [200, HEAD, null],
      [200, HEAD, 'attachment; filename="../x.exe"'],
      [204, "", NAMED],
      [429, '{"error":"too_many"}', null],
      [500, '{"error":"failed"}', null],
      [404, '{"error":"sample_mode"}', null],
    ];
    for (const [status, body, name] of cases) {
      const headers: Record<string, string> = name ? { "Content-Disposition": name } : {};
      const a = await saveCopy(answering(() => new Response(status === 204 ? null : body, { status, headers })));
      expect(a.kind, `${status} ${body}`).toBe("no");
      expect("blob" in a).toBe(false);
    }
    expect(answerLine(parseSave(429, null, ""))).toBe("Too many tries. Wait an hour.");
    expect(parseSave(401, null, "").kind).toBe("signedOut");
    expect(answerLine(parseSave(404, null, '{"error":"sample_mode"}'))).toBe(W.refused.practice);
    expect(answerLine(parseSave(404, null, "Not Found"))).toBe(W.saveFailed);
    const lost = await saveCopy(down);
    expect(answerLine(lost)).toBe(W.saveLost);
  });
});

describe("bringing a copy back", () => {
  it("S905-AC15: the file goes as raw bytes with confirm=true, and the line names the Oslo day it was made", async () => {
    const seen: [string, RequestInit | undefined][] = [];
    const file = new File(["x"], "c.json");
    const a = await bringBack(file, (async (u: string, init?: RequestInit) => {
      seen.push([u, init]);
      return new Response(JSON.stringify({ outcome: "restored", made_at: "2026-12-23T23:30:00.123456+00:00" }), { status: 200 });
    }) as unknown as typeof fetch);
    expect(seen[0]?.[0]).toBe("/api/my-data?confirm=true");
    expect(seen[0]?.[1]?.method).toBe("POST");
    expect(seen[0]?.[1]?.body).toBe(file);
    expect((seen[0]?.[1]?.headers as Record<string, string>)["Content-Type"]).toBe("application/octet-stream");
    expect(answerLine(a)).toBe("Your copy is back. Made 2026-12-24.");
  });
  it("S905-AC15: a day that was not sent, or is odd, is said to be unknown", () => {
    for (const made_at of [undefined, null, "", "soon", 5, "2026-13-40T00:00:00Z", "2026-02-30T12:00:00Z"]) {
      expect(answerLine(parseBring(200, { outcome: "restored", made_at })), String(made_at)).toBe(W.restoredNoDay);
    }
  });
  it("S905-AC16: a line for every answer", () => {
    const said: [number, unknown, string][] = [
      [400, { error: "cut_off" }, W.refused.cut_off],
      [409, { error: "not_empty" }, "Delete everything first."],
      [409, { error: "confirm_needed" }, W.refused.failed],
      [413, { error: "too_big" }, W.refused.too_big],
      [415, { error: "not_a_file" }, W.refused.not_a_file],
      [422, { error: "empty" }, W.refused.empty],
      [422, { error: "not_a_copy" }, W.refused.not_a_copy],
      [422, { error: "broken_copy" }, W.refused.broken_copy],
      [429, { error: "too_many" }, "Too many tries. Wait an hour."],
      [500, { error: "failed" }, W.refused.failed],
      [403, { detail: "This is the sample town: nothing is saved." }, W.refused.practice],
      [404, { error: "sample_mode" }, W.refused.practice],
    ];
    for (const [status, body, line] of said) {
      const a = parseBring(status, body);
      expect(answerLine(a), `${status} ${JSON.stringify(body)}`).toBe(line);
      expect(reloadsOnClose(a)).toBe(false);
    }
    expect(parseBring(401, null).kind).toBe("signedOut");
  });
  it("S905-AC16: a lost or odd answer reads not known, reload", async () => {
    const odd = [parseBring(200, null), parseBring(200, { outcome: "deleted" }), parseBring(502, null), parseBring(500, null), parseBring(422, { error: "<b>" })];
    for (const a of [...odd, await bringBack(new File(["x"], "c"), down)]) {
      expect(answerLine(a)).toBe("Not known if restored. Close to reload.");
      expect(reloadsOnClose(a)).toBe(true);
    }
    expect(reloadsOnClose(parseBring(200, { outcome: "restored" }))).toBe(true);
  });
  it("S905-AC16: a server that never answers does not hold the panel for ever", async () => {
    const limit = vi.spyOn(AbortSignal, "timeout").mockReturnValue(AbortSignal.abort());
    const silent = ((_: string, init?: RequestInit) =>
      new Promise((_ok, no) => (init?.signal?.aborted ? no(new Error("too long")) : undefined))) as unknown as typeof fetch;
    expect((await bringBack(new File(["x"], "c"), silent)).kind).toBe("unknown");
    expect(limit).toHaveBeenCalledWith(300_000);
    limit.mockRestore();
  });
});

describe("deleting everything", () => {
  it("S905-AC14: the button waits for DELETE", () => {
    for (const typed of ["DELETE", "delete", "  Delete \n"]) expect(canDelete(typed), typed).toBe(true);
    for (const typed of ["", " ", "DELET", "DELETED", "DE LETE", "slett", "yes"]) expect(canDelete(typed), typed).toBe(false);
  });
  it("S905-AC14: the delete goes with confirm=true, and says everything is deleted", async () => {
    const seen: [string, RequestInit | undefined][] = [];
    const a = await deleteEverything((async (u: string, init?: RequestInit) => {
      seen.push([u, init]);
      return new Response('{"outcome":"deleted"}', { status: 200 });
    }) as unknown as typeof fetch);
    expect(seen[0]?.[0]).toBe("/api/my-data?confirm=true");
    expect(seen[0]?.[1]?.method).toBe("DELETE");
    expect(answerLine(a)).toBe("Everything is deleted.");
    expect(reloadsOnClose(a)).toBe(true);
  });
  it("S905-AC14: the game's marks in the browser go, and no other key", () => {
    const kept = new Map([["mm.guide", "1"], ["other", "2"], ["mm.lastLook", "3"], ["mmx", "4"], ["mm.why.draft", "5"], ["a.mm.b", "6"]]);
    clearMarks({
      get length() {
        return kept.size;
      },
      key: (i: number) => [...kept.keys()][i] ?? null,
      removeItem: (k: string) => void kept.delete(k),
    });
    expect([...kept.keys()]).toEqual(["other", "mmx", "a.mm.b"]);
  });
  it("S905-AC16: a delete claims only what the server said", async () => {
    const said: [number, unknown, string][] = [
      [409, { error: "confirm_needed" }, "That failed. Nothing was deleted. Try again."],
      [429, { error: "too_many" }, "Too many tries. Wait an hour."],
      [500, { error: "failed" }, "That failed. Nothing was deleted. Try again."],
      [403, { detail: "This is the sample town: nothing is saved." }, W.refused.practice],
      [404, { error: "sample_mode" }, W.refused.practice],
    ];
    for (const [status, body, line] of said) {
      const a = parseDelete(status, body);
      expect(answerLine(a), String(status)).toBe(line);
      expect(reloadsOnClose(a)).toBe(false);
    }
    expect(parseDelete(401, null).kind).toBe("signedOut");
    const odd = [parseDelete(200, null), parseDelete(200, { outcome: "restored" }), parseDelete(500, null), parseDelete(502, {}), await deleteEverything(down)];
    for (const a of odd) {
      expect(answerLine(a)).toBe("Not known if deleted. Close to reload.");
      expect(reloadsOnClose(a)).toBe(true);
    }
  });
});

describe("the panel", () => {
  const strings = (v: unknown): string[] => (typeof v === "string" ? [v] : Object.values(v as object).flatMap(strings));
  const count = (s: string) => s.split(/\s+/).filter(Boolean).length;
  it("S905-AC17: words", () => {
    const lines = [...strings(W.refused), W.saved, W.saveLost, W.saveFailed, W.restored.replace("{day}", "2026-12-23"), W.restoredNoDay, W.bringLost, W.saving, W.bringing, W.deleting, W.deleted, W.deleteLost, W.deleteFailed];
    const longest = Math.max(...lines.map(count));
    for (const step of ["choose", "delete", "done"] as Step[]) {
      expect(count(stepWords(step).join(" ")) + longest, step).toBeLessThanOrEqual(35);
    }
  });
  it("S905-AC17: a named dialog whose own box and heading can take focus, with one status line", () => {
    const html = renderToStaticMarkup(<YourDataPanel onClose={() => undefined} />);
    expect(html).toContain('role="dialog"');
    expect(html).toContain('aria-labelledby="your-data-title"');
    expect(html).toContain('<h2 id="your-data-title" tabindex="-1">Your data</h2>');
    expect(html.match(/role="status"/g)).toHaveLength(1);
  });
});
