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
import type { WoundLine } from '../ui/bodyPanel.ts';
import { inWords, type Knows, nameOf } from '../ui/thingsPanel.ts';
import { BLEEDS } from '../content/wounds.ts';
import { bleedsOf, effectOf, gripOf, isSoaked, stageOf, type Wound } from '../sim/body/wounds.ts';
import { isIll } from '../sim/body/body.ts';
import { weaponOf, isWeapon } from '../sim/fight/blow.ts';
import { HOLDS, listIn } from '../sim/things/carry.ts';
import { pillOf } from '../sim/things/treat.ts';
import type { Menu } from '../ui/useMenu.ts';
import type { Living, News } from './living.ts';
import type { Found } from './things.ts';

/** What the days of the person say and offer, in words: here the rules meet the string table. */

/** A line with a day and an hour in it. */
export const inSay = (text: string, { day, minute }: Clock): string => fill(text, { day, hour: hourText(minute / 60) });

const NEWS: Readonly<Record<Exclude<News, { why: unknown } | { say: 'hurt' | 'broke' | 'dull' }>['say'], string>> = {
  fell: S.fellAsleep, hunted: S.speedHunted, moving: S.speedMoving, 'power-warns': S.powerWarns, 'power-off': S.powerOff, 'power-cut': S.powerCut, 'power-back': S.powerBack, 'water-brown': S.waterBrown, 'water-off': S.waterOff,
  ill: S.youAreIll, winded: S.winded, batteries: S.newBatteries, 'torch-out': S.torchOut, 'not-tired': S.notTired, kept: S.dayKept, bleeds: S.bleeds, fever: S.haveFever, fester: S.haveFester, 'sewn-badly': S.sewnBadly,
  // The line in the middle of the screen says that they are held.
  held: '', freed: S.freed, 'behind-door': S.behindDoor, 'no-way': S.noWayTo, 'cannot-hold': S.cannotHold,
};
export function newsText(news: News): string {
  if (news.say === 'woke') return `${S[`woke_${news.why}`]}${news.safe ? S.dayKept : news.weak ? S.dayNotKept : ''}`;
  if (news.say === 'refused') return S[`no_${news.why}`];
  if (news.say === 'hurt') return fill(news.turned ? S.hurtTurned : S[`hurt_${news.kind}`], { place: S[`place_${news.place}`] });
  if (news.say === 'broke' || news.say === 'dull') return fill(news.say === 'broke' ? S.weaponBroke : S.weaponDull, { name: nameOf({ id: news.id }) });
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

/** What a wound does to them, in a few words. */
function takesOf(w: Wound): string {
  const e = effectOf(w);
  const grip = gripOf({ wounds: [w] });
  const all = [!e.runs ? S.takes_runs : null, e.pace < 0.97 ? S.takes_pace : null, !grip.both ? S.takes_grip : null, e.blows < 0.94 ? S.takes_blows : null, e.hands > 1.07 ? S.takes_hands : null, e.breath > 1.12 ? S.takes_breath : null].filter((o) => o !== null);
  return all.length > 0 ? all.join('，') : S.takes_nothing;
}
/** Each wound in words, with what can be done about it. */
export function woundLines(living: Living): WoundLine[] {
  const minute = living.minute();
  const free = living.doing() === null;
  return living.body.wounds.map((w, nth) => {
    const bleeds = bleedsOf(w, minute) > BLEEDS.least;
    const bandaged = w.bound ? (isSoaked(w, minute) ? S.is_soaked : w.bound.with === 'bandage' ? S.is_bandaged : S.is_ragged) : null;
    const open = w.kind === 'scratch' || w.kind === 'cut' || w.kind === 'deep' || w.kind === 'bite';
    const states = [S[`stage_${stageOf(w)}`], bleeds ? S.is_bleeding : null, w.festers ? S.is_festering : null, open ? (w.clean === null ? S.is_dirty : S.is_clean) : null, w.sewn ? (open ? S.is_sewn : S.is_splinted) : null, bandaged].filter((o) => o !== null);
    return {
      title: `${S[`place_${w.place}`]} · ${S[`wound_${w.kind}`]}`,
      tone: bleeds || w.festers ? 'worst' : stageOf(w) === 'fresh' ? 'bad' : stageOf(w) === 'closing' ? 'low' : 'good',
      states: states.join(' · '),
      takes: takesOf(w),
      hint: w.kind === 'bite' && w.clean === null && stageOf(w) === 'fresh' ? S.biteMayInfect : null,
      choices: living.remedies(nth).map((o) => ({
        label: fill(S.doWith, { does: S[`do_${o.does}`], with: o.with === null ? S.withNothing : o.with === 'water' ? S.withWater : nameOf({ id: o.with }) }),
        can: free && o.with !== null,
        does: () => living.treat(nth, o.does),
      })),
    };
  });
}
/** Pills that they carry, while there is anything to take them for. */
export function pillsFor(living: Living, moves: Moves): WoundLine['choices'] {
  const { body } = living;
  const minute = living.minute();
  const feverish = isIll(body, minute, 'fever');
  const wants = { pain: body.wounds.length > 0 && minute >= body.pills.pain, fever: feverish && minute >= body.pills.fever, medicine: (feverish || body.wounds.some((w) => (w.kind === 'bite' && minute - w.at < 24 * 60) || w.festers)) && (body.pills.medicine === null || minute - body.pills.medicine > 12 * 60) };
  const seen = new Set<ThingId>();
  return HOLDS.flatMap((from) => listIn(moves.carry, from).flatMap((s, at) => {
    const pill = pillOf(s.id);
    if (!pill || seen.has(s.id) || !pill.against.some((what) => wants[what])) return [];
    seen.add(s.id);
    return [{ label: fill(S.doWith, { does: S.takePill, with: nameOf(s) }), can: living.doing() === null, does: () => living.takePill({ from, at }) }];
  }));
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
      else if (isWeapon(s.id) && mealOf(s) === null) {
        const weapon = weaponOf(s.id);
        const left = s.q ?? 1000;
        out.push(S[`rank_${weapon.rank === 'proper' ? 'proper' : 'grabbed'}`]);
        if (weapon.both) out.push(S.needsBoth);
        if (weapon.lasts !== Infinity) out.push(weapon.dulls === undefined ? (left > 660 ? S.weapon_whole : left > 280 ? S.weapon_worn : S.weapon_cracked) : left > 600 ? S.blade_sharp : left > 150 ? S.blade_worn : S.blade_dull);
      } else if (s.q !== undefined) out.push(fill(S.isLeft, { n: Math.max(1, Math.round(s.q / 10)) }));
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
      if (living.isPill(s.id)) out.push({ label: S.takePill, primary: ref.from !== 'source', does: () => living.takePill(ref) });
      if (isWeapon(s.id)) {
        const grip = gripOf(living.body);
        if (ref.from === 'held') out.push({ label: S.putAway, primary: true, does: () => (moves.unhold(), refresh()) });
        else out.push({ label: S.holdIt, primary: !does, can: grip.any && (grip.both || !weaponOf(s.id).both), does: () => (moves.hold(ref), refresh()) });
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
