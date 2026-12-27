import { LAMPS, VESSELS } from '../content/keeping.ts';
import { pieceName } from '../content/strings/pieces.ts';
import { S } from '../content/strings/zh.ts';
import { type ThingId, THINGS } from '../content/things.ts';
import { fill } from '../core/fill.ts';
import { lightIn, mealOf, waterIn } from '../sim/things/meal.ts';
import { type Moves, rainedOn } from '../sim/things/moves.ts';
import type { Clock } from '../sim/world/clock.ts';
import type { Source } from '../sim/world/taps.ts';
import { hourText } from '../ui/lookPanel.ts';
import { inWords, type Knows } from '../ui/thingsPanel.ts';
import type { Menu } from '../ui/useMenu.ts';
import type { Living, News } from './living.ts';
import type { Found } from './things.ts';

/** What the days of the person say and offer, in words: here the rules meet the string table. */

/** A line with a day and an hour in it. */
export const inSay = (text: string, { day, minute }: Clock): string => fill(text, { day, hour: hourText(minute / 60) });

const NEWS: Readonly<Record<Exclude<News, { why: unknown }>['say'], string>> = {
  fell: S.fellAsleep, hunted: S.speedHunted, moving: S.speedMoving, 'power-warns': S.powerWarns, 'power-off': S.powerOff, 'power-cut': S.powerCut, 'power-back': S.powerBack, 'water-brown': S.waterBrown, 'water-off': S.waterOff,
  ill: S.youAreIll, winded: S.winded, batteries: S.newBatteries, 'torch-out': S.torchOut, 'not-tired': S.notTired, kept: S.dayKept, bleeds: S.bleeds, fever: S.haveFever, fester: S.haveFester, 'sewn-badly': S.sewnBadly,
};
export function newsText(news: News): string {
  if (news.say === 'woke') return `${S[`woke_${news.why}`]}${news.safe ? S.dayKept : news.weak ? S.dayNotKept : ''}`;
  if (news.say === 'refused') return S[`no_${news.why}`];
  return NEWS[news.say];
}

function sourceLine({ is, ml, bad }: Source): string {
  if (is === 'tank' && ml === Infinity) return S.source_cistern;
  return is === 'tank' ? fill(bad ? S.source_tankBad : S.source_tank, { l: Math.max(1, Math.round(ml / 1000)) }) : S[`source_${is}`];
}

/** What can be done where they sit, lie or stand. Null for nothing. */
export function menuOf(living: Living): Menu | null {
  const [posture, using] = [living.posture(), living.using()];
  const free = living.doing() === null;
  if (posture) {
    const closed = living.closed();
    const sleeps = posture.soft !== null;
    return {
      title: posture.found ? (posture.how === 'sit' ? S.sitting : S.lying) : S.onFloor,
      lines: sleeps ? [`${closed === null ? S.outOfDoors : closed ? S.isClosed : S.isOpen}${living.isSeen() ? S.lampSeen : ''}`] : [],
      choices: sleeps ? [{ label: S.sleepNight, primary: true, does: () => living.sleep(false) }, { label: S.sleepNap, does: () => living.sleep(true) }] : [],
    };
  }
  if (using?.kind === 'water') {
    const wet = using.source.ml > 0;
    return { title: using.found ? pieceName(using.found.piece) : S.use_water, lines: [sourceLine(using.source)], choices: [{ label: S.drink, primary: !using.source.bad, can: free && wet, does: () => living.drinkHere() }, { label: S.fillAll, primary: using.source.bad, can: free && wet, does: () => living.fillHere() }] };
  }
  if (using?.kind === 'cook') {
    const all = using.works ? living.cookable() : [];
    return {
      title: using.found ? pieceName(using.found.piece) : S.stoveSmall,
      lines: [!using.works ? S.stoveDead : all.length > 0 ? S.cookHint : S.nothingToCook],
      choices: [...all.slice(0, 8).map(({ ref, stack }) => ({ key: JSON.stringify(ref), label: inWords(stack), can: free, does: () => living.cook(ref, stack.n) })), ...(using.works && using.boils ? [{ label: S.boilAll, can: free, does: () => living.boil() }] : [])],
    };
  }
  return null;
}

const hours = (n: number): string => (n < 30 ? fill(S.keepsHours, { n: Math.max(1, Math.round(n)) }) : fill(S.keepsDays, { n: Math.round(n / 24) }));

/** What the screen of things knows beside where things lie: what can be eaten and used, and how it is. */
export function knowsOf(living: Living, moves: Moves, found: Found | null, close: () => void, refresh: () => void): Knows {
  return {
    use: found?.use && found.use.use.does === 'water' ? { label: S.use_water, does: () => (close(), living.use(found)) } : null,
    state(given, ref) {
      const out: string[] = [];
      const s = rainedOn(given, living.ages());
      const water = waterIn(s);
      if (water !== null) out.push(water < 1 ? S.holdsNone : fill(s.w ? S.holdsBad : S.holdsWater, { ml: Math.round(water / 10) * 10 }));
      else if (LAMPS[s.id]) out.push(fill(S.lightLeft, { n: Math.round(lightIn(s)) }));
      else if (s.q !== undefined) out.push(fill(S.isLeft, { n: Math.max(1, Math.round(s.q / 10)) }));
      const fresh = ref && moves.freshness(ref);
      if (fresh) {
        out.push(S[fresh.is === 'fresh' ? 'isFresh' : fresh.is === 'going' ? 'isGoing' : 'isSpoiled']);
        if (fresh.is !== 'spoiled' && fresh.hours < 24 * 60) out.push(hours(fresh.hours));
      }
      if (THINGS[s.id].tags.includes('raw') && !s.c) out.push(S.isRaw);
      else if (mealOf(s) === 'eat' && living.helping(ref ?? { from: 'hands', at: -1 }, 1) === 'hard') out.push(S.isHard);
      return out.join(' · ');
    },
    actions(s, ref, many) {
      const out: ReturnType<Knows['actions']>[number][] = [];
      const does = mealOf(s);
      const empty = VESSELS[s.id] !== undefined && (waterIn(s) ?? 0) < 1;
      if (does && !empty) {
        const helping = living.helping(ref, many);
        const n = typeof helping === 'string' ? 1 : helping.n;
        out.push({ label: does === 'drink' ? S.drinkIt : n > 1 ? fill(S.eatMany, { n }) : S.eat, primary: ref.from !== 'source', does: () => living.consume(ref, many) });
      }
      if (s.w && living.canPurify()) out.push({ label: S.purify, does: () => living.purify(ref) });
      if (ref.from === 'source') return out;
      if (LAMPS[s.id]) out.push({ label: living.torch()?.on ? S.turnOff : S.turnOn, does: () => (living.turnTorch(), refresh()) });
      const gets: Partial<Record<ThingId, [string, () => void]>> = { 'camping-stove': [S.camp, () => living.camp()], 'sleeping-bag': [S.layOut, () => living.lieDown()] };
      const get = gets[s.id];
      if (get) out.push({ label: get[0], does: () => (close(), get[1]()) });
      return out;
    },
  };
}
