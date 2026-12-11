// Whether the yard's models are loading, drawn or failed (S303 plan decision 10). Pure; no three.
// A status id for the test hook, like `place`: it says nothing about any holding (3D standard rule 48).
import type { ModelGroup } from "./modelFiles";

export type ModelsState = "loading" | "drawn" | "failed";
type GroupState = "loading" | "drawn" | "failed";

export interface ModelStatus {
  /** A group's model has started to load (its Suspense mounted). */
  mount(group: ModelGroup): void;
  drawn(group: ModelGroup): void;
  failed(group: ModelGroup): void;
  /** "failed" if any mounted group failed; "drawn" when every mounted group is in; otherwise, or with none, "loading". */
  state(): ModelsState;
  reset(): void;
}

export function newModelStatus(): ModelStatus {
  const groups = new Map<ModelGroup, GroupState>();
  return {
    mount(group) {
      if (!groups.has(group)) groups.set(group, "loading");
    },
    drawn(group) {
      if (groups.get(group) !== "failed") groups.set(group, "drawn");
    },
    failed(group) {
      groups.set(group, "failed");
    },
    state() {
      const all = [...groups.values()];
      if (all.includes("failed")) return "failed";
      if (all.length > 0 && all.every((s) => s === "drawn")) return "drawn";
      return "loading";
    },
    reset() {
      groups.clear();
    },
  };
}
