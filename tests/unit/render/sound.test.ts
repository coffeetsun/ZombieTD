import { afterEach, describe, expect, test, vi } from 'vitest';
import { BEDS, KEPT_FREE, MAX_VOICES } from '../../../src/content/sounds.ts';
import { attenuation, chooseVoices, createSoundEngine, type Listener, panFor, separation, type SoundRequest } from '../../../src/render/sound/index.ts';

const origin: Listener = { x: 0, z: 0, floor: null, building: null, yaw: 0 };

describe('panFor', () => {
  test('pans right for +x and left for -x when yaw is 0', () => {
    expect(panFor(origin, 10, 0)).toBeGreaterThan(0.8);
    expect(panFor(origin, -10, 0)).toBeLessThan(-0.8);
    expect(panFor(origin, 0, 10)).toBeCloseTo(0, 5);
  });

  test('rotates stereo pan with camera yaw', () => {
    const turned: Listener = { ...origin, yaw: Math.PI / 2 };
    // At yaw = pi/2, right vector is (cos(pi/2), -sin(pi/2)) = (0, -1).
    expect(panFor(turned, 0, -10)).toBeGreaterThan(0.8);
    expect(panFor(turned, 0, 10)).toBeLessThan(-0.8);
  });

  test('stays near centre when right on top of the listener', () => {
    expect(panFor(origin, 0, 0)).toBe(0);
    expect(Math.abs(panFor(origin, 0.05, 0))).toBeLessThan(0.15);
  });
});

describe('attenuation and separation', () => {
  test('is gone at or past max distance in the open', () => {
    expect(attenuation(0, 40, false, 0)).toBe(1);
    expect(attenuation(20, 40, false, 0)).toBeCloseTo(0.25, 5);
    expect(attenuation(40, 40, false, 0)).toBe(0);
    expect(attenuation(60, 40, false, 0)).toBe(0);
  });

  test('halves reach and gain behind a wall or another floor', () => {
    expect(attenuation(20, 40, true, 0)).toBe(0);
    expect(attenuation(10, 40, true, 0)).toBeLessThan(attenuation(10, 40, false, 0));
    expect(attenuation(10, 40, false, 1)).toBeLessThan(attenuation(10, 40, false, 0));
    expect(attenuation(10, 40, false, 2)).toBe(0);
  });

  test('detects building and floor separation', () => {
    const inside: Listener = { x: 0, z: 0, floor: 2, building: 5, yaw: 0 };
    expect(separation(inside, { building: 5, floor: 2 })).toEqual({ walled: false, floors: 0 });
    expect(separation(inside, { building: 5, floor: 1 })).toEqual({ walled: false, floors: 1 });
    expect(separation(inside, { building: 6, floor: 0 })).toEqual({ walled: true, floors: 2 });
    expect(separation(origin, { building: 5, floor: 0 })).toEqual({ walled: true, floors: 0 });
  });
});

describe('chooseVoices', () => {
  test('caps output at MAX_VOICES (26) and keeps nearest and loudest first', () => {
    const requests: SoundRequest[] = [];
    for (let i = 0; i < 40; i++) {
      requests.push({ id: 'door-beat', x: i + 1, z: 0 });
    }
    const picked = chooseVoices(requests, origin);
    expect(picked.length).toBeLessThanOrEqual(MAX_VOICES);
    expect(picked.length).toBe(MAX_VOICES);
    expect(picked[0]?.distance).toBe(1);
    for (let i = 1; i < picked.length; i++) {
      expect(picked[i]!.score).toBeLessThanOrEqual(picked[i - 1]!.score);
    }
  });

  test('respects activeCount so total voices never exceed limit', () => {
    const requests: SoundRequest[] = Array.from({ length: 10 }, (_, i) => ({ id: 'door-beat', x: i + 1, z: 0 }));
    const picked = chooseVoices(requests, origin, MAX_VOICES - 4, MAX_VOICES);
    expect(picked).toHaveLength(4);
  });

  test('prioritises high-priority fight/UI sounds over nearby turned steps', () => {
    const requests: SoundRequest[] = [
      ...Array.from({ length: 24 }, (_, i) => ({ id: 'turned-step' as const, x: 1 + i * 0.4, z: 0 })),
      { id: 'hit-blunt' },
      { id: 'ui-tick' },
    ];
    const picked = chooseVoices(requests, origin);
    expect(picked).toHaveLength(MAX_VOICES - KEPT_FREE);
    const ids = picked.map((v) => v.id);
    expect(ids).toContain('hit-blunt');
    expect(ids).toContain('ui-tick');
  });

  test('a crowd leaves voices for what happens to the person', () => {
    const crowd: SoundRequest[] = Array.from({ length: 40 }, (_, i) => ({ id: 'turned-groan', x: 1 + i * 0.1, z: 0 }));
    expect(chooseVoices(crowd, origin)).toHaveLength(MAX_VOICES - KEPT_FREE);
    // Also when the blow comes a moment after them.
    expect(chooseVoices([{ id: 'hit-blunt' }], origin, MAX_VOICES - KEPT_FREE)).toHaveLength(1);
  });

  test('drops inaudible or out-of-range sounds', () => {
    const picked = chooseVoices(
      [
        { id: 'turned-groan', x: 45, z: 0 },
        { id: 'turned-groan', x: 25, z: 0, walled: true },
        { id: 'step-road', gain: 0 },
      ],
      origin,
    );
    expect(picked).toEqual([]);
  });
});

