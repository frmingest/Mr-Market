// Getting the hero model ready to draw (S303-AC1; plan decisions 6 and 7). three.js objects, no React, so it is tested
// on its own: weapons hidden, fitted to the capsule's 1.6 m, one outline twin per visible part, shadow by tier.
// The loader caches one scene per file, so preparing is done once per scene and a second call returns the first fit.
import { BackSide, Box3, MeshBasicMaterial, SkinnedMesh, type Object3D } from "three";
import { HERO_HEIGHT, HERO_HIDE } from "../engine/assets/modelFiles";
import { fitToHeight, type Fit } from "../engine/assets/modelFit";
import { colours } from "../engine/look/gameTokens";

/** Outline thickness in metres once fitted (the capsule's outline is about 2.4 cm). */
export const OUTLINE_M = 0.02;
const PREPARED = "heroFit";

function outlineMaterial(push: number): MeshBasicMaterial {
  const m = new MeshBasicMaterial({ color: colours.outline, side: BackSide });
  m.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace(
      "#include <project_vertex>",
      `transformed += normalize(objectNormal) * ${push.toFixed(5)};\n#include <project_vertex>`,
    );
  };
  return m;
}

/** The hero's own visible skinned parts, outline twins left out. */
export function heroParts(root: Object3D): SkinnedMesh[] {
  const parts: SkinnedMesh[] = [];
  root.traverse((o) => {
    const m = o as SkinnedMesh;
    if (m.isSkinnedMesh && !m.userData.outline && isShown(m)) parts.push(m);
  });
  return parts;
}

function isShown(o: Object3D): boolean {
  for (let n: Object3D | null = o; n; n = n.parent) if (!n.visible) return false;
  return true;
}

/** Hide the weapons, measure the unfitted model, add the outline twins. Safe to call again: the first fit stands. */
export function prepareHero(root: Object3D): Fit {
  const done = root.userData[PREPARED] as Fit | undefined;
  if (done) return done;
  for (const name of HERO_HIDE) {
    const n = root.getObjectByName(name);
    if (n) n.visible = false;
  }
  // Measure the model as it came: a fit already written onto the root must not be measured into the next one.
  root.scale.set(1, 1, 1);
  root.position.set(0, 0, 0);
  root.updateMatrixWorld(true);
  // Only the shown parts: Box3.setFromObject would count the hidden weapons too.
  const box = new Box3();
  for (const m of heroParts(root)) box.expandByObject(m, true);
  const fit = fitToHeight(box.min, box.max, HERO_HEIGHT);
  const material = outlineMaterial(OUTLINE_M / fit.scale);
  for (const m of heroParts(root)) {
    m.frustumCulled = false; // skinned bounds are the bind pose; a running pose can leave them
    const twin = new SkinnedMesh(m.geometry, material);
    twin.userData.outline = true;
    twin.frustumCulled = false;
    twin.castShadow = false;
    twin.position.copy(m.position);
    twin.quaternion.copy(m.quaternion);
    twin.scale.copy(m.scale);
    twin.bind(m.skeleton, m.bindMatrix);
    m.parent?.add(twin);
  }
  root.userData[PREPARED] = fit;
  return fit;
}

/** Desktop casts a real shadow; the phone tier keeps its blob. Outline twins never cast. */
export function setHeroShadow(root: Object3D, castShadow: boolean): void {
  for (const m of heroParts(root)) m.castShadow = castShadow;
}
