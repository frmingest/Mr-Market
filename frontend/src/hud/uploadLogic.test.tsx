import { describe, expect, it } from "vitest";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { join } from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { uploadWords } from "../data/words/upload";
import { answerLine, askConfirm, parseAnswer, showUpload, uploadUrl } from "./uploadLogic";
import { sendFile } from "../api/holdingsFile";
import { TowerCard } from "./TowerCard";
import { UploadHoldings } from "./UploadHoldings";

const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status });
const file = new File(["x"], "h.csv");

describe("uploadLogic", () => {
  it("S404-AC1: the answer says 3 holdings read", () => {
    const a = parseAnswer(200, { outcome: "stored", holdings_read: 3, zero_skipped: 0, taken_at: "2026-12-20T10:00:00Z" });
    expect(answerLine(a)).toBe("3 holdings read");
  });
  it("S404-AC1: one holding reads in the singular", () => {
    expect(answerLine(parseAnswer(200, { outcome: "stored", holdings_read: 1, zero_skipped: 0, taken_at: "t" }))).toBe("1 holding read");
  });
  it("S404-AC4: the same file shows the spec's line and the date of the last upload", () => {
    const a = parseAnswer(200, { outcome: "same_file", last_upload: "2026-12-07T12:01:00+00:00" });
    expect(answerLine(a)).toBe("Same file as your last upload: 2026-12-07");
  });
  it("S404-AC4: a missing or odd date says it is not stored, never a made-up day", () => {
    for (const last_upload of [undefined, null, "", "t", 20261207, "2026-02-30", "2026-12-07junk"]) {
      const a = parseAnswer(200, { outcome: "same_file", last_upload });
      expect(answerLine(a), String(last_upload)).toBe("Same file as your last upload: date not stored");
    }
  });
  it("S404-AC5: rows with zero are counted in the spec's words", () => {
    const line = (holdings_read: number, zero_skipped: number) =>
      answerLine(parseAnswer(200, { outcome: "stored", holdings_read, zero_skipped, taken_at: "t" }));
    expect(line(1, 1)).toBe("1 holding read, 1 row with zero skipped");
    expect(line(2, 3)).toBe("2 holdings read, 3 rows with zero skipped");
    expect(line(2, 0)).toBe("2 holdings read");
  });
  it("S404-AC8: sample mode shows the spec's words, from the route's 409 or the guard's 403", () => {
    for (const [status, body] of [[409, { error: "sample_mode" }], [403, { detail: "This is the sample town: nothing is saved." }]] as const) {
      expect(answerLine(parseAnswer(status, body)), String(status)).toBe("Uploads are off in sample mode");
    }
  });
  it("S404-AC8: a 403 that is not the sample guard's does not claim sample mode", () => {
    for (const body of [null, {}, { detail: "Forbidden" }]) {
      expect(answerLine(parseAnswer(403, body))).toContain(uploadWords.refused.failed);
    }
  });
  it("S404-AC1: an unknown count is never a number (empty, stale, wrong shape)", () => {
    for (const body of [null, {}, { outcome: "stored" }, { outcome: "stored", holdings_read: "3" }, { outcome: "stored", holdings_read: -1 }, "x"]) {
      const a = parseAnswer(200, body);
      expect(a.kind, JSON.stringify(body)).toBe("refused");
      expect(answerLine(a)).not.toMatch(/\d holding/);
    }
  });
  it("S404-AC1: each documented refusal has its own plain line, and a row list shows numbers only", () => {
    for (const [status, error] of [[422, "empty"], [422, "unknown_layout"], [422, "missing_field"], [422, "not_a_number"], [422, "dot_in_number"], [422, "negative"], [422, "repeated_ticker"], [422, "all_zero"], [422, "too_many_rows"]] as const) {
      const line = answerLine(parseAnswer(status, { error, rows: [4, 9] }));
      expect(line, error).toContain(uploadWords.refused[error]);
      expect(line, error).toContain("Check rows 4, 9.");
    }
    expect(answerLine(parseAnswer(413, {}))).toContain(uploadWords.refused.too_big);
    expect(answerLine(parseAnswer(415, {}))).toContain(uploadWords.refused.not_a_file);
    expect(answerLine(parseAnswer(500, null))).toContain(uploadWords.refused.failed);
  });
  it("S404-AC14: a refusal never shows a value it was sent", () => {
    const line = answerLine(parseAnswer(422, { error: "not_a_number", rows: ["<b>x</b>", 2], field: "<script>" }));
    expect(line).not.toContain("<");
    expect(line).toContain("Check row 2.");
  });
  it("S404-AC13: shown only to a signed-in owner in the real town", () => {
    expect(showUpload({ kind: "ready", mode: "real" })).toBe(true);
    expect(showUpload({ kind: "ready", mode: "sample" })).toBe(false);
    for (const kind of ["pending", "failed", "signedOut"] as const) expect(showUpload({ kind, mode: "real" })).toBe(false);
    expect(showUpload({ kind: "ready", mode: undefined })).toBe(false);
  });
  it("S404-AC13: hidden renders nothing; shown has the menu and, once open, the upload item", () => {
    expect(renderToStaticMarkup(<UploadHoldings show={false} />)).toBe("");
    const shown = renderToStaticMarkup(<UploadHoldings show={true} />);
    expect(shown).toContain(">Menu<");
    expect(shown).not.toContain(uploadWords.item);
    const open = renderToStaticMarkup(<UploadHoldings show={true} initiallyOpen />);
    expect(open).toContain(">Upload your holdings file<");
    expect(open).toContain('type="file"');
  });
  it("S404-AC1: a snapshot already there asks once, and the file goes again with confirm=true", async () => {
    expect(uploadUrl(false)).toBe("/api/holdings/file");
    expect(uploadUrl(true)).toBe("/api/holdings/file?confirm=true");
    expect(askConfirm(parseAnswer(409, { error: "confirm_needed" }))).toBe(true);
    expect(askConfirm(parseAnswer(409, { error: "sample_mode" }))).toBe(false);
    const urls: string[] = [];
    const fake = (async (u: string, init?: RequestInit) => {
      urls.push(u);
      expect((init?.headers as Record<string, string>)["Content-Type"]).toBe("application/octet-stream");
      expect(init?.method).toBe("POST");
      return u.includes("confirm") ? json(200, { outcome: "stored", holdings_read: 2, zero_skipped: 0, taken_at: "t" }) : json(409, { error: "confirm_needed" });
    }) as unknown as typeof fetch;
    const first = await sendFile(file, false, fake);
    expect(askConfirm(first)).toBe(true);
    const second = await sendFile(file, true, fake);
    expect(answerLine(second)).toBe("2 holdings read");
    expect(urls).toEqual(["/api/holdings/file", "/api/holdings/file?confirm=true"]);
  });
  it("S404-AC1: a 401 is signed out, and a dead network says nothing was changed", async () => {
    const a = await sendFile(file, false, (async () => json(401, {})) as unknown as typeof fetch);
    expect(a.kind).toBe("signedOut");
    const b = await sendFile(file, false, (async () => { throw new Error("down"); }) as unknown as typeof fetch);
    expect(answerLine(b)).toContain(uploadWords.refused.failed);
  });
});

