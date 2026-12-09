import js from "@eslint/js";
import globals from "globals";
import tseslint from "typescript-eslint";

export default tseslint.config(
  { ignores: ["dist", "playwright-report", "test-results", "blob-report", "all-blob-reports", "postcards", "playtest-out"] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  { languageOptions: { globals: { ...globals.browser, ...globals.node } } },
  // Folder boundaries (S301 plan): engine and places are pure; only world/ draws 3D; hud and plain import no three.
  boundary("src/engine/**", ["**/places/*", "**/world/*", "**/hud/*", "**/plain/*", "**/app/*"], false),
  boundary("src/places/**", ["**/world/*", "**/hud/*", "**/plain/*", "**/app/*"], true),
  boundary("src/data/**", ["**/engine/*", "**/places/*", "**/world/*", "**/hud/*", "**/plain/*", "**/app/*"], true),
  boundary("src/hud/**", ["**/world/*"], true),
  boundary("src/plain/**", ["**/world/*"], true),
  worldJudging("src/world/**", []),
  worldJudging("src/plain/**", [
    { group: ["**/world/*"], message: "Folder boundary: this folder may not import from there." },
    { group: ["three", "three/*", "@react-three/*"], message: "This folder draws no 3D." },
  ]),
);

// S401-AC4: the server judges. world/ and plain/ (minus the practice yard, S501-AC8) hold no rule edges:
// no comparison on, and no number made from, amount, low, middle or high; no import of the rules files.
// A later config replaces the boundary imports rule, so plain/ repeats its boundary patterns here.
function worldJudging(files, boundaryPatterns) {
  const names = "/^(amount|low|middle|high)$/";
  const named = `Identifier[name=${names}]`;
  const msg = "The server judges. No comparing or converting amount, low, middle or high here (S401-AC4).";
  return {
    files: [files],
    ignores: ["**/practice-yard/**"],
    rules: {
      "no-restricted-syntax": [
        "error",
        { selector: `BinaryExpression[operator=/^(<|<=|>|>=)$/]:has(${named})`, message: msg },
        { selector: `CallExpression[callee.name=/^(Number|parseFloat)$/]:has(${named})`, message: msg },
      ],
      "no-restricted-imports": ["error", {
        patterns: [
          ...boundaryPatterns,
          { regex: "(^|/)contract/rules[^/]*$|world_rules", message: "Rules stay on the server (S401-AC4)." },
        ],
      }],
    },
  };
}

function boundary(files, groups, noThree) {
  const patterns = [{ group: groups, message: "Folder boundary: this folder may not import from there." }];
  if (noThree) patterns.push({ group: ["three", "three/*", "@react-three/*"], message: "This folder draws no 3D." });
  else patterns.push({ group: ["@react-three/*"], message: "Only world/ uses the React 3D library." });
  return { files: [files], rules: { "no-restricted-imports": ["error", { patterns }] } };
}
