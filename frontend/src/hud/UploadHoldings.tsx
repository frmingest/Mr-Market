// "Upload your holdings file" in the owner menu (S404-T3, AC13): tap 1 the menu, tap 2 the item, which opens the system
// file picker. The menu also holds "Your data" (S905, plan decision 14). DOM only: no draw call, no 3D. It only draws what uploadLogic returns; nothing here counts or judges.
// Hidden unless the real town is loaded (signed out never reaches this page; sample mode takes no upload).
import { useCallback, useEffect, useRef, useState } from "react";
import { sendFile } from "../api/holdingsFile";
import { uploadWords } from "../data/words/upload";
import { yourDataWords } from "../data/words/yourData";
import { answerLine, askConfirm, escKeeps, redrawsTown, type UploadAnswer } from "./uploadLogic";
import { YourDataPanel } from "./YourDataPanel";
import "./hud.css";

export function UploadHoldings({
  show,
  initiallyOpen = false,
  onStored,
  onCover,
}: {
  show: boolean;
  initiallyOpen?: boolean;
  onStored?: () => void;
  /** Told when a panel from this menu covers the page, so the stick can hide under it. */
  onCover?: (covered: boolean) => void;
}) {
  const [open, setOpen] = useState(initiallyOpen);
  const [busy, setBusy] = useState(false);
  const [line, setLine] = useState("");
  const [pending, setPending] = useState<File | null>(null);
  const [data, setData] = useState(false);
  const dataItem = useRef<HTMLButtonElement>(null);
  const covered = show && data;
  useEffect(() => {
    onCover?.(covered);
  }, [covered, onCover]);
  const closeData = () => {
    dataItem.current?.focus();
    setData(false);
  };
  const picker = useRef<HTMLInputElement>(null);
  // The menu item was disabled while the file was read, so focus is nowhere: the question takes it (S311-AC4).
  const question = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (pending) question.current?.focus();
  }, [pending]);
  // The Menu button is never disabled or removed here, so focus goes back to it and never drops to <body>.
  const menu = useRef<HTMLButtonElement>(null);
  const keep = useCallback(() => {
    menu.current?.focus();
    setPending(null);
  }, []);
  const asking = open && pending !== null;
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (escKeeps(e.key, asking)) keep();
    };
    window.addEventListener("keydown", down);
    return () => window.removeEventListener("keydown", down);
  }, [asking, keep]);
  if (!show) return null;

  const send = async (file: File, confirm: boolean) => {
    menu.current?.focus(); // the item is disabled while the file is read, and the question closes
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
    if (redrawsTown(a)) onStored?.();
  };

  return (
    <>
      <div className="upload-menu" data-testid="upload-menu">
        <button ref={menu} type="button" className="upload-menu-button" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
          {uploadWords.menu}
        </button>
        {open ? (
          <div className="upload-menu-list">
            <button type="button" disabled={busy} onClick={() => picker.current?.click()}>
              {uploadWords.item}
            </button>
            <button ref={dataItem} type="button" disabled={busy || pending !== null} onClick={() => setData(true)}>
              {yourDataWords.title}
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
                <button type="button" onClick={() => {
                    setPending(null);
                    void send(pending, true);
                  }}>
                  {uploadWords.replaceYes}
                </button>
                <button type="button" onClick={keep}>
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
      {data ? <YourDataPanel onClose={closeData} /> : null}
    </>
  );
}
