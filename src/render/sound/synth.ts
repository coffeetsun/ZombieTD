import { type BedId, SOUNDS } from '../../content/sounds.ts';
import type { ChosenVoice } from './choose.ts';

/**
 * Pure Web Audio synthesis: noise through filters, short envelopes, and a few oscillators.
 * No audio files, no external dependencies. Shared noise buffers are created once per AudioContext.
 */

export interface NoiseBuffers {
  white: AudioBuffer;
  pink: AudioBuffer;
}

/** Deterministic pseudo-random generator for noise buffers so synthesis is reproducible. */
function makeNoise(ctx: AudioContext, seconds: number, pink: boolean): AudioBuffer {
  const length = Math.max(1, Math.floor(ctx.sampleRate * seconds));
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  let state = pink ? 0x6d2b79f5 : 0x12345678;
  let b0 = 0;
  let b1 = 0;
  let b2 = 0;
  for (let i = 0; i < length; i++) {
    state = (Math.imul(state, 1664525) + 1013904223) | 0;
    const white = ((state >>> 0) / 0xffffffff) * 2 - 1;
    if (pink) {
      b0 = 0.997 * b0 + white * 0.029;
      b1 = 0.985 * b1 + white * 0.032;
      b2 = 0.950 * b2 + white * 0.048;
      data[i] = Math.max(-1, Math.min(1, (b0 + b1 + b2 + white * 0.08) * 1.4));
    } else {
      data[i] = white;
    }
  }
  return buffer;
}

const HEART = { seconds: 0.78, knocks: [{ at: 0, hz: 62, loud: 0.95 }, { at: 0.26, hz: 74, loud: 0.62 }] } as const;
/** One beat of a heart: two dull knocks and a rest. An octave above each lets a small speaker give it too. */
function heartBeat(ctx: AudioContext): AudioBuffer {
  const buffer = ctx.createBuffer(1, Math.floor(ctx.sampleRate * HEART.seconds), ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (const { at, hz, loud } of HEART.knocks) {
    for (let i = Math.ceil(at * ctx.sampleRate); i < data.length; i++) {
      const t = i / ctx.sampleRate - at;
      const swell = Math.min(1, t / 0.012) * Math.exp(-t * 22);
      data[i] = (data[i] as number) + loud * swell * (Math.sin(2 * Math.PI * hz * t) + 0.45 * Math.sin(4 * Math.PI * hz * t));
    }
  }
  return buffer;
}

export function createNoiseBuffers(ctx: AudioContext): NoiseBuffers {
  return {
    white: makeNoise(ctx, 2, false),
    pink: makeNoise(ctx, 3, true),
  };
}

/** Connects a node through a StereoPannerNode when available and pan is non-zero. */
function outputNode(ctx: AudioContext, dest: AudioNode, pan: number): AudioNode {
  if (Math.abs(pan) < 0.02 || typeof ctx.createStereoPanner !== 'function') return dest;
  const panner = ctx.createStereoPanner();
  panner.pan.value = Math.max(-1, Math.min(1, pan));
  panner.connect(dest);
  return panner;
}

/** Short filtered noise burst helper. */
function noiseBurst(
  ctx: AudioContext,
  dest: AudioNode,
  buffer: AudioBuffer,
  now: number,
  dur: number,
  gainVal: number,
  filterType: BiquadFilterType,
  freq: number,
  q = 1,
  attack = 0.005,
  freqEnd?: number,
): void {
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  src.loop = true;
  const offset = ((now * 17.3) % Math.max(0.1, buffer.duration - 0.1));
  const filter = ctx.createBiquadFilter();
  filter.type = filterType;
  filter.frequency.setValueAtTime(Math.max(40, freq), now);
  if (freqEnd !== undefined) filter.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), now + dur);
  filter.Q.value = q;

  const env = ctx.createGain();
  env.gain.setValueAtTime(0.0001, now);
  env.gain.linearRampToValueAtTime(Math.max(0.0001, gainVal), now + Math.min(attack, dur * 0.4));
  env.gain.exponentialRampToValueAtTime(0.0001, now + dur);

  src.connect(filter);
  filter.connect(env);
  env.connect(dest);
  src.start(now, offset, dur + 0.02);
}

/** Short pitched oscillator helper. */
function tone(
  ctx: AudioContext,
  dest: AudioNode,
  type: OscillatorType,
  now: number,
  dur: number,
  gainVal: number,
  freqStart: number,
  freqEnd = freqStart,
  attack = 0.006,
): void {
  const osc = ctx.createOscillator();
  osc.type = type;
  osc.frequency.setValueAtTime(Math.max(25, freqStart), now);
  if (freqEnd !== freqStart) osc.frequency.exponentialRampToValueAtTime(Math.max(25, freqEnd), now + dur);

  const env = ctx.createGain();
  env.gain.setValueAtTime(0.0001, now);
  env.gain.linearRampToValueAtTime(Math.max(0.0001, gainVal), now + Math.min(attack, dur * 0.4));
  env.gain.exponentialRampToValueAtTime(0.0001, now + dur);

  osc.connect(env);
  env.connect(dest);
  osc.start(now);
  osc.stop(now + dur + 0.02);
}

