// The yard's four walls as one geometry, so they cost one draw (S111-AC10). Each box stands where it stood.
import { BoxGeometry, type BufferGeometry } from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { Box } from "../engine/move/mover";

export function wallsGeometry(walls: readonly Box[], height: number): BufferGeometry {
  const pieces = walls.map((b) => new BoxGeometry(b.maxX - b.minX, height, b.maxZ - b.minZ).translate((b.minX + b.maxX) / 2, height / 2, (b.minZ + b.maxZ) / 2));
  const joined = mergeGeometries(pieces);
  for (const p of pieces) p.dispose();
  joined.clearGroups();
  return joined;
}
