import { BOTTOMS, BUILDS, type BuildShape, CARRIED, CLOTH_COLOURS, EYE_COLOURS, FACE_SHAPES, HAIR_COLOURS, HAIRS, type HairShape, MARKS, SHOES, SKINS, TOPS } from '../../content/looks.ts';
import type { GearLook } from '../../content/gear.ts';
import type { WeaponShape } from '../../content/weapons.ts';
import type { Place } from '../../content/wounds.ts';
import type { Look } from '../../sim/person/look.ts';
import type { Ramp } from './pixels.ts';

/** What a drawing of a person is painted with, and what of their look decides how. Drawings are 48 by 72 pixels. */
export const [W, H] = [48, 72] as const;
export const MIDDLE = W / 2;

// Palette slots: 1 is the outline, then four for each material.
export const SKIN: Ramp = [2, 3, 4, 5];
export const HAIR: Ramp = [6, 7, 8, 9];
export const TOP: Ramp = [10, 11, 12, 13];
export const LEGS: Ramp = [14, 15, 16, 17];
export const SHOE: Ramp = [18, 19, 20, 21];
export const PACK: Ramp = [22, 23, 24, 25];
export const SHIRT: Ramp = [26, 27, 28, 29];
export const [SOLE, WHITE, EYE] = [26, 29, 30];
export const BAG: Ramp = [31, 32, 33, 34];
export const CAP: Ramp = [35, 36, 37, 38];
export const MASK: Ramp = [39, 40, 41, 42];
export const [SCAR, GOLD, LENS] = [43, 44, 45];
/** The tip of a nose seen from the side: a shade, with no dark line around it. The colour of the eyes, and lips. */
export const [NOSE, IRIS, LIP] = [46, 47, 48];
/** What is carried in a hand: cloth, and a hard shell. */
export const HOLD: Ramp = [49, 50, 51, 52];
export const CASE: Ramp = [53, 54, 55, 56];
/** Gloves, only on whoever wears some: the slots of the turned begin at 64. */
export const GLOVE: Ramp = [57, 58, 59, 60];

export type Rgb = [number, number, number];
const rgb = (hex: string): Rgb => {
  const n = Number.parseInt(hex.slice(1), 16);
  return [n >> 16, (n >> 8) & 255, n & 255];
};

/** Dark to light around a colour. Shadows lean to violet and light to yellow. */
function ramp(hex: string): Rgb[] {
  const base = rgb(hex);
  const toward = (goal: Rgb, share: number): Rgb => base.map((v, i) => Math.round(v + ((goal[i] as number) - v) * share)) as Rgb;
  return [toward([22, 12, 34], 0.55), toward([34, 18, 44], 0.28), base, toward([255, 236, 190], 0.26)];
}

const mixed = (a: Rgb, b: Rgb, share: number): Rgb => a.map((v, i) => Math.round(v + ((b[i] as number) - v) * share)) as Rgb;

/** What is in a list at this place, or the first when the place is past its end. */
export const chosen = <T>(list: readonly T[], at: number): T => list[at] ?? (list[0] as T);

const SHOE_COLOURS: Record<(typeof SHOES)[number], string> = { boots: '#5a4644', trainers: '#c9c6bf', loafers: '#4a2e26', tallBoots: '#37303a' };

/** What is worn on a head has the colour that its picture has. */
const HEAD_COLOURS: readonly (readonly [GearLook, string])[] = [['fullHelmet', '#8c2c30'], ['bikeHelmet', '#5f8fc0'], ['hardHat', '#e0ac34'], ['woollyHat', '#b8433c']];

export function paletteOf(look: Look): Rgb[] {
  const skin = chosen(SKINS, look.skin);
  const shoes = SHOE_COLOURS[chosen(SHOES, look.shoes)];
  // A cap of another colour than the top it is worn with.
  const gear = new Set(look.gear ?? []);
  const cap = HEAD_COLOURS.find(([what]) => gear.has(what))?.[1] ?? CLOTH_COLOURS[(look.topColour * 5 + look.bottomColour + 3) % CLOTH_COLOURS.length] as string;
  const materials = [skin, chosen(HAIR_COLOURS, look.hairColour), chosen(CLOTH_COLOURS, look.topColour), chosen(CLOTH_COLOURS, look.bottomColour), shoes, '#4f6140', '#cfc8b8'];
  return [[0, 0, 0], [23, 16, 22], ...materials.flatMap(ramp), [30, 22, 30], ...['#76513a', cap, gear.has('gasMask') ? '#4c5157' : '#cdd6da'].flatMap(ramp), rgb('#a8443c'), rgb('#f0c45a'), rgb('#9fc0cf'), mixed(ramp(skin)[1] as Rgb, rgb(skin), 0.25), mixed(rgb(chosen(EYE_COLOURS, look.eyeColour)), [255, 255, 255], 0.12), mixed(ramp(skin)[0] as Rgb, rgb('#b0483e'), 0.45), ...ramp('#3d4a68'), ...ramp('#7d878c'), ...ramp(gear.has('woolGloves') ? '#48618a' : '#c98a34')];
}

