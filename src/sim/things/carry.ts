import { z } from 'zod';
import { HANDS, LOADS } from '../../content/carry.ts';
import { GEAR, type GearLook, type WornSlot } from '../../content/gear.ts';
import { BOTTOMS, CARRIED, MARKS, SHOES, TOPS } from '../../content/looks.ts';
import { type Bag, isThing, type Slot, THING_IDS, type ThingId, THINGS } from '../../content/things.ts';
import { isWeapon } from '../fight/blow.ts';
import type { Look } from '../person/look.ts';
import { StackSchema } from './changes.ts';
import { added, bulkOf, bulkOfAll, cut, cutOf, type Stack, swapped, weightOf, weightOfAll, without } from './stack.ts';

/**
 * What somebody has with them. Clothes they wear are not here but in their look, which stays the one description of
 * them: `worn` only says which thing a garment is where several are drawn alike. Bags are here, and the look is told
 * what of them shows (`lookWith`). Nothing here changes what it is given.
 */
export interface Carry {
  worn: { [slot in WornSlot]?: ThingId | undefined };
  hands: Stack[];
  pockets: Stack[];
  /** At most one bag on the back, one over the shoulder and one in a hand, each with what is in it. */
  back: Stack | null;
  shoulder: Stack | null;
  hand: Stack | null;
  /** The one thing that they hold to fight with. */
  held: Stack | null;
}

/** The same, as a save has it. */
const ThingSchema = z.custom<ThingId>((v) => typeof v === 'string' && isThing(v));
const BagSchema = StackSchema.refine((s) => s.n === 1 && THINGS[s.id].bag !== undefined).nullable();
export const CarrySchema: z.ZodType<Carry> = z.object({
  worn: z.object({ top: ThingSchema.optional(), bottom: ThingSchema.optional(), shoes: ThingSchema.optional(), head: ThingSchema.optional(), eyes: ThingSchema.optional(), mouth: ThingSchema.optional(), hands: ThingSchema.optional(), knees: ThingSchema.optional() }),
  hands: z.array(StackSchema),
  pockets: z.array(StackSchema),
  back: BagSchema,
  shoulder: BagSchema,
  hand: BagSchema,
  held: StackSchema.refine((s) => s.n === 1 && isWeapon(s.id)).nullable(),
});

/** Where somebody carries bags. */
export const PLACES = ['back', 'shoulder', 'hand'] as const satisfies readonly Bag['on'][];
export type Place = (typeof PLACES)[number];
/** Everywhere that things can be, the first to be filled first. Nothing comes to be held by itself. */
export const HOLDS = ['back', 'shoulder', 'hand', 'pockets', 'hands', 'held'] as const;
export type Hold = (typeof HOLDS)[number];
const isPlace = (hold: Hold): hold is Place => hold !== 'pockets' && hold !== 'hands' && hold !== 'held';
/** A bag or something to fight with takes one hand. */
const handsOf = (c: Carry): (typeof HANDS)['both' | 'other'] => HANDS[c.hand || c.held ? 'other' : 'both'];

export const NOTHING: Carry = { worn: {}, hands: [], pockets: [], back: null, shoulder: null, hand: null, held: null };
const bagOf = ({ id }: Stack): Bag => THINGS[id].bag as Bag;
const opened = (s: Stack): Stack => ({ id: s.id, n: 1, in: [...(s.in ?? [])] });

/** What somebody has who has just been made: the bag that they were drawn with, empty. */
export function startingCarry(look: Look): Carry {
  const has = (what: (typeof CARRIED)[number]): boolean => look.carried.some((at) => (CARRIED[at] ?? CARRIED[0]) === what);
  return { ...NOTHING, back: has('backpack') ? { id: 'rucksack', n: 1, in: [] } : null, shoulder: has('shoulderBag') ? { id: 'messenger-bag', n: 1, in: [] } : null };
}

