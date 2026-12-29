import { type BedId, BEDS, MAX_VOICES, SOUND_DEFAULTS, type SoundId } from '../../content/sounds.ts';
import { type ChosenVoice, chooseVoicesInto, type Listener, type SoundRequest } from './choose.ts';
import { type BedHandle, createBed, createNoiseBuffers, type NoiseBuffers, playVoice } from './synth.ts';

/**
 * Thin Web Audio engine.
 * - Creates and resumes the AudioContext only on the first user touch/key, and resumes on page return.
 * - Routes all voices and beds through master gain and a DynamicsCompressorNode limiter.
 * - Enforces at most `MAX_VOICES` (24) simultaneous voices + active beds, with zero per-frame allocations at rest.
 * - Never throws or blocks play if Web Audio is unavailable or disallowed.
 */

export interface PlayingSound {
  id: string;
  kind: 'voice' | 'bed';
  gain: number;
}

export interface SoundEngine {
  /** Must be called from what the browser counts as a gesture: for a finger that is when it is lifted, not when it comes down. */
  unlock(): void;
  /** Attaches first-gesture and visibilitychange listeners; returns an unsubscribe callback. */
  attach(target?: Window & typeof globalThis): () => void;
  /** Queues a sound to be played on the next `flush`, or plays immediately when `flush` is not used. */
  queue(req: SoundRequest): void;
  /** Plays an immediate non-positional sound (e.g. UI tick, death, wake). */
  playNow(id: SoundId, gain?: number, pitch?: number): void;
  /** Resolves queued requests against `listener`, enforces the 24-voice cap, and triggers audio. */
  flush(listener: Listener): void;
  /** Sets target gain (0..1) and optional filter cutoff for a looping ambient bed. */
  setBed(id: BedId, gain: number, filterHz?: number): void;
  /** Fades all beds to silence (e.g. when leaving a world or pausing). */
  silenceBeds(): void;
  isMuted(): boolean;
  setMuted(muted: boolean): void;
  volume(): number;
  setVolume(volume: number): void;
  /** Currently audible voices and beds, for `?debug=1` inspection and tests. */
  sounds(): PlayingSound[];
  /** Total active voices + active beds (always <= 24). */
  voiceCount(): number;
  dispose(): void;
}

/** What sounds once has these; the rest are for the beds, so that one can always begin and all together stay within the limit. */
const ONCE = MAX_VOICES - BEDS.length;

interface ActiveSlot {
  id: SoundId;
  gain: number;
  until: number;
}

/** Safari lets sound begin only in the end of a touch or a click; `pointerdown` counts for a mouse alone. */
const GESTURES = ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown'] as const;
const DEFAULT_LISTENER: Listener = { x: 0, z: 0, floor: null, building: null, yaw: 0 };

function getAudioContextCtor(): (new () => AudioContext) | null {
  const g = globalThis as unknown as { AudioContext?: new () => AudioContext; webkitAudioContext?: new () => AudioContext };
  return g.AudioContext ?? g.webkitAudioContext ?? null;
}

