// "Your data" (S905-AC13 to AC17; plan decisions 12 to 14). A dialog over what is open. DOM only: no draw call.
// It only draws what yourDataLogic returns. While it is open every key press stops here, so no hero walks, nothing
// behind it opens and Esc reaches this panel alone; Tab goes round inside it.
import { useEffect, useRef, useState } from "react";
import { bringBack, deleteEverything, download, saveCopy } from "../api/myData";
import { yourDataWords as W } from "../data/words/yourData";
import { answerLine, canDelete, clearMarks, reloadsOnClose, type ChangeAnswer, type Step } from "./yourDataLogic";
import "./hud.css";

/** Both browser stores; one that refuses to open holds nothing of the game's. */
function wipeMarks() {
  for (const name of ["localStorage", "sessionStorage"] as const) {
    try {
      clearMarks(window[name]);
    } catch {
      // storage is off in this browser
    }
  }
}

export function YourDataPanel({ onClose }: { onClose: () => void }) {
  const [step, setStep] = useState<Step>("choose");
  const [line, setLine] = useState("");
  const [busy, setBusy] = useState<"" | "save" | "change">("");
  const [typed, setTyped] = useState("");
  const box = useRef<HTMLDivElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const picker = useRef<HTMLInputElement>(null);
  const stale = useRef(false);
  const deleted = useRef(false);

  useEffect(() => {
    heading.current?.focus();
  }, [step]);

  // A change on its way cannot be closed over: its answer would be lost.
  const close = () => {
    if (busy === "change") return;
    if (!stale.current) return onClose();
    // Again, just before the page loads: nothing may have left a mark since the delete.
    if (deleted.current) wipeMarks();
    window.location.reload();
  };
  const closeNow = useRef(close);
  closeNow.current = close;

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      e.stopPropagation();
      if (e.key === "Escape") {
        e.preventDefault();
        closeNow.current();
      }
      if (e.key !== "Tab" || !box.current) return;
      const stops = [...box.current.querySelectorAll<HTMLElement>("button:not(:disabled), input:not(:disabled):not([type=file])")];
      const at = stops.indexOf(document.activeElement as HTMLElement);
      const next = e.shiftKey ? (at <= 0 ? stops.length - 1 : -1) : at === stops.length - 1 || !box.current.contains(document.activeElement) ? 0 : -1;
      if (next >= 0) {
        e.preventDefault();
        stops[next]?.focus();
      }
    };
    window.addEventListener("keydown", down, true);
    return () => window.removeEventListener("keydown", down, true);
  }, []);

  const start = (kind: "save" | "change", text: string) => {
    heading.current?.focus(); // the buttons are disabled while it runs
    setBusy(kind);
    setLine(text);
  };

  const save = async () => {
    start("save", W.saving);
    const a = await saveCopy();
    if (a.kind === "signedOut") return window.location.reload();
    if (a.kind === "copy") download(a.blob, a.name);
    setBusy("");
    setLine(answerLine(a));
  };

  const change = async (text: string, call: () => Promise<ChangeAnswer>) => {
    start("change", text);
    const a = await call();
    if (a.kind === "signedOut") return window.location.reload();
    if (a.kind === "deleted") {
      deleted.current = true;
      wipeMarks();
    }
    setBusy("");
    setLine(answerLine(a));
    if (reloadsOnClose(a)) {
      stale.current = true;
      setStep("done");
    }
  };

  const go = (to: Step) => {
    setLine("");
    setTyped("");
    setStep(to);
  };

  const saveButton = (
    <button type="button" disabled={busy !== ""} onClick={() => void save()}>
      {W.save}
    </button>
  );

  return (
    <div ref={box} className="your-data" role="dialog" tabIndex={-1} aria-modal="true" aria-labelledby="your-data-title" data-testid="your-data">
      <div className="your-data-box">
        <h2 id="your-data-title" ref={heading} tabIndex={-1}>
          {W.title}
        </h2>
        {step === "choose" ? (
          <>
            <p>{W.keepPrivate}</p>
            {saveButton}
            <button type="button" disabled={busy !== ""} onClick={() => picker.current?.click()}>
              {W.bring}
            </button>
            <input
              ref={picker}
              type="file"
              accept=".json,application/json"
              hidden
              data-testid="your-data-input"
              onChange={(e) => {
                const f = e.target.files?.[0];
                e.target.value = "";
                if (f) void change(W.bringing, () => bringBack(f));
              }}
            />
            <button type="button" disabled={busy !== ""} onClick={() => go("delete")}>
              {W.deleteOpen}
            </button>
          </>
        ) : null}
        {step === "delete" ? (
          <>
            <p>{W.goes}</p>
            <p>{W.onlyCopy}</p>
            <p>{W.backups}</p>
            {saveButton}
            <label className="your-data-type">
              {W.typeIt}
              <input type="text" value={typed} autoComplete="off" autoCapitalize="characters" spellCheck={false} onChange={(e) => setTyped(e.target.value)} />
            </label>
            <button type="button" disabled={busy !== "" || !canDelete(typed)} onClick={() => void change(W.deleting, () => deleteEverything())}>
              {W.deleteNow}
            </button>
          </>
        ) : null}
        <p role="status" data-testid="your-data-line">
          {line}
        </p>
        {step === "delete" ? (
          <button type="button" disabled={busy !== ""} onClick={() => go("choose")}>
            {W.back}
          </button>
        ) : (
          <button type="button" disabled={busy === "change"} onClick={close}>
            {W.close}
          </button>
        )}
      </div>
    </div>
  );
}
