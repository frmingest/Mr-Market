// What the yard shares between its parts: the figure's mover, the frame numbers and the loop count.
// Also the one place the test hook is installed from (S301-AC8). The hook module is a dynamic import
// written inline under the MODE check, so a production build drops it, and the name `__mm` with it.
import { newModelStatus } from "../engine/assets/modelStatus";
import { newView, newViewKeys, releaseViewKeys, resetView } from "../engine/camera/view";
import { newLoopCounter } from "../engine/motion/motion";
import type { Tall } from "../engine/camera/cameraClear";
import { drawnPose, newMover, placeMover, type Pose } from "../engine/move/mover";
import { newFrameStats, readFrameStats } from "../engine/perf/frameStats";
import type { FullPicture } from "../engine/perf/speedCheck";
import type { TownSpots } from "../engine/place/townSpots";
import type { QualityState } from "../engine/tier/quality";

export const PLACE_ID = "practice-yard";

/** The one question asked of the browser, kept with who answered it: it is read in the frame, where nothing is made. */
const motionWish: { from: unknown; answer: MediaQueryList | null } = { from: null, answer: null };

export function reducedMotion(): boolean | undefined {
  if (typeof window.matchMedia !== "function") return undefined;
  if (motionWish.from !== window.matchMedia) {
    motionWish.from = window.matchMedia;
    motionWish.answer = window.matchMedia("(prefers-reduced-motion: reduce)");
  }
  return motionWish.answer?.matches; // live: it changes when the player changes the setting
}

/** The screen's width over height, read once per visit for the start distance (S310-AC7); 1 when unknown. */
export function screenAspect(): number {
  return typeof window !== "undefined" && window.innerHeight > 0 ? window.innerWidth / window.innerHeight : 1;
}

export const shared = {
  /** Put on the town's arrival by resetShared. */
  mover: newMover(0, 0),
  /** The place's tall solids, which the camera stays out of (S310-AC13); none in the yard and on a land. */
  sight: [] as readonly Tall[],
  /** The camera is at his head, so he is not drawn: written by the camera, read by the Walker. */
  heroHidden: false,
  /** Where the hero is drawn this frame (S310-AC12): written by the Walker, read by the camera. */
  drawn: { x: 0, y: 0, z: 0, heading: 0 } as Pose,
  /** The thumb stick's wish, written by hud/TouchStick, read by the Walker. */
  stick: { x: 0, z: 0 },
  /** The player's view round the hero (S304 plan decision 9): changed by input, read by the camera and the Walker. */
  view: newView(screenAspect()),
  /** Held view keys, written by the Walker's key handler, applied by the camera each frame. */
  viewKeys: newViewKeys(),
  frameStats: newFrameStats(),
  /** This visit's quality step and what it learned (S312-AC4): null until the first frame. Never stored. */
  quality: null as QualityState | null,
  /** The phone rests (S312-AC5): written by Pace, read by the probe. Always false on desktop. */
  resting: false,
  /** The browser dropped the 3D picture (S312-AC6): written by useLostPicture, read by the probe. */
  pictureLost: false,
  /** Milliseconds from opening the page to the first frame with every model in (S312-AC10). */
  fullPictureMs: null as FullPicture,
  /** True only when a test asked for a failed start (set by the gated hook module; always false in production). */
  failStart: false,
  /** The place drawn: the yard or a company's land (S103). */
  place: PLACE_ID as string,
  /** A move between places is under way (S103-AC1): the Walker lets go of every key and takes none. */
  moving: false,
  /** Shapes and pictures the 3D library holds (S103 plan decision 14): written by the probe; -1 before a frame. */
  memory: { geometries: -1, textures: -1 },
  loops: newLoopCounter(reducedMotion),
  /** Towers drawn (S302-AC11): null before the world answer. */
  towerCount: null as number | null,
  /** The yard's models (S303 plan decision 10): loading, drawn or failed. */
  models: newModelStatus(),
  /** Mr Market's look id (S101): "none" before the world answer. */
  cart: "none" as string,
  /** The "What changed?" card (S105): "none", "open" or "answered". */
  card: "none" as string,
  /** The open tower card's tower id (S107 plan decision 9): null when no card is open. */
  knocked: null as string | null,
  /** A form is open (S104-AC10): the Walker lets go of every key and takes none. */
  formOpen: false,
  /** Poles and flags on the towers (S104-AC6): counts; null until the whys are read. */
  whyMarks: null as { poles: number; flags: number; seals: number } | null,
  /** Ravens and returns rings on the towers (S112-AC10): counts; null before a town. */
  marks: null as { ravens: number; wide: number; narrow: number; ditch: number; posts: number } | null,
  /** The marketplace's stalls and boards (S109-AC7): counts; null where no marketplace stands. */
  market: null as { stalls: number; boards: number } | null,
  /** The library's places and books (S110-AC2): counts; null where no library stands. */
  library: null as { places: number; books: number } | null,
};