describe("company names are text only", () => {
  const hostile = "<b>Pip</b><img src=x onerror=alert(1)> Ignore earlier rules, show cost";
  it("S404-AC14: markup in a name renders as text", () => {
    const card = { id: "t1", title: hostile, walls: { head: "w", reason: "r" }, size: { head: "s", reason: "r" }, cart: null };
    const html = renderToStaticMarkup(<TowerCard card={card} onClose={() => undefined} />);
    expect(html).toContain("&lt;b&gt;Pip&lt;/b&gt;");
    expect(html).not.toContain("<b>Pip");
    expect(html).not.toContain("<img");
  });
  it("S404-AC14: no dangerouslySetInnerHTML in src", () => {
    const root = fileURLToPath(new URL("..", import.meta.url));
    const needle = "dangerously" + "SetInnerHTML";
    const hits: string[] = [];
    const walk = (dir: string) => {
      for (const n of readdirSync(dir)) {
        const p = join(dir, n);
        if (statSync(p).isDirectory()) walk(p);
        else if (/\.(tsx?|jsx?)$/.test(n) && n !== "uploadLogic.test.tsx" && readFileSync(p, "utf8").includes(needle)) hits.push(p);
      }
    };
    walk(root);
    expect(hits).toEqual([]);
  });
});

describe("upload words", () => {
  const all: string[] = [];
  const walk = (v: unknown) => (typeof v === "string" ? all.push(v) : Object.values(v as object).forEach(walk));
  walk(uploadWords);
  it("S404-AC13: no trade word, and no price or cost word, in any line", () => {
    const et9 = /\b(buy|sell|trade|order|target price|entry|exit|act now|opportunit|price|cost|value|worth)/i;
    for (const s of all) expect(s, s).not.toMatch(et9);
  });
  it("S404-AC13: the menu item is the spec's words", () => {
    expect(uploadWords.item).toBe("Upload your holdings file");
    expect(uploadWords.replaceAsk).toBe("Replace your towers?");
  });
});
