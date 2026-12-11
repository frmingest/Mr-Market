// The hero (S303-AC1, AC2; plan decisions 6 and 7): KayKit's hooded rogue, weapons hidden, fitted to the capsule's
// 1.6 m. Each visible part gets an outline twin: the same skinned geometry and skeleton, drawn back-face in the outline
// token, pushed out along the normal in the vertex shader. One mixer; the clip comes from the pure `heroClip`.
import { useFrame, useLoader } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import { AnimationMixer, BackSide, Box3, MeshBasicMaterial, SkinnedMesh, type AnimationAction, type Object3D } from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { HERO_HEIGHT, HERO_HIDE, MODEL_FILES } from "../engine/assets/modelFiles";
import { withEmbeddedTextures } from "../engine/assets/embeddedTextures";
import { fitToHeight } from "../engine/assets/modelFit";
import { colours } from "../engine/look/gameTokens";
import { heroClip, type HeroClipName } from "./heroClip";
import { reducedMotion, shared } from "./hookBridge";

/** Outline thickness in metres once fitted (the capsule's outline is about 2.4 cm). */
const OUTLINE_M = 0.02;
const LOOP = "hero-idle";
const FADE_S = 0.15;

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

function prepare(root: Object3D, castShadow: boolean) {
  for (const name of HERO_HIDE) {
    const n = root.getObjectByName(name);
    if (n) n.visible = false;
  }
  const box = new Box3().setFromObject(root, true);
  const fit = fitToHeight(box.min, box.max, HERO_HEIGHT);
  const parts: SkinnedMesh[] = [];
  root.traverse((o) => {
    const m = o as SkinnedMesh;
    if (m.isSkinnedMesh && m.visible && !m.userData.outline) parts.push(m);
  });
  const material = outlineMaterial(OUTLINE_M / fit.scale);
  for (const m of parts) {
    m.castShadow = castShadow;
    m.frustumCulled = false; // skinned bounds are the bind pose; a running pose can leave them
    const twin = new SkinnedMesh(m.geometry, material);
    twin.userData.outline = true;
    twin.frustumCulled = false;
    twin.position.copy(m.position);
    twin.quaternion.copy(m.quaternion);
    twin.scale.copy(m.scale);
    twin.bind(m.skeleton, m.bindMatrix);
    m.parent?.add(twin);
  }
  return fit;
}

export function Hero({ castShadow, speed }: { castShadow: boolean; speed: { value: number } }) {
  const gltf = useLoader(GLTFLoader, MODEL_FILES.hero.url, withEmbeddedTextures);
  // The loader caches one scene per file; the yard draws one hero, so it is used as it is, prepared once.
  const fit = useMemo(() => prepare(gltf.scene, castShadow), [gltf, castShadow]);
  const mixer = useMemo(() => new AnimationMixer(gltf.scene), [gltf]);
  const actions = useMemo(() => {
    const by = new Map<HeroClipName, AnimationAction>();
    for (const name of ["Idle", "Walking_A", "Running_A"] as const) {
      const clip = gltf.animations.find((a) => a.name === name);
      if (clip) by.set(name, mixer.clipAction(clip));
    }
    return by;
  }, [gltf, mixer]);
  const current = useRef<HeroClipName | null>(null);

  useEffect(
    () => () => {
      mixer.stopAllAction();
      shared.loops.stop(LOOP);
    },
    [mixer],
  );

  useFrame((_, delta) => {
    const want = heroClip(speed.value, reducedMotion());
    if (want.clip !== current.current) {
      const next = actions.get(want.clip);
      const prev = current.current ? actions.get(current.current) : undefined;
      if (next && (!want.play || !prev)) {
        // A still pose, or the first clip: a cut, no blend left hanging on a frozen mixer.
        mixer.stopAllAction();
        next.reset().play();
      } else if (next && prev) {
        next.reset().play();
        prev.crossFadeTo(next, FADE_S, false);
      }
      current.current = want.clip;
    }
    if (want.loop) shared.loops.start(LOOP);
    else shared.loops.stop(LOOP);
    mixer.update(want.play ? delta : 0);
  });

  return <primitive object={gltf.scene} scale={fit.scale} position={fit.offset} />;
}
