// The short form that pins a why (S104-AC2, AC8, AC10; plan decisions 12 and 13). One form for the yard and the Plain
// view. It checks the two lines, sends them once and says what happened; every word typed is handed up as a draft, so
// closing or a failed save loses nothing. Esc closes only this form; the page turns its own keys off while it is open.
import { useEffect, useRef, useState, type FormEvent } from "react";
import { whyWords as W } from "../data/words/why";
import { NO_PROBLEMS, checkDraft, problemsOf, type PinResult, type Problems, type WhyDraft } from "./whyFormLogic";
import "./hud.css";

export function WhyForm({
  name,
  draft,
  onDraft,
  onPin,
  onClose,
}: {
  /** The company's name, as the world answer gives it. */
  name: string;
  /** What was typed here before, if the form was closed without pinning. */
  draft: WhyDraft;
  onDraft: (d: WhyDraft) => void;
  /** Sends the lines. The page closes the form once they are stored. */
  onPin: (d: WhyDraft) => Promise<PinResult>;
  onClose: () => void;
}) {
  const [typed, setTyped] = useState(draft);
  const [problems, setProblems] = useState<Problems>(NO_PROBLEMS);
  const [busy, setBusy] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const whyBox = useRef<HTMLTextAreaElement>(null);
  const wrongBox = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    const opener = document.activeElement;
    heading.current?.focus();
    return () => {
      // A covered tower card's button is still hidden here; the card focuses it once it shows.
      if (opener instanceof HTMLElement && opener.isConnected && opener.closest("[hidden]") === null) opener.focus();
    };
  }, []);

  // Caught on the way down, so an open card or panel under the form never hears this Esc (S104-AC10).
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.stopPropagation();
      if (!e.isComposing) onClose();
    };
    window.addEventListener("keydown", down, true);
    return () => window.removeEventListener("keydown", down, true);
  }, [onClose]);

  const type = (d: WhyDraft) => {
    setTyped(d);
    onDraft(d);
  };
  const show = (p: Problems) => {
    setProblems(p);
    if (p.why !== null) whyBox.current?.focus();
    else if (p.wrongIf !== null) wrongBox.current?.focus();
  };
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    const found = checkDraft(typed);
    show(found);
    if (found !== NO_PROBLEMS) return;
    setBusy(true);
    const r = await onPin(typed);
    setBusy(false);
    show(problemsOf(r));
  };

  return (
    <div className="four-days why-form" role="dialog" tabIndex={-1} aria-labelledby="why-form-title" data-testid="why-form">
      <h2 id="why-form-title" ref={heading} tabIndex={-1}>
        {W.open}: {name}
      </h2>
      <form noValidate autoComplete="off" onSubmit={(e) => void submit(e)}>
        <label htmlFor="why-form-why">{W.why}</label>
        <textarea
          id="why-form-why"
          ref={whyBox}
          rows={2}
          value={typed.why}
          spellCheck={false}
          autoComplete="off"
          aria-invalid={problems.why !== null}
          aria-describedby="why-form-why-problem"
          onChange={(e) => type({ ...typed, why: e.target.value })}
        />
        <p id="why-form-why-problem" className="why-form-problem">
          {problems.why}
        </p>
        <label htmlFor="why-form-wrong">{W.wrongIf}</label>
        <textarea
          id="why-form-wrong"
          ref={wrongBox}
          rows={2}
          value={typed.wrongIf}
          spellCheck={false}
          autoComplete="off"
          aria-invalid={problems.wrongIf !== null}
          aria-describedby="why-form-wrong-problem"
          onChange={(e) => type({ ...typed, wrongIf: e.target.value })}
        />
        <p id="why-form-wrong-problem" className="why-form-problem">
          {problems.wrongIf}
        </p>
        <div className="why-form-ready" role="group" aria-label={W.wrongIf}>
          {Object.values(W.ready).map((line) => (
            <button key={line} type="button" className="knock-button" onClick={() => type({ ...typed, wrongIf: line })}>
              {line}
            </button>
          ))}
        </div>
        <p className="why-form-problem" role="status" data-testid="why-form-status">
          {problems.save}
        </p>
        {/* Not `disabled` while sending: a disabled button drops focus out of the form. */}
        <button type="submit" className="knock-button" aria-disabled={busy}>
          {W.pin}
        </button>{" "}
        <button type="button" className="knock-button" onClick={onClose}>
          {W.back}
        </button>
      </form>
    </div>
  );
}
