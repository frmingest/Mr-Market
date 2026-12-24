// The fade between places: an HTML cover over the canvas (S103-AC1; plan decision 2). A tap on it skips; Esc is in
// useLand. A double click's second press is the button's, not a tap ("a second press changes nothing"). It lets presses
// through while nothing moves. Its colour is a token, its time the move's own.
import { colours } from "../engine/look/gameTokens";
import { fadeTime, type MovePhase } from "./land/placeMove";
import { reducedMotion } from "./hookBridge";

export function PlaceCover({ phase, onSkip }: { phase: MovePhase; onSkip: () => void }) {
  const ms = fadeTime(phase, reducedMotion()) ?? 0;
  return <div className="place-cover" data-testid="place-cover" data-phase={phase} aria-hidden="true" onClick={(e) => e.detail < 2 && onSkip()} style={{ backgroundColor: colours.outline, transitionDuration: `${ms}ms` }} />;
}
