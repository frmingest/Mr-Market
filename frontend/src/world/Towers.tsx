// The towers, drawn from the pure layout (S302-AC11, AC2; S307-AC1, AC2; S313-AC1 to AC7). Every company is a keep
// (towerShape.ts); an unread wall adds a scaffold and foot mist, an unknown size a cloud. Every part is instanced across
// all towers, so 32 towers cost one draw per part kind, not one per tower: shafts, base (plinth and door), one per crown
// kind in use, scaffolds and the two mists: at most nine. A broken crown is built leaning (S308-AC3), in the same batch.
// Wall colour rides on each instance (setColorAt), and so do its pattern and its windows (S317, masonryMaterial.ts). Matrices are set once per layout, never per frame.
import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { BoxGeometry, BufferAttribute, type BufferGeometry, Color, Matrix4, type InstancedMesh, SphereGeometry } from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { colours, type ColourToken } from "../engine/look/gameTokens";
import { masonryOf } from "./masonry";
import { keepOwnAxes, layMasonry, MASONRY_KEY, setMasonry, withMasonry } from "./masonryMaterial";
import type { PlacedTower } from "./towerLayout";
import { BAND, CROWN_KINDS, CLOUD, crownBatch, type CrownBatch, type CrownKind, crownLean, DOOR, FOOT_MIST, keepBatches, keepParts, MERLON, merlons, MIST_ALPHA, PLINTH, type Puff, PUFF_FLAT, PUFF_SIDES, SCAFFOLD, SHAFT_SIDE } from "./towerShape";

/** A box of the given size whose bottom centre is at (x, y, z), painted one colour through a vertex colour. */
export function part(w: number, h: number, d: number, x: number, y: number, z: number, colour: ColourToken | null): BufferGeometry {
  const g = new BoxGeometry(w, h, d).toNonIndexed();
  g.translate(x, y + h / 2, z);
  const c = new Color(colour === null ? 0xffffff : colours[colour]);
  const n = g.getAttribute("position").count;
  const rgb = new Float32Array(n * 3);
  for (let i = 0; i < n; i += 1) rgb.set([c.r, c.g, c.b], i * 3);
  g.setAttribute("color", new BufferAttribute(rgb, 3));
  return g;
}

/** Shaft: a unit box standing on y = 0, scaled per tower. */
function shaftGeometry(): BufferGeometry {
  return keepOwnAxes(part(1, 1, 1, 0, 0, 0, null));
}

/** Plinth and door: the same for every keep, so one merged piece. The door is a slab on the south (+z) face. */
function baseGeometry(): BufferGeometry {
  return mergeGeometries([
    part(PLINTH.side, PLINTH.height, PLINTH.side, 0, 0, 0, "towerPlinth"),
    part(DOOR.width, DOOR.height, DOOR.depth, 0, PLINTH.height, SHAFT_SIDE / 2 + DOOR.depth / 2, "towerDoor"),
  ])!;
}

/** The band and its battlements, with the band's bottom at y = 0. White, so each tower's wall colour shows through. */
export function crownGeometry(kind: CrownKind): BufferGeometry {
  const pieces = [part(BAND.side, BAND.height, BAND.side, 0, 0, 0, null)];
  for (const [x, z] of merlons(kind)) pieces.push(part(MERLON.side, MERLON.height, MERLON.side, x, BAND.height, z, null));
  const g = keepOwnAxes(mergeGeometries(pieces)!);
  // A broken crown leans, west high, and is shifted so its top and centre stay put (S308-AC3); the others are level.
  const lean = crownLean(kind);
  if (lean.angle !== 0) g.rotateZ(-lean.angle).translate(lean.dx, lean.dy, 0);
  return g;
}

/** The scaffold round an unread wall, one metre tall and scaled per tower: poles with uneven tops, two rings of rails, a
 * slanting brace on each side, and loose planks over the unfinished top. */
