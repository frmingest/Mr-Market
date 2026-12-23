// The poles and flags on the towers (S104-AC6, plan decision 9): at most two draws, one per part, whatever the number
// of towers. Static, no shadow. The marks come from whyMarks.ts; a new answer sets every matrix again (3D rule 22).
import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { BoxGeometry, Matrix4, type BufferGeometry, type InstancedMesh } from "three";
import { colours, type ColourToken } from "../engine/look/gameTokens";
import { CLOTH, POLE, type WhyMark } from "./whyMarks";

const STAYS_OUT = { noBatch: true };

/** A pole whose y = 0 is the tower's top. */
export function poleGeometry(): BufferGeometry {
  return new BoxGeometry(POLE.side, POLE.rise + POLE.foot, POLE.side).translate(0, (POLE.rise - POLE.foot) / 2, 0);
}

/** The cloth beside the pole, its top edge level with the pole's. */
export function clothGeometry(): BufferGeometry {
  return new BoxGeometry(CLOTH.width, CLOTH.height, CLOTH.depth).translate(POLE.side / 2 + CLOTH.width / 2, POLE.rise - CLOTH.height / 2, 0);
}

function Part({ geometry, marks, colour }: { geometry: BufferGeometry; marks: readonly WhyMark[]; colour: ColourToken }) {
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
      <meshStandardMaterial color={colours[colour]} roughness={0.9} />
    </instancedMesh>
  );
}

export function WhyMarks({ marks }: { marks: readonly WhyMark[] }) {
  const geo = useMemo(() => ({ pole: poleGeometry(), cloth: clothGeometry() }), []);
  useEffect(
    () => () => {
      geo.pole.dispose();
      geo.cloth.dispose();
    },
    [geo],
  );
  const flags = useMemo(() => marks.filter((m) => m.kind === "flag"), [marks]);
  return (
    <>
      {/* A new count remounts the batch, so its buffer is sized for it. */}
      {marks.length > 0 && <Part key={`pole-${marks.length}`} geometry={geo.pole} marks={marks} colour="whyPole" />}
      {flags.length > 0 && <Part key={`cloth-${flags.length}`} geometry={geo.cloth} marks={flags} colour="whyFlag" />}
    </>
  );
}
