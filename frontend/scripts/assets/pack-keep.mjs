// S319-T5: makes public/models/keep.glb for the courtyard from Aladdin's keep.glb (KayKit Medieval Hexagon Pack, CC0).
// Run by hand, never in a build; no dependency beyond Node. From frontend/, with $SRC Aladdin's keep.glb:
//   node scripts/assets/pack-keep.mjs "$SRC" public/models/keep.glb
// It cuts every flag (each a separate thin pole and its pennant; S319-AC8), writes the texture's colours into the
// vertices (no picture, no UVs) and keeps two top-level nodes, "keep" and "corner_tower", one mesh each, one material.
// The wall banners stay, and so does the small knob each roof flag stood in (it closes the roof's tip).
import { readFileSync, writeFileSync } from "node:fs";
import { inflateSync } from "node:zlib";

const [source, out] = process.argv.slice(2);
if (!source || !out) throw new Error("usage: node scripts/assets/pack-keep.mjs <Aladdin's keep.glb> <out.glb>");

const file = readFileSync(source);
const jsonLength = file.readUInt32LE(12);
const gltf = JSON.parse(file.toString("utf8", 20, 20 + jsonLength));
const bin = file.subarray(28 + jsonLength);

const PARTS = { SCALAR: 1, VEC2: 2, VEC3: 3 };
function read(index) {
  const a = gltf.accessors[index];
  const view = gltf.bufferViews[a.bufferView];
  const [size, get] = a.componentType === 5126 ? [4, (at) => bin.readFloatLE(at)] : [2, (at) => bin.readUInt16LE(at)];
  const n = PARTS[a.type];
  const stride = view.byteStride ?? n * size;
  const start = (view.byteOffset ?? 0) + (a.byteOffset ?? 0);
  return Array.from({ length: a.count }, (_, i) => Array.from({ length: n }, (_, k) => get(start + i * stride + k * size)));
}

/** The pixels of an 8-bit, non-interlaced RGB or RGBA PNG: all the KayKit palette needs. */
function png(buf) {
  let at = 8;
  let width, height, channels;
  const idat = [];
  while (at < buf.length) {
    const length = buf.readUInt32BE(at);
    const type = buf.toString("ascii", at + 4, at + 8);
    const data = buf.subarray(at + 8, at + 8 + length);
    if (type === "IHDR") {
      width = data.readUInt32BE(0);
      height = data.readUInt32BE(4);
      channels = data[9] === 2 ? 3 : data[9] === 6 ? 4 : 0;
      if (data[8] !== 8 || !channels || data[12]) throw new Error("this PNG kind is not handled");
    }
    if (type === "IDAT") idat.push(data);
    at += 12 + length;
  }
  const raw = inflateSync(Buffer.concat(idat));
  const row = width * channels;
  const pixels = Buffer.alloc(row * height);
  for (let y = 0; y < height; y += 1) {
    const filter = raw[y * (row + 1)];
    for (let x = 0; x < row; x += 1) {
      const left = x >= channels ? pixels[y * row + x - channels] : 0;
      const up = y ? pixels[(y - 1) * row + x] : 0;
      const corner = y && x >= channels ? pixels[(y - 1) * row + x - channels] : 0;
      const p = left + up - corner;
      const [dl, du, dc] = [Math.abs(p - left), Math.abs(p - up), Math.abs(p - corner)];
      const paeth = dl <= du && dl <= dc ? left : du <= dc ? up : corner;
      const add = [0, left, up, (left + up) >> 1, paeth][filter];
      pixels[y * row + x] = (raw[y * (row + 1) + 1 + x] + add) & 255;
    }
  }
  return (u, v) => {
    const x = Math.min(width - 1, Math.floor((((u % 1) + 1) % 1) * width));
    const y = Math.min(height - 1, Math.floor((((v % 1) + 1) % 1) * height));
    return [0, 1, 2].map((k) => pixels[y * row + x * channels + k]);
  };
}

const image = gltf.bufferViews[gltf.images[0].bufferView];
const sample = png(bin.subarray(image.byteOffset ?? 0, (image.byteOffset ?? 0) + image.byteLength));
/** A .glb's vertex colours are linear; the texture's are sRGB. */
const linear = (x) => (x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4);

/** A mesh's connected pieces: triangles that share a corner's place. */
function pieces(positions, triangles) {
  const parent = new Map();
  const key = (v) => positions[v].map((c) => c.toFixed(4)).join();
  const find = (x) => {
    while (parent.has(x) && parent.get(x) !== x) x = parent.get(x);
    return x;
  };
  const join = (a, b) => {
    const [ra, rb] = [find(a), find(b)];
    parent.set(ra, rb);
    parent.set(rb, rb);
  };
  for (const [a, b, c] of triangles) {
    join(key(a), key(b));
    join(key(b), key(c));
  }
  const made = new Map();
  for (const t of triangles) {
    const root = find(key(t[0]));
    if (!made.has(root)) made.set(root, []);
    made.get(root).push(t);
  }
  return [...made.values()];
}

