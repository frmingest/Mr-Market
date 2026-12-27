import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { colours } from "./gameTokens";

const SRC = resolve(__dirname, "../..");
const css = readFileSync(join(__dirname, "look.css"), "utf8");
const tokens = Object.fromEntries([...css.matchAll(/--([a-z-]+): (#[0-9a-f]{6});/g)].map((m) => [m[1]!, m[2]!]));

function sheets(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    return statSync(p).isDirectory() ? sheets(p) : name.endsWith(".css") ? [p] : [];
  });
}

/** WCAG contrast ratio between two six-digit hex colours. */
function contrast(a: string, b: string): number {
  const lum = (hex: string) => {
    const [r, g, bl] = [1, 3, 5].map((i) => {
      const c = parseInt(hex.slice(i, i + 2), 16) / 255;
      return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r! + 0.7152 * g! + 0.0722 * bl!;
  };
  const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m);
  return (x! + 0.05) / (y! + 0.05);
}

/** Every ink and the plate it is written on (3d-world rule 18). A new pair is added here. */
const LABEL_PAIRS: readonly [ink: string, plate: string][] = [
  ["ink", "paper"],
  ["ink", "paper-light"],
  ["ink", "paper-deep"],
  ["ink-soft", "paper"],
  ["ink-soft", "paper-light"],
  ["ink-soft", "paper-deep"],
  ["cloth-dark", "paper"],
  ["cloth-dark", "paper-light"],
  ["cream", "cloth-dark"],
  ["cream", "roof-dark"],
  ["cream", "wood-dark"],
  ["chalk", "slate"],
];

describe("the screens' colours", () => {
  it("S109-AC16: every ink reads on its plate at 4.5:1 or more", () => {
    for (const [ink, plate] of LABEL_PAIRS) expect(contrast(tokens[ink]!, tokens[plate]!), `${ink} on ${plate}`).toBeGreaterThanOrEqual(4.5);
  });
  it("S109-AC16: what stands in the yard and what is drawn on the screen share one colour", () => {
    expect({ cloth: tokens.cloth, cream: tokens.cream, slate: tokens.slate, chalk: tokens.chalk, roof: tokens.roof, book: tokens.book, brass: tokens.brass, wood: tokens.wood, woodDark: tokens["wood-dark"] }).toEqual({
      cloth: colours.marketCloth,
      cream: colours.marketCream,
      slate: colours.slate,
      chalk: colours.sealPaper,
      roof: colours.libraryRoof,
      book: colours.bookCloth,
      brass: colours.brass,
      wood: colours.scaffold,
      woodDark: colours.towerDoor,
    });
  });
  it("S109-AC16: no stylesheet leaves a panel in the browser's own white, or holds a colour of its own", () => {
    const others = sheets(SRC).filter((p) => !p.endsWith("look.css"));
    expect(others.length).toBeGreaterThan(5);
    for (const p of others) expect(readFileSync(p, "utf8").replace(/\/\*[\s\S]*?\*\//g, ""), p).not.toMatch(/\b(Canvas|CanvasText|LinkText)\b|#[0-9a-fA-F]{3,8}\b|\b(rgb|hsl)a?\(/);
  });
  it("S109-AC16: both pages load the colours", () => {
    for (const main of ["main.tsx", "login/main.tsx"]) expect(readFileSync(join(SRC, main), "utf8"), main).toContain("engine/look/look.css");
  });
});
