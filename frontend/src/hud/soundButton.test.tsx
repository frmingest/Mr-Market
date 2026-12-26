import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import type { SoundState } from "../engine/sound/bus";
import { SoundButtonView } from "./SoundButton";

const draw = (state: SoundState, phone = false, said: SoundState | null = null) => renderToStaticMarkup(<SoundButtonView state={state} phone={phone} said={said} onToggle={vi.fn()} />);
const button = (html: string) => /<button[^>]*>([^<]*)<\/button>/.exec(html)!;
const line = (html: string) => /<p[^>]*role="status"[^>]*>([^<]*)<\/p>/.exec(html)![1];

describe("the sound button", () => {
  it("S315-AC2: the button says off or on and names M, on a phone without it", () => {
    expect(button(draw("off"))[1]).toBe("Sound: off (M)");
    expect(button(draw("on"))[1]).toBe("Sound: on (M)");
    expect(button(draw("off", true))[1]).toBe("Sound: off");
    expect(button(draw("on", true))[1]).toBe("Sound: on");
  });
  it("S315-AC8: a screen reader hears its state", () => {
    expect(button(draw("off"))[0]).toContain('aria-pressed="false"');
    expect(button(draw("on"))[0]).toContain('aria-pressed="true"');
    expect(button(draw("blocked"))[0]).toContain('aria-pressed="false"');
  });
  it("S315-AC8: a screen reader hears M turn it on and off, unseen", () => {
    expect(line(draw("on", false, "on"))).toBe("Sound on");
    expect(line(draw("off", false, "off"))).toBe("Sound off");
    expect(draw("on", false, "on")).toContain("sound-line sound-said");
    expect(line(draw("off")), "nothing on load").toBe("");
  });
  it("S315-AC6: sound that will not start goes back to off with one polite line", () => {
    expect(button(draw("blocked"))[1]).toBe("Sound: off (M)");
    expect(line(draw("blocked", false, "blocked"))).toBe("No sound in this browser");
    expect(draw("blocked", false, "blocked")).not.toContain("sound-said");
    expect(line(draw("blocked")), "gone after a while").toBe("");
  });
});