/** Plays one chosen one-shot voice and returns its end time in `ctx.currentTime` seconds. */
export function playVoice(
  ctx: AudioContext,
  dest: AudioNode,
  voice: ChosenVoice,
  noise: NoiseBuffers,
  now: number,
): number {
  const { id, gain: g, pan, pitch: p } = voice;
  const out = outputNode(ctx, dest, pan);
  const spec = SOUNDS[id];

  switch (id) {
    // Footsteps by surface underfoot.
    case 'step-road':
      noiseBurst(ctx, out, noise.pink, now, 0.07, g, 'bandpass', 520 * p, 1.4, 0.004);
      tone(ctx, out, 'sine', now, 0.05, g * 0.45, 95 * p, 52 * p, 0.003);
      break;
    case 'step-pavement':
      noiseBurst(ctx, out, noise.white, now, 0.06, g * 0.85, 'bandpass', 1100 * p, 1.8, 0.003);
      tone(ctx, out, 'sine', now, 0.045, g * 0.35, 130 * p, 70 * p, 0.003);
      break;
    case 'step-grass':
      noiseBurst(ctx, out, noise.white, now, 0.10, g * 0.8, 'bandpass', 2400 * p, 0.9, 0.015, 1400 * p);
      noiseBurst(ctx, out, noise.pink, now, 0.08, g * 0.45, 'lowpass', 420 * p, 0.7, 0.01);
      break;
    case 'step-tile':
      noiseBurst(ctx, out, noise.white, now, 0.05, g * 0.9, 'bandpass', 2100 * p, 3.0, 0.002);
      tone(ctx, out, 'triangle', now, 0.04, g * 0.35, 340 * p, 160 * p, 0.002);
      break;
    case 'step-wood':
      noiseBurst(ctx, out, noise.pink, now, 0.08, g * 0.75, 'bandpass', 650 * p, 1.6, 0.004);
      tone(ctx, out, 'triangle', now, 0.07, g * 0.65, 165 * p, 82 * p, 0.003);
      break;
    case 'step-carpet':
      noiseBurst(ctx, out, noise.pink, now, 0.08, g * 0.85, 'lowpass', 380 * p, 0.8, 0.012);
      break;
    case 'step-metal':
      noiseBurst(ctx, out, noise.white, now, 0.09, g * 0.7, 'bandpass', 1800 * p, 3.2, 0.002);
      tone(ctx, out, 'triangle', now, 0.12, g * 0.4, 420 * p, 360 * p, 0.002);
      tone(ctx, out, 'sine', now, 0.11, g * 0.25, 790 * p, 710 * p, 0.002);
      break;
    case 'step-platform':
      noiseBurst(ctx, out, noise.pink, now, 0.075, g * 0.85, 'bandpass', 880 * p, 1.7, 0.003);
      tone(ctx, out, 'sine', now, 0.055, g * 0.4, 115 * p, 60 * p, 0.003);
      break;

    case 'step-glass':
      noiseBurst(ctx, out, noise.white, now, 0.09, g * 0.8, 'bandpass', 4200 * p, 2.2, 0.002, 2800 * p);
      noiseBurst(ctx, out, noise.white, now + 0.05, 0.09, g * 0.5, 'highpass', 5200 * p, 1.2, 0.002);
      break;

    // Doors and lifts.
    case 'door-wood-open':
      tone(ctx, out, 'sawtooth', now, 0.22, g * 0.16, 210 * p, 320 * p, 0.02);
      noiseBurst(ctx, out, noise.pink, now, 0.16, g * 0.55, 'bandpass', 580 * p, 2.2, 0.01);
      break;
    case 'door-wood-shut':
      tone(ctx, out, 'sine', now, 0.14, g * 0.85, 130 * p, 48 * p, 0.003);
      noiseBurst(ctx, out, noise.pink, now, 0.12, g * 0.7, 'lowpass', 480 * p, 1.0, 0.003);
      break;
    case 'door-metal-open':
      noiseBurst(ctx, out, noise.white, now, 0.18, g * 0.55, 'bandpass', 1650 * p, 3.5, 0.006, 1100 * p);
      tone(ctx, out, 'triangle', now, 0.20, g * 0.25, 310 * p, 240 * p, 0.005);
      break;
    case 'door-metal-shut':
      tone(ctx, out, 'triangle', now, 0.18, g * 0.6, 180 * p, 65 * p, 0.002);
      tone(ctx, out, 'sine', now, 0.16, g * 0.3, 520 * p, 420 * p, 0.002);
      noiseBurst(ctx, out, noise.white, now, 0.12, g * 0.6, 'bandpass', 1100 * p, 2.0, 0.002);
      break;
    case 'door-glass-open':
      noiseBurst(ctx, out, noise.white, now, 0.18, g * 0.5, 'bandpass', 2200 * p, 2.4, 0.01, 1600 * p);
      tone(ctx, out, 'sine', now, 0.09, g * 0.22, 920 * p, 780 * p, 0.004);
      break;
    case 'door-glass-shut':
      noiseBurst(ctx, out, noise.white, now, 0.12, g * 0.65, 'bandpass', 1900 * p, 2.8, 0.003);
      tone(ctx, out, 'sine', now, 0.12, g * 0.4, 210 * p, 95 * p, 0.002);
      break;
    case 'door-slide':
      noiseBurst(ctx, out, noise.pink, now, 0.34, g * 0.75, 'bandpass', 760 * p, 2.2, 0.04, 520 * p);
      tone(ctx, out, 'sine', now, 0.30, g * 0.15, 190 * p, 140 * p, 0.04);
      break;
    case 'door-carriage':
      noiseBurst(ctx, out, noise.white, now, 0.36, g * 0.65, 'bandpass', 1200 * p, 1.8, 0.02, 480 * p);
      tone(ctx, out, 'triangle', now, 0.28, g * 0.35, 160 * p, 85 * p, 0.01);
      break;
    case 'door-shutter':
      noiseBurst(ctx, out, noise.white, now, 0.40, g * 0.75, 'bandpass', 950 * p, 1.5, 0.02, 560 * p);
      tone(ctx, out, 'sawtooth', now, 0.36, g * 0.18, 120 * p, 82 * p, 0.02);
      break;
    case 'lift-door':
      noiseBurst(ctx, out, noise.pink, now, 0.30, g * 0.6, 'bandpass', 620 * p, 2.0, 0.04, 440 * p);
      break;
    case 'lift-chime':
      tone(ctx, out, 'sine', now, 0.38, g * 0.55, 880, 880, 0.01);
      tone(ctx, out, 'sine', now + 0.12, 0.32, g * 0.35, 659.25, 659.25, 0.01);
      break;

    // The turned and door beating.
    case 'turned-groan':
    case 'turned-hunt': {
      const hunt = id === 'turned-hunt';
      const dur = hunt ? 0.58 : 0.68;
      const base = (hunt ? 145 : 98) * p;
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(base, now);
      osc.frequency.linearRampToValueAtTime(base * (hunt ? 1.18 : 0.84), now + dur * 0.45);
      osc.frequency.linearRampToValueAtTime(base * (hunt ? 0.76 : 0.72), now + dur);

      const formant = ctx.createBiquadFilter();
      formant.type = 'bandpass';
      formant.frequency.setValueAtTime((hunt ? 520 : 320) * p, now);
      formant.frequency.linearRampToValueAtTime((hunt ? 380 : 240) * p, now + dur);
      formant.Q.value = hunt ? 3.5 : 4.2;

      const env = ctx.createGain();
      env.gain.setValueAtTime(0.0001, now);
      env.gain.linearRampToValueAtTime(g * (hunt ? 0.72 : 0.55), now + 0.09);
      env.gain.exponentialRampToValueAtTime(0.0001, now + dur);

      osc.connect(formant);
      formant.connect(env);
      env.connect(out);
      osc.start(now);
      osc.stop(now + dur + 0.02);

      // Breath rasp layered gently over the formant.
      noiseBurst(ctx, out, noise.pink, now, dur * 0.85, g * (hunt ? 0.32 : 0.18), 'bandpass', (hunt ? 950 : 620) * p, 2.0, 0.06);
      break;
    }
    case 'turned-step':
      noiseBurst(ctx, out, noise.pink, now, 0.12, g * 0.8, 'bandpass', 420 * p, 1.1, 0.02, 260 * p);
      break;
    case 'turned-lurch':
      noiseBurst(ctx, out, noise.pink, now, 0.22, g * 0.7, 'bandpass', 780 * p, 1.8, 0.015, 360 * p);
      tone(ctx, out, 'sawtooth', now, 0.20, g * 0.22, 165 * p, 95 * p, 0.01);
      break;
    case 'door-beat':
      tone(ctx, out, 'sine', now, 0.18, g * 0.9, 105 * p, 42 * p, 0.003);
      noiseBurst(ctx, out, noise.pink, now, 0.16, g * 0.75, 'lowpass', 420 * p, 1.0, 0.004);
      break;
    case 'door-crash':
      tone(ctx, out, 'sine', now, 0.28, g * 0.9, 110 * p, 36 * p, 0.003);
      noiseBurst(ctx, out, noise.white, now, 0.45, g * 0.85, 'bandpass', 1350 * p, 1.1, 0.004, 420 * p);
      noiseBurst(ctx, out, noise.white, now + 0.06, 0.32, g * 0.6, 'highpass', 2200 * p, 0.9, 0.005);
      break;
    case 'door-beat-glass':
      tone(ctx, out, 'sine', now, 0.14, g * 0.75, 170 * p, 80 * p, 0.003);
      noiseBurst(ctx, out, noise.white, now + 0.01, 0.20, g * 0.5, 'bandpass', 2600 * p, 6, 0.004);
      break;
    case 'glass-break':
      noiseBurst(ctx, out, noise.white, now, 0.16, g * 0.8, 'highpass', 2600 * p, 0.8, 0.002);
      noiseBurst(ctx, out, noise.white, now + 0.07, 0.48, g * 0.55, 'bandpass', 5200 * p, 3, 0.01, 3400 * p);
      tone(ctx, out, 'triangle', now + 0.05, 0.22, g * 0.2, 2900 * p, 2500 * p, 0.002);
      tone(ctx, out, 'triangle', now + 0.16, 0.24, g * 0.15, 3700 * p, 3300 * p, 0.002);
      break;
    case 'body-fall':
      tone(ctx, out, 'sine', now, 0.22, g * 0.85, 88 * p, 34 * p, 0.005);
      noiseBurst(ctx, out, noise.pink, now, 0.20, g * 0.65, 'lowpass', 320 * p, 0.8, 0.006);
      break;

    // Fighting.
    case 'swing-light':
      noiseBurst(ctx, out, noise.white, now, 0.14, g * 0.65, 'bandpass', 1400 * p, 1.8, 0.02, 520 * p);
      break;
    case 'swing-heavy':
      noiseBurst(ctx, out, noise.pink, now, 0.22, g * 0.8, 'bandpass', 720 * p, 1.5, 0.03, 240 * p);
      break;
    case 'shove':
      noiseBurst(ctx, out, noise.pink, now, 0.16, g * 0.75, 'lowpass', 520 * p, 0.9, 0.01);
      tone(ctx, out, 'sine', now, 0.10, g * 0.4, 120 * p, 64 * p, 0.005);
      break;
    case 'kick':
      noiseBurst(ctx, out, noise.pink, now, 0.14, g * 0.7, 'bandpass', 640 * p, 1.3, 0.01, 280 * p);
      tone(ctx, out, 'sine', now, 0.11, g * 0.55, 135 * p, 52 * p, 0.004);
      break;
    case 'hit-blunt':
      tone(ctx, out, 'sine', now, 0.14, g * 0.9, 145 * p, 46 * p, 0.002);
      noiseBurst(ctx, out, noise.pink, now, 0.11, g * 0.75, 'lowpass', 680 * p, 1.1, 0.002);
      break;
    case 'hit-blade':
      noiseBurst(ctx, out, noise.white, now, 0.13, g * 0.8, 'bandpass', 2400 * p, 2.2, 0.002, 900 * p);
      tone(ctx, out, 'triangle', now, 0.08, g * 0.35, 320 * p, 120 * p, 0.002);
      break;
    case 'hit-clang':
      tone(ctx, out, 'triangle', now, 0.28, g * 0.5, 620 * p, 580 * p, 0.002);
      tone(ctx, out, 'sine', now, 0.26, g * 0.35, 1180 * p, 1110 * p, 0.002);
      noiseBurst(ctx, out, noise.white, now, 0.12, g * 0.65, 'bandpass', 1800 * p, 2.5, 0.002);
      break;
    case 'hit-shove':
      tone(ctx, out, 'sine', now, 0.12, g * 0.8, 110 * p, 50 * p, 0.003);
      noiseBurst(ctx, out, noise.pink, now, 0.12, g * 0.6, 'lowpass', 420 * p, 0.9, 0.004);
      break;
    case 'hit-kick':
      tone(ctx, out, 'sine', now, 0.14, g * 0.85, 125 * p, 44 * p, 0.002);
      noiseBurst(ctx, out, noise.pink, now, 0.12, g * 0.7, 'lowpass', 520 * p, 1.0, 0.003);
      break;
    case 'held-grab':
      noiseBurst(ctx, out, noise.pink, now, 0.20, g * 0.8, 'bandpass', 650 * p, 1.3, 0.01, 320 * p);
      tone(ctx, out, 'sine', now, 0.14, g * 0.5, 95 * p, 58 * p, 0.005);
      break;
    case 'held-free':
      noiseBurst(ctx, out, noise.white, now, 0.20, g * 0.7, 'bandpass', 980 * p, 1.4, 0.008, 420 * p);
      tone(ctx, out, 'sine', now, 0.14, g * 0.55, 140 * p, 72 * p, 0.004);
      break;
    case 'wound-bite':
      noiseBurst(ctx, out, noise.white, now, 0.14, g * 0.85, 'bandpass', 1500 * p, 1.8, 0.003, 550 * p);
      tone(ctx, out, 'sawtooth', now, 0.16, g * 0.32, 180 * p, 70 * p, 0.003);
      break;
    case 'wound-hit':
      tone(ctx, out, 'sine', now, 0.14, g * 0.8, 120 * p, 48 * p, 0.003);
      noiseBurst(ctx, out, noise.pink, now, 0.12, g * 0.6, 'lowpass', 520 * p, 1.0, 0.003);
      break;
    case 'struggle':
      noiseBurst(ctx, out, noise.pink, now, 0.18, g * 0.75, 'bandpass', 520 * p, 1.2, 0.015, 340 * p);
      break;
    case 'weapon-break':
      noiseBurst(ctx, out, noise.white, now, 0.24, g * 0.8, 'bandpass', 1800 * p, 2.0, 0.002, 720 * p);
      tone(ctx, out, 'triangle', now, 0.12, g * 0.45, 420 * p, 140 * p, 0.002);
      break;

    // Locks, and what opens them.
    case 'lock-rattle':
      for (const [at, k] of [[0, 1], [0.08, 0.8], [0.15, 0.9]] as const) {
        noiseBurst(ctx, out, noise.white, now + at, 0.06, g * 0.6 * k, 'bandpass', 1700 * p, 3.2, 0.002);
        tone(ctx, out, 'triangle', now + at, 0.05, g * 0.35 * k, 260 * p, 150 * p, 0.002);
      }
      break;
    case 'lock-turn':
      noiseBurst(ctx, out, noise.white, now, 0.04, g * 0.7, 'bandpass', 2700 * p, 4, 0.001);
      noiseBurst(ctx, out, noise.white, now + 0.09, 0.05, g * 0.85, 'bandpass', 1500 * p, 3, 0.001);
      tone(ctx, out, 'triangle', now + 0.09, 0.06, g * 0.4, 340 * p, 190 * p, 0.002);
      break;
    case 'lock-pick':
      for (const [at, k] of [[0, 1], [0.07, 1.25], [0.16, 0.9]] as const) noiseBurst(ctx, out, noise.white, now + at, 0.03, g * 0.7, 'bandpass', 4100 * k * p, 9, 0.001);
      break;
    case 'lock-snap':
      noiseBurst(ctx, out, noise.white, now, 0.05, g * 0.8, 'highpass', 3000 * p, 1.2, 0.001);
      tone(ctx, out, 'triangle', now, 0.07, g * 0.5, 2300 * p, 1100 * p, 0.001);
      break;
    case 'lock-pry':
      tone(ctx, out, 'sawtooth', now, 0.32, g * 0.2, 150 * p, 235 * p, 0.03);
      noiseBurst(ctx, out, noise.pink, now, 0.30, g * 0.55, 'bandpass', 820 * p, 3, 0.03, 1300 * p);
      noiseBurst(ctx, out, noise.white, now + 0.28, 0.12, g * 0.9, 'bandpass', 1500 * p, 1.6, 0.002, 700 * p);
      break;
    case 'lock-knock':
      for (const at of [0, 0.14, 0.28]) {
        tone(ctx, out, 'sine', now + at, 0.08, g * 0.8, 230 * p, 130 * p, 0.002);
        noiseBurst(ctx, out, noise.pink, now + at, 0.05, g * 0.6, 'bandpass', 760 * p, 1.6, 0.002);
      }
      break;

    // Climbing: hands and feet on rungs, on a rope and on a sill, and what is set up for it.
    case 'climb-ladder':
      tone(ctx, out, 'triangle', now, 0.12, g * 0.5, 620 * p, 480 * p, 0.002);
      tone(ctx, out, 'sine', now, 0.08, g * 0.4, 210 * p, 160 * p, 0.002);
      noiseBurst(ctx, out, noise.white, now, 0.05, g * 0.5, 'bandpass', 2100 * p, 2.2, 0.001);
      break;
    case 'climb-rope':
      noiseBurst(ctx, out, noise.pink, now, 0.24, g * 0.9, 'bandpass', 900 * p, 1.6, 0.05, 1500 * p);
      noiseBurst(ctx, out, noise.pink, now + 0.05, 0.12, g * 0.5, 'lowpass', 380 * p, 0.8, 0.02);
      break;
    case 'climb-sill':
      noiseBurst(ctx, out, noise.pink, now, 0.10, g * 1.0, 'lowpass', 460 * p, 0.8, 0.003);
      noiseBurst(ctx, out, noise.pink, now + 0.04, 0.12, g * 0.5, 'bandpass', 1300 * p, 1.2, 0.03);
      break;
    case 'climb-land':
      noiseBurst(ctx, out, noise.pink, now, 0.14, g * 1.1, 'lowpass', 320 * p, 0.8, 0.002);
      tone(ctx, out, 'sine', now, 0.1, g * 0.5, 130 * p, 70 * p, 0.002);
      break;
    case 'ladder-set':
      for (const [at, f] of [[0, 540], [0.16, 610], [0.27, 420]] as const) {
        tone(ctx, out, 'triangle', now + at, 0.14, g * 0.45, f * p, f * 0.8 * p, 0.002);
        noiseBurst(ctx, out, noise.white, now + at, 0.05, g * 0.5, 'bandpass', 2300 * p, 2, 0.001);
      }
      break;
    case 'ladder-fall':
      for (const [at, f, how] of [[0, 380, 1], [0.13, 520, 0.8], [0.26, 450, 0.6], [0.42, 600, 0.4], [0.55, 560, 0.25]] as const) {
        tone(ctx, out, 'triangle', now + at, 0.2, g * 0.5 * how, f * p, f * 0.75 * p, 0.002);
        noiseBurst(ctx, out, noise.white, now + at, 0.08, g * 0.8 * how, 'bandpass', 1800 * p, 1.4, 0.001);
      }
      break;
    case 'rope-tie':
      for (const at of [0, 0.18]) noiseBurst(ctx, out, noise.pink, now + at, 0.18, g * 0.8, 'bandpass', 1100 * p, 1.8, 0.04, 700 * p);
      break;
    case 'pane-open':
    case 'pane-shut':
      noiseBurst(ctx, out, noise.pink, now, id === 'pane-open' ? 0.28 : 0.14, g * 0.6, 'bandpass', (id === 'pane-open' ? 700 : 1100) * p, 2.4, 0.04, 1000 * p);
      noiseBurst(ctx, out, noise.pink, now + (id === 'pane-open' ? 0.02 : 0.12), 0.08, g * 0.9, 'lowpass', 520 * p, 0.8, 0.002);
      tone(ctx, out, 'triangle', now + (id === 'pane-open' ? 0.02 : 0.12), 0.05, g * 0.35, 760 * p, 520 * p, 0.001);
      break;

    // Guns: a crack, the push of it, and what comes back from the houses.
    case 'car-door':
      tone(ctx, out, 'sine', now, 0.12, g * 0.9, 150 * p, 62 * p, 0.002);
      noiseBurst(ctx, out, noise.pink, now, 0.16, g * 0.7, 'bandpass', 620 * p, 1.2, 0.002, 240 * p);
      noiseBurst(ctx, out, noise.white, now + 0.02, 0.05, g * 0.3, 'highpass', 2400 * p, 0.8, 0.002);
      break;
    case 'car-chirp':
      for (const at of [0, 0.14]) tone(ctx, out, 'square', now + at, 0.07, g * 0.3, 2100 * p, 2300 * p, 0.003);
      break;
    case 'engine-crank':
      for (let i = 0; i < 5; i++) {
        tone(ctx, out, 'sawtooth', now + i * 0.11, 0.09, g * 0.34, (120 + i * 8) * p, 84 * p, 0.006);
        noiseBurst(ctx, out, noise.pink, now + i * 0.11, 0.08, g * 0.3, 'bandpass', 900 * p, 1.4, 0.004);
      }
      tone(ctx, out, 'sawtooth', now + 0.55, 0.2, g * 0.42, 70 * p, 130 * p, 0.02);
      break;
    case 'engine-off':
      tone(ctx, out, 'sawtooth', now, 0.42, g * 0.36, 96 * p, 34 * p, 0.01);
      noiseBurst(ctx, out, noise.pink, now + 0.05, 0.4, g * 0.3, 'lowpass', 700 * p, 0.8, 0.02, 160 * p);
      break;
    case 'horn':
      for (const hz of [392, 494]) tone(ctx, out, 'square', now, 0.6, g * 0.2, hz * p, hz * p, 0.012);
      tone(ctx, out, 'sawtooth', now, 0.6, g * 0.2, 196 * p, 196 * p, 0.012);
      break;
    case 'crash':
      tone(ctx, out, 'sine', now, 0.26, g, 96 * p, 30 * p, 0.001);
      noiseBurst(ctx, out, noise.white, now, 0.4, g * 0.9, 'bandpass', 900 * p, 0.8, 0.002, 260 * p);
      noiseBurst(ctx, out, noise.white, now + 0.04, 0.6, g * 0.45, 'bandpass', 3100 * p, 2.4, 0.004, 1500 * p);
      for (const [at, hz] of [[0.1, 1240], [0.21, 880], [0.33, 1510]] as const) tone(ctx, out, 'triangle', now + at, 0.2, g * 0.14, hz * p, hz * 0.94 * p, 0.002);
      break;
    case 'bump':
      tone(ctx, out, 'sine', now, 0.14, g * 0.9, 130 * p, 54 * p, 0.002);
      noiseBurst(ctx, out, noise.pink, now, 0.16, g * 0.6, 'bandpass', 1100 * p, 1, 0.003, 500 * p);
      break;
    case 'tyre-burst':
      noiseBurst(ctx, out, noise.white, now, 0.08, g, 'highpass', 700 * p, 0.7, 0.001);
      noiseBurst(ctx, out, noise.pink, now + 0.05, 0.45, g * 0.5, 'highpass', 2600 * p, 0.8, 0.01);
      break;
    case 'tyre-skid':
      noiseBurst(ctx, out, noise.white, now, 0.45, g * 0.5, 'bandpass', 1500 * p, 9, 0.03, 1180 * p);
      tone(ctx, out, 'sawtooth', now, 0.42, g * 0.1, 940 * p, 760 * p, 0.03);
      break;
    case 'train-bell':
      for (const at of [0, 0.3, 0.6]) {
        tone(ctx, out, 'triangle', now + at, 0.4, g * 0.5, 1180 * p, 1170 * p, 0.002);
        tone(ctx, out, 'sine', now + at, 0.3, g * 0.3, 2790 * p, 2780 * p, 0.002);
      }
      break;
    case 'shot-pistol':
      noiseBurst(ctx, out, noise.white, now, 0.09, g, 'highpass', 900 * p, 0.7, 0.001);
      tone(ctx, out, 'sine', now, 0.14, g * 0.9, 190 * p, 48 * p, 0.001);
      noiseBurst(ctx, out, noise.pink, now + 0.05, 0.46, g * 0.42, 'lowpass', 1300 * p, 0.7, 0.01, 260 * p);
      break;
    case 'shot-shotgun':
      noiseBurst(ctx, out, noise.white, now, 0.14, g, 'lowpass', 3200 * p, 0.7, 0.001, 700 * p);
      tone(ctx, out, 'sine', now, 0.24, g, 120 * p, 34 * p, 0.001);
      noiseBurst(ctx, out, noise.pink, now + 0.06, 0.70, g * 0.55, 'lowpass', 900 * p, 0.7, 0.01, 160 * p);
      break;
    case 'shot-rifle':
      noiseBurst(ctx, out, noise.white, now, 0.07, g, 'highpass', 1700 * p, 0.8, 0.001);
      tone(ctx, out, 'sine', now, 0.18, g, 160 * p, 38 * p, 0.001);
      noiseBurst(ctx, out, noise.pink, now + 0.08, 0.84, g * 0.5, 'lowpass', 1700 * p, 0.7, 0.02, 200 * p);
      break;
    case 'gun-empty':
      noiseBurst(ctx, out, noise.white, now, 0.04, g * 0.9, 'bandpass', 2900 * p, 5, 0.001);
      break;
    case 'gun-load':
      noiseBurst(ctx, out, noise.white, now, 0.04, g * 0.7, 'bandpass', 2300 * p, 4, 0.001);
      noiseBurst(ctx, out, noise.white, now + 0.08, 0.05, g * 0.9, 'bandpass', 1450 * p, 3, 0.001);
      break;

    // Hands, switches, body and power transitions.
    case 'hand-rummage':
      noiseBurst(ctx, out, noise.white, now, 0.14, g * 0.65, 'bandpass', 1450 * p, 1.4, 0.02, 900 * p);
      noiseBurst(ctx, out, noise.pink, now + 0.12, 0.16, g * 0.55, 'bandpass', 950 * p, 1.2, 0.02, 650 * p);
      break;
    case 'hand-eat':
      noiseBurst(ctx, out, noise.white, now, 0.09, g * 0.65, 'bandpass', 1700 * p, 2.0, 0.008, 1100 * p);
      noiseBurst(ctx, out, noise.pink, now + 0.10, 0.10, g * 0.5, 'bandpass', 1200 * p, 1.8, 0.008);
      break;
    case 'hand-drink':
      tone(ctx, out, 'sine', now, 0.11, g * 0.45, 280 * p, 420 * p, 0.02);
      tone(ctx, out, 'sine', now + 0.12, 0.12, g * 0.4, 240 * p, 380 * p, 0.02);
      noiseBurst(ctx, out, noise.pink, now, 0.22, g * 0.25, 'bandpass', 900 * p, 2.0, 0.03);
      break;
    case 'hand-pour':
      noiseBurst(ctx, out, noise.white, now, 0.32, g * 0.7, 'bandpass', 1600 * p, 2.5, 0.04, 2400 * p);
      break;
    case 'hand-stove':
      noiseBurst(ctx, out, noise.white, now, 0.34, g * 0.65, 'highpass', 2600 * p, 0.8, 0.03);
      noiseBurst(ctx, out, noise.pink, now, 0.34, g * 0.45, 'bandpass', 540 * p, 1.5, 0.04);
      break;
    case 'hand-bandage':
      noiseBurst(ctx, out, noise.white, now, 0.24, g * 0.6, 'bandpass', 1900 * p, 1.1, 0.04, 1300 * p);
      break;
    case 'bag-zip':
      noiseBurst(ctx, out, noise.white, now, 0.18, g * 0.7, 'bandpass', 2600 * p, 4.5, 0.01, 4200 * p);
      break;
    case 'switch-click':
      noiseBurst(ctx, out, noise.white, now, 0.035, g * 0.8, 'bandpass', 3200 * p, 2.4, 0.001);
      tone(ctx, out, 'triangle', now, 0.03, g * 0.35, 900 * p, 450 * p, 0.001);
      break;
    case 'breath-pant':
      noiseBurst(ctx, out, noise.pink, now, 0.38, g * 0.7, 'bandpass', 720 * p, 1.8, 0.06, 460 * p);
      break;
    case 'power-down':
      tone(ctx, out, 'sawtooth', now, 1.0, g * 0.25, 220, 48, 0.02);
      tone(ctx, out, 'sine', now, 0.95, g * 0.45, 110, 32, 0.02);
      break;
    case 'power-up':
      tone(ctx, out, 'sine', now, 0.55, g * 0.4, 52, 100, 0.08);
      tone(ctx, out, 'triangle', now, 0.55, g * 0.25, 156, 300, 0.08);
      break;

    // Screen / UI.
    case 'ui-tick':
      tone(ctx, out, 'sine', now, 0.03, g * 0.7, 740 * p, 520 * p, 0.002);
      break;
    case 'ui-death':
      tone(ctx, out, 'sine', now, 1.5, g * 0.65, 146.8, 82.4, 0.08);
      tone(ctx, out, 'triangle', now, 1.3, g * 0.25, 110, 65.4, 0.12);
      break;
    case 'ui-wake':
      tone(ctx, out, 'sine', now, 0.85, g * 0.5, 196, 293.66, 0.14);
      break;
  }

  return now + spec.duration;
}

