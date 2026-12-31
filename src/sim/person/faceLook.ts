import type { Death } from '../body/body.ts';
import { stageOf, type Wound } from '../body/wounds.ts';
import { COUNTS, type FaceKind, LINED, nameOf, OVER_HAIR, PLACES, HATTED, type Sex, EXTRAS } from '../../content/faces.ts';
import {
  BITES, BLOWS, type Cut, CUT_OF, CUTS, CUTS_NOW, DRAWN_HAIR, type Dressing, EARRINGS, EYE_JOIN, FRAMES, HAIR_JOIN, type HairClass, HEAD_WOUNDS, type HurtPart, LEFT_OUT, PASSING, PIXEL_HAIR, SCARS, SKIN_JOIN,
  STRUCK, WASTED, WHITE, WORN_PARTS, type WornPart,
} from '../../content/faceJoins.ts';
import { HAIRS, MARKS, TOPS } from '../../content/looks.ts';
import { createRng, type Rng } from '../../core/rng.ts';
import { type Carry, wornIn } from '../things/carry.ts';
import type { Who } from '../zombie/body.ts';
import { lookFor } from './crowd.ts';
import { type Face, isBare, makeDead, pickFace } from './face.ts';
import type { Look } from './look.ts';

/**
 * A drawn face and a pixel person are one person: skin, hair colour, eyes and roughly the length of the hair are the same
 * in both. The face leads: `lookWithFace` moves the pixel person after it. For somebody who has a look and no face,
 * `faceFor` finds one that agrees. `shownFace` is that face as it is seen now: with clothes, things worn and wounds.
 */
export const sexOf = (look: Pick<Look, 'gender'>): Sex => (look.gender === 'female' ? 'f' : 'm');
const BEARD = MARKS.indexOf('beard');
const [SCAR, RINGS] = [MARKS.indexOf('scar'), MARKS.indexOf('earrings')];

type Join = typeof SKIN_JOIN;
const agrees = ({ drawn, pixel }: Join, tone: number, own: number): boolean => drawn[own] === tone || pixel[tone] === own;
/** The tone of the pixel person for a drawn one: the one they have when it agrees already. */
const follow = (join: Join, tone: number, own: number): number => (agrees(join, tone, own) ? own : (join.pixel[tone] ?? own));

export const drawnHairClass = (sex: Sex, n: number): HairClass => DRAWN_HAIR[sex][n - 1] ?? 'short';
/** The hair of a pixel person that goes with drawn hair, by place in `HAIRS`. */
export const hairsFor = ({ sex, parts }: Pick<Face, 'sex' | 'parts'>): number[] => {
  const all = PIXEL_HAIR[sex].flatMap((is, at) => (is === drawnHairClass(sex, parts.hair) ? [at] : []));
  return all.length > 0 ? all : PIXEL_HAIR[sex].map((_, at) => at);
};

/** Whether the two agree in what they have in common. */
export const sameBasics = (look: Look, face: Face): boolean =>
  sexOf(look) === face.sex && agrees(SKIN_JOIN, face.tones.skin, look.skin) && agrees(HAIR_JOIN, face.tones.hair, look.hairColour) && agrees(EYE_JOIN, face.tones.eyes, look.eyeColour) && hairsFor(face).includes(look.hair);

/** The pixel person with what they have in common with a face. What agrees already stays as it is, and so does all else. */
export function lookWithFace(look: Look, face: Face): Look {
  const hairs = hairsFor(face);
  return {
    ...look,
    skin: follow(SKIN_JOIN, face.tones.skin, look.skin),
    hairColour: follow(HAIR_JOIN, face.tones.hair, look.hairColour),
    eyeColour: follow(EYE_JOIN, face.tones.eyes, look.eyeColour),
    hair: hairs.includes(look.hair) ? look.hair : (hairs[0] as number),
  };
}

/** The marks of the pixel person after a beard, an ornament or a mark of the skin was chosen for the face. */
export function lookWithPart(look: Look, { sex, parts }: Face, kind: 'beard' | 'ornament' | 'mark'): Look {
  const [mark, has] = kind === 'beard' ? [BEARD, parts.beard > 0] : kind === 'ornament' ? [RINGS, EARRINGS[sex].includes(parts.ornament)] : [SCAR, SCARS[sex].includes(parts.mark)];
  const marks = look.marks.filter((m) => m !== mark);
  return { ...look, marks: has ? [...marks, mark].sort((a, b) => a - b) : marks };
}

/** Whether two have the same face: all that is theirs, and not what they have on. */
export const sameFace = (a: Face, b: Face): boolean =>
  a.sex === b.sex && (['eyes', 'brows', 'nose', 'mouth', 'hair', 'beard', 'ornament', 'makeup', 'mark'] as const).every((kind) => a.parts[kind] === b.parts[kind]) && (['skin', 'hair', 'eyes'] as const).every((tone) => a.tones[tone] === b.tones[tone]);

