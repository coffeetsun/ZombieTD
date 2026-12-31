import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { runAll } from '../../../src/core/steps.ts';
import { createRng } from '../../../src/core/rng.ts';
import { deadSkin, groundOf, laySteps, repaint, takesFrom } from '../../../src/art/person/portrait.ts';
import { byChance, COUNTS, DEAD_KINDS, EXTRA_KINDS, FACE_KINDS, HATTED, KINDS, LIVING_KINDS, nameOf, SKINS, type Kind } from '../../../src/content/faces.ts';
import { type Face, isBare, type Layer, layersOf, makeDead, pickFace, type Tones } from '../../../src/sim/person/face.ts';
import { WORN_PARTS } from '../../../src/content/faceJoins.ts';
import { HATS } from '../../../scripts/portraits/cut.ts';
import { ALIKE, POOR } from '../../../scripts/portraits/poor.ts';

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
      for (const kind of FACE_KINDS) {
        const seen = new Set(all.map((face) => face.parts[kind]));
        for (const n of seen) expect(n >= (kind === 'beard' ? 0 : 1) && n <= byChance(sex, kind), `${sex} ${kind} ${n}`).toBe(true);
        expect(seen.size, `${sex} ${kind}`).toBe(byChance(sex, kind) + (sex === 'm' && kind === 'beard' ? 1 : 0) || 1);
      }
    }
  });

  it('never takes a part that is left out, and changes nothing else for it', () => {
    const [before, after] = [faces('f'), faces('f', new Set([nameOf('f', 'nose', 3)]))];
    expect(after.some((face) => face.parts.nose === 3)).toBe(false);
    expect(after.map(({ parts }) => ({ ...parts, nose: 0 }))).toEqual(before.map(({ parts }) => ({ ...parts, nose: 0 })));
  });
});

const many = (sex: 'f' | 'm'): Face[] => Array.from({ length: 1500 }, (_, i) => pickFace(sex, createRng(9).fork(sex, i)));

describe('what a face may have besides', () => {
  it('is there for some and not for others, and in time all of it', () => {
    for (const sex of ['f', 'm'] as const) {
      const all = many(sex);
      for (const kind of EXTRA_KINDS) {
        const with_ = all.filter((face) => face.parts[kind] > 0);
        expect(new Set(with_.map((face) => face.parts[kind])).size, `${sex} ${kind}`).toBe(byChance(sex, kind));
        if (COUNTS[sex][kind] > 0) expect(with_.length / all.length).toBeGreaterThan(0.15);
        expect(with_.length / all.length).toBeLessThan(0.6);
      }
    }
  });

  it('puts nothing on a hat, and hangs nothing where the clothes hide it', () => {
    expect([...HATTED].sort()).toEqual(Object.keys(HATS).sort());
    for (const { sex, parts } of [...many('f'), ...many('m')]) {
      if (HATTED.has(nameOf(sex, 'hair', parts.hair))) expect(nameOf(sex, 'wear', parts.wear)).not.toBe('f/wear-06');
      expect(isBare(parts.clothes, nameOf(sex, 'ornament', parts.ornament))).toBe(true);
    }
  });

  it('makes hair grey more often for whoever has the lines of age', () => {
    const grey = (all: Face[]): number => all.filter(({ tones }) => tones.hair === 7 || tones.hair === 8).length / all.length;
    const lined = many('f').filter(({ parts }) => parts.mark === 12 || parts.mark === 13);
    expect(grey(lined)).toBeGreaterThan(0.4);
    expect(grey(many('f').filter(({ parts }) => parts.mark < 12))).toBeLessThan(0.25);
  });
});

