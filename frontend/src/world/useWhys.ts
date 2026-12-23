// The owner's whys and the open form (S104, plan decisions 8, 12 and 14). Asked for after a ready real town, and
// again after each stored why or upload; the practice town asks for none (S104-AC1). Drafts live in this page's
// memory, one per company, and go when the page is left (S104-AC7, AC8).
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { fetchWhys, sendWhy } from "../api/whys";
import { EMPTY_DRAFT, type PinResult, type WhyDraft } from "../hud/whyFormLogic";
import { OFF, UNREAD, afterFailure, readyWith, withStored, type WhysLoad } from "./whysLogic";
import type { WorldLoad } from "./worldLoad";

export interface WhyFormFor {
  readonly id: string;
  readonly name: string;
}

export function useWhys(load: WorldLoad) {
  const [whys, setWhys] = useState<WhysLoad>(OFF);
  const [formFor, setFormFor] = useState<WhyFormFor | null>(null);
  const drafts = useRef(new Map<string, WhyDraft>());
  const sending = useRef(new Set<string>());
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
    async (id: string, d: WhyDraft): Promise<PinResult> => {
      if (sending.current.has(id)) return { kind: "busy" }; // a pinned why is never removed, so never send it twice
      sending.current.add(id);
      const r = await sendWhy(id, d.why, d.wrongIf);
      sending.current.delete(id);
      if (r.kind !== "stored") return r;
      drafts.current.delete(id);
      setWhys((was) => withStored(was, r.why));
      setFormFor((was) => (was?.id === id ? null : was));
      ask(true);
      return { kind: "stored" };
    },
    [ask],
  );

  return useMemo(() => ({ whys, formFor, open, close, draftOf, keepDraft, pin }), [whys, formFor, open, close, draftOf, keepDraft, pin]);
}
