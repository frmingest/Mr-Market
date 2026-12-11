// Retint the hero's green cloth to slate blue (S303-T1; 3D standard rules 14 and 20: no green that could read as a status).
// Usage (needs @gltf-transform/core and pngjs, like glb-colour-audit.mjs; not run in CI):
//   node retint-hero.mjs public/models/Rogue_Hooded.glb
// Every texture pixel whose hue is 70 to 170 degrees, with saturation 0.2 or more and value 0.15 or more, gets hue 210;
// saturation and value are kept, so shading and the painted folds stay. Geometry, skin and clips are untouched.
// Run once; a second run changes nothing, because no pixel is left in the green range.
import { NodeIO } from "@gltf-transform/core";
import { PNG } from "pngjs";

const HUE_FROM = 70;
const HUE_TO = 170;
const NEW_HUE = 210;

function hsv(r, g, b) {
  const mx = Math.max(r, g, b);
  const mn = Math.min(r, g, b);
  const d = mx - mn;
  let h = 0;
  if (d) h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [(h * 60 + 360) % 360, mx ? d / mx : 0, mx];
}

function rgb(h, s, v) {
  const c = v * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = v - c;
  const [r, g, b] = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
  return [r + m, g + m, b + m].map((n) => Math.round(n * 255));
}

const file = process.argv[2];
if (!file) throw new Error("usage: node retint-hero.mjs <file.glb>");
const io = new NodeIO();
const doc = await io.read(file);
let changed = 0;
for (const tex of doc.getRoot().listTextures()) {
  const png = PNG.sync.read(Buffer.from(tex.getImage()));
  for (let i = 0; i < png.data.length; i += 4) {
    const [h, s, v] = hsv(png.data[i] / 255, png.data[i + 1] / 255, png.data[i + 2] / 255);
    if (h < HUE_FROM || h > HUE_TO || s < 0.2 || v < 0.15) continue;
    const [r, g, b] = rgb(NEW_HUE, s, v);
    png.data[i] = r;
    png.data[i + 1] = g;
    png.data[i + 2] = b;
    changed += 1;
  }
  tex.setImage(new Uint8Array(PNG.sync.write(png)));
}
await io.write(file, doc);
console.log(`${file}: ${changed} pixels retinted`);
