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
);

function boundary(files, groups, noThree) {
  const patterns = [{ group: groups, message: "Folder boundary: this folder may not import from there." }];
  if (noThree) patterns.push({ group: ["three", "three/*", "@react-three/*"], message: "This folder draws no 3D." });
  else patterns.push({ group: ["@react-three/*"], message: "Only world/ uses the React 3D library." });
  return { files: [files], rules: { "no-restricted-imports": ["error", { patterns }] } };
}
