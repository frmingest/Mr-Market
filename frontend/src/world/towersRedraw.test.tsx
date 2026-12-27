// S317-AC7 and AC1: the towers as they are drawn, mounted for real with no graphics card: a second answer changes a wall
// word and the shaft's and the crown's pattern follow at once.
import { act, createRoot, extend, type ReconcilerRoot } from "@react-three/fiber";
import { InstancedMesh, type Material, MeshStandardMaterial, type Object3D } from "three";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { masonryOf } from "./masonry";
import { MASONRY_KEY } from "./masonryMaterial";
import { towerLayout } from "./towerLayout";
import { Towers } from "./Towers";

type Words = ReadonlyArray<readonly [size: string | null, wall: string | null]>;
const town = (words: Words) => towerLayout(words.map(([size, wall], i) => ({ id: `t${i}`, size: { value: size }, wall: { value: wall } }))).placed;

const canvas = { addEventListener() {}, removeEventListener() {}, style: {}, width: 10, height: 10 } as unknown as HTMLCanvasElement;
const card = { domElement: canvas, shadowMap: {}, xr: { addEventListener() {}, removeEventListener() {} }, render() {}, setPixelRatio() {}, setSize() {}, dispose() {}, forceContextLoss() {}, renderLists: { dispose() {} } };

extend({ InstancedMesh, MeshStandardMaterial });

describe("S317 towers redrawn", () => {
  let root: ReconcilerRoot<HTMLCanvasElement>;
  let scene: Object3D;
  beforeEach(() => {
    (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
    root = createRoot(canvas);
    root.configure({ gl: card as never, frameloop: "never", size: { width: 10, height: 10, top: 0, left: 0 }, dpr: 1 });
  });
  afterEach(async () => {
    await act(async () => root.unmount());
  });
  const draw = async (words: Words) => {
    await act(async () => {
      scene = root.render(<Towers placed={town(words)} shadows={false} />).getState().scene;
    });
  };
  /** Each walled batch: its towers' numbers as the shader gets them. */
  const walls = () => {
    const out: Array<{ mesh: InstancedMesh; numbers: number[] }> = [];
    scene.traverse((o) => {
      const mesh = o as InstancedMesh;
      if (!mesh.isInstancedMesh || !mesh.geometry.hasAttribute("masonry")) return;
      expect((mesh.material as Material).customProgramCacheKey()).toBe(MASONRY_KEY);
      out.push({ mesh, numbers: [...mesh.geometry.getAttribute("masonry").array] });
    });
    return out;
  };
  const row = (wall: string | null) => masonryOf(town([["medium", wall]])[0]!).row;

  it("S317-AC1: shafts and crowns carry the word's pattern; only shafts carry windows, and an unread tower none", async () => {
    await draw([["medium", "brick"], ["great", "granite"], ["great", null]]);
    const [shafts, ...crowns] = walls();
    expect(shafts!.numbers).toEqual([row("brick"), 2, row("granite"), 4, row(null), 0]);
    expect(crowns.map((c) => c.numbers)).toEqual([[row("brick"), 0, row("granite"), 0], [row(null), 0]]);
  });

  it("S317-AC7: a changed word changes the pattern at once, on the same batch", async () => {
    await draw([["medium", "brick"]]);
    const before = walls();
    await draw([["medium", "granite"]]);
    const after = walls();
    expect(before.map((b) => b.numbers)).toEqual([[row("brick"), 2], [row("brick"), 0]]);
    expect(after.map((b) => b.numbers)).toEqual([[row("granite"), 2], [row("granite"), 0]]);
    expect(after.map((b) => b.mesh.uuid), "no batch was made anew").toEqual(before.map((b) => b.mesh.uuid));
    expect((after[0]!.mesh.geometry.getAttribute("masonry") as { version?: number }).version, "sent to the card again").toBeGreaterThan(1);
    await draw([["medium", null]]);
    expect(walls()[0]!.numbers).toEqual([row(null), 0]);
  });
});
