import { LAMPS, VESSELS } from '../content/keeping.ts';
import { pieceName } from '../content/strings/pieces.ts';
import { S } from '../content/strings/zh.ts';
import { V } from '../content/strings/vehicles.ts';
import { type ThingId, THINGS } from '../content/things.ts';
import { fill } from '../core/fill.ts';
import { lightIn, mealOf, waterIn } from '../sim/things/meal.ts';
import { type Moves, rainedOn } from '../sim/things/moves.ts';
import type { Clock } from '../sim/world/clock.ts';
import type { Source } from '../sim/world/taps.ts';
import { hourText } from '../ui/lookPanel.ts';
import type { WoundLine } from '../ui/bodyPanel.ts';
import { inWords, type Knows, nameOf } from '../ui/thingsPanel.ts';
import { COSTS } from '../content/gear.ts';
import { GUARDS } from '../content/guards.ts';
import { BLEEDS, type PartOf } from '../content/wounds.ts';
import { bleedsOf, canHold, effectOf, gripOf, isSoaked, stageOf, type Wound } from '../sim/body/wounds.ts';
import { isIll } from '../sim/body/body.ts';
import { weaponOf, isWeapon } from '../sim/fight/blow.ts';
import { gunOf, roundsIn } from '../sim/fight/shot.ts';
import { ROUNDS_IN } from '../content/weapons.ts';
import { HOLDS, listIn } from '../sim/things/carry.ts';
import { pillOf } from '../sim/things/treat.ts';
import type { Menu } from '../ui/useMenu.ts';
import { numberOf } from '../sim/building/home.ts';
import type { Spot } from '../sim/city/levels.ts';
import type { PlaceFile } from '../sim/place/shape.ts';
import { isKey, readKey } from '../sim/things/keys.ts';
import type { LockKind } from '../content/locks.ts';
import type { DoorStates } from '../sim/building/shutting.ts';
import type { Before, Climber, Offer as Climbs } from './climber.ts';
import type { Living, News } from './living.ts';
import type { Locked, Locksmith, Offer } from './locksmith.ts';
import type { Found } from './things.ts';
import type { Motoring } from './motoring.ts';
import type { Rails } from './rails.ts';

/** What the days of the person say and offer, in words: here the rules meet the string table. */

/** A line with a day and an hour in it. */
export const inSay = (text: string, { day, minute }: Clock): string => fill(text, { day, hour: hourText(minute / 60) });

