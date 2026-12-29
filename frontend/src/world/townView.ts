// What the yard shows for the world answer (S302-AC11, AC12, AC13). Pure, no three, no React.
// The towers to draw, the one plain line under the yard (or none), and the count the test hook reports.
import { shellWords } from "../data/words/shell";
import type { TowerSpots } from "../engine/place/townSpots";
import { towerLayout, type TowerLayout } from "./towerLayout";
import type { Town } from "../places/practice-yard/guide";
import type { WorldLoad } from "./worldLoad";

export interface TownView {
  readonly layout: TowerLayout;
  readonly line: string | null;
  /** Towers drawn; null while the answer is pending. */
  readonly towerCount: number | null;
  /** True only when the answer says the town is made up (S302-AC5 uses it). */
  readonly practice: boolean;
  /** Any placed tower is clear, or in fog: the guide skips a step the town cannot show (S201-AC17). */
  readonly anyClear: boolean;
  readonly anyFog: boolean;
}

const NONE = towerLayout([]);

export function townView(load: WorldLoad, spots: TowerSpots): TownView {
  switch (load.kind) {
    case "pending":
    case "signedOut":
      return { layout: NONE, line: null, towerCount: null, practice: false, anyClear: false, anyFog: false };
    case "failed":
      return { layout: NONE, line: shellWords.townFailed, towerCount: 0, practice: false, anyClear: false, anyFog: false };
    case "ready": {
      const layout = towerLayout(load.world.towers, spots);
      const line =
        load.world.towers.length === 0
          ? load.world.note
          : layout.overflow > 0
            ? shellWords.townOverflow.replace("{n}", String(layout.overflow))
            : null;
      return {
        layout,
        line,
        towerCount: layout.placed.length,
        practice: load.world.mode === "sample",
        anyClear: layout.placed.some((t) => !t.fog),
        anyFog: layout.placed.some((t) => t.fog),
      };
    }
  }
}

/** The town as the newcomer's guide sees it (S201-AC17): no line while loading, failed or empty. */
export function guideTown(load: WorldLoad, view: TownView): Town {
  const status = load.kind === "failed" ? "failed" : load.kind !== "ready" ? "loading" : view.towerCount === 0 ? "empty" : "ready";
  return { status, anyClear: view.anyClear, anyFog: view.anyFog };
}