export function scaffoldGeometry(): BufferGeometry {
  const { half, pole, rails, over, planks } = SCAFFOLD;
  const corners = [[-half, -half], [half, -half], [half, half], [-half, half]] as const;
  const pieces = corners.map(([x, z], i) => part(pole, 1 + over[i]! / 3, pole, x, 0, z, null));
  for (const y of rails) {
    for (const s of [-half, half]) {
      pieces.push(part(half * 2, 0.022, pole, 0, y, s, null), part(pole, 0.022, half * 2, s, y, 0, null));
    }
  }
  // Each brace runs corner to corner between the rails, on alternate slants.
  const rise = rails[1] - rails[0];
  const length = Math.hypot(half * 2, rise);
  for (const [i, s] of [-half, half].entries()) {
    const slant = (i === 0 ? 1 : -1) * Math.atan2(rise, half * 2);
    pieces.push(part(length, 0.03, pole / 2, 0, -0.015, 0, null).rotateZ(slant).translate(0, rails[0] + rise / 2, s));
    pieces.push(part(pole / 2, 0.03, length, 0, -0.015, 0, null).rotateX(slant).translate(s, rails[0] + rise / 2, 0));
  }
  for (const x of planks) pieces.push(part(0.26, 0.02, half * 2, x, 1, 0, null));
  return mergeGeometries(pieces)!;
}

/** Puffs of mist in one piece; white, so the fog colour rides on each instance, and four-wide, so three reads the alpha. */
export function mistGeometry(puffs: readonly Puff[], alpha: number): BufferGeometry {
  const pieces = puffs.map((p) => {
    const g = new SphereGeometry(p.r, PUFF_SIDES.round, PUFF_SIDES.up);
    g.scale(1, PUFF_FLAT, 1).translate(p.x, p.y, p.z);
    const n = g.getAttribute("position").count;
    const rgba = new Float32Array(n * 4);
    for (let i = 0; i < n; i += 1) rgba.set([1, 1, 1, alpha], i * 4);
    g.setAttribute("color", new BufferAttribute(rgba, 4));
    return g;
  });
  return mergeGeometries(pieces)!;
}

interface Item {
  readonly matrix: Matrix4;
  readonly colour: ColourToken | null;
}
/** A piece of wall: its pattern's row in the table, and its windows. */
interface WallItem extends Item {
  readonly row: number;
  readonly windows: number;
}

const WALL_MATERIAL = { onBeforeCompile: layMasonry, customProgramCacheKey: () => MASONRY_KEY };

function Batch({ geometry, items, shadows, fog = false, walls = false }: { geometry: BufferGeometry; items: readonly Item[]; shadows: boolean; fog?: boolean; walls?: boolean }) {
  const mesh = useRef<InstancedMesh>(null);
  useLayoutEffect(() => {
    const m = mesh.current;
    if (!m) return;
    const c = new Color();
    items.forEach((it, i) => {
      m.setMatrixAt(i, it.matrix);
      m.setColorAt(i, it.colour === null ? c.set(0xffffff) : c.set(colours[it.colour]));
    });
    m.count = items.length;
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
    m.computeBoundingSphere();
  }, [items]);
  return (
    <instancedMesh ref={mesh} args={[geometry, undefined, items.length]} castShadow={shadows && !fog} receiveShadow={shadows && !fog}>
      <meshStandardMaterial
        vertexColors
        flatShading={!fog}
        roughness={0.9}
        transparent={fog}
        depthWrite={!fog}
        {...(walls ? WALL_MATERIAL : {})}
      />
    </instancedMesh>
  );
}

