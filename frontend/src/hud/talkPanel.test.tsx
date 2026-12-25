// S314-AC3 and AC7: the panel drawn to text; the browser test walks up and talks.
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { peopleWords } from "../data/words/people";
import { TalkPanel } from "./TalkPanel";

const html = renderToStaticMarkup(<TalkPanel name={peopleWords.names.oracle} lines={peopleWords.lines.oracle} first={0} next={(i) => i + 1} onClose={() => undefined} />);

describe("the talk panel", () => {
  it('S314-AC3: a name, one line and two buttons, "Another" and "Walk on"', () => {
    expect(html).toContain("The Oracle</h2>");
    expect([...html.matchAll(/<button[^>]*>([^<]*)<\/button>/g)].map((m) => m[1])).toEqual(["Another", "Walk on"]);
  });
  it("S314-AC7: a modal dialog named by the advisor, with one polite place where each line is said", () => {
    expect(html).toMatch(/<dialog[^>]*aria-labelledby="talk-title"/);
    expect(html.match(/role="status"/g)).toHaveLength(1);
    // Empty as it mounts, so the first line is a change and is read, once.
    expect(html).toMatch(/role="status"[^>]*><\/p>/);
  });
  it("S314-AC7: 35 words or fewer at its longest", () => {
    for (const id of ["oracle", "partner"] as const) {
      const longest = Math.max(...peopleWords.lines[id].map((l) => l.split(/\s+/).length));
      const fixed = [peopleWords.names[id], peopleWords.another, peopleWords.walkOn].join(" ").split(/\s+/).length;
      expect(fixed + longest).toBeLessThanOrEqual(35);
    }
  });
});
