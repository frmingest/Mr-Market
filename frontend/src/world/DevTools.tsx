// The developer view on the page (S301-AC12) and the speed check beside it (S312-AC10), which only the yard offers.
import { readFrameStats } from "../engine/perf/frameStats";
import { DevOverlay } from "../hud/DevOverlay";
import { SpeedCheck } from "../hud/SpeedCheck";
import { shared } from "./hookBridge";
import type { SpeedCheckState } from "./useSpeedCheck";

const readStats = () => readFrameStats(shared.frameStats);

export function DevTools({ check, plain }: { check: SpeedCheckState; plain: boolean }) {
  return (
    <>
      {check.offered ? <SpeedCheck state={check.speed} onStart={check.start} onStop={check.stop} /> : null}
      <DevOverlay on={check.dev} read={readStats} plain={plain} />
    </>
  );
}
