// How often the phone draws (S312-AC5, plan decision 5). Pure: times and a pose in, yes or no out. A resting phone draws
// at most about 30 times a second, a moving one about 60, also on a 120 Hz screen.

/** This long without a walk, a jump, a stick push or a view change is a rest. */
export const REST_AFTER_MS = 2000;
export const MOVING_GAP_MS = 1000 / 60;
export const RESTING_GAP_MS = 1000 / 30;
/** Screen ticks never fall exactly on the gap. This slack lets 60 and 90 Hz draw every tick and 120 Hz every second one. */
export const SLACK_MS = 6;

/** Everything a player can change by moving. One object, written over each tick. */
export interface MoveSample {
  speed: number;
  height: number;
  stickX: number;
  stickZ: number;
  yaw: number;
  pitch: number;
  distance: number;
}

export interface Pace {
  readonly last: MoveSample;
  movedMs: number;
  drawnMs: number;
}

export function newPace(nowMs: number): Pace {
  const last = { speed: 0, height: 0, stickX: 0, stickZ: 0, yaw: 0, pitch: 0, distance: 0 };
  return { last, movedMs: nowMs, drawnMs: Number.NEGATIVE_INFINITY };
}

/** Notes a move: a hero on the go, a stick held, or a view that is not where it was. Allocates nothing. */
export function noteMove(p: Pace, s: Readonly<MoveSample>, nowMs: number): void {
  const l = p.last;
  const going = s.speed !== 0 || s.height !== l.height || s.stickX !== 0 || s.stickZ !== 0;
  const turned = s.yaw !== l.yaw || s.pitch !== l.pitch || s.distance !== l.distance;
  if (going || turned) p.movedMs = nowMs;
  l.speed = s.speed;
  l.height = s.height;
  l.stickX = s.stickX;
  l.stickZ = s.stickZ;
  l.yaw = s.yaw;
  l.pitch = s.pitch;
  l.distance = s.distance;
}

/** A touch or a key ends a rest at once, before the hero or the view has moved. */
export function wake(p: Pace, nowMs: number): void {
  p.movedMs = nowMs;
}

export function resting(p: Readonly<Pace>, nowMs: number): boolean {
  return nowMs - p.movedMs >= REST_AFTER_MS;
}

/** True when this tick should draw; it then counts as the last drawn one. */
export function drawDue(p: Pace, nowMs: number): boolean {
  const gap = resting(p, nowMs) ? RESTING_GAP_MS : MOVING_GAP_MS;
  if (nowMs - p.drawnMs < gap - SLACK_MS) return false;
  p.drawnMs = nowMs;
  return true;
}
