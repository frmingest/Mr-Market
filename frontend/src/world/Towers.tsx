// The towers, drawn from the pure layout (S302-AC1 to AC4; S307-AC1 to AC5, plan decision 4). A known tower is a keep
// (towerShape.ts); a fog tower stays the plain see-through haze. Every part is instanced across all towers, so 32
// towers cost one draw per part kind, not one per tower: shafts, base (plinth and door), one per crown kind in use
// (flat included), and the haze: at most seven. The haze thins toward its top (S308-AC2); a broken crown is built
// leaning (S308-AC3), in the same batch. Wall colour rides on each instance (setColorAt). Matrices are set once per layout, never per frame.
import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { BoxGeometry, BufferAttribute, type BufferGeometry, Color, Matrix4, type InstancedMesh } from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { colours, type ColourToken } from "../engine/look/gameTokens";
import type { PlacedTower } from "./towerLayout";
import { BAND, CROWN_KINDS, type CrownKind, crownLean, DOOR, hazeAlpha, keepBatches, keepParts, MERLON, merlons, PLINTH, SHAFT_SIDE } from "./towerShape";

/** A box of the given size whose bottom centre is at (x, y, z), painted one colour through a vertex colour. */
function part(w: number, h: number, d: number, x: number, y: number, z: number, colour: ColourToken | null): BufferGeometry {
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
  return part(1, 1, 1, 0, 0, 0, null);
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
  const g = mergeGeometries(pieces)!;
  // A broken crown leans, west high, and is shifted so its top and centre stay put (S308-AC3); the others are level.
  const lean = crownLean(kind);
  if (lean.angle !== 0) g.rotateZ(-lean.angle).translate(lean.dx, lean.dy, 0);
  return g;
}

/**
 * The haze: a unit box standing on y = 0, scaled per fog tower, that thins toward its top (S308-AC2). Its colour is
 * four wide, so three reads the alpha per vertex; white, so the fog colour rides on each instance.
 */
export function hazeGeometry(): BufferGeometry {
  const g = new BoxGeometry(1, 1, 1).toNonIndexed();
  g.translate(0, 0.5, 0);
  const pos = g.getAttribute("position");
  const rgba = new Float32Array(pos.count * 4);
  for (let i = 0; i < pos.count; i += 1) rgba.set([1, 1, 1, hazeAlpha(pos.getY(i))], i * 4);
  g.setAttribute("color", new BufferAttribute(rgba, 4));
  return g;
}

interface Item {
  readonly matrix: Matrix4;
  readonly colour: ColourToken | null;
}

function Batch({ geometry, items, shadows, fog = false }: { geometry: BufferGeometry; items: readonly Item[]; shadows: boolean; fog?: boolean }) {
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
        flatShading
        roughness={0.9}
        transparent={fog}
        depthWrite={!fog}
      />
    </instancedMesh>
  );
}

export function Towers({ placed, shadows }: { placed: readonly PlacedTower[]; shadows: boolean }) {
  const geo = useMemo(
    () => ({
      shaft: shaftGeometry(),
      base: baseGeometry(),
      haze: hazeGeometry(),
      crowns: Object.fromEntries(CROWN_KINDS.map((k) => [k, crownGeometry(k)])) as Record<CrownKind, BufferGeometry>,
    }),
    [],
  );
  useEffect(
    () => () => {
      for (const g of [geo.shaft, geo.base, geo.haze, ...Object.values(geo.crowns)]) g.dispose();
    },
    [geo],
  );
  // Rebuilt on every answer (3D 22): a changed wall word moves a tower to its new crown batch, and every batch's
  // matrices and colours are set again, keyed by kind and count.
  const batches = useMemo(() => {
    const b = keepBatches(placed);
    const shafts: Item[] = [];
    const bases: Item[] = [];
    const crowns: Record<CrownKind, Item[]> = { whole: [], gapped: [], broken: [], flat: [] };
    for (const t of b.shafts) {
      const k = keepParts(t)!;
      const wall = t.look as ColourToken;
      shafts.push({ matrix: new Matrix4().makeScale(SHAFT_SIDE, k.shaft.height, SHAFT_SIDE).setPosition(t.x, k.shaft.bottom, t.z), colour: wall });
      bases.push({ matrix: new Matrix4().makeTranslation(t.x, 0, t.z), colour: null });
      crowns[k.crown].push({ matrix: new Matrix4().makeTranslation(t.x, k.band.bottom, t.z), colour: wall });
    }
    const haze = b.haze.map((t): Item => ({ matrix: new Matrix4().makeScale(t.side, t.height, t.side).setPosition(t.x, 0, t.z), colour: "fog" }));
    return { shafts, bases, haze, crowns };
  }, [placed]);
  return (
    <>
      {/* A new count is a new answer: remount the batch so the instance buffer is sized for it. */}
      {batches.shafts.length > 0 && <Batch key={`shaft-${batches.shafts.length}`} geometry={geo.shaft} items={batches.shafts} shadows={shadows} />}
      {batches.bases.length > 0 && <Batch key={`base-${batches.bases.length}`} geometry={geo.base} items={batches.bases} shadows={shadows} />}
      {CROWN_KINDS.map((k) =>
        batches.crowns[k].length > 0 ? (
          <Batch key={`crown-${k}-${batches.crowns[k].length}`} geometry={geo.crowns[k]} items={batches.crowns[k]} shadows={shadows} />
        ) : null,
      )}
      {batches.haze.length > 0 && <Batch key={`haze-${batches.haze.length}`} geometry={geo.haze} items={batches.haze} shadows={shadows} fog />}
    </>
  );
}
