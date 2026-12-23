// The open look back and its answer (S108-AC3, AC4, AC9; plan decision 12). One answer is on its way at a time; another
// pick while it stays open replaces it. After the server kept or refused one the whys are read again (plan decision 3).
import { useCallback, useRef, useState } from "react";
import { sendLookBack, type Choice } from "../api/lookBack";
import { NOT_ANSWERED, afterSend, type LookBackSave } from "../hud/lookBackView";
import type { LookBackFor } from "./lookBackLogic";
import { dueWhy, type WhysLoad } from "./whysLogic";

export function useLookBack(whys: WhysLoad, answered: (whyId: string) => void, missed: () => void) {
  const [at, setAt] = useState<LookBackFor | null>(null);
  const [save, setSave] = useState<LookBackSave>(NOT_ANSWERED);
  const latest = useRef(whys);
  latest.current = whys;
  const turn = useRef(0); // an answer that lands after the panel closed is not drawn in the next one
  const sending = useRef(false);

  const open = useCallback((id: string, name: string) => {
    const found = dueWhy(latest.current, id);
    if (found === null) return;
    turn.current++;
    sending.current = false;
    setSave(NOT_ANSWERED);
    setAt({ ...found, name });
  }, []);
  const close = useCallback(() => {
    turn.current++;
    setAt(null);
  }, []);

  const pick = useCallback(
    (choice: Choice) => {
      if (at === null || sending.current) return;
      const mine = turn.current;
      sending.current = true;
      setSave((was) => ({ ...was, state: "sending" }));
      void sendLookBack(at.why.id, at.seal, choice).then((sent) => {
        if (sent.kind !== "failed") answered(at.why.id);
        if (mine !== turn.current) {
          if (sent.kind === "kept" && sent.opened) missed(); // he left before it landed: the Book says it instead
          return;
        }
        sending.current = false;
        setSave((was) => afterSend(was, choice, sent));
      });
    },
    [at, answered, missed],
  );
  return { at, save, open, close, pick };
}
