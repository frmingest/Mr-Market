import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { sendLookBack, type Choice } from "../api/lookBack";
import { bookWords } from "../data/words/book";
import { lookBackWords as W } from "../data/words/lookBack";
import { whyWords } from "../data/words/why";
import { lookBackView, wallSaid, type LookBackFor } from "./lookBackLogic";
import { LookBack } from "../hud/LookBack";
import { TowerCard } from "../hud/TowerCard";
import { NOT_ANSWERED, afterSend, sayings, type LookBackSave } from "../hud/lookBackView";

const at: LookBackFor = {
  seal: "six",
  name: "Demo One",
  why: {
    id: "w1",
    company: "a",
    why: "Queues <b>grow</b>",
    wrong_if: "No queues",
    written_on: "2026-12-07",
    wall_then: { value: "granite", reason: "net debt is 0.5x EBITDA", source: "made up", as_of: "2026-06-30" },
    world_rules: "world_rules_v2",
    due: "six",
  },
};
const NOW = { value: "timber", reason: "net debt is 3x EBITDA", as_of: "2026-12-31" };
const draw = (save: LookBackSave = NOT_ANSWERED, now: Parameters<typeof lookBackView>[1] = NOW, look = at) =>
  renderToStaticMarkup(<LookBack view={lookBackView(look, now)} save={save} onPick={() => {}} onNewWhy={() => {}} onClose={() => {}} />);
const text = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/&#x27;/g, "'").replace(/\s+/g, " ").trim();
const kept = (choice: Choice, opened = false): LookBackSave => ({ choice, state: "kept", opened });

describe("the look back", () => {
  it("S108-AC3: then and now lines, unknown stays unknown", () => {
    expect(wallSaid(at.why.wall_then)).toEqual({ head: "Granite walls, strong.", reason: "net debt is 0.5x EBITDA", statement: "Statement: 2026-06-30." });
    expect(wallSaid({ value: "unsurveyed", reason: "net debt not stored" })).toEqual({ head: "Walls: unknown.", reason: "net debt not stored", statement: "No statement date." });
    expect(wallSaid({ value: "not_applicable", reason: "a fund" }).head).toBe("No walls to judge.");
    for (const odd of [null, "marble", "toString"]) expect(wallSaid({ value: odd }), String(odd)).toEqual({ head: "Walls: unknown.", reason: "not known", statement: "No statement date." });
    // The answer no longer lists the tower: now is unknown, never the wall of then.
    expect(lookBackView(at, undefined).now.head).toBe("Walls: unknown.");
  });
  it("S108-AC3: it shows his two lines with their day, both walls and three answers; his words are plain text", () => {
    const html = draw();
    for (const t of ["Look back: Demo One", "Pinned on 2026-12-07.", "Then: Granite walls, strong.", "Now: Timber walls, weak.", "Statement: 2026-12-31.", ...Object.values(W.choices)]) expect(text(html)).toContain(t);
    expect(html).toContain("Queues &lt;b&gt;grow&lt;/b&gt;");
    expect(html.match(/<button/g)).toHaveLength(4); // the three answers and Back
  });
  it("S108-AC3: no price, mood or worth shows", () => {
    for (const html of [draw(), draw(kept("broke", true))]) expect(text(html)).not.toMatch(/price|mood|worth|gain|loss|profit|gloomy|glum|cheery|giddy|better|worse|\bNOK\b/i);
  });
  it("S108-AC4, S108-AC11: every answer gets the same lines, whichever it is", () => {
    const said = (Object.keys(W.choices) as Choice[]).map((c) => draw(kept(c)).replace(/aria-pressed="(true|false)"/g, ""));
    expect(new Set(said).size).toBe(1);
    expect(text(said[0]!)).toContain(`${W.kept} ${whyWords.openAgain}`);
  });
  it("S108-AC4: only a pick the server kept is shown as his; a later one replaces it", () => {
    const first = afterSend(NOT_ANSWERED, "stands", { kind: "kept", opened: true });
    expect(first).toEqual(kept("stands", true));
    expect(afterSend(NOT_ANSWERED, "stands", { kind: "failed" }).choice).toBeNull();
    expect(afterSend(first, "broke", { kind: "failed" })).toEqual({ choice: "stands", state: "failed", opened: true });
    expect(afterSend(first, "broke", { kind: "kept", opened: false })).toEqual(kept("broke", true));
    expect(draw(first)).toMatch(/aria-pressed="true"[^>]*>My why still stands/);
  });
  it("S108-AC7, S108-AC8, S108-AC11: the cheer comes with the answer that opened the page, apart from the line on each pick, and stays as it is", () => {
    const first = kept("too_soon", true);
    expect(sayings(first)).toEqual({ line: W.kept, again: false, cheer: bookWords.cheer });
    const later: LookBackSave[] = [{ ...first, state: "sending" }, afterSend(first, "broke", { kind: "failed" }), afterSend(first, "broke", { kind: "kept", opened: false })];
    // Said once: its own region reads the same through every later pick, so nothing makes a screen reader say it again.
    const region = (s: LookBackSave) => /<p role="status" data-testid="look-back-cheer">[^<]*<\/p>/.exec(draw(s))?.[0];
    for (const s of later) expect(region(s), s.state).toBe(region(first));
    expect(region(first)).toContain(bookWords.cheer);
    expect(sayings(kept("too_soon")).cheer).toBeNull();
    expect(sayings(NOT_ANSWERED)).toEqual({ line: null, again: false, cheer: null });
  });
  it("S108-AC9: a failed answer can be tried again; a refused one says it is closed and offers none", () => {
    expect(text(draw({ choice: null, state: "failed", opened: false }))).toContain("Not saved. Try again");
    const closed = draw({ choice: null, state: "refused", opened: false });
    expect(text(closed)).toContain(W.closed);
    expect(closed.match(/<button/g)).toHaveLength(1); // Back
  });
  it("S108-AC11: at most 35 fixed words, before an answer and after", () => {
    // Without the company's name, his words, the walls' own words and reasons.
    const bare = { ...at, name: "", why: { ...at.why, why: "", wrong_if: "", wall_then: { value: null, reason: "", as_of: "2026-06-30" } } };
    const count = (save: LookBackSave) => text(draw(save, { value: null, as_of: "2026-06-30" }, bare)).replace(/Walls: unknown\. not known/g, "").replace(/\d{4}-\d\d-\d\d\.?/g, "").split(/\s+/).filter((w) => /[a-z]/i.test(w)).length;
    expect(count(NOT_ANSWERED)).toBeLessThanOrEqual(35);
    expect(count(kept("stands"))).toBeLessThanOrEqual(35);
    expect(count(kept("stands", true)) - count(kept("stands")), "the one time a page opens, its cheer and no more").toBe(bookWords.cheer.split(" ").length);
  });
  it("S108-AC11: words: no count, praise, blame or price, and 12 words a line at most", () => {
    const all = [W.cracked, W.open, W.then, W.now, W.statement, W.noStatement, ...Object.values(W.choices), W.kept, W.closed];
    for (const s of all) {
      expect(s, s).not.toMatch(/\d|well done|great|good|clever|bravo|wrong|bad|fail|sorry|streak|score|price|sell|buy|hold/i);
      expect(s.split(" ").length, s).toBeLessThanOrEqual(12);
    }
  });
});