/** The parts of a kind that somebody can choose for themselves, without those that pass and hats, which are things. */
export const choicesOf = (sex: Sex, kind: FaceKind | 'ornament' | 'makeup' | 'mark'): number[] =>
  Array.from({ length: COUNTS[sex][kind] }, (_, i) => i + 1).filter((n) => !LEFT_OUT.has(nameOf(sex, kind, n)) && !PASSING.has(nameOf(sex, kind, n)) && (kind !== 'hair' || drawnHairClass(sex, n) !== 'covered'));

export interface FaceFor {
  /** Somebody old, whose lightest hair is white. */
  old?: boolean;
  /** Parts that are never taken, by name. */
  without?: ReadonlySet<string>;
  /** Whoever nobody else may look like. */
  avoid?: Face | undefined;
}
/** A face for somebody who has a look, by luck of its own: their sex, tones, length of hair, beard, scar and earrings, and all else by chance. */
export function faceFor(look: Look, rng: Rng, { old = false, without = LEFT_OUT, avoid }: FaceFor = {}): Face {
  const sex = sexOf(look);
  const length = PIXEL_HAIR[sex][look.hair % HAIRS[look.gender].length];
  const has = (mark: number): boolean => look.marks.includes(mark);
  for (let n = 0; ; n++) {
    const luck = n === 0 ? rng : rng.fork('again', n);
    const by = pickFace(sex, luck, without);
    const one = (kind: 'hair' | 'beard' | 'ornament' | 'mark' | 'wear', list: readonly number[]): number => {
      const left = list.filter((k) => !without.has(nameOf(sex, kind, k)));
      const odds = kind === 'ornament' || kind === 'mark' || kind === 'wear' ? EXTRAS[sex][kind].odds : {};
      return left.length === 0 ? 0 : luck.fork('own', kind).pick(left.flatMap((k) => Array.from({ length: odds[k] ?? 1 }, () => k)));
    };
    const lines = Array.from({ length: COUNTS[sex].mark }, (_, i) => i + 1).filter((k) => LINED.has(nameOf(sex, 'mark', k)));
    const free = (kind: 'ornament' | 'mark', taken: readonly number[]): number => (taken.includes(by.parts[kind]) ? 0 : by.parts[kind]);
    const face: Face = {
      sex,
      parts: {
        ...by.parts,
        hair: one('hair', DRAWN_HAIR[sex].flatMap((is, i) => (is === length && !HATTED.has(nameOf(sex, 'hair', i + 1)) ? [i + 1] : []))),
        beard: has(BEARD) && sex === 'm' ? one('beard', Array.from({ length: COUNTS[sex].beard }, (_, i) => i + 1)) : 0,
        ornament: has(RINGS) ? one('ornament', EARRINGS[sex]) : free('ornament', EARRINGS[sex]),
        mark: old ? one('mark', lines) : has(SCAR) ? one('mark', SCARS[sex]) : free('mark', SCARS[sex]),
        wear: one('wear', FRAMES[sex]),
      },
      tones: {
        skin: SKIN_JOIN.drawn[look.skin] ?? 0,
        hair: old && look.hairColour === WHITE.pixel ? WHITE.drawn : (HAIR_JOIN.drawn[look.hairColour] ?? 0),
        eyes: EYE_JOIN.drawn[look.eyeColour] ?? 0,
        hat: by.tones.hat,
      },
    };
    if (avoid === undefined || !sameFace(face, avoid)) return face;
  }
}

/** Nobody sets out with a bruise or a plaster. */
const NEVER_THEIRS: ReadonlySet<string> = new Set([...LEFT_OUT, ...PASSING]);
/** A face by chance for the player, whose look is known. */
export const facePlayer = (look: Look, rng: Rng): Face => faceFor(look, rng, { without: NEVER_THEIRS });
/** The face of a player whose game knows only their look: always the same one for a game. */
export const faceOfSave = (look: Look, seed: number): Face => facePlayer(look, createRng(seed).fork('own face'));

/** Which drawn clothes a garment is, and what they are dyed with. `first` is how it was before more were drawn. */
function clothesOf(sex: Sex, look: Look, top: Carry['worn']['top'], first: boolean): Pick<Face['parts'], 'clothes'> & Pick<Face['tones'], 'cloth'> {
  const style = TOPS[look.top] ?? TOPS[0];
  const known = top && CUT_OF[sex][top];
  const list: readonly Cut[] = known ? [known] : ((first ? undefined : CUTS_NOW[sex][style]) ?? CUTS[sex][style]);
  const cut = list.find((c) => c.colours?.includes(look.topColour)) ?? (list.at(-1) as Cut);
  return { clothes: cut.n, ...(cut.light !== undefined && !cut.colours ? { cloth: { colour: look.topColour, light: cut.light } } : {}) };
}

const dressing = ({ bound, sewn }: Wound): Dressing => (bound ? bound.with : sewn ? 'sewn' : 'open');
/** What is drawn of the wounds of the head, each part once. One that is nearly healed shows only what covers it. */
export function hurtsOf(sex: Sex, wounds: readonly Wound[]): HurtPart[] {
  const out: HurtPart[] = [];
  for (const w of wounds) {
    if (w.place !== 'head' || w.kind === 'sprain' || w.kind === 'break') continue;
    const how = dressing(w);
    const part = how === 'open' && stageOf(w) === 'mending' ? undefined : HEAD_WOUNDS[w.kind][how]?.[sex];
    if (part && !out.some((o) => o.kind === part.kind && o.n === part.n)) out.push(part);
  }
  return out;
}