/** For each part of the body its spot in the picture, in pixels. What cannot be seen from there has none. */
export type Joints = Partial<Record<Place, [x: number, y: number]>>;

/** One moment of standing or walking. */
export interface Pose {
  /** Where the parts of their body come to be in the picture, when somebody asks. In the picture their right side is the nearer one. */
  joints?: Joints;
  /** Where the legs are in their stride, in radians. */
  stride: number;
  moving: boolean;
  running: boolean;
  /** The whole body dips this many pixels. */
  bob: number;
  /** The chest rises this many pixels. */
  breath: number;
  /** Low on bent knees, for somebody who does not want to be seen. */
  crouched?: boolean;
  /** On two wheels, with their hands at the bars: with their feet going round, or on a board or on pegs. */
  rides?: 'pedals' | 'sits';
  /** For one of the turned. */
  turned?: Turned;
  /** For somebody who strikes, shoves, kicks or struggles. */
  strikes?: Strikes;
}

/** How somebody holds themselves in a fight. Angles are in radians: 0 hangs, a quarter turn is straight ahead, a half turn is up. */
export interface Strikes {
  /** Their right arm, which has what they fight with, and their left: from the shoulder and from the elbow. */
  right: readonly [upper: number, fore: number];
  left: readonly [upper: number, fore: number];
  /** How far their right leg is raised before them, and how much it bends. */
  kick?: readonly [raised: number, bent: number];
  /** One foot before the other. */
  wide?: boolean;
  /** Where their right hand was drawn, and the way its forearm goes across the picture. */
  hand?: { at: readonly [number, number]; way: readonly [number, number] };
}

/** How one of the turned holds themselves: they drag one leg, their shoulders hang, and their arms come up when they reach. */
export interface Turned {
  /** How far their nearer and their further arm is raised before them: 0 hangs, 1 is straight ahead. */
  arms: readonly [near: number, far: number];
  /** Where their hands were drawn, for what is on them. */
  hands: [number, number][];
  /** They lie there, with their arms thrown out to both sides. */
  flung?: boolean;
}

export interface Person {
  look: Look;
  build: BuildShape;
  hair: HairShape;
  top: (typeof TOPS)[number];
  bottom: (typeof BOTTOMS)[number];
  shoes: (typeof SHOES)[number];
  /** High shoes with thick soles. */
  boots: boolean;
  /** Their face, as far as it shows on a pixel person. */
  face: (typeof FACE_SHAPES)[number];
  pack: boolean;
  /** One for the hills: higher than their shoulders, with something rolled up on top. */
  bigPack: boolean;
  bag: boolean;
  /** What they have in one hand, or roll beside them. */
  held: 'carrier' | 'holdall' | 'suitcase' | null;
  /** What they have in the other hand to fight with, or null. */
  weapon: WeaponShape | null;
  marks: ReadonlySet<(typeof MARKS)[number]>;
  /** What they wear over their clothes. */
  gear: ReadonlySet<GearLook>;
}

export function personOf(look: Look): Person {
  const shoes = chosen(SHOES, look.shoes);
  const carried = look.carried.map((at) => chosen(CARRIED, at));
  return {
    look,
    build: chosen(BUILDS[look.gender], look.build),
    hair: chosen(HAIRS[look.gender], look.hair),
    top: chosen(TOPS, look.top),
    bottom: chosen(BOTTOMS, look.bottom),
    shoes,
    boots: shoes === 'boots' || shoes === 'tallBoots',
    face: FACE_SHAPES[look.faceShape % FACE_SHAPES.length] as (typeof FACE_SHAPES)[number],
    pack: carried.includes('backpack'),
    bigPack: carried.includes('bigPack'),
    bag: carried.includes('shoulderBag'),
    held: (['carrier', 'holdall', 'suitcase'] as const).find((k) => carried.includes(k)) ?? null,
    weapon: null,
    gear: new Set(look.gear ?? []),
    marks: new Set(look.marks.flatMap((at) => (MARKS[at] !== undefined && !(MARKS[at] === 'beard' && look.gender === 'female') ? [MARKS[at]] : []))),
  };
}
