/**
 * 轻量 Web Audio 物理拟声合成器（零外部音频资产，默认静音）。
 * 仅在用户主动开启音效且触发交互时发声。
 */

let sharedCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  try {
    const Ctor =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    if (!sharedCtx) {
      sharedCtx = new Ctor();
    }
    if (sharedCtx.state === 'suspended') {
      void sharedCtx.resume().catch(() => {});
    }
    return sharedCtx;
  } catch {
    return null;
  }
}

function playTone(opts: {
  freqStart: number;
  freqEnd?: number;
  durationSec: number;
  gainPeak: number;
  type?: OscillatorType;
  delaySec?: number;
}): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  try {
    const start = ctx.currentTime + (opts.delaySec ?? 0);
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = opts.type ?? 'triangle';
    osc.frequency.setValueAtTime(opts.freqStart, start);
    if (opts.freqEnd !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(
        Math.max(20, opts.freqEnd),
        start + opts.durationSec,
      );
    }
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.linearRampToValueAtTime(opts.gainPeak, start + 0.005);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + opts.durationSec);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(start);
    osc.stop(start + opts.durationSec + 0.01);
  } catch {
    // Fail quietly when audio device or autoplay policy rejects playback
  }
}

export const experimentSfx = {
  metronomeTick(enabled: boolean): void {
    if (!enabled) return;
    playTone({ freqStart: 980, freqEnd: 420, durationSec: 0.035, gainPeak: 0.08, type: 'triangle' });
  },

  salivaDrop(enabled: boolean): void {
    if (!enabled) return;
    playTone({ freqStart: 560, freqEnd: 1180, durationSec: 0.055, gainPeak: 0.05, type: 'sine' });
  },

  toggleSwitch(enabled: boolean, voltage: number): void {
    if (!enabled) return;
    // Crisp mechanical brass toggle snap
    playTone({ freqStart: 1320, freqEnd: 340, durationSec: 0.032, gainPeak: 0.09, type: 'square' });
    // Restrained coil hum when >= 150V
    if (voltage >= 150) {
      const humGain = Math.min(0.065, 0.025 + ((voltage - 150) / 300) * 0.04);
      playTone({
        freqStart: 120 + (voltage / 450) * 40,
        durationSec: 0.14,
        gainPeak: humGain,
        type: 'sawtooth',
        delaySec: 0.025,
      });
    }
    // Low muffled wall-thump resonance around 300V critical threshold
    if (voltage >= 285 && voltage <= 315) {
      playTone({
        freqStart: 95,
        freqEnd: 42,
        durationSec: 0.16,
        gainPeak: 0.11,
        type: 'sine',
        delaySec: 0.08,
      });
    }
  },

  relayChute(enabled: boolean): void {
    if (!enabled) return;
    playTone({ freqStart: 1480, freqEnd: 880, durationSec: 0.042, gainPeak: 0.055, type: 'triangle' });
  },

  lampClick(enabled: boolean): void {
    if (!enabled) return;
    playTone({ freqStart: 1650, freqEnd: 520, durationSec: 0.028, gainPeak: 0.075, type: 'square' });
  },

  leverSnap(enabled: boolean, reinforced: boolean): void {
    if (!enabled) return;
    playTone({ freqStart: 1120, freqEnd: 460, durationSec: 0.036, gainPeak: 0.07, type: 'triangle' });
    if (reinforced) {
      playTone({ freqStart: 780, freqEnd: 1320, durationSec: 0.07, gainPeak: 0.055, type: 'sine', delaySec: 0.045 });
    }
  },

  coinBalance(enabled: boolean, balanced: boolean): void {
    if (!enabled) return;
    playTone({ freqStart: balanced ? 880 : 620, freqEnd: balanced ? 1170 : 510, durationSec: 0.08, gainPeak: 0.06, type: 'sine' });
  },

  chimePulse(enabled: boolean, freq = 528): void {
    if (!enabled) return;
    playTone({ freqStart: freq, freqEnd: freq * 1.12, durationSec: 0.14, gainPeak: 0.05, type: 'sine' });
  },
};
