// Whether a company's land can be entered (S103-AC12; plan decision 13). No land goes live before the yard is
// measured: the live app keeps the door shut until Faiz's phone has two yard runs of 30 frames a second or more.
// Test builds have the door open.

/** True only once docs/3d/perf-table.md holds both runs; landsOpen.test.ts fails otherwise. */
export const YARD_MEASURED: boolean = false;

export function landsOpen(yardMeasured: boolean, mode: string): boolean {
  return yardMeasured || mode !== "production";
}

export const LANDS_OPEN = landsOpen(YARD_MEASURED, import.meta.env.MODE);

const FLOOR_FPS = 30;
const RUNS_NEEDED = 2;

const cells = (line: string): string[] => line.trim().replace(/^\||\|$/g, "").split("|").map((c) => c.trim());

/**
 * The yard frame rates from Faiz's phone in the performance table (S312 plan decision 10): rows under the headings
 * Place, Device, How and Average fps. A cell that is not a plain number is not a run.
 */
export function yardPhoneRuns(text: string | null): number[] {
  const runs: number[] = [];
  let head: string[] | null = null;
  for (const line of (text ?? "").split("\n")) {
    if (!line.trim().startsWith("|")) {
      head = null;
      continue;
    }
    const row = cells(line);
    if (!head) {
      head = row;
      continue;
    }
    const at = (name: string): string => row[head!.indexOf(name)] ?? "";
    const yard = /\byard\b/i.test(at("Place"));
    const phone = /^faiz['’]s phone$/i.test(at("Device"));
    const check = /speed check/i.test(at("How"));
    const fps = at("Average fps");
    if (yard && phone && check && /^\d+(\.\d+)?$/.test(fps)) runs.push(Number(fps));
  }
  return runs;
}

export function tableAllowsOpening(text: string | null): boolean {
  return yardPhoneRuns(text).filter((fps) => fps >= FLOOR_FPS).length >= RUNS_NEEDED;
}
