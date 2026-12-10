// The town in the Plain view (S302-AC8): one line per tower, the failed or note line, and S301's empty line when no
// tower is listed. It only draws what world/townPlainLogic returns, handed in by the world page (plain/ imports no
// world/ file). "Practice" is the one PracticeBadge on the page.
export interface TownPlainProps {
  readonly rows: readonly string[];
  readonly line: string | null;
  readonly showEmpty: boolean;
}

export function TownPlain({ town, emptyLine }: { town: TownPlainProps | null; emptyLine: string | null }) {
  const v = town ?? { rows: [], line: null, showEmpty: true };
  return (
    <>
      {v.rows.length > 0 ? (
        <ul data-testid="town-plain">
          {v.rows.map((r, i) => (
            <li key={i}>{r}</li>
          ))}
        </ul>
      ) : null}
      {v.showEmpty && emptyLine !== null ? <p>{emptyLine}</p> : null}
      {v.line !== null ? <p data-testid="town-plain-line">{v.line}</p> : null}
    </>
  );
}
