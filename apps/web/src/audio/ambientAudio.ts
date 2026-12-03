import type { DepthLayer, WorldId } from '@starlight/schema';

/**
 * Procedural Web Audio API ambient soundscape.
 * Stays completely silent by default until user explicitly toggles sound on.
 * Supports world/depth filtering (airy cosmic shimmer vs muffled deep-sea low-pass)
 * and automatic ducking whenever an educational video begins playback.
 */
class AmbientAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private filter: BiquadFilterNode | null = null;
  private oscA: OscillatorNode | null = null;
  private oscB: OscillatorNode | null = null;
  private noiseNode: AudioBufferSourceNode | null = null;
  private enabled = false;
  private ducked = false;
  private world: WorldId = 'sky';
  private depthLayer: DepthLayer | undefined = undefined;

  private ensureGraph() {
    if (this.ctx) return;
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    const ctx = new AudioCtx();
    const masterGain = ctx.createGain();
    masterGain.gain.value = 0;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 920;
    filter.Q.value = 0.7;

    // Gentle filtered pink-ish noise
    const bufLen = ctx.sampleRate * 3;
    const noiseBuffer = ctx.createBuffer(1, bufLen, ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    for (let i = 0; i < bufLen; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.997 * b0 + white * 0.029;
      b1 = 0.985 * b1 + white * 0.032;
      b2 = 0.950 * b2 + white * 0.048;
      data[i] = (b0 + b1 + b2 + white * 0.018) * 0.18;
    }

    const noise = ctx.createBufferSource();
    noise.buffer = noiseBuffer;
    noise.loop = true;

    const noiseGain = ctx.createGain();
    noiseGain.gain.value = 0.35;

    // Warm harmonic pad (C2 + G2)
    const oscA = ctx.createOscillator();
    oscA.type = 'sine';
    oscA.frequency.value = 65.41;
    const oscAGain = ctx.createGain();
    oscAGain.gain.value = 0.09;

    const oscB = ctx.createOscillator();
    oscB.type = 'triangle';
    oscB.frequency.value = 98.0;
    const oscBGain = ctx.createGain();
    oscBGain.gain.value = 0.035;

    noise.connect(noiseGain);
    noiseGain.connect(filter);
    oscA.connect(oscAGain);
    oscAGain.connect(filter);
    oscB.connect(oscBGain);
    oscBGain.connect(filter);

    filter.connect(masterGain);
    masterGain.connect(ctx.destination);

    noise.start();
    oscA.start();
    oscB.start();

    this.ctx = ctx;
    this.masterGain = masterGain;
    this.filter = filter;
    this.oscA = oscA;
    this.oscB = oscB;
    this.noiseNode = noise;
  }

  private applyFilterAndGain() {
    if (!this.ctx || !this.masterGain || !this.filter) return;
    const now = this.ctx.currentTime;

    let cutoff = 900;
    if (this.world === 'sea') {
      cutoff = this.depthLayer === 'abyss' ? 210 : this.depthLayer === 'sunlight' ? 360 : 520;
    }
    this.filter.frequency.setTargetAtTime(cutoff, now, 0.35);

    const targetGain = this.enabled && !this.ducked ? 0.22 : 0;
    this.masterGain.gain.setTargetAtTime(targetGain, now, 0.25);
  }

  setEnabled(next: boolean) {
    this.enabled = next;
    if (next) {
      this.ensureGraph();
      if (this.ctx && this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
    }
    this.applyFilterAndGain();
  }

  setContext(world: WorldId, depthLayer?: DepthLayer) {
    this.world = world;
    this.depthLayer = depthLayer;
    this.applyFilterAndGain();
  }

  duckForVideo(duck: boolean) {
    this.ducked = duck;
    this.applyFilterAndGain();
  }

  dispose() {
    this.noiseNode?.stop();
    this.oscA?.stop();
    this.oscB?.stop();
    void this.ctx?.close();
    this.ctx = null;
  }
}

export const ambientAudio = new AmbientAudioEngine();
