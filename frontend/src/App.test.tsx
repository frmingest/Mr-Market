import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { App } from "./App";

describe("App", () => {
  it("S001-AC8 App renders hello", () => {
    const html = renderToStaticMarkup(<App />);
    expect(html).toBe("<main><p>hello</p></main>");
  });
});
