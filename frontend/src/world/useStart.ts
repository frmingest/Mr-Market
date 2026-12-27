// The start policy around the canvas (S301-AC1, AC2, AC7; S312-AC6), for the page: the world or the Plain page, a
// failed start's second try, a lost picture, and the quality step. It wires; the rules sit in engine/start.
import { useCallback, useEffect, useRef, useState } from "react";
import type { TownSpots } from "../engine/place/townSpots";
import { newStartPolicy, type StartPolicy } from "../engine/start/startPolicy";
import { nextView, type View } from "../hud/plainViewLogic";
import { installTestHook, resetShared, shared } from "./hookBridge";
import { webglSupported } from "./StartGuard";
import { useLostPicture } from "./useLostPicture";

export function useStart(arrival: TownSpots["arrival"]) {
  const policy = useRef<StartPolicy | null>(null);
  if (!policy.current) policy.current = newStartPolicy({ webgl: webglSupported() });
  const [view, setView] = useState(policy.current.view());
  const [attempt, setAttempt] = useState(0);
  const [step, setStep] = useState(0);
  const [armed, setArmed] = useState(false);
  const [open, setOpen] = useState<View>("yard");
  const toggle = useCallback(() => setOpen(nextView), []);
  const forced = view === "world" && armed && open === "yard" && shared.failStart;

  useEffect(() => {
    resetShared(arrival);
    void installTestHook().then(() => setArmed(true));
  }, [arrival]);

  // The Plain view shows no frame, so no frame is known: the hook reads "not ready" until the yard draws again.
  useEffect(() => {
    if (open === "plain") shared.frameStats.reset();
  }, [open]);

  const failed = useCallback(() => {
    const next = policy.current!.fail();
    if (next === "plain") setView("plain");
    else setAttempt((n) => n + 1);
  }, []);
  const ready = () => policy.current?.ready();

  // S312-AC6: a lost picture the browser keeps is drawn afresh; giving up opens the Plain view for the visit.
  const [gaveUp, setGaveUp] = useState(false);
  const giveUp = useCallback(() => {
    setGaveUp(true);
    setView("plain");
  }, []);
  const picture = useLostPicture(view === "world" && open === "yard", giveUp);

  // A test can ask for a failed start: it counts as a failed start and draws no frame (S301-AC7, "two starts").
  useEffect(() => {
    if (forced) failed();
  }, [forced, attempt, failed]);

  return { view, open, toggle, plain: view === "plain" || open === "plain", armed, attempt, failed, ready, step, setStep, picture, gaveUp };
}
