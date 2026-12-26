import { describe, expect, it } from 'vitest';
import { createRng } from '../../../src/core/rng.ts';
import { COUNTS, KINDS, nameOf, ORDER, pickFace, repaint, SKINS, type Face, type Tones } from '../../../scripts/portraits/face.ts';

const faces = (sex: 'f' | 'm', without?: ReadonlySet<string>): Face[] =>
  Array.from({ length: 300 }, (_, i) => pickFace(sex, createRng(7).fork(sex, i), without));

describe('choosing a face', () => {
  it('gives the same face for the same seed, and others for others', () => {
    expect(faces('f')).toEqual(faces('f'));
    expect(new Set(faces('f').map((face) => JSON.stringify(face))).size).toBe(300);
  });

  it('takes only parts that are drawn, and in time every one of them', () => {
    for (const sex of ['f', 'm'] as const) {
      const all = faces(sex);
      for (const kind of KINDS) {
        const seen = new Set(all.map((face) => face.parts[kind]));
        for (const n of seen) expect(n >= (kind === 'beard' ? 0 : 1) && n <= COUNTS[sex][kind], `${sex} ${kind} ${n}`).toBe(true);
        expect(seen.size, `${sex} ${kind}`).toBe(COUNTS[sex][kind] + (sex === 'm' && kind === 'beard' ? 1 : 0) || 1);
      }
    }
  });

  it('never takes a part that is left out, and changes nothing else for it', () => {
    const [before, after] = [faces('f'), faces('f', new Set([nameOf('f', 'nose', 3)]))];
    expect(after.some((face) => face.parts.nose === 3)).toBe(false);
    expect(after.map(({ parts }) => ({ ...parts, nose: 0 }))).toEqual(before.map(({ parts }) => ({ ...parts, nose: 0 })));
  });
});

it('stacks clothes over hair that hangs behind, and under hair that hangs in front', () => {
  const place = (layer: (typeof ORDER)[number]): number => ORDER.indexOf(layer);
  expect(new Set(ORDER)).toEqual(new Set([...KINDS, 'head', 'back']));
  expect(place('back')).toBeLessThan(place('head'));
  expect(place('head')).toBeLessThan(place('clothes'));
  for (const kind of ['eyes', 'nose', 'mouth', 'brows', 'beard'] as const) {
    expect(place(kind)).toBeGreaterThan(place('head'));
    expect(place(kind)).toBeLessThan(place('hair'));
  }
  expect(place('beard')).toBeGreaterThan(place('mouth'));
  expect(place('clothes')).toBeLessThan(place('beard'));
});

describe('repainting', () => {
  const tones: Tones = { skin: 5, hair: 0, eyes: 0, hat: 0 };

  it('leaves alone what is neither skin nor hair nor iris', () => {
    expect(repaint('clothes', 'f', tones, [12, 90, 200], 0, 0, 0)).toEqual([12, 90, 200]);
  });

  it('gives drawn skin the chosen tone, and keeps its shadow darker', () => {
    const lit = repaint('head', 'f', tones, [221, 177, 145], 1, 0, 0);
    lit.forEach((v, i) => expect(v).toBeCloseTo((SKINS[5] ?? [0, 0, 0])[i] ?? 0));
    expect(repaint('head', 'f', tones, [160, 115, 90], 1, 0, 0)[0]).toBeLessThan(lit[0]);
  });

  it('keeps the shading of hair in every colour', () => {
    for (let hair = 0; hair < 10; hair++) {
      const greens = [40, 90, 140, 186, 220].map((v) => repaint('hair', 'm', { ...tones, hair }, [v, v, v], 0, 1, 0)[1]);
      expect(greens).toEqual([...greens].sort((a, b) => a - b));
      expect(new Set(greens).size).toBe(5);
    }
  });
});
