// Two tiers from day one (3d-world rules 7 and 8). Pure: no three, no DOM. Components only draw what this returns.

export type Tier = "desktop" | "phone";

export type TierInput = { coarsePointer?: boolean | undefined; maxTouchPoints?: number | undefined };

export type TierSettings = {
  dpr: number;
  /** 0 means no shadow map. */
  shadowMapSize: 0 | 1024;
  blobShadow: boolean;
  outline: "characters";
  postProcessing: false;
};

// Only a coarse main pointer gives the phone. A touch laptop has a fine main pointer, so it gets desktop;
// maxTouchPoints is deliberately ignored. Unknown is desktop: we never guess a weaker look from missing data.
export function chooseTier(input: TierInput): Tier {
  return input.coarsePointer === true ? "phone" : "desktop";
}

// Quality steps, in order. Step 0 is full. A higher step is a lower look; the tier name never changes.
type Step = { dprCap: number; shadowMapSize: 0 | 1024 };
const STEPS: Record<Tier, readonly Step[]> = {
  desktop: [
    { dprCap: 2, shadowMapSize: 1024 },
    { dprCap: 1.25, shadowMapSize: 1024 },
    { dprCap: 1.25, shadowMapSize: 0 },
  ],
  phone: [
    { dprCap: 1.5, shadowMapSize: 0 },
    { dprCap: 1, shadowMapSize: 0 },
  ],
};

export function lastStep(tier: Tier): number {
  return STEPS[tier].length - 1;
}

export function tierSettings(tier: Tier, step: number, devicePixelRatio: number): TierSettings {
  const steps = STEPS[tier];
  const i = Number.isFinite(step) ? Math.min(Math.max(Math.trunc(step), 0), steps.length - 1) : 0;
  const s = steps[i] as Step;
  const device = Number.isFinite(devicePixelRatio) && devicePixelRatio >= 1 ? devicePixelRatio : 1;
  return {
    dpr: Math.min(device, s.dprCap),
    shadowMapSize: s.shadowMapSize,
    blobShadow: tier === "phone",
    outline: "characters",
    postProcessing: false,
  };
}
