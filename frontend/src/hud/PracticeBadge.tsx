// "Practice" while the town is made up (S302-AC5; ET-12). Shown in the yard and the Plain view alike, never in real mode.
import { shellWords } from "../data/words/shell";

export function PracticeBadge({ show }: { show: boolean }) {
  if (!show) return null;
  return (
    <p className="practice-badge" data-testid="practice-badge">
      {shellWords.practice}
    </p>
  );
}