export function createSoundEngine(initial: { muted?: boolean; volume?: number } = {}): SoundEngine {
  let ctx: AudioContext | null = null;
  let master: GainNode | null = null;
  let limiter: DynamicsCompressorNode | null = null;
  let noise: NoiseBuffers | null = null;
  let unlocked = false;
  let hidden = false;
  let muted = initial.muted ?? SOUND_DEFAULTS.muted;
  let vol = Math.max(0, Math.min(1, initial.volume ?? SOUND_DEFAULTS.volume));

  /** Pre-allocated active one-shot voice slots (never exceeds MAX_VOICES). */
  const active: ActiveSlot[] = [];
  /** Pre-allocated scratch buffers so `flush` allocates nothing per frame at rest. */
  const pending: SoundRequest[] = [];
  const chosen: ChosenVoice[] = [];
  const beds = new Map<BedId, BedHandle>();
  const bedTargets = new Map<BedId, { gain: number; filterHz?: number | undefined }>();

  const applyMaster = (): void => {
    if (!ctx || !master) return;
    try {
      const target = muted || hidden ? 0 : vol;
      master.gain.setTargetAtTime(target, ctx.currentTime, 0.03);
    } catch {
      // Ignore Web Audio errors.
    }
  };

  const ensureContext = (): boolean => {
    if (ctx) return true;
    const Ctor = getAudioContextCtor();
    if (!Ctor) return false;
    try {
      ctx = new Ctor();
      master = ctx.createGain();
      master.gain.value = muted || hidden ? 0 : vol;
      limiter = ctx.createDynamicsCompressor();
      limiter.threshold.value = -6;
      limiter.knee.value = 12;
      limiter.ratio.value = 12;
      limiter.attack.value = 0.003;
      limiter.release.value = 0.12;
      master.connect(limiter);
      limiter.connect(ctx.destination);
      noise = createNoiseBuffers(ctx);
      return true;
    } catch {
      ctx = null;
      master = null;
      limiter = null;
      noise = null;
      return false;
    }
  };

  const pruneActive = (now: number): void => {
    let write = 0;
    for (let i = 0; i < active.length; i++) {
      const slot = active[i] as ActiveSlot;
      if (slot.until > now) active[write++] = slot;
    }
    active.length = write;
  };

  const activeBedCount = (): number => {
    let n = 0;
    for (const b of beds.values()) if (b.gain > 0.005) n++;
    return n;
  };

  const syncBeds = (): void => {
    if (!ctx || !master || !noise || muted || hidden) return;
    for (const [id, spec] of bedTargets) {
      let handle = beds.get(id);
      if (!handle) {
        if (spec.gain <= 0.005) continue;
        try {
          handle = createBed(ctx, master, noise, id);
          beds.set(id, handle);
        } catch {
          continue;
        }
      }
      try {
        handle.set(spec.gain, spec.filterHz);
      } catch {
        // Ignore.
      }
    }
  };

  /** Safari also has a state `interrupted`, after a call or another app, that the types do not know. */
  const isAsleep = (): boolean => ctx !== null && ctx.state !== 'running' && ctx.state !== 'closed';
  const wake = (): void => {
    try {
      if (isAsleep()) void ctx?.resume().catch(() => undefined);
    } catch {
      // Never block play.
    }
  };
  const unlock = (): void => {
    unlocked = true;
    if (!ensureContext() || !isAsleep()) return;
    wake();
    applyMaster();
    syncBeds();
  };

  const triggerChosen = (voice: ChosenVoice): void => {
    if (muted || hidden || !ctx || !master || !noise) return;
    if (isAsleep()) return;
    try {
      const now = ctx.currentTime;
      const until = playVoice(ctx, master, voice, noise, now);
      if (active.length < MAX_VOICES) {
        active.push({ id: voice.id, gain: voice.gain, until });
      }
    } catch {
      // Never throw.
    }
  };

  const flush = (listener: Listener): void => {
    if (pending.length === 0) return;
    if (muted || hidden || !ctx || !master || !noise) {
      pending.length = 0;
      return;
    }
    const now = ctx.currentTime;
    pruneActive(now);
    const count = chooseVoicesInto(pending, listener, chosen, active.length, ONCE);
    pending.length = 0;
    for (let i = 0; i < count; i++) {
      triggerChosen(chosen[i] as ChosenVoice);
    }
  };

  return {
    unlock,
    attach(target = globalThis as Window & typeof globalThis) {
      const onGesture = (): void => unlock();
      const onVis = (): void => {
        hidden = typeof document !== 'undefined' && document.visibilityState === 'hidden';
        if (!hidden && unlocked) wake();
        applyMaster();
        if (!hidden) syncBeds();
      };
      // On the way down, so that nobody who stops an event keeps it from here.
      for (const kind of GESTURES) target.addEventListener?.(kind, onGesture, { passive: true, capture: true });
      target.addEventListener?.('pageshow', onVis, { passive: true });
      if (typeof document !== 'undefined') document.addEventListener('visibilitychange', onVis);
      return () => {
        for (const kind of GESTURES) target.removeEventListener?.(kind, onGesture, { capture: true });
        target.removeEventListener?.('pageshow', onVis);
        if (typeof document !== 'undefined') document.removeEventListener('visibilitychange', onVis);
      };
    },
    queue(req) {
      if (muted || hidden) return;
      // Cap pending queue defensively so a single burst frame cannot grow unbounded.
      if (pending.length < 64) pending.push(req);
    },
    playNow(id, gain = 1, pitch = 1) {
      if (muted || hidden || !ctx || !master || !noise) return;
      const now = ctx.currentTime;
      pruneActive(now);
      const count = chooseVoicesInto([{ id, gain, pitch }], DEFAULT_LISTENER, chosen, active.length, ONCE);
      if (count > 0) triggerChosen(chosen[0] as ChosenVoice);
    },
    flush,
    setBed(id, gain, filterHz) {
      const clamped = Math.max(0, Math.min(1, gain));
      const prev = bedTargets.get(id);
      if (prev && prev.filterHz === filterHz && (prev.gain === clamped || (clamped > 0 && Math.abs(prev.gain - clamped) < 0.005))) return;
      if (prev) {
        prev.gain = clamped;
        prev.filterHz = filterHz;
      } else bedTargets.set(id, { gain: clamped, filterHz });
      if (!ctx || !master || !noise || muted || hidden) return;
      let handle = beds.get(id);
      if (!handle) {
        if (clamped <= 0.005) return;
        try {
          handle = createBed(ctx, master, noise, id);
          beds.set(id, handle);
        } catch {
          return;
        }
      }
      try {
        handle.set(clamped, filterHz);
      } catch {
        // Ignore.
      }
    },
    silenceBeds() {
      for (const [id, spec] of bedTargets) {
        if (spec.gain === 0) continue;
        spec.gain = 0;
        const handle = beds.get(id);
        if (handle) {
          try {
            handle.set(0);
          } catch {
            // Ignore.
          }
        }
      }
    },
    isMuted: () => muted,
    setMuted(next) {
      muted = next;
      applyMaster();
      if (!muted) syncBeds();
    },
    volume: () => vol,
    setVolume(next) {
      vol = Math.max(0, Math.min(1, next));
      applyMaster();
    },
    sounds() {
      const out: PlayingSound[] = [];
      if (ctx) pruneActive(ctx.currentTime);
      for (let i = 0; i < active.length; i++) {
        const s = active[i] as ActiveSlot;
        out.push({ id: s.id, kind: 'voice', gain: Number(s.gain.toFixed(3)) });
      }
      for (const b of beds.values()) {
        if (b.gain > 0.005) out.push({ id: `bed-${b.id}`, kind: 'bed', gain: Number(b.gain.toFixed(3)) });
      }
      return out;
    },
    voiceCount() {
      if (ctx) pruneActive(ctx.currentTime);
      return active.length + activeBedCount();
    },
    dispose() {
      for (const b of beds.values()) b.stop();
      beds.clear();
      bedTargets.clear();
      active.length = 0;
      pending.length = 0;
      if (ctx) {
        try {
          void ctx.close().catch(() => undefined);
        } catch {
          // Ignore.
        }
        ctx = null;
        master = null;
        limiter = null;
        noise = null;
      }
    },
  };
}
