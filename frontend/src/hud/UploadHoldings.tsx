// "Upload your holdings file" in the owner menu (S404-T3, AC13): tap 1 the menu, tap 2 the item, which opens the system
// file picker. The menu also holds "Your data" (S905, plan decision 14) and the Book (S108). DOM only: no draw call, no 3D. It only draws what uploadLogic returns; nothing here counts or judges.
// Hidden unless the real town is loaded (signed out never reaches this page; sample mode takes no upload).
import { lazy, Suspense, useCallback, useEffect, useRef, useState, type ComponentType } from "react";
import { sendFile } from "../api/holdingsFile";
import { genieWords } from "../data/words/genie";
import { uploadWords } from "../data/words/upload";
import { yourDataWords } from "../data/words/yourData";
import { OwnerMenu } from "./OwnerMenu";
import { answerLine, askConfirm, escKeeps, redrawsTown, type UploadAnswer } from "./uploadLogic";
import { YourDataPanel } from "./YourDataPanel";
import "./hud.css";
import "./buildings.css";
// The panel's styles come with the page: a lazy stylesheet that failed once is not asked for again, and the retried panel had none.
import "./genie.css";

type LampProps = { onClose: () => void; onLost: () => void };
// The Genie's panel is fetched on the first rub (S408 plan: lazy). A fetch that fails says so, and the next rub tries again.
function Lost({ onLost }: LampProps) {
  useEffect(onLost, [onLost]);
  return null;
}
const loadLamp = () => lazy<ComponentType<LampProps>>(() => import("./GeniePanel").then((m) => ({ default: m.GeniePanel }), () => ({ default: Lost })));
let GeniePanel = loadLamp();

export function UploadHoldings({
  show,
  initiallyOpen = false,
  onStored,
  onCover,
  onBook,
}: {
  show: boolean;
  initiallyOpen?: boolean;
  onStored?: () => void;
  /** Told when a panel from this menu covers the page, so the stick can hide under it. */
  onCover?: (covered: boolean) => void;
  onBook?: () => void;
}) {
  const [open, setOpen] = useState(initiallyOpen);
  const [busy, setBusy] = useState(false);
  const [line, setLine] = useState("");
  const [pending, setPending] = useState<File | null>(null);
  const [data, setData] = useState(false);
  const dataItem = useRef<HTMLButtonElement>(null);
  const [lamp, setLamp] = useState(false);
  const [lampLine, setLampLine] = useState(""); // said under the Menu button, which is shut once the lamp is rubbed
  const covered = show && (data || lamp);
  useEffect(() => {
    onCover?.(covered);
  }, [covered, onCover]);
  const closeData = () => {
    dataItem.current?.focus();
    setData(false);
  };
  const closeLamp = useCallback(() => setLamp(false), []);
  const lostLamp = useCallback(() => {
    GeniePanel = loadLamp();
    setLamp(false);
    setLampLine(genieWords.lost);
  }, []);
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

  // As the Book does: the list closes with its item, so the panel hands focus back to Menu.
  const rub = () => {
    menu.current?.focus();
    setOpen(false);
    setLampLine("");
    setLamp(true);
  };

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
      <OwnerMenu
        button={menu}
        open={open}
        onOpen={setOpen}
        onBook={onBook}
        said={
          <p className="lamp-line" role="status" data-testid="lamp-line">
            {lampLine}
          </p>
        }
      >
        <button type="button" disabled={busy} onClick={() => picker.current?.click()}>
          {uploadWords.item}
        </button>
        <button ref={dataItem} type="button" disabled={busy || pending !== null} onClick={() => setData(true)}>
          {yourDataWords.title}
        </button>
        <button type="button" disabled={busy || pending !== null} onClick={rub}>
          {genieWords.rub}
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
      </OwnerMenu>
      {data ? <YourDataPanel onClose={closeData} /> : null}
      {lamp ? (
        <Suspense fallback={null}>
          <GeniePanel onClose={closeLamp} onLost={lostLamp} />
        </Suspense>
      ) : null}
    </>
  );
}