describe('the same person dead', () => {
  const pairs = (['f', 'm'] as const).flatMap((sex) => many(sex).map((face, i) => [face, makeDead(face, createRng(3).fork(sex, i))] as const));

  it('keeps their own face, hair, clothes and colours', () => {
    for (const [face, dead] of pairs) {
      for (const kind of [...FACE_KINDS, 'ornament', 'mark'] as const) expect(dead.parts[kind]).toBe(face.parts[kind]);
      expect(dead.tones).toEqual(face.tones);
    }
    const [face] = pairs[0] ?? [];
    if (face) expect(makeDead(face, createRng(1))).toEqual(makeDead(face, createRng(1)));
  });

  it('has eyes, a mouth, skin and one or two wounds that are seen, never two in one place', () => {
    const seen = new Set<string>();
    for (const [{ sex, parts }, { dead }] of pairs) {
      if (!dead) throw new Error('not dead');
      expect(Math.min(dead.eyes, dead.mouth, dead.skin)).toBeGreaterThan(0);
      expect([1, 2]).toContain(dead.wounds.length);
      expect(new Set(dead.wounds).size).toBe(dead.wounds.length);
      expect(dead.wounds).not.toEqual([2, 5]);
      for (const n of dead.wounds) { seen.add(nameOf(sex, 'dead-wound', n)); expect(isBare(parts.clothes, nameOf(sex, 'dead-wound', n))).toBe(true); }
    }
    expect(seen.size).toBe(20);
  });

  it('shows the mouth: masks are lost, and some keep their glasses', () => {
    const worn = pairs.map(([, { sex, parts }]) => nameOf(sex, 'wear', parts.wear));
    for (const mask of ['f/wear-07', 'f/wear-08', 'f/wear-10', 'm/wear-04', 'm/wear-05']) expect(worn).not.toContain(mask);
    expect(worn).toContain('f/wear-01');
  });
});

describe('the order of the layers', () => {
  const none = { wear: 0, ornament: 0, makeup: 0, mark: 0 };
  const face = (sex: 'f' | 'm', extra: Partial<Face['parts']>, dead?: Face['dead']): Face => ({
    sex, parts: { eyes: 1, brows: 1, nose: 1, mouth: 1, hair: 1, beard: sex === 'm' ? 1 : 0, clothes: 1, ...none, ...extra },
    tones: { skin: 0, hair: 0, eyes: 0, hat: 0 }, ...(dead ? { dead } : {}),
  });
  const order = (of: Face): Layer[] => layersOf(of).map(({ layer }) => layer);
  const inOrder = (of: Face, ...these: Layer[]): void => { const all = order(of); expect(all.filter((layer) => these.includes(layer))).toEqual(these); };

  it('puts clothes over hair behind, the face over the head, and hair over the face', () => {
    inOrder(face('m', {}), 'back', 'head', 'clothes', 'eyes', 'nose', 'mouth', 'brows', 'beard', 'hair');
  });

  it('puts marks and make-up on the skin, and worn things over the face and under the hair', () => {
    const all = face('f', { wear: 1, ornament: 1, makeup: 1, mark: 1 });
    inOrder(all, 'clothes', 'eyes', 'mouth', 'mark', 'makeup', 'brows', 'ornament', 'wear', 'hair');
    expect(layersOf(all).filter(({ on }) => on === 'skin').map(({ layer }) => layer)).toEqual(['mark', 'makeup']);
    // Sunglasses pushed up lie on the hair, and a scar goes through its brow.
    inOrder(face('f', { wear: 6, mark: 5 }), 'brows', 'mark', 'hair', 'wear');
  });

  it('gives lipstick in place of the mouth', () => {
    expect(order(face('f', { makeup: 8 }))).not.toContain('mouth');
    expect(order(face('f', { makeup: 8 })).filter((layer) => layer === 'makeup')).toHaveLength(1);
  });

  it('gives the dead their eyes and mouth in place of their own, and wounds over their skin', () => {
    const dead = face('m', { wear: 1 }, { eyes: 2, mouth: 3, skin: 1, wounds: [1, 2] });
    inOrder(dead, 'head', 'clothes', 'dead-eyes', 'nose', 'dead-mouth', 'dead-skin', 'brows', 'dead-wound', 'dead-wound', 'beard', 'wear', 'hair');
    expect(order(dead)).not.toContain('eyes');
    expect(order(dead)).not.toContain('mouth');
  });

  it('shows a bite in the shoulder through torn cloth, unless the shoulder is bare', () => {
    const bitten = (clothes: number): string | undefined => layersOf(face('f', { clothes }, { eyes: 1, mouth: 1, skin: 1, wounds: [4] })).find(({ layer }) => layer === 'dead-wound')?.name;
    expect(bitten(1)).toBe('f/dead-wound-04.torn');
    expect(bitten(20)).toBe('f/dead-wound-04');
  });
});

