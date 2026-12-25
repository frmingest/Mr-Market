// The owner's whys and the open form (S104, plan decisions 8, 12 and 14). Asked for after a ready real town, and
// again after each stored why or upload; the practice town asks for none (S104-AC1). Drafts live in this page's
// memory, one per company, and go when the page is left (S104-AC7, AC8). So does where each save stands: a form closed
// and opened again while a save is on its way, or after it failed, says so.
import { useCallback, useEffect, useRef, useState } from "react";
import { fetchWhys, sendWhy } from "../api/whys";
import { EMPTY_DRAFT, type WhyDraft, type WhySave } from "../hud/whyFormLogic";
import { OFF, UNREAD, afterFailure, readyWith, saveOnce, withStored, withoutDue, type WhysLoad } from "./whysLogic";
import type { WorldLoad } from "./worldLoad";

export interface WhyFormFor {
  readonly id: string;
  readonly name: string;
}

export function useWhys(load: WorldLoad) {
  const [whys, setWhys] = useState<WhysLoad>(OFF);
  const [formFor, setFormFor] = useState<WhyFormFor | null>(null);
  const drafts = useRef(new Map<string, WhyDraft>());
  const [saves, setSaves] = useState<ReadonlyMap<string, WhySave>>(new Map());
  const sending = useRef(new Set<string>());
  /** Saves that got no answer, with the whys as they were before: they may be stored, so a retry looks first. */
  const unsure = useRef(new Map<string, WhysLoad>());
  const latest = useRef(whys);
  latest.current = whys;
  const asked = useRef(0); // only the newest ask is drawn
  const world = load.kind === "ready" && load.world.mode === "real" ? load.world : null;

  const ask = useCallback((keep: boolean) => {
    const mine = ++asked.current;
    void fetchWhys().then((r) => {
      if (mine !== asked.current) return;
      setWhys((was) => (r.kind === "ok" ? readyWith(r.whys) : afterFailure(was, keep)));
    });
  }, []);

  useEffect(() => {
    setWhys(world === null ? OFF : UNREAD);
    if (world !== null) ask(false);
    return () => void (asked.current += 1);
  }, [world, ask]);

  const open = useCallback((id: string, name: string) => setFormFor({ id, name }), []);
  const close = useCallback(() => setFormFor(null), []);
  const draftOf = useCallback((id: string) => drafts.current.get(id) ?? EMPTY_DRAFT, []);
  const keepDraft = useCallback((id: string, d: WhyDraft) => void drafts.current.set(id, d), []);

  const pin = useCallback(
    async (id: string, d: WhyDraft): Promise<void> => {
      if (sending.current.has(id)) return; // a pinned why is never removed, so never send it twice
      const mark = (s: WhySave | null) =>
        setSaves((was) => {
          const now = new Map(was);
          if (s === null) now.delete(id);
          else now.set(id, s);
          return now;
        });
      sending.current.add(id);
      mark({ kind: "sending" }); // the form takes no typing now, so the draft stays what was sent
      const r = await saveOnce({ send: sendWhy, read: fetchWhys }, unsure.current, latest.current, id, d);
      sending.current.delete(id);
      if (r.kind !== "stored") return mark(r);
      const why = r.why;
      mark(null);
      drafts.current.delete(id);
      setWhys((was) => withStored(was, why));
      setFormFor((was) => (was?.id === id ? null : was));
      ask(true);
    },
    [ask],
  );

  /** A look back was kept or refused: its seal goes, and the whys are read again. */
  const lookedBack = useCallback(
    (whyId: string) => {
      setWhys((was) => withoutDue(was, whyId));
      ask(true);
    },
    [ask],
  );

  const save = formFor === null ? null : (saves.get(formFor.id) ?? null);
  return { whys, formFor, save, open, close, draftOf, keepDraft, pin, lookedBack };
}