describe('createSoundEngine without Web Audio', () => {
  test('never throws when AudioContext is unavailable', () => {
    const engine = createSoundEngine({ muted: false, volume: 0.7 });
    expect(() => engine.unlock()).not.toThrow();
    expect(() => engine.queue({ id: 'step-road' })).not.toThrow();
    expect(() => engine.flush(origin)).not.toThrow();
    expect(() => engine.playNow('ui-tick')).not.toThrow();
    expect(() => engine.setBed('rain', 0.4)).not.toThrow();
    expect(engine.voiceCount()).toBe(0);
    expect(engine.sounds()).toEqual([]);
    engine.setMuted(true);
    expect(engine.isMuted()).toBe(true);
    engine.setVolume(0.5);
    expect(engine.volume()).toBe(0.5);
    expect(() => engine.dispose()).not.toThrow();
  });
});

/** As much of Web Audio as the engine asks for. Every node takes whatever is done to it. */
class FakeContext {
  static last: FakeContext | null = null;
  static resumes = true;
  state = 'suspended';
  currentTime = 0;
  sampleRate = 8000;
  destination = {};
  constructor() {
    FakeContext.last = this;
  }
  resume(): Promise<void> {
    if (FakeContext.resumes) this.state = 'running';
    return FakeContext.resumes ? Promise.resolve() : Promise.reject(new Error('not allowed'));
  }
  close = (): Promise<void> => Promise.resolve();
  createBuffer = (_: number, length: number) => ({ duration: length / this.sampleRate, getChannelData: () => new Float32Array(length) });
  private node(): object {
    const param = { value: 0, setValueAtTime: () => 0, setTargetAtTime: () => 0, linearRampToValueAtTime: () => 0, exponentialRampToValueAtTime: () => 0 };
    return { gain: param, frequency: param, Q: param, pan: param, threshold: param, knee: param, ratio: param, attack: param, release: param, connect: () => 0, disconnect: () => 0, start: () => 0, stop: () => 0 };
  }
  createGain = () => this.node();
  createOscillator = () => this.node();
  createBiquadFilter = () => this.node();
  createBufferSource = () => this.node();
  createStereoPanner = () => this.node();
  createDynamicsCompressor = () => this.node();
}

describe('createSoundEngine', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    FakeContext.last = null;
    FakeContext.resumes = true;
  });
  const start = () => {
    vi.stubGlobal('AudioContext', FakeContext);
    const target = new EventTarget();
    const engine = createSoundEngine();
    const stop = engine.attach(target as Window & typeof globalThis);
    return { engine, target, stop };
  };

  test.each(['touchend', 'pointerup', 'click', 'keydown'])('begins with a %s, which Safari takes for a gesture, and not before', (kind) => {
    const { target, stop } = start();
    expect(FakeContext.last).toBeNull();
    target.dispatchEvent(new Event(kind));
    expect((FakeContext.last as FakeContext | null)?.state).toBe('running');
    stop();
  });

  test('goes on with the next touch after Safari interrupted it', () => {
    const { engine, target } = start();
    target.dispatchEvent(new Event('touchend'));
    const ctx = FakeContext.last as unknown as FakeContext;
    ctx.state = 'interrupted';
    engine.playNow('ui-tick');
    expect(engine.voiceCount()).toBe(0);
    target.dispatchEvent(new Event('touchend'));
    expect(ctx.state).toBe('running');
    engine.playNow('ui-tick');
    expect(engine.voiceCount()).toBe(1);
  });

  test('throws nothing where sound is not allowed', async () => {
    FakeContext.resumes = false;
    const { engine, target } = start();
    target.dispatchEvent(new Event('touchend'));
    engine.setBed('rain', 0.5);
    engine.queue({ id: 'hit-blunt' });
    engine.flush(origin);
    await Promise.resolve();
    expect(engine.sounds().filter((s) => s.kind === 'voice')).toEqual([]);
  });

  test('holds to 26 with every bed on, whichever comes first', () => {
    for (const bedsFirst of [true, false]) {
      const { engine, target, stop } = start();
      target.dispatchEvent(new Event('touchend'));
      const beds = (): void => BEDS.forEach((b) => engine.setBed(b, 0.5));
      if (bedsFirst) beds();
      for (let n = 0; n < 5; n++) {
        for (let i = 0; i < 40; i++) engine.queue({ id: 'hit-blunt' });
        engine.flush(origin);
      }
      for (let i = 0; i < 40; i++) engine.playNow('ui-tick');
      beds();
      expect(engine.sounds().filter((s) => s.kind === 'bed')).toHaveLength(BEDS.length);
      expect(engine.voiceCount()).toBe(MAX_VOICES);
      stop();
    }
  });
});