/** A flag is two pieces: a pole (thin, upright, 0.22 to 0.3 tall) and a pennant (36 triangles, thin, 0.11 tall). */
function isFlag(positions, colours, piece) {
  const corners = piece.flat();
  const size = [0, 1, 2].map((k) => Math.max(...corners.map((v) => positions[v][k])) - Math.min(...corners.map((v) => positions[v][k])));
  const [thin, wide] = [Math.min(size[0], size[2]), Math.max(size[0], size[2])];
  const pole = piece.length === 10 && wide < 0.05 && size[1] > 0.22 && size[1] < 0.3;
  const blue = corners.every((v) => colours[v][2] > colours[v][0] + 50);
  const pennant = piece.length === 36 && blue && thin < 0.07 && Math.abs(size[1] - 0.11) < 0.01;
  return pole || pennant;
}

const chunks = [];
let length = 0;
const bufferViews = [];
const accessors = [];
const meshes = [];
const nodes = [];

function add(array, target, accessor) {
  const bytes = Buffer.from(array.buffer, array.byteOffset, array.byteLength);
  const padded = Buffer.concat([bytes, Buffer.alloc((4 - (bytes.length % 4)) % 4)]);
  bufferViews.push({ buffer: 0, byteOffset: length, byteLength: bytes.length, target });
  chunks.push(padded);
  length += padded.length;
  accessors.push({ bufferView: bufferViews.length - 1, ...accessor });
  return accessors.length - 1;
}

for (const top of gltf.scenes[0].nodes) {
  const name = gltf.nodes[top].name;
  const corners = new Map();
  const position = [];
  const normal = [];
  const colour = [];
  const index = [];
  let cut = 0;
  const walk = (k) => {
    const node = gltf.nodes[k];
    if (node.matrix || node.translation || node.rotation || node.scale) throw new Error(`${node.name} has a transform`);
    if (node.mesh !== undefined) {
      for (const prim of gltf.meshes[node.mesh].primitives) {
        const p = read(prim.attributes.POSITION);
        const n = read(prim.attributes.NORMAL);
        const srgb = read(prim.attributes.TEXCOORD_0).map(([u, v]) => sample(u, v));
        const flat = read(prim.indices).map((i) => i[0]);
        const triangles = Array.from({ length: flat.length / 3 }, (_, t) => flat.slice(t * 3, t * 3 + 3));
        for (const piece of pieces(p, triangles)) {
          if (isFlag(p, srgb, piece)) {
            cut += 1;
            continue;
          }
          for (const v of piece.flat()) {
            const rgb = srgb[v].map((c) => Math.round(linear(c / 255) * 255));
            const key = [...p[v], ...n[v], ...rgb].join();
            let made = corners.get(key);
            if (made === undefined) {
              made = corners.size;
              corners.set(key, made);
              position.push(...p[v]);
              normal.push(...n[v]);
              colour.push(...rgb, 255);
            }
            index.push(made);
          }
        }
      }
    }
    for (const child of node.children ?? []) walk(child);
  };
  walk(top);
  const bound = (pick) => [0, 1, 2].map((a) => Math.fround(pick(...position.filter((_, q) => q % 3 === a))));
  const [min, max] = [bound(Math.min), bound(Math.max)];
  const attributes = {
    POSITION: add(new Float32Array(position), 34962, { componentType: 5126, count: corners.size, type: "VEC3", min, max }),
    NORMAL: add(new Float32Array(normal), 34962, { componentType: 5126, count: corners.size, type: "VEC3" }),
    COLOR_0: add(new Uint8Array(colour), 34962, { componentType: 5121, normalized: true, count: corners.size, type: "VEC4" }),
  };
  const indices = add(new Uint16Array(index), 34963, { componentType: 5123, count: index.length, type: "SCALAR" });
  meshes.push({ name, primitives: [{ attributes, indices, material: 0 }] });
  nodes.push({ name, mesh: meshes.length - 1 });
  console.log(`${name}: ${index.length / 3} triangles, ${cut} flag pieces cut, min ${min.map((x) => x.toFixed(3))} max ${max.map((x) => x.toFixed(3))}`);
}

const json = Buffer.from(
  JSON.stringify({
    asset: { version: "2.0" },
    materials: [{ name: "hexagons_medieval", pbrMetallicRoughness: { metallicFactor: 0, roughnessFactor: 0.5 } }],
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
