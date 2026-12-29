// The courtyard's scene is its own chunk (S319 plan decision 1; 3D standard rule 24): fetched only when it is drawn.
// A second try asks under a new address, as a land's scene does.
import { retrying } from "../land/loadLandScene";

type CourtyardModule = typeof import("./CourtyardScene");

export const loadCourtyardScene = retrying<CourtyardModule>(
  () => import("./CourtyardScene"),
  (url) => import(/* @vite-ignore */ url) as Promise<CourtyardModule>,
);
