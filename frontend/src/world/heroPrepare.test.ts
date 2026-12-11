import { describe, expect, it } from "vitest";
import { Bone, Box3, BoxGeometry, Float32BufferAttribute, Group, MeshBasicMaterial, Skeleton, SkinnedMesh, Uint16BufferAttribute } from "three";
import { HERO_HEIGHT, HERO_HIDE } from "../engine/assets/modelFiles";
import { heroParts, prepareHero, setHeroShadow } from "./heroPrepare";

/** A stand-in rogue: a 3-unit-tall skinned body, off the ground and off-centre, holding every weapon on the hide list. */
function standIn() {
  const root = new Group();
  const bone = new Bone();
  root.add(bone);
  const skinned = (name: string, w: number, h: number, y: number) => {
    const g = new BoxGeometry(w, h, w);
    g.translate(2, y, -1);
    const n = g.attributes.position.count;
    g.setAttribute("skinIndex", new Uint16BufferAttribute(new Array(n * 4).fill(0), 4));
    g.setAttribute("skinWeight", new Float32BufferAttribute(new Array(n).fill([1, 0, 0, 0]).flat(), 4));
    const m = new SkinnedMesh(g, new MeshBasicMaterial());
    m.name = name;
    root.add(m);
    m.bind(new Skeleton([bone]));
    return m;
  };
  skinned("Body", 1, 3, 2); // y from 0.5 to 3.5
  skinned("Hood", 0.8, 0.5, 3.2);
  // Weapons stick out far: if one stayed in the measure, the fit would be wrong.
  for (const name of HERO_HIDE) skinned(name, 0.2, 9, 0);
  return root;
}

describe("prepareHero", () => {
  it("S303-AC1: every weapon on the hide list is hidden", () => {
    const root = standIn();
    prepareHero(root);
    for (const name of HERO_HIDE) expect(root.getObjectByName(name)?.visible, name).toBe(false);
    expect(heroParts(root).map((p) => p.name).sort()).toEqual(["Body", "Hood"]);
  });

  it("S303-AC1: the fitted hero is 1.6 m tall with its feet on the ground at the middle of its spot", () => {
    const root = standIn();
    const fit = prepareHero(root);
    root.scale.setScalar(fit.scale);
    root.position.set(...fit.offset);
    root.updateMatrixWorld(true);
    const box = new Box3();
    for (const p of heroParts(root)) box.expandByObject(p, true);
    expect(box.max.y - box.min.y).toBeCloseTo(HERO_HEIGHT, 5);
    expect(box.min.y).toBeCloseTo(0, 5);
    expect((box.min.x + box.max.x) / 2).toBeCloseTo(0, 5);
    expect((box.min.z + box.max.z) / 2).toBeCloseTo(0, 5);
  });

  it("S303-AC1: each visible part gets exactly one outline twin on the same skeleton, back-face, never casting", () => {
    const root = standIn();
    prepareHero(root);
    const twins: SkinnedMesh[] = [];
    root.traverse((o) => {
      if ((o as SkinnedMesh).isSkinnedMesh && o.userData.outline) twins.push(o as SkinnedMesh);
    });
    const parts = heroParts(root);
    expect(twins).toHaveLength(parts.length);
    for (const p of parts) {
      const twin = twins.find((t) => t.geometry === p.geometry);
      expect(twin?.skeleton).toBe(p.skeleton);
      expect((twin?.material as MeshBasicMaterial).side).toBe(1); // BackSide
      expect(twin?.castShadow).toBe(false);
    }
  });

  it("S303-AC1: preparing again (a re-render, or a scale already applied) keeps the first fit and adds no twins", () => {
    const root = standIn();
    const first = prepareHero(root);
    root.scale.setScalar(first.scale);
    root.position.set(...first.offset);
    const count = () => {
      let n = 0;
      root.traverse((o) => void (o.userData.outline && n++));
      return n;
    };
    const before = count();
    expect(prepareHero(root)).toEqual(first);
    expect(count()).toBe(before);
  });

  it("S303-AC1: the desktop tier casts a real shadow, the phone tier does not; the shadow can flip without a re-fit", () => {
    const root = standIn();
    const fit = prepareHero(root);
    setHeroShadow(root, true);
    expect(heroParts(root).every((p) => p.castShadow)).toBe(true);
    setHeroShadow(root, false);
    expect(heroParts(root).some((p) => p.castShadow)).toBe(false);
    expect(prepareHero(root)).toBe(fit);
  });
});