/** What is in a hold. */
export const listIn = (c: Carry, hold: Hold): readonly Stack[] => (hold === 'held' ? (c.held ? [c.held] : []) : isPlace(hold) ? (c[hold]?.in ?? []) : c[hold]);
const withList = (c: Carry, hold: Hold, list: Stack[]): Carry => (hold === 'held' ? { ...c, held: list[0] ?? null } : !isPlace(hold) ? { ...c, [hold]: list } : c[hold] ? { ...c, [hold]: { ...(c[hold] as Stack), in: list } } : c);
/** All that is in any hold. The bags themselves are not among it. */
export const allOf = (c: Carry): Stack[] => HOLDS.flatMap((h) => [...listIn(c, h)]);

/** Litres that a hold has. */
export function litresIn(c: Carry, look: Look, hold: Hold): number {
  if (hold === 'held') return 0;
  if (hold === 'hands') return handsOf(c).loose;
  if (hold === 'pockets') return Object.values(wornIn(look, c.worn)).reduce((s, o) => s + (THINGS[o.id].garment?.pockets ?? 0), 0);
  return c[hold] ? bagOf(c[hold]).holds : 0;
}
export const usedIn = (c: Carry, hold: Hold): number => bulkOfAll(listIn(c, hold));

const bears = (c: Carry, hold: Hold): number => (isPlace(hold) && c[hold] ? bagOf(c[hold]).bears : 1);
/** Grams as they are felt. */
export const felt = (c: Carry): number => HOLDS.reduce((s, h) => s + weightOfAll(listIn(c, h)) * bears(c, h) + (isPlace(h) && c[h] ? THINGS[(c[h] as Stack).id].weight * bears(c, h) : 0), 0);
/** Grams on a scale. */
export const weighs = (c: Carry): number => PLACES.reduce((s, p) => s + (c[p] ? weightOf(c[p] as Stack) : 0), weightOfAll(c.hands) + weightOfAll(c.pockets));

/** How fast somebody goes with such a weight, as a share of their usual pace, and whether they can run. Stamina joins here with step 2. */
export function paceOf(grams: number): { share: number; runs: boolean } {
  const over = Math.max(0, Math.min(1, (grams - LOADS.easy) / (LOADS.most - LOADS.easy)));
  return { share: 1 - over * (1 - LOADS.slowest), runs: grams <= LOADS.runs };
}

const TINY = 1e-9;
/** How many of these go into a hold, by its room and by what somebody can bear. */
export function canTake(c: Carry, look: Look, hold: Hold, s: Stack): number {
  if (isPlace(hold) && !c[hold]) return 0;
  if (hold === 'held') return !c.held && isWeapon(s.id) && felt(c) + weightOf({ ...s, n: 1 }) <= LOADS.most ? 1 : 0;
  const one: Stack = { ...s, n: 1 };
  const [bulk, weight] = [bulkOf(one), weightOf(one) * bears(c, hold)];
  const byWeight = Math.floor((LOADS.most - felt(c)) / weight + TINY);
  if (byWeight < 1) return 0;
  const used = usedIn(c, hold);
  const byRoom = Math.floor((litresIn(c, look, hold) - used) / bulk + TINY);
  if (byRoom >= 1) return Math.min(s.n, byRoom, byWeight);
  // One large thing in both arms.
  return hold === 'hands' && c.hands.length === 0 && bulk <= handsOf(c).one ? 1 : 0;
}

const rest = (s: Stack, n: number): Stack | null => (n >= s.n ? null : { ...s, n: s.n - n });

/** Puts as many of them into a hold as go there. `left` is what does not. */
export function put(c: Carry, look: Look, hold: Hold, s: Stack): { carry: Carry; left: Stack | null } {
  const n = canTake(c, look, hold, s);
  return n < 1 ? { carry: c, left: s } : { carry: withList(c, hold, added(listIn(c, hold), { ...s, n })), left: rest(s, n) };
}

