import { describe, expect, test } from 'vitest';
import { BINDS, CLEANS, PILLS, SEWS, SPLINTS } from '../../../../src/content/treating.ts';
import { type ThingId, THING_IDS, THINGS } from '../../../../src/content/things.ts';
import { freshBody } from '../../../../src/sim/body/body.ts';
import { bind, clean, type Wound, wounded } from '../../../../src/sim/body/wounds.ts';
import { bestFor, usedOnce, wantsNow } from '../../../../src/sim/things/treat.ts';

const cut = { kind: 'cut', deep: 0.4 } as const;
const deep = { kind: 'deep', deep: 0.8 } as const;

describe('what is good for a wound', () => {
  test('all that the things say of bandages, stitches, splints, and pills against pain, fever and infection is in the tables', () => {
    const says = (tag: 'bandage' | 'stitch' | 'splint'): ThingId[] => THING_IDS.filter((id) => THINGS[id].tags.includes(tag));
    expect(says('bandage').filter((id) => !BINDS[id])).toEqual([]);
    expect(says('stitch').filter((id) => !SEWS[id])).toEqual([]);
    expect(says('splint').filter((id) => !SPLINTS[id])).toEqual([]);
    expect(THING_IDS.filter((id) => THINGS[id].tags.some((t) => t === 'pain' || t === 'fever' || t === 'infection') && !PILLS[id])).toEqual([]);
    // Bleach is for water and floors; gauze is bound with.
    expect(THING_IDS.filter((id) => THINGS[id].tags.includes('clean') && !CLEANS[id])).toEqual(['gauze-pack', 'bleach']);
  });

  test('the best of what is there is taken, soap only beside water, and a plaster only for what is shallow', () => {
    const list = [{ id: 'towel', n: 1 }, { id: 'plaster-box', n: 1 }, { id: 'bandage-roll', n: 2 }] as const;
    expect(bestFor('bind', cut, list, false)?.at).toBe(2);
    expect(bestFor('bind', cut, list.slice(0, 2), false)?.at).toBe(1);
    expect(bestFor('bind', deep, list.slice(0, 2), false)?.at).toBe(0);
    expect(bestFor('clean', cut, [{ id: 'soap', n: 1 }], false)).toBeNull();
    expect(bestFor('clean', cut, [{ id: 'soap', n: 1 }], true)?.at).toBe(0);
    expect(bestFor('sew', deep, list, true)).toBeNull();
  });

  test('one of it is used up after as many times as the table says', () => {
    for (const [id, { uses }] of Object.entries({ ...BINDS, ...CLEANS }) as [ThingId, { uses: number }][]) {
      let [left, n] = [[{ id, n: 1 }], 0];
      while (left.length > 0 && n < 100) [left, n] = [usedOnce(left[0] as (typeof left)[number], uses) as typeof left, n + 1];
      expect([id, n]).toEqual([id, uses]);
    }
  });
});

test('what a wound still wants goes down as it is treated, and comes back when a bandage is soaked', () => {
  const at = 480;
  const of = (body: ReturnType<typeof freshBody>, minute = at): string[] => wantsNow(body.wounds[0] as Wound, minute);
  const body = wounded(freshBody(), { kind: 'bite', place: 'arm-left', deep: 0.5, luck: [0.9, 0.9] }, at);
  expect(of(body)).toEqual(['clean', 'bind']);
  const cleaned = clean(body, 0, 1, at);
  expect(of(cleaned)).toEqual(['bind']);
  expect(of(bind(cleaned, 0, 'rag', at))).toEqual(['bind']);
  const done = bind(cleaned, 0, 'bandage', at);
  expect(of(done)).toEqual([]);
  expect(of(done, at + 3 * 1440)).toEqual(['bind']);
  expect(of(wounded(freshBody(), { kind: 'sprain', place: 'foot-left', deep: 0.5, luck: [0.9, 0.9] }, at))).toEqual(['splint']);
  expect(of(wounded(freshBody(), { kind: 'bruise', place: 'foot-left', deep: 0.5, luck: [0.9, 0.9] }, at))).toEqual([]);
});