/** A continuously running ambient bed that fades smoothly in and out. */
export interface BedHandle {
  readonly id: BedId;
  gain: number;
  set(gain: number, filterHz?: number): void;
  stop(): void;
}

/** Creates a looping Web Audio bed for `id`, connected to `dest`. */
export function createBed(ctx: AudioContext, dest: AudioNode, noise: NoiseBuffers, id: BedId): BedHandle {
  const out = ctx.createGain();
  out.gain.value = 0.0001;
  out.connect(dest);

  const stops: (() => void)[] = [];
  let filter: BiquadFilterNode | null = null;
  let lfo: OscillatorNode | null = null;

  if (id === 'rain') {
    const src = ctx.createBufferSource();
    src.buffer = noise.white;
    src.loop = true;
    filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 1800;
    filter.Q.value = 0.65;
    src.connect(filter);
    filter.connect(out);
    src.start();
    stops.push(() => src.stop());
  } else if (id === 'wind') {
    const src = ctx.createBufferSource();
    src.buffer = noise.pink;
    src.loop = true;
    filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 360;
    filter.Q.value = 1.6;
    lfo = ctx.createOscillator();
    lfo.type = 'sine';
    lfo.frequency.value = 0.18;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 110;
    lfo.connect(lfoGain);
    lfoGain.connect(filter.frequency);
    src.connect(filter);
    filter.connect(out);
    src.start();
    lfo.start();
    stops.push(() => src.stop(), () => lfo?.stop());
  } else if (id === 'hum') {
    const osc1 = ctx.createOscillator();
    osc1.type = 'sine';
    osc1.frequency.value = 50;
    const osc2 = ctx.createOscillator();
    // What a small speaker can give of it are the tones above.
    osc2.type = 'sawtooth';
    osc2.frequency.value = 100;
    const g2 = ctx.createGain();
    g2.gain.value = 0.8;
    filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 420;
    osc1.connect(filter);
    osc2.connect(g2);
    g2.connect(filter);
    filter.connect(out);
    osc1.start();
    osc2.start();
    stops.push(() => osc1.stop(), () => osc2.stop());
  } else if (id === 'escalator') {
    const src = ctx.createBufferSource();
    src.buffer = noise.pink;
    src.loop = true;
    filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 260;
    filter.Q.value = 1.4;
    const hum = ctx.createOscillator();
    hum.type = 'sawtooth';
    hum.frequency.value = 64;
    const hg = ctx.createGain();
    hg.gain.value = 0.18;
    src.connect(filter);
    hum.connect(hg);
    hg.connect(filter);
    filter.connect(out);
    src.start();
    hum.start();
    stops.push(() => src.stop(), () => hum.stop());
  } else if (id === 'tap') {
    const src = ctx.createBufferSource();
    src.buffer = noise.white;
    src.loop = true;
    filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 1900;
    filter.Q.value = 1.3;
    src.connect(filter);
    filter.connect(out);
    src.start();
    stops.push(() => src.stop());
  } else if (id === 'breath') {
    const src = ctx.createBufferSource();
    src.buffer = noise.pink;
    src.loop = true;
    filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 620;
    filter.Q.value = 1.8;
    const mod = ctx.createGain();
    mod.gain.value = 0.5;
    lfo = ctx.createOscillator();
    lfo.type = 'sine';
    lfo.frequency.value = 0.9;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 0.45;
    lfo.connect(lfoGain);
    lfoGain.connect(mod.gain);
    src.connect(filter);
    filter.connect(mod);
    mod.connect(out);
    src.start();
    lfo.start();
    stops.push(() => src.stop(), () => lfo?.stop());
  } else if (id === 'heartbeat') {
    const src = ctx.createBufferSource();
    src.buffer = heartBeat(ctx);
    src.loop = true;
    src.connect(out);
    src.start();
    stops.push(() => src.stop());
  }

  /** Oscillators that go up and down with an engine, each at so many times its tone. */
  const turning: { osc: OscillatorNode; times: number }[] = [];
  if (id === 'motor') {
    // The low tone is felt in the hands of whoever has good speakers; what a tablet gives is what lies above it.
    filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 700;
    filter.Q.value = 0.9;
    for (const [type, times, loud] of [['sawtooth', 1, 0.5], ['square', 2, 0.22], ['sawtooth', 4.02, 0.12]] as const) {
      const osc = ctx.createOscillator();
      osc.type = type;
      osc.frequency.value = 60 * times;
      const own = ctx.createGain();
      own.gain.value = loud;
      osc.connect(own);
      own.connect(filter);
      osc.start();
      turning.push({ osc, times });
      stops.push(() => osc.stop());
    }
    filter.connect(out);
  } else if (id === 'wheels') {
    const src = ctx.createBufferSource();
    src.buffer = noise.pink;
    src.loop = true;
    filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 500;
    filter.Q.value = 0.7;
    src.connect(filter);
    filter.connect(out);
    src.start();
    stops.push(() => src.stop());
  }

  let currentGain = 0;
  return {
    id,
    get gain() {
      return currentGain;
    },
    set(gain, filterHz) {
      currentGain = Math.max(0, Math.min(1, gain));
      const now = ctx.currentTime;
      out.gain.setTargetAtTime(Math.max(0.0001, currentGain), now, 0.16);
      if (turning.length > 0 && filterHz !== undefined) {
        for (const { osc, times } of turning) osc.frequency.setTargetAtTime(filterHz * times, now, 0.09);
        filter?.frequency.setTargetAtTime(420 + filterHz * 7, now, 0.12);
      } else if (filter && filterHz !== undefined) {
        filter.frequency.setTargetAtTime(Math.max(60, filterHz), now, 0.16);
      }
    },
    stop() {
      for (const s of stops) {
        try {
          s();
        } catch {
          // Already stopped.
        }
      }
      try {
        out.disconnect();
      } catch {
        // Already disconnected.
      }
    },
  };
}