/** Puts them wherever there is room: into bags first, then pockets, then the hands. */
export function stow(c: Carry, look: Look, s: Stack): { carry: Carry; left: Stack | null } {
  let [carry, left]: [Carry, Stack | null] = [c, s];
  for (const hold of HOLDS) {
    if (!left || hold === 'held') break;
    ({ carry, left } = put(carry, look, hold, left));
  }
  return { carry, left };
}

/** Takes so many of what lies at a place of a hold. */
export function takeOut(c: Carry, hold: Hold, at: number, n: number): { carry: Carry; out: Stack | null } {
  const list = listIn(c, hold);
  const s = list[at];
  if (!s || n < 1) return { carry: c, out: null };
  return { carry: withList(c, hold, without(list, at, n)), out: { ...s, n: Math.min(n, s.n) } };
}

/** Makes something else of all that lies at a place of a hold, on the same spot. Null when it does not fit there, or belongs on another pile. */
export function swap(c: Carry, look: Look, hold: Hold, at: number, s: Stack): Carry | null {
  const own = listIn(c, hold);
  const [list, was] = [swapped(own, at, s), own[at]];
  // The same thing a little more worn or used up stays where it is, also with somebody who carries too much already.
  const isLess = was !== undefined && was.id === s.id && was.n === s.n && weightOf(s) <= weightOf(was);
  const without = takeOut(c, hold, at, Infinity).carry;
  return list && (isLess || canTake(without, look, hold, s) >= s.n) ? withList(c, hold, list) : null;
}

/** Puts a bag on, where such a one is carried. What was there comes off with all that is in it. */
export function strap(c: Carry, bag: Stack): { carry: Carry; off: Stack | null } {
  const { on } = bagOf(bag);
  const next = { ...c, [on]: opened(bag) };
  // With all that is in it, it may be too heavy to lift.
  return felt(next) > LOADS.most ? { carry: c, off: bag } : { carry: next, off: c[on] };
}
export const unstrap = (c: Carry, place: Place): { carry: Carry; off: Stack | null } => ({ carry: { ...c, [place]: null }, off: c[place] });

/** What of that they wear is drawn over their clothes. */
const gearOn = (c: Carry): GearLook[] => Object.values(c.worn).flatMap((id) => (id && GEAR[id]?.shows) ?? []);
/** Their look with the bags that they carry now, and with what they wear over their clothes. */
export const lookWith = ({ gear: _, ...look }: Look, c: Carry): Look => ({ ...look, ...(gearOn(c).length > 0 ? { gear: gearOn(c) } : {}), carried: PLACES.flatMap((p) => (c[p] ? [CARRIED.indexOf(bagOf(c[p] as Stack).shows as (typeof CARRIED)[number])] : [])) });

const MARK_OF = { head: MARKS.indexOf('cap'), eyes: MARKS.indexOf('glasses'), mouth: MARKS.indexOf('mask') } as const;
const LISTS = { top: TOPS, bottom: BOTTOMS, shoes: SHOES } as const;
/** The thing that a garment is when nobody knows better: one of this cut, and rather one that comes in every colour. */
function usual(slot: Slot, style: string): ThingId {
  const all = THING_IDS.filter((id) => THINGS[id].garment?.slot === slot && THINGS[id].garment?.styles.includes(style));
  return (all.find((id) => !THINGS[id].garment?.colours) ?? all[0]) as ThingId;
}