describe("the card", () => {
  const card = { id: "a", title: "Demo One", walls: { head: "w", reason: "r" }, size: { head: "s", reason: "r" }, cart: null };
  const why = { line: "Pinned on 2026-12-07.", lines: { why: "Queues", wrongIf: "No queues" }, button: whyWords.openAgain };
  it("S108-AC2: the line and its button show while a look back is due, and only then", () => {
    const due = renderToStaticMarkup(<TowerCard card={card} onClose={() => {}} why={{ ...why, lookBack: { line: W.cracked, button: W.open } }} />);
    expect(due).toContain("Your seal cracked. Look back?");
    expect(due.indexOf(W.cracked)).toBeLessThan(due.indexOf(why.line)); // above his lines, so the buttons never cover it
    expect(due).toContain(">Look back</button>");
    expect(renderToStaticMarkup(<TowerCard card={card} onClose={() => {}} why={why} />)).not.toContain("Look back");
  });
});

describe("sending an answer", () => {
  const answer = (status: number, body: unknown) => (async () => new Response(typeof body === "string" ? body : JSON.stringify(body), { status })) as unknown as typeof fetch;
  it("S108-AC4: it sends the seal and the choice, and nothing else", async () => {
    const seen: [string, RequestInit][] = [];
    const ok = (async (u: string, i: RequestInit) => {
      seen.push([u, i]);
      return new Response(JSON.stringify({ answered_on: "2027-06-07", opened: true }));
    }) as unknown as typeof fetch;
    expect(await sendLookBack("w1", "six", "broke", ok)).toEqual({ kind: "kept", opened: true });
    expect(seen.map(([u, i]) => [u, i.method, i.body])).toEqual([["/api/whys/w1/look-back", "PUT", JSON.stringify({ seal: "six", choice: "broke" })]]);
  });
  it("S108-AC9: only the server's own word is kept or refused; all else is not saved", async () => {
    for (const [status, error] of [[409, "closed"], [409, "not_due"], [404, "not_found"]] as const) expect(await sendLookBack("w", "six", "stands", answer(status, { error }))).toEqual({ kind: "refused" });
    for (const [status, body] of [[500, { error: "failed" }], [401, {}], [404, { detail: "Not found" }], [200, {}], [200, null], [200, "x"], [422, { error: "not_valid" }]] as const) {
      expect(await sendLookBack("w", "six", "stands", answer(status, body)), JSON.stringify([status, body])).toEqual({ kind: "failed" });
    }
  });
});
