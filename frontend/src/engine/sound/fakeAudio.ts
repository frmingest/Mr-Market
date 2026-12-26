// A counted stand-in for the browser's audio, for the sound tests only: nothing in the app imports it. No test can
// hear (S315 plan, risks): it records what was made, started and stopped, and what each thing is wired to.

export class FakeParam {
  value = 0;
  /** Every value this parameter was told to reach, with its time. */
  readonly set: Array<[number, number]> = [];
  private put(v: number, t: number) {
    this.value = v;
    this.set.push([v, t]);
  }
  setValueAtTime(v: number, t: number) {
    this.put(v, t);
  }
  linearRampToValueAtTime(v: number, t: number) {
    this.put(v, t);
  }
  exponentialRampToValueAtTime(v: number, t: number) {
    this.put(v, t);
  }
  cancelScheduledValues() {}
}

export class FakeNode {
  to: FakeNode | null = null;
  gain = new FakeParam();
  frequency = new FakeParam();
  Q = new FakeParam();
  type = "";
  curve: Float32Array | null = null;
  buffer: unknown = null;
  loop = false;
  onended: (() => void) | null = null;
  started = 0;
  stopped: number | null = null;
  constructor(readonly kind: string) {}
  connect(to: FakeNode) {
    this.to = to;
  }
  disconnect() {
    this.to = null;
  }
  start() {
    this.started += 1;
  }
  stop(at = 0) {
    this.stopped = at;
  }
}

export class FakeAudio {
  currentTime = 0;
  sampleRate = 100;
  state: "suspended" | "running" | "closed" = "suspended";
  readonly destination = new FakeNode("destination");
  readonly nodes: FakeNode[] = [];
  refuses = false;
  private node(kind: string) {
    const n = new FakeNode(kind);
    this.nodes.push(n);
    return n;
  }
  createGain() {
    return this.node("gain");
  }
  createOscillator() {
    return this.node("tone");
  }
  createBufferSource() {
    return this.node("noise");
  }
  createBiquadFilter() {
    return this.node("filter");
  }
  createWaveShaper() {
    return this.node("limit");
  }
  createBuffer(_channels: number, length: number) {
    const data = new Float32Array(length);
    return { getChannelData: () => data };
  }
  resume() {
    if (this.refuses) return Promise.reject(new Error("not allowed"));
    this.state = "running";
    return Promise.resolve();
  }
  suspend() {
    this.state = "suspended";
    return Promise.resolve();
  }
  close() {
    this.state = "closed";
    return Promise.resolve();
  }
  /** Sources that are not the looped wind: one a strike. */
  get strikes() {
    return this.nodes.filter((n) => (n.kind === "tone" || n.kind === "noise") && !n.loop);
  }
}
