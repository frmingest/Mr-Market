// S314-T1, step 2 of 2: cut each figure's triangles and pack the four into one small .glb with colours in the
// vertices (no texture, skin or clip; plain float positions and normals). Run by hand (see README.md), never in a build.
//   node pack.mjs <parts folder from skin.py> <out.glb> [triangles per figure, default 1200]
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { MeshoptSimplifier as simplifier } from "meshoptimizer";

const [parts, out, wanted = "1200"] = process.argv.slice(2);
if (!parts || !out) throw new Error("usage: node pack.mjs <parts folder> <out.glb> [triangles per figure]");
const target = Number(wanted);
/** Each person's standing height in metres; the hat makes the Oracle the tallest. */
const HEIGHTS = { guard: 2.0, scout: 1.8, oracle: 2.15, partner: 1.95 };

await simplifier.ready;
simplifier.useExperimentalFeatures = true;

const chunks = [];
let length = 0;
const bufferViews = [];
const accessors = [];
const meshes = [];
const nodes = [];

function pad() {
  while (length % 4) {
    chunks.push(Buffer.from([0]));
    length += 1;
  }
}

/** Adds one array as its own buffer view and accessor; returns the accessor's index. */
function add(array, bufferTarget, accessor) {
  pad();
  const bytes = Buffer.from(array.buffer, array.byteOffset, array.byteLength);
  bufferViews.push({ buffer: 0, byteOffset: length, byteLength: bytes.length, target: bufferTarget });
  chunks.push(bytes);
  length += bytes.length;
  accessors.push({ bufferView: bufferViews.length - 1, ...accessor });
  return accessors.length - 1;
}

/** Joins corners that share a place and nearly a colour, so the simplifier sees one surface. */
function weld({ p, c, i }) {
  const seen = new Map();
  const positions = [];
  const colours = [];
  const indices = new Uint32Array(i.length);
  i.forEach((v, k) => {
    const key = `${[0, 1, 2].map((a) => Math.round(p[v * 3 + a] * 2000))}|${[0, 1, 2].map((a) => c[v * 3 + a] >> 2)}`;
    let n = seen.get(key);
    if (n === undefined) {
      n = positions.length / 3;
      seen.set(key, n);
      positions.push(p[v * 3], p[v * 3 + 1], p[v * 3 + 2]);
      colours.push(c[v * 3] / 255, c[v * 3 + 1] / 255, c[v * 3 + 2] / 255);
    }
    indices[k] = n;
  });
  return { positions: new Float32Array(positions), colours: new Float32Array(colours), indices };
}

/** A .glb's vertex colours are linear; the texture's are sRGB. */
const linear = (x) => (x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4);

/** Smooth normals, shared by every corner at one place. */
function normals(positions, indices) {
  const at = (v) => positions.slice(v * 3, v * 3 + 3);
  const key = (v) => at(v).map((x) => Math.round(x * 1000)).join();
  const sums = new Map();
  for (let t = 0; t < indices.length; t += 3) {
    const corners = [indices[t], indices[t + 1], indices[t + 2]];
    const [a, b, d] = corners.map(at);
    const u = b.map((x, q) => x - a[q]);
    const w = d.map((x, q) => x - a[q]);
    const face = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
    for (const v of corners) {
      const sum = sums.get(key(v)) ?? [0, 0, 0];
      sums.set(key(v), sum.map((x, q) => x + face[q]));
    }
  }
  const made = [];
  for (let v = 0; v < positions.length / 3; v += 1) {
    const sum = sums.get(key(v)) ?? [0, 1, 0];
    const size = Math.hypot(...sum) || 1;
    made.push(...sum.map((x) => x / size));
  }
  return made;
}

for (const [name, height] of Object.entries(HEIGHTS)) {
  const welded = weld(JSON.parse(readFileSync(join(parts, `${name}.json`), "utf8")));
  const locked = new Uint8Array(welded.positions.length / 3);
  const [cut, error] = simplifier.simplifyWithAttributes(welded.indices, welded.positions, 3, welded.colours, 3, [0.6, 0.6, 0.6], locked, target * 3, 0.05, []);
  let top = 0;
  for (let k = 1; k < welded.positions.length; k += 3) top = Math.max(top, welded.positions[k]);
  const scale = height / top;

  const used = new Map();
  const positions = [];
  const colours = [];
  const indices = [];
  for (const v of cut) {
    let n = used.get(v);
    if (n === undefined) {
      n = used.size;
      used.set(v, n);
      positions.push(...[0, 1, 2].map((a) => welded.positions[v * 3 + a] * scale));
      colours.push(...[0, 1, 2].map((a) => Math.round(linear(welded.colours[v * 3 + a]) * 255)), 255);
    }
    indices.push(n);
  }
  const bound = (pick) => [0, 1, 2].map((a) => Math.fround(pick(...positions.filter((_, q) => q % 3 === a))));
  const position = add(new Float32Array(positions), 34962, { componentType: 5126, count: used.size, type: "VEC3", min: bound(Math.min), max: bound(Math.max) });
  const normal = add(new Float32Array(normals(positions, indices)), 34962, { componentType: 5126, count: used.size, type: "VEC3" });
  const colour = add(new Uint8Array(colours), 34962, { componentType: 5121, normalized: true, count: used.size, type: "VEC4" });
  const corner = add(new Uint16Array(indices), 34963, { componentType: 5123, count: indices.length, type: "SCALAR" });
  meshes.push({ name, primitives: [{ attributes: { POSITION: position, NORMAL: normal, COLOR_0: colour }, indices: corner, material: 0 }] });
  nodes.push({ name, mesh: meshes.length - 1 });
  console.log(`${name}: ${welded.indices.length / 3} -> ${indices.length / 3} triangles, ${used.size} corners, error ${error.toFixed(4)}`);
}
pad();

const json = Buffer.from(
  JSON.stringify({
    asset: { version: "2.0" },
    materials: [{ name: "people", pbrMetallicRoughness: { metallicFactor: 0, roughnessFactor: 0.9 } }],
    scene: 0,
    scenes: [{ nodes: nodes.map((_, i) => i) }],
    nodes,
    meshes,
    accessors,
    bufferViews,
    buffers: [{ byteLength: length }],
  }),
);
const padded = Buffer.concat([json, Buffer.alloc((4 - (json.length % 4)) % 4, 32)]);
const word = (...values) => {
  const b = Buffer.alloc(4 * values.length);
  values.forEach((v, i) => b.writeUInt32LE(v, i * 4));
  return b;
};
const header = Buffer.concat([Buffer.from("glTF"), word(2, 12 + 8 + padded.length + 8 + length)]);
writeFileSync(out, Buffer.concat([header, word(padded.length, 0x4e4f534a), padded, word(length, 0x004e4942), ...chunks]));
console.log(`${out}: written`);
