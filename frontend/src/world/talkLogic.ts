// Which line an advisor says (S314-AC3, plan decision 6). Pure. The place in the list is held in the panel only, so
// nothing is counted or stored, and each opening starts at the first line.

export const FIRST_LINE = 0;

/** The line after `at`, round to the first. An unknown place, or no lines, is the first. */
export function nextLine(at: number, count: number): number {
  return Number.isInteger(at) && at >= 0 && at < count - 1 ? at + 1 : FIRST_LINE;
}