const HEADS = (['f', 'm'] as const).flatMap((sex) => Object.values(WORN_PARTS[sex]).flatMap(({ head }) => (head ? [{ sex, head }] : [])));

describe('what is worn and wounds of the living', () => {
  const look = (extra: Partial<Face>, hair = 1): string[] => layersOf({ ...pickFace('f', createRng(1)), ...extra, parts: { eyes: 1, brows: 1, nose: 1, mouth: 1, hair, beard: 0, clothes: 1, wear: 1, ornament: 0, makeup: 0, mark: 0 } }).map(({ name }) => name).filter((name) => /wear|hurt|hair-\d+$/.test(name));

  it('puts helmets and gas masks over the hair, glasses under the mask, and a bandage under a hat', () => {
    expect(look({ mask: 14, head: 12, hurts: [{ kind: 'hurt', n: 1 }, { kind: 'hurt', n: 4 }] })).toEqual(['f/hurt-01', 'f/wear-01', 'f/hair-01', 'f/hurt-04', 'f/wear-14', 'f/wear-12']);
    // A dust mask stays under them, and a hat that is drawn with its hair lies over the bandage.
    expect(look({ mask: 7, hurts: [{ kind: 'hurt', n: 4 }] }, 34)).toEqual(['f/wear-07', 'f/wear-01', 'f/hurt-04', 'f/hair-34']);
  });

  it('takes hair away for a hat, and nothing of the head; for a wound the other way round', () => {
    expect((['hair', 'back', 'head', 'clothes'] as const).map((layer) => [takesFrom('wear', layer), takesFrom('dead-wound', layer)])).toEqual([[true, false], [true, false], [false, true], [false, false]]);
    const canvas = groundOf(2, 1, [0, 0, 0]);
    const sheet = { x: 0, y: 0, w: 2, h: 1, rgba: [200, 200, 200, 255, 200, 200, 200, 255], paint: [0, 0, 0, 255, 0, 0, 0, 255] };
    runAll(laySteps(canvas, { layer: 'hair', name: 'f/hair-01', on: 'all' }, sheet, pickFace('f', createRng(1)), [[255, 0]]));
    expect([...canvas.out]).toEqual([0, 0, 0, 200, 200, 200]);
  });
});

it('has every part of these lists cut', () => {
  expect(KINDS).toEqual([...LIVING_KINDS, 'hurt', ...DEAD_KINDS]);
  const has = (name: string): boolean => existsSync(`art/portraits/cut/${name}.webp`) && existsSync(`art/portraits/cut/${name}.paint.webp`);
  for (const sex of ['f', 'm'] as const) for (const kind of KINDS) for (let n = 1; n <= COUNTS[sex][kind]; n++) expect(has(nameOf(sex, kind, n)), nameOf(sex, kind, n)).toBe(true);
  for (const name of ['f/dead-wound-04.torn', 'm/dead-wound-04.torn']) expect(has(name)).toBe(true);
  // Each hat says what hair it takes away.
  for (const { sex, head } of HEADS) expect(existsSync(`art/portraits/cut/${nameOf(sex, 'wear', head)}.hole.webp`), nameOf(sex, 'wear', head)).toBe(true);
});

it('names only parts that there are among the poor and the alike', () => {
  const all: readonly (readonly ['f' | 'm', Kind, number])[] = [...POOR.map(({ sex, kind, n }) => [sex, kind, n] as const), ...ALIKE.flatMap(({ sex, kind, groups }) => groups.flat().map((n) => [sex, kind, n] as const))];
  for (const [sex, kind, n] of all) expect(n >= 1 && n <= COUNTS[sex][kind], nameOf(sex, kind, n)).toBe(true);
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

  it('makes the skin of the dead greyer and darker, light skin still lighter than dark', () => {
    const warm = ([r, , b]: readonly [number, number, number]): number => r - b;
    const light = SKINS.map((skin) => deadSkin(skin)[1]);
    SKINS.forEach((skin, n) => {
      expect(warm(deadSkin(skin))).toBeLessThan(0.6 * warm(skin));
      const dead = repaint('head', 'f', { ...tones, skin: n }, [221, 177, 145], 1, 0, 0, true);
      dead.forEach((v, i) => expect(v).toBeCloseTo(deadSkin(skin)[i] ?? 0));
    });
    expect(light).toEqual([...light].sort((a, b) => b - a));
  });
});
