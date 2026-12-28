// Each tower's business and the panel that changes it (S323-T4, plan "Frontend and 3D"). Asked for after a ready real
// town, and again after a pick or an upload; the practice town asks for none (S323-AC6). The card and the scenes read
// the same rows, so a stored pick shows at once, with no reload.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { fetchBusinesses, sendBusiness, type BusinessName } from "../api/businesses";
import { businessWords as W } from "../data/words/business";
import type { BusinessButtonView, BusinessPanelView } from "../hud/businessView";
import { OFF, UNREAD, afterRead, businessLabel, sourceLine, spokenLabel, takeBackLabel, withStored, type BusinessLoad } from "./businessLogic";
import type { WorldLoad } from "./worldLoad";

export function useBusinesses(load: WorldLoad) {
  const [businesses, setBusinesses] = useState<BusinessLoad>(OFF);
  const [openFor, setOpenFor] = useState<{ id: string; name: string } | null>(null);
  /** Where a company's save stands; kept by the page, as the panel may be closed while it is on its way. */
  const [saves, setSaves] = useState<ReadonlyMap<string, "sending" | "failed">>(new Map());
  const sending = useRef(new Set<string>());
  const asked = useRef(0); // only the newest ask is drawn
  const world = load.kind === "ready" && load.world.mode === "real" ? load.world : null;

  const ask = useCallback((keep: boolean) => {
    const mine = ++asked.current;
    void fetchBusinesses().then((r) => {
      if (mine === asked.current) setBusinesses((was) => afterRead(was, r, keep));
    });
  }, []);

  useEffect(() => {
    setBusinesses(world === null ? OFF : UNREAD);
    if (world !== null) ask(false);
    return () => void (asked.current += 1);
  }, [world, ask]);

  const mark = useCallback((id: string, s: "sending" | "failed" | null) => {
    setSaves((was) => {
      const now = new Map(was);
      if (s === null) now.delete(id);
      else now.set(id, s);
      return now;
    });
  }, []);

  const pick = useCallback(
    async (id: string, name: BusinessName | null): Promise<void> => {
      if (sending.current.has(id)) return;
      sending.current.add(id);
      mark(id, "sending");
      const r = await sendBusiness(id, name);
      sending.current.delete(id);
      if (r.kind !== "stored") return mark(id, "failed");
      mark(id, null);
      setBusinesses((was) => withStored(was, r.row));
      setOpenFor((was) => (was?.id === id ? null : was));
      ask(true); // a read that left before the pick is dropped
    },
    [ask, mark],
  );

  const close = useCallback(() => {
    // A failure he has seen is not said again; one that comes after he closed waits for the next look.
    if (openFor !== null && !sending.current.has(openFor.id)) mark(openFor.id, null);
    setOpenFor(null);
  }, [openFor, mark]);
  const of = useCallback(
    (id: string, name: string): BusinessButtonView | null => {
      const label = businessLabel(businesses, id);
      if (label === null) return null;
      return {
        label,
        spoken: spokenLabel(label),
        press: () => {
          if (businesses.kind === "failed") ask(false); // try the read again as he looks
          setOpenFor({ id, name });
        },
      };
    },
    [businesses, ask],
  );

  const panel = useMemo((): BusinessPanelView | null => {
    if (openFor === null || businesses.kind === "off") return null;
    const { id, name } = openFor;
    const row = businesses.rows.get(id);
    const label = businessLabel(businesses, id);
    return {
      title: W.title.replace("{name}", () => name),
      current: row?.business ?? null,
      // With nothing to say whose it is, the button's own words: unknown, or not read.
      source: sourceLine(row) ?? label,
      takeBack: takeBackLabel(row),
      sending: saves.get(id) === "sending",
      problem: saves.get(id) === "failed" ? W.notSaved : null,
      pick: (b) => void pick(id, b),
      close,
    };
  }, [openFor, businesses, saves, pick, close]);

  return { of, panel };
}