/** What somebody wears, as things, by their look. `worn` is only believed where it could look like that. */
export function wornIn(look: Look, worn: Carry['worn']): Partial<Record<WornSlot, Stack>> {
  const out: Partial<Record<WornSlot, Stack>> = {};
  for (const slot of ['top', 'bottom', 'shoes'] as const) {
    const list: readonly string[] = LISTS[slot];
    const style = list[look[slot]] === undefined ? 0 : look[slot];
    const own = worn[slot];
    const id = own && (THINGS[own].garment?.styles.includes(list[style] as string) || GEAR[own]?.as?.style === list[style]) ? own : usual(slot, list[style] as string);
    out[slot] = { id, n: 1, v: cut(style, slot === 'top' ? look.topColour : slot === 'bottom' ? look.bottomColour : 0) };
  }
  for (const slot of ['hands', 'knees', 'head', 'mouth'] as const) {
    const own = worn[slot];
    if (own && GEAR[own]) out[slot] = { id: own, n: 1 };
  }
  for (const slot of ['head', 'eyes', 'mouth'] as const) if (!out[slot] && look.marks.includes(MARK_OF[slot])) out[slot] = { id: worn[slot] ?? usual(slot, MARKS[MARK_OF[slot]] as string), n: 1, v: 0 };
  return out;
}

export interface Changed {
  carry: Carry;
  look: Look;
  /** What was worn there before. */
  off: Stack | null;
  /** What does not fit into the pockets any more. */
  over: Stack[];
}

/** What is over once the pockets are smaller. */
function repocketed(carry: Carry, look: Look): { carry: Carry; over: Stack[] } {
  let next: Carry = { ...carry, pockets: [] };
  const over: Stack[] = [];
  for (const s of carry.pockets) {
    const { carry: now, left } = put(next, look, 'pockets', s);
    next = now;
    if (left) over.push(left);
  }
  return { carry: next, over };
}

/** Puts a garment on in place of what is there. */
export function wear(c: Carry, look: Look, s: Stack): Changed {
  const gear = GEAR[s.id];
  const slot = gear?.slot ?? (THINGS[s.id].garment?.slot as Slot);
  const was = wornIn(look, c.worn)[slot] ?? null;
  // What is no garment to the rule for things has no cut of its own while it lies somewhere.
  const off = was && GEAR[was.id] ? { id: was.id, n: 1 } : was;
  if (slot === 'hands' || slot === 'knees' || (gear && !gear.as)) {
    // A helmet and a cap do not go over each other, nor two masks.
    const marks = slot === 'head' || slot === 'mouth' ? look.marks.filter((m) => m !== MARK_OF[slot]) : look.marks;
    return { ...repocketed({ ...c, worn: { ...c.worn, [slot]: s.id } }, look), look: { ...look, marks }, off };
  }
  const { style, colour } = gear?.as ? { style: (TOPS as readonly string[]).indexOf(gear.as.style), colour: gear.as.colour } : cutOf(s.v ?? 0);
  const next: Look =
    slot === 'top' ? { ...look, top: style, topColour: colour }
      : slot === 'bottom' ? { ...look, bottom: style, bottomColour: colour }
        : slot === 'shoes' ? { ...look, shoes: style }
          : { ...look, marks: [...new Set([...look.marks, MARK_OF[slot]])].sort((a, b) => a - b) };
  return { ...repocketed({ ...c, worn: { ...c.worn, [slot]: s.id } }, next), look: next, off };
}

/** Whether somebody can put a thing on. */
export const isWorn = (id: ThingId): boolean => THINGS[id].garment !== undefined || GEAR[id] !== undefined;

/** Takes off what somebody can be without: a cap, glasses, a mask, gloves. Nobody goes without a shirt, trousers and shoes: these are only changed for others. */
export function takeOff(c: Carry, look: Look, slot: WornSlot): Changed | null {
  if (slot === 'top' || slot === 'bottom' || slot === 'shoes') return null;
  const off = wornIn(look, c.worn)[slot];
  if (!off) return null;
  const { [slot]: _, ...worn } = c.worn;
  const marks = slot === 'hands' || slot === 'knees' || GEAR[off.id] ? look.marks : look.marks.filter((m) => m !== MARK_OF[slot]);
  return { carry: { ...c, worn }, look: { ...look, marks }, off, over: [] };
}
