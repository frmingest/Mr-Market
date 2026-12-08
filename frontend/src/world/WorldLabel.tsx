// The place's name plate (3D standard rule 50): `?labels=off` hides it. The canvas keeps its own name either way.
import { labelsOn } from "./worldLabelLogic";

export function WorldLabel({ name }: { name: string }) {
  if (!labelsOn(window.location.search)) return null;
  return (
    <h1 className="world-name" data-testid="world-label">
      {name}
    </h1>
  );
}
