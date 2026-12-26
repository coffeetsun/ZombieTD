import { BOTTOMS, CARRIED, CLOTH_COLOURS, EYE_COLOURS, FACES, HAIR_COLOURS, MARKS, SHOES, SKINS, TOPS } from '../../content/looks.ts';
import { CLOTHES, type Wardrobe } from '../../content/wear.ts';
import { createRng, type Rng } from '../../core/rng.ts';
import { type Look, randomLook } from './look.ts';

/**
 * How one of many looks. The figure (body, hair, the cut of their clothes) is one of a few that a wardrobe has, so that
 * a crowd can be drawn from few pictures; all colours are their own, so that no two are the same.
 */
export interface Seen {
  look: Look;
  /** Names the figure: whoever has the same differs only in colours. */
  figure: string;
}

/** What a small picture shows of the player's look: nobody else has all of it. */
const SEEN = ['gender', 'skin', 'hair', 'hairColour'] as const;
/** Grey and white. */
const GREY = [5, 5, 8] as const;
const [OLD_GREY, YOUNG_GREY] = [0.8, 0.06];

const place = (list: readonly string[], what: string): number => list.indexOf(what);
const WOMENS: ReadonlySet<string> = new Set(['blouse', 'skirt', 'leggings']);

/** The figure at a place of a wardrobe, in the colours that chance gave it. Every other one is a woman. */
export function figureOf(seed: number, wardrobe: Wardrobe, n: number): Look {
  const { tops, bottoms, shoes, carries, carried, never } = CLOTHES[wardrobe];
  const gender = n % 2 === 0 ? 'female' : 'male';
  const luck = createRng(seed).fork('figure', wardrobe, n);
  let look: Look;
  do look = randomLook(luck);
  while (look.gender !== gender);
  const worn = <T extends string>(list: readonly T[]): T => luck.pick(gender === 'male' ? list.filter((what) => !WOMENS.has(what)) : list);
  return {
    ...look,
    // By turns, so that few figures already differ as much as they can.
    build: n % 6 >> 1,
    top: place(TOPS, worn(tops)),
    bottom: place(BOTTOMS, worn(bottoms)),
    shoes: place(SHOES, luck.pick(shoes)),
    marks: look.marks.filter((at) => !(never as readonly string[]).includes(MARKS[at] as string)),
    carried: luck.next() < carries ? [place(CARRIED, luck.pick(carried))] : [],
  };
}

const known = new Map<string, Look>();
/** The same, made once. */
function figure(seed: number, wardrobe: Wardrobe, n: number): Look {
  const name = `${seed} ${wardrobe} ${n}`;
  const had = known.get(name) ?? figureOf(seed, wardrobe, n);
  // Another game has another seed.
  if (known.size > 400) known.clear();
  known.set(name, had);
  return had;
}

const one = (rng: Rng, list: { length: number }): number => rng.int(0, list.length - 1);

/** How somebody looks who wears what is in that wardrobe. `id` is who they are, and the same look comes for it each time. */
export function lookFor(seed: number, id: string, wardrobe: Wardrobe, { avoid, old = false }: { avoid?: Look; old?: boolean } = {}): Seen {
  const { figures, topColours, bottomColours } = CLOTHES[wardrobe];
  const rng = createRng(seed).fork('one of many', id);
  const n = one(rng, { length: figures });
  const base = figure(seed, wardrobe, n);
  const face = FACES[base.gender];
  for (;;) {
    const grey = rng.next() < (old ? OLD_GREY : YOUNG_GREY);
    const look: Look = {
      ...base,
      skin: one(rng, SKINS),
      hairColour: grey ? rng.pick(GREY) : one(rng, HAIR_COLOURS),
      eyes: one(rng, { length: face.eyes }),
      eyeColour: one(rng, EYE_COLOURS),
      brows: one(rng, { length: face.brows }),
      nose: one(rng, { length: face.nose }),
      mouth: one(rng, { length: face.mouth }),
      topColour: topColours ? rng.pick(topColours) : one(rng, CLOTH_COLOURS),
      bottomColour: bottomColours ? rng.pick(bottomColours) : one(rng, CLOTH_COLOURS),
    };
    if (avoid === undefined || !SEEN.every((key) => look[key] === avoid[key])) return { look, figure: `${wardrobe} ${n}` };
  }
}
