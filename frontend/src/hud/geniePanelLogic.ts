// The Genie's panel (S408-T7): what it says and when it looks again. Pure, no React and no DOM; the api and the clock
// are the only things it touches. It counts waiting wishes and nothing else: every figure is the server's own text.
import type { Company, Genie, ListFetch, Reading, ReadingFetch, WishAnswer, WishTarget } from "../api/genie";
import { dayText } from "../data/format";
import { genieWords as W } from "../data/words/genie";
import { libraryWords } from "../data/words/library";

export const POLL_MS = 3000;

export type GenieList = Genie | "loading" | "failed";
export type Step = "home" | "study" | "told" | "reading";
export type Part = keyof typeof W.parts;
export type Mood = "cold" | "faint" | "dozing" | "awake";

const waits = (c: Company): boolean => c.state === "asked" || c.state === "running";

export const waitingCount = (list: GenieList): number => (typeof list === "string" ? 0 : list.companies.filter(waits).length);

export function helperLine(genie: Genie): string {
  if (!genie.on) return W.cold;
  switch (genie.helper) {
    case "ready":
    case "busy":
      return W.awake;
    case "asleep":
      return waitingCount(genie) > 0 ? W.asleepWaiting : W.asleep; // only say a wish waits when one does
    case "no_ollama":
      return W.noOllama;
    case "no_model":
      return W.noModel;
    default:
      return W.unheard;
  }
}

/** How the Genie is drawn: awake only when the helper was heard to be; unknown is a faint wisp with no face. */
export function genieMood(list: GenieList): Mood {
  if (typeof list === "string") return "faint";
  if (!list.on) return "cold";
  if (list.helper === "ready" || list.helper === "busy") return "awake";
  return list.helper === "asleep" || list.helper === "no_ollama" || list.helper === "no_model" ? "dozing" : "faint";
}

const own = <T extends object>(table: T, key: unknown): T[keyof T] | undefined => (typeof key === "string" && Object.hasOwn(table, key) ? table[key as keyof T] : undefined);

/** A current one says so, with the day of the reading; a day not known is "?". */
const currentLine = (day: string | null | undefined): string => `${W.current} ${dayText(day) ?? "?"}`;

/** What the list says beside a company. S110's reasons are the library's own words. */
export function rowLine(c: Company): string {
  switch (c.state) {
    case "can":
      return c.year === null ? W.whyUnknown : String(c.year);
    case "current":
      return currentLine(c.reading_on);
    case "asked":
      return W.queued;
    case "running":
      return W.running;
    case "failed":
      return `${W.fizzled}. ${own(W.reasons, c.reason) ?? W.whyUnknown}`;
    case "cannot":
      if (c.reason === "too_old") return c.year === null ? W.whyUnknown : libraryWords.tooOld.replace("{year}", String(c.year));
      return own(libraryWords.states, c.reason) ?? W.whyUnknown;
    default:
      return W.whyUnknown;
  }
}

/** A wish may be made for it: it can be studied or has failed, and a helper is set up. */
export const mayStudy = (genie: Genie, c: Company): boolean => genie.on && (c.state === "can" || c.state === "failed");

/** A figure is known only when the server says so: anything else is drawn as not known. */
export interface Figure {
  text: string;
  known: boolean;
}

export function linesOf(reading: Reading, part: Part): readonly { text: string; figures: readonly Figure[] }[] {
  return reading.parts[part].map((line) => ({
    text: line.text,
    figures: line.facts.flatMap((n) => reading.facts.filter((f) => f.number === n).map((f) => ({ text: f.text, known: f.known === true }))),
  }));
}

export interface GenieState {
  list: GenieList;
  step: Step;
  /** The reading being looked at. */
  book: { id: string; name: string; reading: Reading | "loading" | "failed" | "none" } | null;
  /** The last thing that happened, said once. */
  notice: string;
  sending: boolean;
  /** The last look failed: what shows is the one before. */
  stale: boolean;
  /** One of the waiting wishes has come back since the last press. */
  resulted: boolean;
  signedOut: boolean;
}

/** The live region's words: what happened, what waits, and whether this is an old look. */
export function statusText(s: GenieState): string {
  if (s.sending) return W.sending;
  const n = waitingCount(s.list);
  // Before the first of these comes back (S408-AC5's words). Not beside readings that are open or listed.
  const read = s.resulted || s.step === "reading" || s.step === "told";
  const waiting = n === 0 ? "" : (read ? W.waiting : W.waitingFirst).replace("{n}", String(n));
  const first = s.list === "failed" ? W.lost : s.list === "loading" ? W.loading : "";
  return [s.notice, first || waiting, s.stale ? W.stale : ""].filter((t) => t !== "").join(" ");
}

/** What came back between two looks. */
function news(before: Genie, after: Genie): { notice: string; arrived: boolean } {
  const lines: string[] = [];
  let arrived = false;
  for (const c of after.companies) {
    const was = before.companies.find((b) => b.id === c.id);
    if (!was || !waits(was) || waits(c)) continue;
    arrived = true;
    lines.push((c.state === "failed" ? W.fizzledFor : W.studied).replace("{name}", () => c.name));
  }
  return { notice: lines.join(" "), arrived };
}

