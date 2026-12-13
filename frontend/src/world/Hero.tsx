// The hero (S303-AC1, AC2; plan decisions 6 and 7): KayKit's hooded rogue, weapons hidden, fitted to the capsule's
// 1.6 m. Each visible part gets an outline twin: the same skinned geometry and skeleton, drawn back-face in the outline
// token, pushed out along the normal in the vertex shader. One mixer; the clip comes from the pure `heroClip`.
import { useFrame, useLoader } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import { AnimationMixer, type AnimationAction } from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MODEL_FILES } from "../engine/assets/modelFiles";
import { withEmbeddedTextures } from "../engine/assets/embeddedTextures";
import { heroClip, heroPace, type HeroClipName } from "./heroClip";
import { prepareHero, setHeroShadow } from "./heroPrepare";
import { reducedMotion, shared } from "./hookBridge";

const LOOP = "hero-idle";
const FADE_S = 0.15;

export function Hero({ castShadow, speed }: { castShadow: boolean; speed: { value: number } }) {
  const gltf = useLoader(GLTFLoader, MODEL_FILES.hero.url, withEmbeddedTextures);
  // The loader caches one scene per file; the yard draws one hero, so it is used as it is, prepared once (heroPrepare).
  const fit = useMemo(() => prepareHero(gltf.scene), [gltf]);
  useEffect(() => setHeroShadow(gltf.scene, castShadow), [gltf, castShadow]);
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
    const want = heroClip(speed.value, reducedMotion(), current.current);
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
    // Feet keep pace with the ground (S304-AC3): the clip plays at the ground speed over its own speed.
    const action = actions.get(want.clip);
    if (action) action.timeScale = heroPace(want.clip, speed.value);
    if (want.loop) shared.loops.start(LOOP);
    else shared.loops.stop(LOOP);
    mixer.update(want.play ? delta : 0);
  });

  return <primitive object={gltf.scene} scale={fit.scale} position={fit.offset} />;
}