export interface Seen {
  look: Look;
  worn?: Carry['worn'];
  wounds?: readonly Wound[];
  /** In the clothes that a garment was before more were drawn. */
  first?: boolean;
}
/** The face as it is seen now: in the clothes, the hat, the glasses and the mask that they have on, with their wounds. */
export function shownFace(face: Face, { look, worn = {}, wounds = [], first = false }: Seen): Face {
  const { sex, parts, tones } = face;
  const on = wornIn(look, worn);
  const { clothes, cloth } = clothesOf(sex, look, worn.top && on.top?.id === worn.top ? worn.top : undefined, first);
  const drawn = (slot: 'head' | 'eyes' | 'mouth'): WornPart => (on[slot] && WORN_PARTS[sex][on[slot].id]) || {};
  const { hat, head, tone } = drawn('head');
  const covers = hat && (hat.for?.includes(drawnHairClass(sex, parts.hair)) ?? true) ? hat : null;
  const hair = covers?.hair ?? parts.hair;
  const helmet = covers ? undefined : head;
  const isFrame = FRAMES[sex].includes(parts.wear);
  const eyes = !on.eyes ? (isFrame ? 0 : parts.wear) : (drawn('eyes').wear ?? (on.eyes.id === 'glasses' ? (isFrame ? parts.wear : (FRAMES[sex][0] as number)) : 0));
  const wear = OVER_HAIR.has(nameOf(sex, 'wear', eyes)) && HATTED.has(nameOf(sex, 'hair', hair)) ? 0 : eyes;
  const { cloth: _, ...own } = tones;
  const { mask: __, head: ____, hurts: ___, ...bare } = face;
  const { mask } = drawn('mouth');
  const hurts = hurtsOf(sex, wounds);
  return {
    ...bare,
    parts: { ...parts, hair, clothes, wear, ornament: isBare(clothes, nameOf(sex, 'ornament', parts.ornament)) ? parts.ornament : 0 },
    tones: { ...own, hat: covers?.tone ?? tone ?? own.hat, ...(cloth ? { cloth } : {}) },
    ...(mask ? { mask } : {}),
    ...(helmet ? { head: helmet } : {}),
    ...(hurts.length > 0 ? { hurts } : {}),
  };
}

/** One of the dead who had turned, as they are found: bitten once, for that is why they turned, and mostly struck on the head, for that is how they fell. */
export function fallenFace(face: Face, look: Look, rng: Rng): Face {
  const { mask: _, ...shown } = shownFace(face, { look, first: true });
  const dead = makeDead(shown, rng, LEFT_OUT);
  const fits = (list: readonly number[]): number[] => list.filter((n) => isBare(shown.parts.clothes, nameOf(face.sex, 'dead-wound', n)));
  const bite = rng.fork('bite').pick(fits(BITES));
  const blow = rng.fork('struck').next() < STRUCK ? rng.fork('blow').pick(fits(BLOWS).filter((n) => PLACES[n] !== PLACES[bite])) : null;
  const wounds = blow === null ? [bite] : [bite, blow].sort((a, b) => a - b);
  // The same garment as it is drawn now, unless it would hide what is theirs.
  const now = shownFace(face, { look });
  const shows = isBare(now.parts.clothes, nameOf(face.sex, 'ornament', dead.parts.ornament)) && wounds.every((n) => isBare(now.parts.clothes, nameOf(face.sex, 'dead-wound', n)));
  const [clothes, tones] = shows ? [now.parts.clothes, now.tones] : [dead.parts.clothes, dead.tones];
  return { ...dead, parts: { ...dead.parts, clothes }, tones, dead: { ...(dead.dead as NonNullable<Face['dead']>), wounds } };
}

/** The face of somebody who turned and was put down, by who they were: with the look that lies there, and never the player's. */
export function faceOfDead(seed: number, who: Who, player: { look: Look; face: Face }): Face {
  const { look } = lookFor(seed, who.id, who.wardrobe, { avoid: player.look, old: who.old });
  // Luck of its own, so that nothing else about them comes out otherwise.
  const luck = createRng(seed).fork('face', who.id);
  return fallenFace(faceFor(look, luck, { old: who.old, avoid: player.face }), look, luck.fork('dead'));
}

/** The player's own face at the end. Only somebody who was torn at looks like it. */
export function diedFace(shown: Face, of: Death, rng: Rng): Face {
  const torn = of === 'mauled' || of === 'wounds';
  const { mask: _, ...bare } = makeDead(shown, rng, LEFT_OUT);
  const { eyes, mouth, skin } = torn ? (bare.dead as NonNullable<Face['dead']>) : WASTED;
  return { ...bare, dead: { eyes, mouth, skin, wounds: [] } };
}