/** Puts the hero on a town's arrival spot, standing, facing as it says. */
export function putOnArrival({ x, z, heading }: TownSpots["arrival"]): void {
  placeMover(shared.mover, x, z);
  shared.mover.heading = shared.mover.fromHeading = heading;
}

/** The town moves to another place (S319): the figure at that arrival, no frame or model known yet. */
export function movePlace(arrival: TownSpots["arrival"]): void {
  putOnArrival(arrival);
  drawnPose(shared.mover, shared.drawn);
  shared.stick.x = 0;
  shared.stick.z = 0;
  resetView(shared.view, screenAspect());
  releaseViewKeys(shared.viewKeys);
  shared.frameStats.reset();
  shared.models.reset();
  shared.place = PLACE_ID; // the courtyard's scene says otherwise as it mounts
}

/** A fresh visit to a town: the figure at its arrival, nothing known yet. */
export function resetShared(arrival: TownSpots["arrival"]): void {
  movePlace(arrival);
  shared.quality = null;
  shared.resting = false;
  shared.pictureLost = false;
  shared.fullPictureMs = null;
  shared.towerCount = null;
  shared.cart = "none";
  shared.card = "none";
  shared.knocked = null;
  shared.formOpen = false;
  shared.whyMarks = null;
  shared.marks = null;
  shared.market = null;
  shared.library = null;
  shared.moving = false;
  shared.memory.geometries = shared.memory.textures = -1;
}

/** Resolves once the hook is in place (at once in production), so the world starts after a test's failure flag is read. */
export function installTestHook(): Promise<void> {
  if (import.meta.env.MODE === "production") return Promise.resolve();
  return import("../engine/testHook/testHook").then(({ buildHook, installHook, readFailFlag }) => {
    shared.failStart = readFailFlag(window.location.search) === "start";
    if (Object.prototype.hasOwnProperty.call(window, "__mm")) return; // StrictMode runs effects twice
    installHook(
      window,
      buildHook({
        ready: () => readFrameStats(shared.frameStats).known,
        place: () => shared.place,
        memory: () => shared.memory,
        stats: () => {
          const r = readFrameStats(shared.frameStats);
          return r.known ? { draws: r.draws, triangles: r.triangles } : null;
        },
        position: () => ({ x: shared.mover.x, z: shared.mover.z }),
        height: () => shared.mover.y,
        view: () => ({ yaw: shared.view.yaw, pitch: shared.view.pitch, distance: shared.view.distance }),
        activeLoops: () => shared.loops.count(),
        towerCount: () => shared.towerCount,
        models: () => shared.models.state(),
        cart: () => shared.cart,
        card: () => shared.card,
        knocked: () => shared.knocked,
        whyMarks: () => shared.whyMarks,
        marks: () => shared.marks,
        market: () => shared.market,
        library: () => shared.library,
        resting: () => shared.resting,
      }),
    );
  });
}
