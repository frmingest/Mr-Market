// One model group's load (S303 plan decisions 2 and 10): a Suspense and an error boundary, so a slow or failed file
// never holds the yard back (S303-AC12). While loading, and after a failure, the fallback (the shapes) draws instead.
// A failure shows no line, because dressing carries no fact; the hook says "failed".
import { Component, Suspense, useEffect, type ReactNode } from "react";
import type { ModelGroup } from "../engine/assets/modelFiles";
import { shared } from "./hookBridge";

class Boundary extends Component<{ group: ModelGroup; fallback: ReactNode; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch() {
    shared.models.failed(this.props.group);
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

/** Marks the group drawn once its children have mounted, that is, once the model has loaded. */
function Drawn({ group }: { group: ModelGroup }) {
  useEffect(() => shared.models.drawn(group), [group]);
  return null;
}

export function ModelGuard({ group, fallback, children }: { group: ModelGroup; fallback: ReactNode; children: ReactNode }) {
  shared.models.mount(group);
  return (
    <Boundary group={group} fallback={fallback}>
      <Suspense fallback={fallback}>
        {children}
        <Drawn group={group} />
      </Suspense>
    </Boundary>
  );
}
