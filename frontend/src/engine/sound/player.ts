// The one audio context (S315 plan decision 3). It is made when a player is, and a player is made only on the press.
// Every sound goes: its own gain, then the master gain (turning off and a hidden page fade it), then the one limit.
// A cue makes short-lived nodes, as Web Audio's sources play once; the voices themselves are four fixed places.
import { FADE_S, MAX_VOICES, RECIPES, WIND, freeVoice, limiterCurve, type Cue, type Recipe } from "./soundPlan";

export interface Player {
  /** Starts, or goes on. Rejects when the browser refuses. */
  open(): Promise<void>;
  /** Fades out within FADE_S, then rests the context. */
  pause(): void;
  play(cue: Cue): void;
  wind(on: boolean): void;
  close(): void;
}

export function createPlayer(make: () => AudioContext): Player {
  const ctx = make();
  const limit = ctx.createWaveShaper();
  limit.curve = limiterCurve() as Float32Array<ArrayBuffer>;
  limit.connect(ctx.destination);
  const master = ctx.createGain();
  master.gain.value = 0;
  master.connect(limit);

  // Two seconds of white noise, shared by the wind and every noise cue.
  const noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const data = noise.getChannelData(0);
  for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;

  const bed = ctx.createBufferSource();
  bed.buffer = noise;
  bed.loop = true;
  const soft = ctx.createBiquadFilter();
  soft.type = WIND.type;
  soft.frequency.value = WIND.hz;
  const windLevel = ctx.createGain();
  windLevel.gain.value = 0;
  bed.connect(soft);
  soft.connect(windLevel);
  windLevel.connect(master);
  bed.start();

  const ends = new Float64Array(MAX_VOICES);
  const voices: AudioScheduledSourceNode[][] = Array.from({ length: MAX_VOICES }, () => []);
  let rest: ReturnType<typeof setTimeout> | undefined;

  const ramp = (param: AudioParam, to: number) => {
    const t = ctx.currentTime;
    const from = param.value;
    param.cancelScheduledValues(t);
    param.setValueAtTime(from, t);
    param.linearRampToValueAtTime(to, t + FADE_S);
  };

  /** One strike of a recipe, starting at `at`. */
  const strike = (r: Recipe, at: number): AudioScheduledSourceNode => {
    const end = at + r.length;
    const env = ctx.createGain();
    env.gain.setValueAtTime(0, at);
    env.gain.linearRampToValueAtTime(r.level, at + r.attack);
    env.gain.exponentialRampToValueAtTime(0.0001, end);
    env.connect(master);
    if (r.source === "tone") {
      const tone = ctx.createOscillator();
      tone.type = "sine";
      tone.frequency.setValueAtTime(r.from, at);
      tone.frequency.exponentialRampToValueAtTime(r.to, end);
      tone.connect(env);
      tone.onended = () => env.disconnect();
      tone.start(at);
      tone.stop(end);
      return tone;
    }
    const source = ctx.createBufferSource();
    const band = ctx.createBiquadFilter();
    source.buffer = noise;
    band.type = r.filter?.type ?? "lowpass";
    band.Q.value = r.filter?.q ?? 1;
    band.frequency.setValueAtTime(r.from, at);
    band.frequency.exponentialRampToValueAtTime(r.to, end);
    source.connect(band);
    band.connect(env);
    source.onended = () => env.disconnect();
    source.start(at, Math.random()); // a different bit of the noise each time, so no two steps are the same
    source.stop(end);
    return source;
  };

  return {
    open() {
      clearTimeout(rest);
      const going = ctx.resume();
      ramp(master.gain, 1);
      return going;
    },
    pause() {
      clearTimeout(rest);
      ramp(master.gain, 0);
      const silent = ctx.currentTime + FADE_S;
      for (let i = 0; i < MAX_VOICES; i += 1) {
        for (const source of voices[i]) source.stop(silent);
        voices[i] = [];
        ends[i] = 0;
      }
      rest = setTimeout(() => void ctx.suspend(), FADE_S * 1000 + 20);
    },
    play(cue) {
      const now = ctx.currentTime;
      const i = freeVoice(ends, now);
      if (i < 0) return;
      const r = RECIPES[cue];
      voices[i] = [strike(r, now)];
      if (r.again > 0) voices[i].push(strike(r, now + r.again));
      ends[i] = now + r.again + r.length;
    },
    wind(on) {
      ramp(windLevel.gain, on ? WIND.level : 0);
    },
    close() {
      clearTimeout(rest);
      void ctx.close();
    },
  };
}