/** Shafts and crowns: the same batch, with each wall's pattern laid on by the shader. One key is one count, so the copy fits. */
function WallBatch({ piece, items, shadows }: { piece: BufferGeometry; items: readonly WallItem[]; shadows: boolean }) {
  const count = items.length;
  const geometry = useMemo(() => withMasonry(piece, count), [piece, count]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  useLayoutEffect(() => {
    items.forEach((it, i) => setMasonry(geometry, i, it.row, it.windows));
    geometry.getAttribute("masonry").needsUpdate = true;
  }, [geometry, items]);
  return <Batch geometry={geometry} items={items} shadows={shadows} walls />;
}

export function Towers({ placed, shadows }: { placed: readonly PlacedTower[]; shadows: boolean }) {
  const geo = useMemo(
    () => ({
      shaft: shaftGeometry(),
      base: baseGeometry(),
      scaffold: scaffoldGeometry(),
      footMist: mistGeometry(FOOT_MIST, MIST_ALPHA.foot),
      cloud: mistGeometry(CLOUD, MIST_ALPHA.cloud),
      crowns: Object.fromEntries(CROWN_KINDS.map((k) => [k, crownGeometry(k)])) as Record<CrownBatch, BufferGeometry>,
    }),
    [],
  );
  useEffect(
    () => () => {
      for (const g of [geo.shaft, geo.base, geo.scaffold, geo.footMist, geo.cloud, ...Object.values(geo.crowns)]) g.dispose();
    },
    [geo],
  );
  // Rebuilt on every answer (3D 22): a changed wall word moves a tower to its new crown batch, and every batch's
  // matrices and colours are set again, keyed by kind and count.
  const batches = useMemo(() => {
    const b = keepBatches(placed);
    const shafts: WallItem[] = [];
    const bases: Item[] = [];
    const crowns: Record<CrownBatch, WallItem[]> = { whole: [], gapped: [], broken: [], flat: [] };
    for (const t of b.shafts) {
      const k = keepParts(t);
      const wall = t.look as ColourToken;
      const { row, windows } = masonryOf(t);
      shafts.push({ matrix: new Matrix4().makeScale(SHAFT_SIDE, k.shaft.height, SHAFT_SIDE).setPosition(t.x, k.shaft.bottom, t.z), colour: wall, row, windows });
      bases.push({ matrix: new Matrix4().makeTranslation(t.x, 0, t.z), colour: null });
      crowns[crownBatch(t.look)].push({ matrix: new Matrix4().makeTranslation(t.x, k.band.bottom, t.z), colour: wall, row, windows: 0 });
    }
    const scaffolds = b.unread.map((t): Item => ({ matrix: new Matrix4().makeScale(1, t.height, 1).setPosition(t.x, 0, t.z), colour: "scaffold" }));
    const footMist = b.unread.map((t): Item => ({ matrix: new Matrix4().makeTranslation(t.x, 0, t.z), colour: "fog" }));
    const cloud = b.unsized.map((t): Item => ({ matrix: new Matrix4().makeTranslation(t.x, t.height, t.z), colour: "fog" }));
    return { shafts, bases, scaffolds, footMist, cloud, crowns };
  }, [placed]);
  return (
    <>
      {/* A new count is a new answer: remount the batch so the instance buffer is sized for it. */}
      {batches.shafts.length > 0 && <WallBatch key={`shaft-${batches.shafts.length}`} piece={geo.shaft} items={batches.shafts} shadows={shadows} />}
      {batches.bases.length > 0 && <Batch key={`base-${batches.bases.length}`} geometry={geo.base} items={batches.bases} shadows={shadows} />}
      {CROWN_KINDS.map((k) =>
        batches.crowns[k].length > 0 ? (
          <WallBatch key={`crown-${k}-${batches.crowns[k].length}`} piece={geo.crowns[k]} items={batches.crowns[k]} shadows={shadows} />
        ) : null,
      )}
      {batches.scaffolds.length > 0 && <Batch key={`scaffold-${batches.scaffolds.length}`} geometry={geo.scaffold} items={batches.scaffolds} shadows={shadows} />}
      {batches.footMist.length > 0 && <Batch key={`foot-${batches.footMist.length}`} geometry={geo.footMist} items={batches.footMist} shadows={shadows} fog />}
      {batches.cloud.length > 0 && <Batch key={`cloud-${batches.cloud.length}`} geometry={geo.cloud} items={batches.cloud} shadows={shadows} fog />}
    </>
  );
}
