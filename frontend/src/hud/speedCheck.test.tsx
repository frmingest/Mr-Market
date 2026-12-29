import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { SpeedResult } from "../engine/perf/speedCheck";
import { SpeedCheck, type SpeedState } from "./SpeedCheck";

const result: SpeedResult = {
  averageFps: null,
  slow5Ms: 20,
  longestMs: 41,
  levelChanges: 0,
  sharpness: 1.5,
  draws: 40,
  triangles: 70_000,
  fullPictureS: null,
  bytes: null,
  screen: { width: 390, height: 844 },
  viewStill: false,
};
const html = (state: SpeedState) => renderToStaticMarkup(<SpeedCheck state={state} onStart={() => {}} onStop={() => {}} />);

describe("the speed check on the screen", () => {
  it("S312-AC8: the list says the view was still, and only then", () => {
    expect(html({ ...result, viewStill: true })).toContain("<p>view still</p>");
    expect(html(result)).not.toContain("view still");
  });

  it("S312-AC10: a stopped check shows no numbers; an unknown one shows ?", () => {
    expect(html("stopped")).toContain("Stopped");
    expect(html("stopped")).not.toContain("<dd>");
    expect(html(result)).toContain("<dt>average fps</dt> <dd>?</dd>");
  });
});