const NEWS: Readonly<Record<Exclude<News, { why: unknown } | { say: 'hurt' | 'words' | 'broke' | 'dull' | 'pick-broke' | 'tool-broke' }>['say'], string>> = {
  locked: S.say_locked, unlocked: S.say_unlocked, relocked: S.say_relocked, forced: S.say_forced, shattered: S.say_shattered, 'no-pick': S.sayNoPick, breathless: S.sayBreathless, 'no-key': S.sayNoKey,
  slipped: S.saySlipped, latched: S.sayLatched, 'ladder-set': S.sayLadderSet, 'ladder-gone': S.sayLadderGone, 'rope-tied': S.sayRopeTied, 'hands-full': S.cant_full, 'too-high': S.cant_highWall, 'no-ground': S.cant_ground, 'no-room': S.cant_within, 'no-hold': S.cant_anchor,
  fell: S.fellAsleep, hunted: S.speedHunted, moving: S.speedMoving, 'power-warns': S.powerWarns, 'power-off': S.powerOff, 'power-cut': S.powerCut, 'power-back': S.powerBack, 'water-brown': S.waterBrown, 'water-off': S.waterOff,
  ill: S.youAreIll, winded: S.winded, batteries: S.newBatteries, 'torch-out': S.torchOut, 'not-tired': S.notTired, kept: S.dayKept, bleeds: S.bleeds, fever: S.haveFever, fester: S.haveFester, 'sewn-badly': S.sewnBadly,
  // The line in the middle of the screen says that they are held.
  held: '', freed: S.freed, 'behind-door': S.behindDoor, 'no-way': S.noWayTo, 'cannot-hold': S.cannotHold, empty: S.gunEmpty, 'no-rounds': S.noRounds,
};
export function newsText(news: News): string {
  if (news.say === 'woke') return `${S[`woke_${news.why}`]}${news.safe ? S.dayKept : news.weak ? S.dayNotKept : ''}`;
  if (news.say === 'words') return news.text;
  if (news.say === 'refused') return S[`no_${news.why}`];
  if (news.say === 'hurt') return `${news.by ? S[`by_${news.by}`] : ''}${fill(news.turned ? S.hurtTurned : S[`hurt_${news.kind}`], { place: S[`place_${news.place}`] })}`;
  if (news.say === 'broke' || news.say === 'dull') return fill(news.say === 'broke' ? S.weaponBroke : S.weaponDull, { name: nameOf({ id: news.id }) });
  if (news.say === 'pick-broke' || news.say === 'tool-broke') return fill(news.say === 'pick-broke' ? S.pickBroke : S.toolBroke, { name: nameOf({ id: news.id }) });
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
      lines: sleeps ? [`${closed === null ? S.outOfDoors : living.shutIn() === 'locked' ? S.isLocked : closed ? S.isClosed : S.isOpen}${living.isSeen() ? S.lampSeen : ''}`] : [],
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

const chanceWord = (chance: number): string => (chance >= 0.6 ? S.chance_good : chance >= 0.3 ? S.chance_fair : chance >= 0.1 ? S.chance_hard : S.chance_none);
/** What can be done about what is locked before them. Null when nothing is. */
export function lockMenu(smith: Locksmith, living: Living, isLocked: (l: Locked) => LockKind | null): Menu | null {
  const now = smith.before();
  const lock = now && isLocked(now);
  if (!now || !lock) return null;
  const title = 'box' in now ? fill(S.lockedBox, { name: pieceName(now.box.piece) }) : lock === 'shutter' ? S.lockedShutter : S.lockedDoor;
  const busy = living.doing();
  if (busy) return { title, lines: [S.atWork], choices: [{ label: S.handsOff, primary: true, does: () => living.stop() }] };
  const offers = smith.offers();
  const label = ({ how, with: id, seconds, chance = 0, glass }: Offer): string => {
    const [name, n] = [id ? nameOf({ id }) : '', Math.max(1, Math.round(seconds))];
    if (how === 'key') return fill(S.byKey, { name });
    if (how === 'pick') return id ? fill(S.byPick, { name, chance: chanceWord(chance) }) : S.byCoin;
    if (how === 'cut') return fill(S.byCut, { name });
    if (how === 'knock') return S.byKnock;
    if (glass && how !== 'pry') return id ? fill(S.byGlass, { name }) : S.byFist;
    return how === 'pry' ? fill(S.byPry, { name, n }) : how === 'blow' ? fill(S.byBlow, { name, n }) : fill(S.byBody, { n });
  };
  const ways = offers.filter((o) => o.how !== 'knock');
  return {
    title,
    lines: [S[`lock_${lock}`], ways.length === 0 ? S.noWayIn : ways[0]?.how === 'key' ? '' : S.loudHint].filter((l) => l !== ''),
    choices: offers.map((o, nth) => ({ key: o.how, label: label(o), primary: nth === 0 && (o.how === 'key' || o.how === 'cut' || (o.how === 'pick' && (o.chance ?? 0) >= 0.1)), does: () => smith.does(o.how) })),
  };
}

/** What can be done at a vehicle or in it. With `all` also while its engine is on. */
export function motorMenu(motoring: Motoring, rails: Rails, living: Living, all: boolean): Menu | null {
  const now = motoring.menu(all) ?? rails.menu();
  if (!now) return null;
  const doing = living.doing();
  if (doing && !motoring.pushes()) return { title: now.title, lines: [S.atWork], choices: [{ label: S.handsOff, primary: true, does: () => living.stop() }] };
  return { title: now.title, lines: now.lines.length > 0 ? [now.lines.join('')] : [], choices: now.ways };
}

/** The word on the button for what they stand before. */
export const nearWord = (what: Before | null): string | null => (what === null ? null : what.is === 'rig' ? S[`near_${what.rig.kind}`] : what.is === 'ladders' ? S.near_ladder : S[`near_${what.is}`]);
const PANE_TITLES = { pane: S.climbPane, balcony: S.climbBalcony, wall: S.climbWall, edge: S.climbEdge, ladders: S.climbLadders, low: S.near_low } as const;
/** What can be climbed from where they stand, and what can be done for it. Null when nothing is asked. */
export function climbMenu(climber: Climber, living: Living, doors: DoorStates, inAir: boolean): Menu | null {
  const what = climber.before();
  if (!what) return null;
  const title = what.is === 'rig' ? (what.rig.kind === 'rope' ? S.climbRope : S.climbLadder) : PANE_TITLES[what.is];
  const busy = living.doing();
  if (busy) return { title, lines: [S.atWork], choices: [{ label: S.handsOff, primary: true, does: () => living.stop() }] };
  const isIn = what.is === 'balcony' || (what.is === 'pane' && what.within);
  const metres = (m: number): string => (m < 10 ? m.toFixed(1) : `${Math.round(m)}`);
  const label = (o: Climbs): string => {
    if (o.how === 'pad') return fill(S.does_pad, { name: nameOf({ id: o.with as ThingId }) });
    if (o.how === 'through') {
      const does = what.is === 'balcony' ? S.near_low : isIn ? S.does_throughOut : S.does_throughIn;
      return o.no === 'cuts' ? fill(S.does_cuts, { does }) : does;
    }
    if (o.how === 'force') return isIn ? S.does_forceIn : S.does_force;
    if (o.how === 'rope') {
      const does = (o.ropes ?? 1) > 1 ? fill(S.does_ropeMany, { n: o.ropes ?? 1 }) : S.does_rope;
      return o.short ? fill(S.does_short, { does, m: metres(o.short) }) : does;
    }
    if (o.how === 'down' && o.what) return o.short ? fill(S.does_short, { does: S[`does_down_${o.what}`], m: metres(o.short) }) : S[`does_down_${o.what}`];
    if (o.how === 'up' && o.what) return S[`does_up_${o.what}`];
    if (o.how === 'take' && o.what) return S[`does_take_${o.what}`];
    if (o.how === 'drop') return fill(S.does_drop, { m: metres(o.short ?? 0) });
    if (o.how === 'push') return S.does_push_ladder;
    if (o.how === 'pick') return S.does_pick_ladder;
    return o.how === 'open' ? S.does_open : o.how === 'shut' ? S.does_shut : o.how === 'latch' ? S.does_latch : o.how === 'ladder' ? S.does_ladder : S.near_low;
  };
  const WHY = { 'too-high': S.cant_highWall, 'no-ground': S.cant_ground, 'no-room': S.cant_within, 'no-hold': S.cant_anchor, 'no-anchor': S.cant_anchor, arms: S.cant_arms, full: S.cant_full, cuts: '', 'shut-first': '' } as const;
  const offers = climber.offers();
  const line = (): string => {
    if (what.is === 'pane') {
      const { pane } = what;
      if (doors.isBroken(pane)) return climber.isPadded(pane.name) ? S.panePadded : S.paneBroken;
      return pane.barred ? S.paneBarred : doors.isOpen(pane) ? S.paneOpen : !pane.opens ? S.paneFixed : doors.isLocked(pane) ? S.paneLatched : S.paneShut;
    }
    if (what.is === 'wall') return 'roof' in what.against ? S.wallRoof : what.against.gap.balcony ? S.wallBalcony : S.wallPane;
    return '';
  };
  const hasRope = offers.some((o) => (o.how === 'up' || o.how === 'down' || o.how === 'rope') && (o.what === 'rope' || o.how === 'rope') && !o.no);
  const reasons = offers.flatMap((o) => (o.no ? [WHY[o.no]] : []));
  return {
    title,
    lines: [...new Set([line(), ...reasons, hasRope ? S.ropeHint : ''])].filter((l) => l !== ''),
    choices: offers.filter((o) => !o.no || o.no === 'cuts').map((o, nth) => ({ key: `${o.how} ${o.what ?? ''} ${inAir}`, label: label(o), primary: nth === 0, does: () => climber.does(o) })),
  };
}

/** Where the lock is that a key turns, in words: seen from where somebody stands. */
export function keyWords(k: string | undefined, place: PlaceFile, at: Pick<Spot, 'x' | 'z' | 'inside'>): string {
  const own = readKey(k);
  const building = own ? place.buildings.findIndex((b) => b.id === own.building) : -1;
  const b = place.buildings[building];
  if (!own || !b) return S.keyNobody;
  if (at.inside?.building === building) {
    if (own.of === 'home') return b.kind === 'house' ? S.keyHere : fill(S.keyFlat, { n: numberOf(own.floor, own.nth) });
    return own.of === 'unit' ? fill(S.keyUnit, { floor: own.floor + 1 }) : S.keyShared;
  }
  const ring = b.rings[0] ?? [];
  let [x, z] = [0, 0];
  for (let i = 0; i < ring.length; i += 2) [x, z] = [x + ((ring[i] as number) * 2) / ring.length, z + ((ring[i + 1] as number) * 2) / ring.length];
  const way = (Math.round((Math.atan2(x - at.x, at.z - z) / Math.PI) * 4) + 8) % 8;
  const there = fill(S.keyThere, { way: S.ways.split(' ')[way] as string, m: Math.max(5, Math.round(Math.hypot(x - at.x, z - at.z) / 5) * 5), kind: S[`kind_${b.kind}`] });
  return own.of === 'home' && b.kind !== 'house' ? `${there} ${numberOf(own.floor, own.nth)}` : there;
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
export function knowsOf(living: Living, moves: Moves, found: Found | null, close: () => void, refresh: () => void, where: (k: string | undefined) => string = () => '', loads?: () => void, cars?: Pick<Motoring, 'keyWords' | 'press'>): Knows {
  const carOf = (k: string | undefined, key: string): string => {
    const [there, name] = (cars?.keyWords(k) ?? '').split('|');
    return name ? fill(V.keyOfCar, { key, there: there as string, name }) : fill(V.keyNoCar, { key });
  };
  return {
    named: (s, ref) => (s.id === 'car-key' ? carOf(ref ? moves.keyAt(ref) : s.k, nameOf(s)) : isKey(s.id) ? fill(S.keyOf, { key: nameOf(s), where: where(ref ? moves.keyAt(ref) : s.k) }) : null),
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
        const gun = gunOf(s.id);
        if (gun) out.push(fill(S.roundsIn, { n: roundsIn(s), of: gun.holds }), fill(S.takesRounds, { name: nameOf({ id: gun.takes }) }), fill(S.shootsFar, { n: gun.far }));
        else out.push(S[`rank_${weapon.rank === 'proper' ? 'proper' : 'grabbed'}`]);
        if (weapon.both) out.push(S.needsBoth);
        if (weapon.lasts !== Infinity) out.push(weapon.dulls === undefined ? (left > 660 ? S.weapon_whole : left > 280 ? S.weapon_worn : S.weapon_cracked) : left > 600 ? S.blade_sharp : left > 150 ? S.blade_worn : S.blade_dull);
      } else if (ROUNDS_IN[s.id]) out.push(fill(S.roundsLeft, { n: roundsIn(s) * s.n }));
      else if (s.q !== undefined) out.push(fill(S.isLeft, { n: Math.max(1, Math.round(s.q / 10)) }));
      const turned = GUARDS[s.id];
      if (turned) {
        const parts = (from: number, to: number): string => (Object.entries(turned) as [PartOf, number][]).filter(([, v]) => v >= from && v < to).map(([part]) => S[`part_${part}`]).join('、');
        const [well, some] = [parts(0.6, 2), parts(0.2, 0.6)];
        if (well) out.push(fill(S.guardsWell, { parts: well }));
        if (some) out.push(fill(S.guardsSome, { parts: some }));
      }
      const cost = COSTS[s.id];
      if (cost && (cost.breath >= 1.05 || cost.pace < 0.975)) out.push(S.costsPace);
      if (cost && cost.hands > 1.1) out.push(S.costsHands);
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
        const has = ref.from === 'held' ? moves.rounds() : null;
        if (has && loads) out.push({ label: S.loadGun, primary: true, can: has.in < has.holds && has.more > 0 && living.doing() === null, does: loads });
        if (ref.from !== 'source' && gunOf(s.id) && roundsIn(s) > 0) out.push({ label: S.unloadGun, does: () => (moves.unload(ref), refresh()) });
        if (ref.from === 'held') out.push({ label: S.putAway, primary: !has, does: () => (moves.unhold(), refresh()) });
        else out.push({ label: S.holdIt, primary: !does, can: canHold(living.body, weaponOf(s.id)), does: () => (moves.hold(ref), refresh()) });
      }
      if (s.w && living.canPurify()) out.push({ label: S.purify, does: () => living.purify(ref) });
      if (ref.from === 'source') return out;
      if (s.id === 'car-key' && cars) out.push({ label: V.pressKey, primary: true, does: () => cars.press(s.k) });
      if (LAMPS[s.id]) out.push({ label: living.torch()?.on ? S.turnOff : S.turnOn, does: () => (living.turnTorch(), refresh()) });
      const gets: Partial<Record<ThingId, [string, () => void]>> = { 'camping-stove': [S.camp, () => living.camp()], 'sleeping-bag': [S.layOut, () => living.lieDown()] };
      const get = gets[s.id];
      if (get) out.push({ label: get[0], does: () => (close(), get[1]()) });
      return out;
    },
  };
}
