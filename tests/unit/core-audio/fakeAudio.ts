/**
 * Minimal fake Web Audio for node tests. Records what the engine creates and sets;
 * produces no sound.
 */
export class FakeParam {
  value: number;
  calls: [string, ...number[]][] = [];
  constructor(v = 0) {
    this.value = v;
  }
  setValueAtTime(v: number, t: number) { this.value = v; this.calls.push(['set', v, t]); return this; }
  linearRampToValueAtTime(v: number, t: number) { this.value = v; this.calls.push(['lin', v, t]); return this; }
  exponentialRampToValueAtTime(v: number, t: number) { this.value = v; this.calls.push(['exp', v, t]); return this; }
  setTargetAtTime(v: number, t: number, k: number) { this.value = v; this.calls.push(['target', v, t, k]); return this; }
  cancelScheduledValues(t: number) { this.calls.push(['cancel', t]); return this; }
}

export class FakeNode {
  kind: string;
  connections: unknown[] = [];
  started: number[] = [];
  stopped: number[] = [];
  gain = new FakeParam(1);
  frequency = new FakeParam(440);
  detune = new FakeParam(0);
  playbackRate = new FakeParam(1);
  Q = new FakeParam(1);
  pan = new FakeParam(0);
  delayTime = new FakeParam(0);
  threshold = new FakeParam(0);
  knee = new FakeParam(0);
  ratio = new FakeParam(1);
  attack = new FakeParam(0);
  release = new FakeParam(0);
  type = '';
  buffer: unknown = null;
  loop = false;
  onended: (() => void) | null = null;
  constructor(kind: string) {
    this.kind = kind;
  }
  connect<T>(dest: T): T { this.connections.push(dest); return dest; }
  disconnect() { this.connections = []; }
  start(t = 0) { this.started.push(t); }
  stop(t = 0) { this.stopped.push(t); }
  setPeriodicWave() {}
}

export class FakeAudioContext {
  currentTime = 0;
  sampleRate = 48000;
  state: 'suspended' | 'running' | 'closed' = 'suspended';
  destination = new FakeNode('destination');
  onstatechange: (() => void) | null = null;
  created: FakeNode[] = [];
  resumeCalls = 0;
  suspendCalls = 0;
  allowResume = true;

  private make(kind: string) {
    const n = new FakeNode(kind);
    this.created.push(n);
    return n;
  }
  createGain() { return this.make('gain'); }
  createOscillator() { return this.make('osc'); }
  createBufferSource() { return this.make('buffer'); }
  createBiquadFilter() { return this.make('filter'); }
  createStereoPanner() { return this.make('panner'); }
  createDynamicsCompressor() { return this.make('compressor'); }
  createDelay() { return this.make('delay'); }
  createPeriodicWave() { return {}; }
  createBuffer(_c: number, len: number, sr: number) {
    const d = new Float32Array(len);
    return { getChannelData: () => d, duration: len / sr, numberOfChannels: 1 };
  }
  decodeAudioData(_ab: ArrayBuffer) {
    return Promise.resolve(this.createBuffer(1, 4800, 48000));
  }
  resume() {
    this.resumeCalls++;
    if (this.allowResume) {
      this.state = 'running';
      this.onstatechange?.();
    }
    return Promise.resolve();
  }
  suspend() {
    this.suspendCalls++;
    this.state = 'suspended';
    return Promise.resolve();
  }
  count(kind: string) {
    return this.created.filter((n) => n.kind === kind).length;
  }
}

/** Fake of the settings service (ARCHITECTURE 4.2 subset). */
export class FakeSettings {
  data: Record<string, number> = { masterVolume: 1, musicVolume: 1, sfxVolume: 1, voiceVolume: 1 };
  private subs = new Set<(k: string) => void>();
  get(k: string): number {
    return this.data[k];
  }
  set(k: string, v: number) {
    this.data[k] = v;
    for (const s of this.subs) s(k);
  }
  onChange(cb: (k: string) => void) {
    this.subs.add(cb);
    return () => this.subs.delete(cb);
  }
}

export const flush = () => new Promise<void>((r) => setTimeout(r, 0));
