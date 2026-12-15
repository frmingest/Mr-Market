// Asks once, after the world answer, whether the cart's tower changed since the last look (S105 plan decisions 6,
// 7 and 12). Sample mode and a failed world ask nothing. The card's state lives here, so the Plain view and back
// never reopen a card the owner closed. Answering and closing store and send nothing (S105-AC7).
import { useCallback, useEffect, useMemo, useState } from "react";
import { fetchWhatChanged } from "../api/whatChanged";
import { whatChangedWords as W } from "../data/words/whatChanged";
import type { CardWords } from "../hud/WhatChangedCard";
import { PICKS, loadLastLook, questionLine, resultLine, saveLastLook, startCard, type Pick, type ShownCard } from "./whatChangedLogic";
import type { WorldLoad } from "./worldLoad";

export interface WhatChanged {
  readonly words: CardWords | null;
  pick(id: string): void;
  close(): void;
}

export function useWhatChanged(load: WorldLoad, cartTowerId: string | null): WhatChanged {
  const [start, setStart] = useState<{ card: ShownCard | null; order: readonly Pick[] }>({ card: null, order: [] });
  const [picked, setPicked] = useState<Pick | null>(null);
  const [closed, setClosed] = useState(false);
  const real = load.kind === "ready" && load.world.mode === "real";

  useEffect(() => {
    if (!real) return;
    const ctrl = new AbortController();
    let live = true;
    const last = loadLastLook();
    void fetchWhatChanged(last?.day ?? null, ctrl.signal).then((answer) => {
      if (!live || answer === null) return;
      const s = startCard(answer, last, cartTowerId);
      if (s.save) saveLastLook(s.save);
      setStart({ card: s.card, order: s.order });
    });
    return () => {
      live = false;
      ctrl.abort();
    };
  }, [real, cartTowerId]);

  const pick = useCallback((id: string) => {
    const p = PICKS.find((x) => x === id);
    if (p) setPicked((was) => was ?? p);
  }, []);
  const close = useCallback(() => setClosed(true), []);
  const words = useMemo<CardWords | null>(() => {
    const { card, order } = start;
    if (closed || card === null) return null;
    return {
      line: questionLine(card),
      answers: order.map((p) => ({ id: p, label: W.answers[p] })),
      result: picked === null ? null : resultLine(card, picked),
    };
  }, [start, picked, closed]);
  return { words, pick, close };
}
