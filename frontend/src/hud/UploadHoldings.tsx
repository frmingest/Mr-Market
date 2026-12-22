// "Upload your holdings file" in the owner menu (S404-T3, AC13): tap 1 the menu, tap 2 the item, which opens the system
// file picker. DOM only: no draw call, no 3D. It only draws what uploadLogic returns; nothing here counts or judges.
// Hidden unless the real town is loaded (signed out never reaches this page; sample mode takes no upload).
import { useEffect, useRef, useState } from "react";
import { sendFile } from "../api/holdingsFile";
import { uploadWords } from "../data/words/upload";
import { answerLine, askConfirm, type UploadAnswer } from "./uploadLogic";
import "./hud.css";

export function UploadHoldings({ show, initiallyOpen = false, onStored }: { show: boolean; initiallyOpen?: boolean; onStored?: () => void }) {
  const [open, setOpen] = useState(initiallyOpen);
  const [busy, setBusy] = useState(false);
  const [line, setLine] = useState("");
  const [pending, setPending] = useState<File | null>(null);
  const picker = useRef<HTMLInputElement>(null);
  // The menu item was disabled while the file was read, so focus is nowhere: the question takes it (S311-AC4).
  const question = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (pending) question.current?.focus();
  }, [pending]);
  if (!show) return null;

  const send = async (file: File, confirm: boolean) => {
    setBusy(true);
    setLine(uploadWords.reading);
    const a: UploadAnswer = await sendFile(file, confirm);
    setBusy(false);
    if (a.kind === "signedOut") {
      window.location.reload();
      return;
    }
    if (askConfirm(a)) {
      setPending(file);
      setLine("");
      return;
    }
    setPending(null);
    setLine(answerLine(a));
    if (a.kind === "stored") onStored?.();
  };

  return (
    <div className="upload-menu" data-testid="upload-menu">
      <button type="button" className="upload-menu-button" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        {uploadWords.menu}
      </button>
      {open ? (
        <div className="upload-menu-list">
          <button type="button" disabled={busy} onClick={() => picker.current?.click()}>
            {uploadWords.item}
          </button>
          <input
            ref={picker}
            type="file"
            hidden
            data-testid="upload-input"
            onChange={(e) => {
              const f = e.target.files?.[0];
              e.target.value = "";
              if (f) void send(f, false);
            }}
          />
          {pending ? (
            <div ref={question} role="alertdialog" tabIndex={-1} aria-label={uploadWords.replaceAsk}>
              <p>{uploadWords.replaceAsk}</p>
              <button type="button" onClick={() => void send(pending, true)}>
                {uploadWords.replaceYes}
              </button>
              <button type="button" onClick={() => setPending(null)}>
                {uploadWords.replaceNo}
              </button>
            </div>
          ) : null}
          <p role="status" data-testid="upload-line">
            {line}
          </p>
        </div>
      ) : null}
    </div>
  );
}
