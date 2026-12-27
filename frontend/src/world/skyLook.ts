// The sky dome's shade (S309-AC7, plan decision 1). Pure, no three. The dome is a ball round the yard, drawn from the
// inside; each point takes a shade by its height: 0 (horizon colour) at and below the horizon, 1 (top colour) overhead.
// The curve rises fast, so most of the sky above the mountains reads blue and only a band near the horizon is pale.

/** Metres. Centred on the camera every frame, so it always fits inside the 200 m far plane and wraps the far mountains. */
export const SKY = { radius: 150, widthSegments: 32, heightSegments: 16, curve: 0.45 } as const;

/** The day's sun: warm white from the token `sunWarm`, a little brighter than S301's 1.4 to offset the tint. The other hours' are in dayLight.ts. */
export const SUN = { intensity: 1.5 } as const;

/** The camera's far plane (WorldPage). The dome is centred on the camera, so its radius alone must fit inside. */
export const CAMERA_FAR = 200;

/** 0 at and below the horizon, rising to 1 straight overhead. `y` is the point's height on a dome of `radius`. */
export function skyShade(y: number, radius: number = SKY.radius): number {
  if (!(radius > 0)) return 0;
  const up = Math.min(1, Math.max(0, y / radius));
  return up ** SKY.curve;
}
