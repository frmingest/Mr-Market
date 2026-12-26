// The town in the Plain view (S302-AC8): one line per tower, the failed or note line, and S301's empty line when no
// tower is listed. In the real town each tower's why follows, with the button that opens the one form (S104-AC9). It
// only draws what world/townPlainLogic returns, handed in by the world page (plain/ imports no world/ file).
// "Practice" is the one PracticeBadge on the page.
import { landWords } from "../places/holding-land/words";
import type { CardWhy } from "../hud/whyFormLogic";
import { WhyLines } from "../hud/WhyLines";

export interface TownPlainProps {
  readonly rows: readonly { readonly id: string; readonly name: string; readonly text: string; readonly why: CardWhy | null }[];
  readonly line: string | null;
  readonly whysLine: string | null;
  readonly showEmpty: boolean;
}

export function TownPlain({ town, emptyLine, onWhy, onLookBack, onLand }: { town: TownPlainProps | null; emptyLine: string | null; onWhy?: (id: string, name: string) => void; onLookBack?: (id: string, name: string) => void; /** Opens a company's land; absent while lands are closed (S103-AC10, AC12). */ onLand?: ((id: string) => void) | undefined }) {
  const v = town ?? { rows: [], line: null, whysLine: null, showEmpty: true };
  return (
    <>
      {v.whysLine !== null ? <p data-testid="town-plain-whys">{v.whysLine}</p> : null}
      {v.rows.length > 0 ? (
        <ul data-testid="town-plain">
          {v.rows.map((r) => (
            <li key={r.id}>
              {r.text}
              {r.why !== null ? (
                <div className="plain-why">
                  <WhyLines why={r.why} />
                  {r.why.lookBack !== undefined ? (
                    <button type="button" aria-label={`${r.why.lookBack.button}: ${r.name}`} onClick={() => onLookBack?.(r.id, r.name)}>
                      {r.why.lookBack.button}
                    </button>
                  ) : null}{" "}
                  {r.why.button !== null ? (
                    <button type="button" aria-label={`${r.why.button}: ${r.name}`} onClick={() => onWhy?.(r.id, r.name)}>
                      {r.why.button}
                    </button>
                  ) : null}
                </div>
              ) : null}
              {onLand ? (
                <button type="button" className="plain-its-land" data-land={r.id} aria-label={`${landWords.itsLand}: ${r.name}`} onClick={() => onLand(r.id)}>
                  {landWords.itsLand}
                </button>
              ) : null}
            </li>
          ))}
        </ul>
      ) : null}
      {v.showEmpty && emptyLine !== null ? <p>{emptyLine}</p> : null}
      {v.line !== null ? <p data-testid="town-plain-line">{v.line}</p> : null}
    </>
  );
}
