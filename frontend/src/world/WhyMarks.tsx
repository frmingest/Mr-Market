// The poles and flags on the towers (S104-AC6, plan decision 9) and the cracked seals (S108-AC2, plan decision 13): at
// most three draws, one per part, whatever the number of towers. Static, no shadow. The marks come from whyMarks.ts; a new answer sets every matrix again (3D rule 22).
import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { BoxGeometry, Color, ExtrudeGeometry, Float32BufferAttribute, Matrix4, Shape, BufferGeometry, type InstancedMesh } from "three";
import { colours, type ColourToken } from "../engine/look/gameTokens";
import { CLOTH, POLE, SEAL, type WhyMark } from "./whyMarks";

const STAYS_OUT = { noBatch: true };

/** A pole whose y = 0 is the tower's top. */
export function poleGeometry(): BufferGeometry {
  return new BoxGeometry(POLE.side, POLE.rise + POLE.foot, POLE.side).translate(0, (POLE.rise - POLE.foot) / 2, 0);
}

/** The cloth beside the pole, its top edge level with the pole's. */
export function clothGeometry(): BufferGeometry {
  return new BoxGeometry(CLOTH.width, CLOTH.height, CLOTH.depth).translate(POLE.side / 2 + CLOTH.width / 2, POLE.rise - CLOTH.height / 2, 0);
}

/**
 * The tag and the wax's two pieces, centred on x and y, their backs at z = 0. Both colours are in the vertices, so all
 * seals are one draw. The backs are inside the wall and not drawn.
 */
export function sealGeometry(): BufferGeometry {
  const half = (side: 1 | -1) => {
    const s = new Shape();
    const x = (side * SEAL.gap) / 2;
    const y = -side * SEAL.slip;
    const r = SEAL.radius - SEAL.gap / 2;
    for (let i = 0; i <= SEAL.arc; i++) {
      const a = Math.PI * (i / SEAL.arc - 0.5);
      const at = [x + side * r * Math.cos(a), y + SEAL.radius * Math.sin(a)] as const;
      if (i === 0) s.moveTo(...at);
      else s.lineTo(...at);
    }
    // The broken edge: the same zigzag on both pieces, so they read as one disc that cracked.
    s.lineTo(x + 0.05, y + SEAL.radius / 3);
    s.lineTo(x - 0.05, y - SEAL.radius / 3);
    s.closePath();
    return s;
  };
  const wax = new ExtrudeGeometry([half(1), half(-1)], { depth: SEAL.depth, bevelEnabled: false });
  const paperDepth = SEAL.depth - SEAL.wax;
  const paper = new BoxGeometry(SEAL.paper.width, SEAL.paper.height, paperDepth).translate(0, 0, paperDepth / 2).toNonIndexed();
  const out = { position: [] as number[], normal: [] as number[], color: [] as number[] };
  for (const [part, token] of [[wax, "sealWax"], [paper, "sealPaper"]] as const) {
    const at = part.getAttribute("position");
    const n = part.getAttribute("normal");
    const c = new Color(colours[token]);
    for (let i = 0; i < at.count; i += 3) {
      if ([i, i + 1, i + 2].every((k) => Math.abs(at.getZ(k)) < 1e-6)) continue; // a back
      for (let k = i; k < i + 3; k++) {
        out.position.push(at.getX(k), at.getY(k), at.getZ(k));
        out.normal.push(n.getX(k), n.getY(k), n.getZ(k));
        out.color.push(c.r, c.g, c.b);
      }
    }
    part.dispose();
  }
  const g = new BufferGeometry();
  for (const name of ["position", "normal", "color"] as const) g.setAttribute(name, new Float32BufferAttribute(out[name], 3));
  return g;
}

/** Where a seal's back is: its paper a little proud of the tower's front, so no rail or band crosses it. */
export function sealAt(k: WhyMark): Spot {
  return { x: k.x, y: SEAL.height, z: k.front + 0.02 + SEAL.wax - SEAL.depth };
}

type Spot = Pick<WhyMark, "x" | "y" | "z">;
function Part({ geometry, marks, colour }: { geometry: BufferGeometry; marks: readonly Spot[]; colour: ColourToken | "vertices" }) {
  const mesh = useRef<InstancedMesh>(null);
  useLayoutEffect(() => {
    const m = mesh.current;
    if (!m) return;
    const at = new Matrix4();
    marks.forEach((k, i) => m.setMatrixAt(i, at.makeTranslation(k.x, k.y, k.z)));
    m.instanceMatrix.needsUpdate = true;
    m.computeBoundingSphere();
  }, [marks]);
  return (
    <instancedMesh ref={mesh} args={[geometry, undefined, marks.length]} userData={STAYS_OUT}>
      {colour === "vertices" ? <meshStandardMaterial vertexColors roughness={0.9} /> : <meshStandardMaterial color={colours[colour]} roughness={0.9} />}
    </instancedMesh>
  );
}

export function WhyMarks({ marks }: { marks: readonly WhyMark[] }) {
  const geo = useMemo(() => ({ pole: poleGeometry(), cloth: clothGeometry(), seal: sealGeometry() }), []);
  useEffect(
    () => () => {
      geo.pole.dispose();
      geo.cloth.dispose();
      geo.seal.dispose();
    },
    [geo],
  );
  const flags = useMemo(() => marks.filter((m) => m.kind === "flag"), [marks]);
  const seals = useMemo(() => marks.filter((m) => m.seal).map(sealAt), [marks]);
  return (
    <>
      {/* A new count remounts the batch, so its buffer is sized for it. */}
      {marks.length > 0 && <Part key={`pole-${marks.length}`} geometry={geo.pole} marks={marks} colour="whyPole" />}
      {flags.length > 0 && <Part key={`cloth-${flags.length}`} geometry={geo.cloth} marks={flags} colour="whyFlag" />}
      {seals.length > 0 && <Part key={`seal-${seals.length}`} geometry={geo.seal} marks={seals} colour="vertices" />}
    </>
  );
}
