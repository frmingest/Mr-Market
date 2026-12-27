// S318-AC5: small patches of the yard's own colours under the yard's own light, for daylight.spec.ts. It is bundled for a
// blank page, so the graphics card draws it with the game's renderer settings: three's film curve, sRGB, no antialias.
import {
  ACESFilmicToneMapping,
  BufferAttribute,
  Color,
  DirectionalLight,
  HemisphereLight,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PerspectiveCamera,
  PlaneGeometry,
  Scene,
  SphereGeometry,
  WebGLRenderer,
} from "three";
import { colours, type ColourToken } from "../../src/engine/look/gameTokens";
import { lightAt } from "../../src/world/dayLight";
import { SKY } from "../../src/world/skyLook";
import { paintCorners, paintLight } from "../../src/world/stormPaint";

/** What a patch is: a coloured face, a face with mist before it, or the bare sky at a share of its height. */
export interface Patch {
  readonly colour: ColourToken | "sky";
  readonly up?: number;
  readonly mist?: number;
}
/** Which way a face looks: to the light, away from it, or up. */
export type Facing = "south" | "north" | "up";

export function drawPatches(asks: ReadonlyArray<{ patch: Patch; facing: Facing; hour: number }>): number[][] {
  const gl = new WebGLRenderer({ antialias: false, preserveDrawingBuffer: true });
  gl.setSize(8, 8, false);
  gl.toneMapping = ACESFilmicToneMapping;
  const dome = new SphereGeometry(SKY.radius, SKY.widthSegments, SKY.heightSegments);
  dome.setAttribute("color", new BufferAttribute(new Float32Array(dome.getAttribute("position").count * 3), 3));
  const face = new PlaneGeometry(4, 4);
  const camera = new PerspectiveCamera(20, 1, 0.1, 50);
  const seen = asks.map(({ patch, facing, hour }) => {
    const light = lightAt(hour * 60);
    const [scene, hemi, sun] = [new Scene(), new HemisphereLight(), new DirectionalLight()];
    paintLight(light, 0, null, hemi, sun);
    scene.add(hemi, sun);
    const turn = (m: Mesh, out: number) => {
      if (facing === "up") m.rotateX(-Math.PI / 2);
      if (facing === "north") m.rotateY(Math.PI);
      m.translateZ(out);
      scene.add(m);
    };
    if (patch.colour === "sky") {
      paintCorners(light, dome);
      const place = dome.getAttribute("position");
      const want = (patch.up ?? 0) * SKY.radius;
      let nearest = 0;
      for (let i = 0; i < place.count; i += 1) if (Math.abs(place.getY(i) - want) < Math.abs(place.getY(nearest) - want)) nearest = i;
      const c = dome.getAttribute("color");
      turn(new Mesh(face, new MeshBasicMaterial({ color: new Color(c.getX(nearest), c.getY(nearest), c.getZ(nearest)), toneMapped: false })), 0);
    } else turn(new Mesh(face, new MeshStandardMaterial({ color: colours[patch.colour], roughness: 0.9 })), 0);
    if (patch.mist !== undefined) turn(new Mesh(face, new MeshStandardMaterial({ color: colours.fog, roughness: 0.9, transparent: true, opacity: patch.mist, depthWrite: false })), 0.1);
    camera.position.set(0, 4, facing === "north" ? -8 : 8);
    camera.lookAt(0, 0, 0);
    gl.render(scene, camera);
    const dot = new Uint8Array(4);
    const raw = gl.getContext();
    raw.readPixels(4, 4, 1, 1, raw.RGBA, raw.UNSIGNED_BYTE, dot);
    return [dot[0]!, dot[1]!, dot[2]!];
  });
  gl.dispose();
  return seen;
}
