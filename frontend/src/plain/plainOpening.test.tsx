import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { courtyardWords as W } from "../places/courtyard/words";
import { PlainPage } from "./PlainPage";

describe("S319-AC1: the Plain view before the town is known", () => {
  it("S319-AC1: says the waiting line, with no place's name and no empty town", () => {
    expect(renderToStaticMarkup(<PlainPage opening={W.opening} />)).toBe(`<main class="plain"><h1>${W.opening}</h1></main>`);
  });
});
