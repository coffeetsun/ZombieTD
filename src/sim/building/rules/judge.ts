import { HOME_ROOMS, LEADS } from '../../../content/homes.ts';
import { DOOR_RUN, type Measured, type Rect } from '../plot.ts';

/** One way of cutting a home, before anybody asked whether it is any good. */
export interface Draft {
  way: string;
  rects: Rect[];
}

/** What every flat has: somewhere to wash, to cook and to sleep. */
export const FLAT_NEEDS = [['bath'], ['kitchen', 'open', 'studio'], ['bedroom', 'studio', 'bedsit']] as const;

export interface Verdict {
  /** 0 is perfect. Whatever is wrong with it weighs `WRONG` and more, so that something nearly right costs less than nonsense. */
  cost: number;
  /** What is wrong with it, or null when it is a home. */
  flaw: string | null;
  /** It was of no use already before all of it was looked at: it costs that much at least. */
  part?: true;
}

/** The costs from which on a home is of no use to whoever asks, and one with a flaw. */
export interface Limits {
  cost: number;
  flawed: number;
}
export const ALL: Limits = { cost: Infinity, flawed: Infinity };
export const isUseless = ({ cost, flaw }: Verdict, limits: Limits): boolean => cost >= limits.cost || (flaw !== null && cost >= limits.flawed);

const WRONG = 10;

/**
 * How good a cut home is. `begins` are the rooms that one comes into, where that is not the one
 * behind the front door. In a `wide` house rooms may be so many times larger. `suite` lets
 * the only bedroom have the bathroom to itself. `snug` rooms may be so
 * many metres narrower. One that is useless by the `limits` is not looked at any further.
 */
export function judge(m: Measured, { dark = false, begins = null, needs = [], wide = 1, suite = false, snug = 0.12, limits = ALL }: { limits?: Limits; snug?: number; wide?: number; suite?: boolean; dark?: boolean; begins?: readonly number[] | null; needs?: readonly (readonly string[])[] } = {}): Verdict {
  const { rooms } = m;
  const out: Verdict = { cost: 0, flaw: null };
  const wrong = (flaw: string, much = 0): void => {
    out.flaw ??= flaw;
    out.cost += WRONG + Math.min(WRONG, much);
  };
  let [bedroom, living, halls, whole] = [0, 0, 0, 0];
  for (let i = 0; i < rooms.length; i++) {
    const { use, entry } = rooms[i] as Measured['rooms'][number];
    const size = m.size[i] as number;
    const facts = HOME_ROOMS[use];
    if (!facts || size === 0) {
      wrong(`${use} is not there`, WRONG);
      continue;
    }
    const [least, from, to] = facts.size;
    const most = facts.size[3] * wide;
    const across = m.square[i] as number;
    if (size < least) wrong(`${use} is too small`, (1 - size / least) * 8);
    else if (size > most) wrong(`${use} is too large`, (size / most - 1) * 5);
    if (across < facts.across - snug) wrong(`${use} is too narrow`, (facts.across - across) * 4);
    if ((m.loose[i] as number) > 0.4) wrong(`${use} is in pieces`, m.loose[i]);
    if (facts.light && !dark && (m.glass[i] as number) < 0.55) wrong(`${use} has no light`, 4);
    if (entry && begins === null && (m.front[i] as number) < DOOR_RUN) wrong('no front door', 5);
    whole += size;
    // One large room for everything is the last thing that anybody builds.
    const much = use === 'studio' || use === 'bedsit' ? 5 : 2;
    out.cost += size < from ? ((from - size) / from) * 2 : size > to ? ((size - to) / to) * much : 0;
    if (use === 'entry' || use === 'landing' || use === 'closet') {
      halls += size;
      continue;
    }
    // Long and narrow rooms, and those with a bite out of them.
    out.cost += Math.max(0, 0.72 - across / Math.sqrt(size)) * 3 + Math.max(0, 0.85 - (m.filled[i] as number)) * 1.5;
    if (use === 'bedroom') bedroom = Math.max(bedroom, size);
    if (use === 'living' || use === 'open') living = Math.max(living, size);
  }
  for (const uses of needs) if (!rooms.some((r) => uses.includes(r.use))) wrong(`no ${uses[0]}`, 5);
  if (living > 0 && bedroom > living) out.cost += 0.8;
  out.cost += Math.max(0, halls / Math.max(1, whole) - 0.16) * 8;
  if (isUseless(out, limits)) return { ...out, part: true };
  // From the front door on: everything must be reached, and a bathroom without going through a bedroom.
  const n = rooms.length;
  const useOf = (i: number): string => (rooms[i] as { use: string }).use;
  const washes = (i: number): boolean => useOf(i) === 'bath' || useOf(i) === 'wc';
  const reached = new Set(begins ?? rooms.flatMap((r, i) => (r.entry ? [i] : [])));
  for (const through of [false, true]) {
    for (const i of reached) {
      if (useOf(i) === 'bedroom' && !through) continue;
      const on = LEADS[useOf(i)] ?? {};
      for (let k = 0; k < n; k++) if (!reached.has(k) && on[useOf(k)] !== undefined && (m.shared[i * n + k] as number) >= DOOR_RUN) reached.add(k);
    }
    if (!through && !(suite && rooms.filter((r) => r.use === 'bedroom').length === 1) && rooms.some((_, i) => washes(i)) && ![...reached].some(washes)) wrong('no way to a bath');
  }
  for (let i = 0; i < n; i++) if (!reached.has(i)) wrong(`no way to a ${useOf(i)}`);
  return out;
}