export interface GenieApi {
  list: (cancel?: AbortSignal) => Promise<ListFetch>;
  reading: (id: string, cancel?: AbortSignal) => Promise<ReadingFetch>;
  wish: (wish: WishTarget) => Promise<WishAnswer>;
}

/** The panel's flow. It looks again every three seconds only while something waits, it is open (started) and the tab
 * is seen; `stop` cancels the next look and the one on its way. One wish is sent at a time. */
export function createGenieSession(api: GenieApi) {
  let state: GenieState = { list: "loading", step: "home", book: null, notice: "", sending: false, stale: false, resulted: false, signedOut: false };
  const heard = new Set<() => void>();
  let open = false;
  let seen = true;
  let sending = false;
  let look = 0;
  let pages = 0;
  let from: Step = "study";
  let timer: ReturnType<typeof setTimeout> | undefined;
  let cancel = new AbortController(); // the look on its way
  let turned = new AbortController(); // the scroll on its way: a later look leaves it alone

  const set = (change: Partial<GenieState>) => {
    state = { ...state, ...change };
    heard.forEach((f) => f());
  };
  const wait = () => clearTimeout(timer);
  const schedule = () => {
    wait();
    if (open && seen && !sending && waitingCount(state.list) > 0) timer = setTimeout(() => void load(), POLL_MS);
  };

  async function load(): Promise<void> {
    wait();
    cancel.abort();
    cancel = new AbortController();
    const mine = ++look;
    const answer = await api.list(cancel.signal);
    if (mine !== look || !open) return;
    if (answer.kind === "signedOut") return set({ signedOut: true });
    if (answer.kind === "failed") {
      set(typeof state.list === "string" ? { list: "failed" } : { stale: true });
    } else {
      const before = state.list;
      const { notice, arrived } = typeof before === "string" ? { notice: "", arrived: false } : news(before, answer.genie);
      set({ list: answer.genie, stale: false, ...(arrived ? { notice, resulted: true } : {}) });
      // The open scroll is read again when its company's wish or reading changed.
      const id = state.step === "reading" ? state.book?.id : undefined;
      const was = typeof before === "string" ? undefined : before.companies.find((c) => c.id === id);
      const now = answer.genie.companies.find((c) => c.id === id);
      if (id && was && now && (was.state !== now.state || was.reading_on !== now.reading_on)) void read(id);
    }
    schedule();
  }

  async function read(id: string): Promise<void> {
    const mine = ++pages;
    turned.abort();
    turned = new AbortController();
    const answer = await api.reading(id, turned.signal);
    if (mine !== pages || !open || state.book?.id !== id) return;
    if (answer.kind === "signedOut") return set({ signedOut: true });
    const reading = answer.kind === "ok" ? answer.reading : answer.kind;
    // A lost read leaves the scroll he is looking at.
    if (reading === "failed" && typeof state.book.reading !== "string") return set({ stale: true });
    set({ book: { ...state.book, reading } });
  }

  const readingDay = (wish: WishTarget): string | null | undefined =>
    typeof state.list === "string" || !("company" in wish) ? null : state.list.companies.find((c) => c.id === wish.company)?.reading_on;

  async function send(wish: WishTarget): Promise<void> {
    const list = state.list;
    if (typeof list === "string") return void load();
    if (sending || !list.on) return;
    if (list.companies.length === 0) return set({ notice: W.noHoldings });
    sending = true;
    wait();
    set({ sending: true, notice: "", resulted: false });
    const a = await api.wish(wish);
    if (!open) return void (sending = false);
    if (a.kind === "signedOut") return set({ signedOut: true });
    const all = "all" in wish;
    // Said after the fresh look, so the day is the newest one.
    const notice = (): string =>
      a.kind === "failed" ? W.notSent
      : a.kind === "asked" ? ""
      : a.error === "nothing_new" ? (all ? W.nothingNew : currentLine(readingDay(wish)))
      : a.error === "off" ? W.cold
      : a.error === "cannot" ? W.cannot
      : a.error === "not_held" ? W.notHeld
      : W.notSent;
    await load();
    sending = false;
    set({ sending: false, notice: notice(), ...(a.kind === "asked" && all && state.step === "home" ? { step: "study" as const } : {}) });
    schedule();
  }

  return {
    get: () => state,
    status: () => statusText(state),
    subscribe: (f: () => void) => {
      heard.add(f);
      return () => void heard.delete(f);
    },
    start() {
      open = true;
      void load();
    },
    stop() {
      open = false;
      wait();
      cancel.abort();
      turned.abort();
    },
    setVisible(visible: boolean) {
      seen = visible;
      if (visible) schedule();
      else wait();
    },
    go(step: Exclude<Step, "reading">) {
      set({ step, book: null, notice: "" });
      if (state.list === "failed") void load();
    },
    open(id: string) {
      const list = state.list;
      const company = typeof list === "string" ? undefined : list.companies.find((c) => c.id === id);
      if (!company) return;
      if (state.step !== "reading") from = state.step;
      set({ step: "reading", book: { id, name: company.name, reading: "loading" }, notice: "" });
      void read(id);
    },
    back() {
      pages += 1;
      set({ step: state.step === "reading" ? from : "home", book: null, notice: "" });
    },
    wish: (wish: WishTarget) => void send(wish),
  };
}
