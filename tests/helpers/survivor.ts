import { pieceOf } from '../../src/content/furniture.ts';
import { COOKS, HARD, LAMPS, VESSELS, WETS } from '../../src/content/keeping.ts';
import { PICKS } from '../../src/content/locks.ts';
import { type ThingId, THINGS } from '../../src/content/things.ts';
import { BINDS, CLEANS, PILLS } from '../../src/content/treating.ts';
import { TRADE_FACTS, type Trade } from '../../src/content/trades.ts';
import { contains } from '../../src/core/poly.ts';
import { runAll } from '../../src/core/steps.ts';
import type { LiveFloor } from '../../src/game/insides.ts';
import type { Hands } from '../../src/sim/vehicle/drive.ts';
import type { Vehicle } from '../../src/sim/vehicle/fleet.ts';
import { FAR } from '../../src/game/walker.ts';
import type { Pile } from '../../src/sim/things/stuff.ts';
import { stagesOf } from '../../src/sim/body/body.ts';
import { bleeding } from '../../src/sim/body/wounds.ts';
import { type Door, outsideOf } from '../../src/sim/building/doors.ts';
import { homesOf } from '../../src/sim/building/home.ts';
import { behindDoor, footOf, headOf, type House } from '../../src/sim/building/house.ts';
import { hasHomes } from '../../src/sim/building/household.ts';
import type { FloorPlan, Room } from '../../src/sim/building/plan.ts';
import type { HungDoor } from '../../src/sim/building/shutting.ts';
import type { Spot } from '../../src/sim/city/levels.ts';
import { isFree } from '../../src/sim/city/walk.ts';
import { weaponOf } from '../../src/sim/fight/blow.ts';
import { isLoaded } from '../../src/sim/fight/shot.ts';
import { tradeOf, tradeOfKind } from '../../src/sim/place/trade.ts';
import { allOf, felt, type Hold, HOLDS, listIn } from '../../src/sim/things/carry.ts';
import { feeds, waterIn } from '../../src/sim/things/meal.ts';
import type { Ref } from '../../src/sim/things/moves.ts';
import type { Stack } from '../../src/sim/things/stack.ts';
import { weightOf } from '../../src/sim/things/stack.ts';
import { freshnessOf, keepsFor } from '../../src/sim/things/ageing.ts';
import { coldOf } from '../../src/content/cold.ts';
import { useOf } from '../../src/content/uses.ts';
import { tapAt } from '../../src/sim/world/utilities.ts';
import type { Body as Turned } from '../../src/sim/zombie/crowd.ts';
import { Chauffeur, wayFor } from './chauffeur.ts';
import type { Life } from './life.ts';

/**
 * Somebody who plays: they decide what a player would, from what a player sees, and the game of `life.ts` does the rest.
 * They have a home that they broke into, look through cupboards, eat, drink, cook and sleep, go out for what runs low,
 * fight or leave by the odds, and see to their wounds.
 */
export const WHO = ['careful', 'plain', 'careless'] as const;
export type Who = (typeof WHO)[number];

interface Ways {
  /** They run wherever they go, and go low where one of the turned is near who has not seen them. */
  runs: boolean;
  creeps: boolean;
  /** Metres that they keep from those who have not seen them, and from which on they do something about one who has while they are busy. */
  keeps: number;
  minds: number;
  /** On their way they only walk on, faster, until one is as near as this. */
  close: number;
  /** So many of them after them, and they turn away from where they were going. */
  pack: number;
  /** So many at once they stand up to: with something proper in their hand, and without. */
  fights: { armed: number; bare: number };
  /** They leave a fight with so little health, or breath. */
  leaves: { health: number; breath: number };
  /** Doors are shut and locked before sleep. */
  shuts: boolean;
  /** Wounds are seen to: at once and all of it, by the evening, or only what bleeds badly. */
  treats: 'at once' | 'later' | 'hardly';
  /** Days of food and of water that they want to have, and grams that they carry at most. */
  stock: { food: number; water: number };
  load: number;
  /** Hours between which they go out. */
  out: readonly [number, number];
  /** What they ride or drive, from so many metres on, and how much of its pace they use. */
  wheels: { car: number; bicycle: number; bold: number };
  /** They go out every day, whether they need anything or not. */
  roams: number;
}
export const WAYS: Readonly<Record<Who, Ways>> = {
  careful: { runs: false, creeps: true, keeps: 9, minds: 12, close: 4, pack: 2, fights: { armed: 1, bare: 0 }, leaves: { health: 0.75, breath: 0.35 }, shuts: true, treats: 'at once', stock: { food: 5, water: 5 }, load: 15000, out: [7.5, 17.5], wheels: { car: Infinity, bicycle: 110, bold: 0.75 }, roams: 0 },
  plain: { runs: false, creeps: false, keeps: 6, minds: 9, close: 3, pack: 3, fights: { armed: 1, bare: 1 }, leaves: { health: 0.55, breath: 0.2 }, shuts: true, treats: 'later', stock: { food: 3, water: 2 }, load: 20000, out: [7, 19.5], wheels: { car: 300, bicycle: 140, bold: 0.6 }, roams: 1 },
  careless: { runs: true, creeps: false, keeps: 0, minds: 8, close: 6, pack: 99, fights: { armed: 99, bare: 99 }, leaves: { health: 0.25, breath: 0 }, shuts: false, treats: 'hardly', stock: { food: 1.5, water: 1 }, load: 25000, out: [6, 24], wheels: { car: 60, bicycle: Infinity, bold: 1 }, roams: 6 },
};

/** What came of a life. */
export interface Lived {
  who: Who;
  seed: number;
  /** Days that they lived, with a fraction, and what they died of. */
  days: number;
  died: string | null;
  /** What was in their way at the end, in a line. */
  how: string;
  /** Days of food (2200 kcal) and of drink (2 l) that they found, by how far from where they began. */
  food: [number, number, number];
  water: [number, number, number];
  wounds: number;
  treated: number;
  bites: number;
  fevers: number;
  nights: number;
  broken: number;
  /** Times that they went out, those they fought and put down, and those that they ran from. */
  outings: number;
  /** Of these before the water failed, or null for whoever did not live to see it. */
  outWet: number | null;
  fought: number;
  downed: number;
  fled: number;
  /** Kilometres. */
  feet: number;
  wheels: number;
  /** Cars that they drove, and nights that they slept behind a shut door. */
  drove: number;
  closed: number;
  /** Food and drink that they still had at the end, in days. */
  left: { food: number; water: number };
  log: string[];
}

const DEAD = Symbol('dead');
const OVER = Symbol('over');
/** Seconds of a frame, and while time is hurried. */
const [FRAME, HURRIED] = [1 / 20, 0.1];
const KCAL = 2200;
const ML = 2000;
const RINGS = [100, 300, 800] as const;

const isGoodFood = (s: Stack): boolean => feeds(s.id) > 0 && (THINGS[s.id].tags.includes('eat') || HARD.has(s.id));
const mlOf = (s: Stack): number => (waterIn(s) ?? (THINGS[s.id].tags.includes('drink') || THINGS[s.id].tags.includes('eat') ? (WETS[s.id] ?? 0) : 0)) * s.n;
const kcalOf = (s: Stack): number => ((feeds(s.id) * (s.q ?? 1000)) / 1000) * s.n;

export function survive(life: Life, who: Who, days: number, tells?: (line: string) => void): Lived {
  const ways = WAYS[who];
  const { living, walk, things, insides, outbreak, smith, fighting, motoring, fleet, place, seed } = life;
  const crowd = outbreak.crowd;
  const out: Lived = { who, seed, days: 0, died: null, how: '', food: [0, 0, 0], water: [0, 0, 0], wounds: 0, treated: 0, bites: 0, fevers: 0, nights: 0, broken: 0, outings: 0, outWet: null, fought: 0, downed: 0, fled: 0, feet: 0, wheels: 0, drove: 0, closed: 0, left: { food: 0, water: 0 }, log: [] };
  const from = walk.at();
  const end = 480 + days * 1440;
  const hour = (): number => (life.minute() % 1440) / 60;
  const night = (): boolean => hour() < 6 || hour() > 19;
  const say = (line: string): void => {
    const m = life.minute();
    const text = `day ${1 + Math.floor(m / 1440)} ${String(Math.floor((m % 1440) / 60)).padStart(2, '0')}:${String(Math.floor(m % 60)).padStart(2, '0')} ${line}`;
    out.log.push(text);
    tells?.(text);
  };
  let doing = '';
  const at = (what: string): void => void (doing = what);

  // One frame, and what comes between.
  let handling = false;
  let broke = 0;
  let sinceLook = 0;
  const tick = (dt = FRAME, hands?: Hands): void => {
    life.frame(dt, hands);
    for (const n of life.news.splice(0)) {
      if (n.say === 'hurt') {
        out.wounds++;
        if (n.kind === 'bite') out.bites++;
        say(`${n.kind} on the ${n.place}${n.turned ? ' (turned by clothes)' : ''} while ${doing}`);
      } else if (n.say === 'fever' || n.say === 'fester') {
        if (n.say === 'fever') out.fevers++;
        say(n.say);
      } else if (n.say === 'broke') say(`${n.id} broke`);
    }
    if (life.died) throw DEAD;
    if (life.minute() >= end) throw OVER;
    sinceLook += dt;
    if (handling || (sinceLook < 0.25 && !crowd?.holding.length)) return;
    sinceLook = 0;
    // Whoever rides goes on, or gets out by themselves.
    if (motoring.aboard()) return;
    if (!threats().length && !crowd?.holding.length) return;
    handling = true;
    broke++;
    try {
      deal();
    } finally {
      handling = false;
    }
  };
  const wait = (seconds: number): void => {
    for (let t = 0; t < seconds; t += FRAME) tick();
  };
  /** Lets the hours go by until a minute, or something comes. */
  const pass = (until: number): void => {
    let still = 0;
    while (life.minute() < until) {
      if (living.rate() === 1) {
        if (outbreak.isHunted() || walk.busy() || walk.speed() > 0.05) {
          tick();
          continue;
        }
        living.hurry(60);
        // Whoever cannot hurry waits.
        if (living.rate() === 1 && ++still > 40) return wait(1);
      }
      tick(HURRIED);
    }
    living.hurry(1);
  };

  // Those who are after them.
  const near = (b: Turned): number => Math.hypot(b.at.x - walk.at().x, b.at.z - walk.at().z);
  /** They are on their way, and one who follows slowly is only that. */
  let going = false;
  let homeward = false;
  const threats = (within = going ? ways.close : ways.minds): Turned[] => (crowd && outbreak.begun() ? crowd.bodies.filter((b) => (b.state === 'hunting' || b.act?.is === 'winds') && near(b) < within && crowd.isAtHand(b, within)).sort((a, b) => near(a) - near(b)) : []);
  /** Whether something in their hand is worth fighting with. */
  const armed = (): boolean => {
    const held = life.gripped();
    return held !== null && (weaponOf(held.id).rank === 'proper' || (weaponOf(held.id).rank === 'grabbed' && who !== 'careful') || isLoaded(held));
  };
  const stands = (list: readonly Turned[], isAt = false): boolean => {
    const { body } = living;
    const close = list.filter((b) => near(b) < 7).length;
    // One alone, with something proper in their hand, is better met than run from with it at their back.
    // Nor does anybody turn their back in the middle of it because another is on the way.
    const at_ = list.filter((b) => near(b) < (isAt ? 3.2 : 7)).length;
    if (at_ === 1 && (isAt || list.length === 1) && armed() && body.health > 0.3 && body.stamina > 0.12) return true;
    return close <= (armed() ? ways.fights.armed : ways.fights.bare) && body.health > ways.leaves.health && (body.stamina > ways.leaves.breath + 0.1 || ways.leaves.breath === 0) && (ways.fights.bare > 9 || !body.winded);
  };
  const deal = (): void => {
    life.crouch(false);
    const wasGoing = going;
    going = false;
    if (living.sleeping()) living.stop();
    things.stop();
    const begun = life.played;
    let [fights, runs, cornered, fought, fled] = [false, false, 0, false, false];
    const downs = crowd?.dead.lying.length ?? 0;
    let [last, idle] = [-1, 0];
    while (life.played - begun < 240) {
      idle = life.played === last ? idle + 1 : 0;
      last = life.played;
      if (idle > 20) tick();
      if (crowd?.holding.length) {
        tick();
        // Free again, they have a moment to get away in.
        [cornered, fights] = [0, false];
        continue;
      }
      // Once it has come to that they go on until there is room.
      const list = threats(runs ? Math.max(ways.minds, 11) : fights ? Math.max(6, ways.close) : undefined);
      if (list.length === 0) break;
      if (stands(list, fights) || cornered >= 2) {
        if (!fights && !fought) say(`fights ${list.length} with ${life.gripped()?.id ?? 'bare hands'}, health ${living.body.health.toFixed(2)}`);
        if (!fought) out.fought++;
        fought = true;
        fights = true;
        const target = fighting.target();
        if (!target || !crowd?.bodies.includes(target) || near(target) > near(list[0] as Turned) + 1.5) fighting.send(list[0] ?? null, false);
        for (let i = 0; i < 6 && !crowd?.holding.length; i++) tick();
        // Room again: whoever had their back to a wall may try once more.
        if (cornered >= 2 && near(list[0] as Turned) > 3) [cornered, fights] = [0, false];
        // With bare hands it is only to have room to get away.
        else if (cornered >= 2 && !armed() && list.every((b) => near(b) > 1.6 || b.act?.is.match(/staggers|falls|lies|rises/))) [cornered, fights] = [0, false];
      } else {
        if (!runs && !fled) say(`runs from ${list.length}, ${near(list[0] as Turned).toFixed(1)} m off, ${walk.at().inside ? 'inside' : 'outside'}, health ${living.body.health.toFixed(2)}, breath ${living.body.stamina.toFixed(2)}`);
        if (!fled) out.fled++;
        fled = true;
        runs = true;
        // Only where running has not made room before.
        if (cornered > 0 && near(list[0] as Turned) < 1.35 && living.body.stamina > 0.12 && !(list[0] as Turned).act?.is.match(/staggers|falls|lies|rises/)) {
          // Too near to turn one's back on: a blow or a shove first, which makes room.
          fighting.send(list[0] as Turned, false);
          for (let i = 0; i < 40 && !crowd?.holding.length && !(list[0] as Turned).act?.is.match(/staggers|falls|lies/); i++) tick();
          if (crowd?.holding.length) continue;
        }
        fighting.send(null);
        const [stood, since] = [walk.at(), life.played];
        flee(threats(12));
        const now = Math.min(99, ...threats(12).map(near));
        // Where there is nowhere to go they turn round at once.
        const moved = Math.hypot(walk.at().x - stood.x, walk.at().z - stood.z);
        cornered = now < 2.2 ? cornered + (moved < 1.5 || life.played - since < 0.5 ? 2 : 1) : 0;
      }
    }
    fighting.send(null);
    out.downed += Math.max(0, (crowd?.dead.lying.length ?? 0) - downs);
    if (walk.busy()) walk.put(walk.at());
    going = wasGoing;
    if (ways.treats === 'at once' || bleeding(living.body, life.minute()) > 0.02) wantsTreating = true;
  };
  let wantsTreating = false;

  /** Metres to the nearest of them that somebody comes to who goes along these points, when all of them come nearer meanwhile. */
  const risk = (points: readonly { x: number; z: number; inside?: Spot['inside'] }[], others: readonly Turned[], pace: number): number => {
    let [least, gone, last] = [99, 0, points[0] ?? walk.at()];
    for (const p of points.slice(1)) {
      if (p.inside) break;
      const far = Math.hypot(p.x - last.x, p.z - last.z);
      for (let t = Math.min(2, far); t <= far + 1e-6; t += 2) {
        const [x, z] = [last.x + ((p.x - last.x) * t) / (far || 1), last.z + ((p.z - last.z) * t) / (far || 1)];
        const seconds = (gone + t) / pace;
        for (const b of others) least = Math.min(least, Math.hypot(b.at.x - x, b.at.z - z) - (b.state === 'hunting' ? Math.min(seconds, 9) : 0));
      }
      [gone, last] = [gone + far, p];
      if (gone > 70) break;
    }
    return least;
  };
  /** In the street: a long way off, where nobody stands, by a way that leads past none of them. False when there is none. */
  const leads = (): boolean => {
    const here = walk.at();
    const others = crowd?.bodies.filter((b) => !b.at.inside && b.at.level === here.level && near(b) < 110) ?? [];
    const pace = living.body.stamina > 0.25 ? 3.2 : 1.3;
    const spots: { spot: Spot; worth: number }[] = [];
    for (const far of [30, 55, 85]) for (let i = 0; i < 20; i++) {
      const [x, z] = [here.x + Math.cos((i * Math.PI) / 10) * far, here.z + Math.sin((i * Math.PI) / 10) * far];
      if (Math.hypot(x, z) > place.radius - 5 || !isFree(insides.outside, x, z, 0.3, here.level)) continue;
      const ends = Math.min(40, ...others.map((b) => Math.hypot(b.at.x - x, b.at.z - z)));
      spots.push({ spot: { x, z, level: here.level }, worth: Math.min(6, risk([here, { x, z }], others, pace)) * 6 + ends });
    }
    spots.sort((a, b) => b.worth - a.worth);
    let best: { spot: Spot; worth: number } | null = null;
    for (const { spot } of spots.slice(0, 7)) {
      walk.send(spot, { run: true });
      walk.find();
      const path = walk.path();
      if (!path?.reached || path.length > 150 || path.points.some((p) => p.inside)) continue;
      const worth = Math.min(6, risk(path.points, others, pace)) * 6 + Math.min(40, ...others.map((b) => Math.hypot(b.at.x - spot.x, b.at.z - spot.z)));
      if (!best || worth > best.worth) best = { spot, worth };
    }
    if (!best) return false;
    const until = life.played + 25;
    const nearest = (): number => Math.min(99, ...others.filter((b) => b.state === 'hunting').map(near));
    // At a walk they get away from one that follows, and a run is for one at their heels, or for many, or on a bad leg.
    const slow = living.effect().pace < 0.85;
    const [starts, ends] = others.filter((b) => b.state === 'hunting' && near(b) < 14).length > 2 || slow ? [9, 14] : [3, 5];
    // With breath to spare they run until they are out of sight, and keep half of it.
    const wantsRun = (now: number, was: boolean): boolean => living.body.stamina > (now < 6 ? 0.12 : was ? 0.5 : 0.65) && now < (living.body.stamina > 0.5 ? 34 : was ? ends : starts);
    let runs = wantsRun(nearest(), true);
    const least = nearest();
    sets(best.spot, runs, undefined);
    while (life.played < until && !crowd?.holding.length) {
      if (!walk.busy()) {
        if (Math.hypot(best.spot.x - walk.at().x, best.spot.z - walk.at().z) < 2 || sets(best.spot, runs, undefined) === 'none') break;
      }
      for (let i = 0; i < 8 && walk.busy(); i++) tick();
      const now = nearest();
      // Out of sight, or one stands before them.
      if (now > 34 || now < Math.min(1.7, least * 0.7)) break;
      const run = wantsRun(now, runs);
      if (run !== runs && walk.busy()) {
        runs = run;
        sets(best.spot, run, undefined);
      }
    }
    return true;
  };

  interface Behind { door: HungDoor; until: number }
  let behind: Behind | null = null;
  const crosses = (a: Spot, b: Spot, d: HungDoor): boolean => {
    const [dx, dz] = [b.x - a.x, b.z - a.z];
    const t = Math.max(0, Math.min(1, ((d.x - a.x) * dx + (d.z - a.z) * dz) / (dx * dx + dz * dz || 1)));
    return Math.hypot(a.x + dx * t - d.x, a.z + dz * t - d.z) < 0.6;
  };
  /** Away from them: behind a door that shuts, or as far as it takes until none is near. */
  const flee = (list: readonly Turned[]): void => {
    const here = walk.at();
    if (!here.inside && leads()) return;
    const goals: { spot: Spot; worth: number }[] = [];
    const clear = (x: number, z: number): number => Math.min(99, ...list.map((b) => Math.hypot(b.at.x - x, b.at.z - z)));
    if (here.inside) {
      const live = life.floorHere();
      const house = insides.house(here.inside.building);
      if (live && house) {
        for (const d of live.doors.filter((o) => o.outer !== null)) goals.push({ spot: { x: d.x + d.nx * 3, z: d.z + d.nz * 3, level: 0 }, worth: clear(d.x, d.z) * 1.4 - Math.hypot(d.x - here.x, d.z - here.z) + 8 });
        for (const c of house.frame.cores) for (const up of [true, false]) {
          const floor = live.floor + (up ? 1 : -1);
          if (!house.storey(floor) || floor < 0 || !(up ? c.from <= live.floor && c.to > live.floor : c.from < live.floor && c.to >= live.floor)) continue;
          const [x, z] = up ? headOf(c) : footOf(c);
          goals.push({ spot: { x, z, level: 0, inside: { building: live.building, floor, stair: null } }, worth: clear(x, z) * 1.4 - Math.hypot(x - here.x, z - here.z) + (up ? 0 : 5) });
        }
        const map = house.mapOf(here.inside);
        for (const r of live.mesh.plan.rooms) {
          const spot = map && middleOf(r, map);
          if (spot) goals.push({ spot: { ...spot, level: 0, inside: { building: live.building, floor: live.floor, stair: null } }, worth: clear(spot.x, spot.z) * 1.2 - Math.hypot(spot.x - here.x, spot.z - here.z) - 6 });
        }
        // Or only out of their hands, to wherever there is room.
        if (map && !here.inside.stair && Math.min(...list.map(near)) < 3) for (const far of [5, 9]) for (let i = 0; i < 12; i++) {
          const [x, z] = [here.x + Math.cos((i * Math.PI) / 6) * far, here.z + Math.sin((i * Math.PI) / 6) * far];
          if (isFree(map, x, z, 0.3)) goals.push({ spot: { x, z, level: 0, inside: { building: live.building, floor: live.floor, stair: null } }, worth: clear(x, z) * 1.3 - far * 0.6 });
        }
      }
    } else {
      for (let i = 0; i < 16; i++) for (const far of [18, 32, 55]) {
        const [x, z] = [here.x + Math.cos((i * Math.PI) / 8) * far, here.z + Math.sin((i * Math.PI) / 8) * far];
        if (Math.hypot(x, z) > place.radius - 5 || !isFree(insides.outside, x, z, 0.3, here.level)) continue;
        const others = crowd?.bodies.filter((b) => !b.at.inside && Math.hypot(b.at.x - x, b.at.z - z) < 14).length ?? 0;
        goals.push({ spot: { x, z, level: here.level }, worth: clear(x, z) - others * 6 + far * 0.1 });
      }
      if (base && !base.lost && Math.hypot(base.spot.x - here.x, base.spot.z - here.z) < 90) goals.push({ spot: base.spot, worth: clear(base.spot.x, base.spot.z) * 0.8 + 12 });
    }
    goals.sort((a, b) => b.worth - a.worth);
    let sent = false;
    for (const { spot } of goals.slice(0, 9)) {
      const least = Math.min(...list.map(near));
      walk.send(spot, { run: least < 5 || ways.runs });
      walk.find();
      const path = walk.path();
      if (!path?.reached || path.points.length < 2) continue;
      // Not back through the door that they just shut.
      if (behind && life.played < behind.until && path.points.slice(1).some((p, i) => crosses(path.points[i] as Spot, p, (behind as Behind).door))) continue;
      // Not right through one of them.
      const first = path.points[1] as Spot;
      const long = Math.hypot(first.x - here.x, first.z - here.z) || 1;
      const step = Math.min(3, long);
      const [px, pz] = [here.x + ((first.x - here.x) / long) * step, here.z + ((first.z - here.z) / long) * step];
      if (goals.length > 1 && clear(px, pz) < Math.min(1.3, clear(here.x, here.z) * 0.8)) continue;
      sent = true;
      break;
    }
    if (!sent) walk.put(walk.at());
    if (!sent) {
      // Into a corner: they fight.
      fighting.send(list[0] ?? null, false);
      return wait(0.6);
    }
    let until = life.played + 5;
    const least = Math.min(...list.map(near));
    /** The door that they came to last, and on which side of it they were: once through, they push it shut behind them. */
    let last: { door: HungDoor; side: number } | null = null;
    const shutsBehind = (): boolean => {
      const here = walk.at();
      const door = who === 'careless' ? undefined : outbreak.doorways.beside(here)?.door;
      // Panes that slide open again by themselves.
      if (!door || door.kind === 'slide') return false;
      const off = (here.x - door.x) * door.nx + (here.z - door.z) * door.nz;
      if (last?.door !== door) last = { door, side: Math.sign(off) };
      if (Math.sign(off) === last.side || Math.abs(off) < 0.4 || !outbreak.doors.isOpen(door) || threats(9).some((b) => ((b.at.x - door.x) * door.nx + (b.at.z - door.z) * door.nz) * off > 0)) return false;
      if (!life.turnDoor() || outbreak.doors.isOpen(door)) return false;
      say('shuts the door behind them');
      life.lockDoor();
      behind = { door, until: life.played + 60 };
      return true;
    };
    while (walk.busy() && life.played < until && !crowd?.holding.length && !smith.before()) {
      tick();
      if (shutsBehind()) until = 0;
      // One before them, too.
      if (Math.min(99, ...threats(9).map(near)) < Math.min(1.8, least * 0.7)) break;
    }
    if (smith.before()) {
      smith.leave();
      wait(0.2);
    }
  };

  /** Loses those who are after them, before they stand still anywhere. False when they do not. */
  const shake = (): boolean => {
    if (who === 'careless' || !crowd || !outbreak.begun()) return true;
    const until = life.played + 90;
    const follows = (): Turned[] => crowd.bodies.filter((b) => (b.state === 'hunting' || b.state === 'drawn') && b.at.inside?.building === walk.at().inside?.building && near(b) < 26).sort((a, b) => near(a) - near(b));
    const was = handling;
    handling = true;
    try {
      let last = -1;
      for (let list = follows(); list.length > 0 && life.played < until; list = follows()) {
        // One over them or below them can be neither fought nor run from: a moment is waited, or time would never go on.
        if (life.played === last) wait(1);
        last = life.played;
        // One by itself is dealt with by whoever can.
        if (crowd.holding.length || (list.length === 1 && stands(list) && near(list[0] as Turned) < 6) || near(list[0] as Turned) < 1.5) {
          deal();
          continue;
        }
        flee(list);
      }
    } finally {
      handling = was;
    }
    return follows().length === 0;
  };

  // Going somewhere.
  type Gone = 'there' | 'locked' | 'no-way' | 'given-up';
  const middleOf = (r: Room, map: Parameters<typeof isFree>[0]): { x: number; z: number } | null => {
    const n = r.ring.length / 2;
    let [x, z] = [0, 0];
    for (let i = 0; i < r.ring.length; i += 2) [x, z] = [x + (r.ring[i] as number) / n, z + (r.ring[i + 1] as number) / n];
    for (let off = 0; off < 6; off += 0.4) for (let k = 0; k < 12; k++) {
      const [px, pz] = [x + Math.cos((k * Math.PI) / 6) * off, z + Math.sin((k * Math.PI) / 6) * off];
      if (contains([r.ring, ...r.holes], px, pz) && isFree(map, px, pz, 0.3)) return { x: px, z: pz };
    }
    return null;
  };
  /** Around those in the street who have not seen them: the next stretch of a way that keeps clear of them, or null when nobody is near it. */
  const around = (): Spot | null => {
    const here = walk.at();
    const path = walk.path();
    if (ways.keeps === 0 || here.inside || !path || !crowd) return null;
    // Where the way is in some 20 m.
    let [left, goal]: [number, Spot] = [20, here];
    let last: Spot = here;
    for (const p of path.points.slice(1)) {
      if (p.inside || p.level !== here.level) break;
      const far = Math.hypot(p.x - last.x, p.z - last.z);
      if (far >= left) {
        goal = { ...p, x: last.x + ((p.x - last.x) * left) / far, z: last.z + ((p.z - last.z) * left) / far };
        break;
      }
      [left, last, goal] = [left - far, p, p];
    }
    const others = crowd.bodies.filter((b) => !b.at.inside && b.at.level === here.level && near(b) < 32);
    const crosses = others.some((b) => toLine(b.at, here, goal) < ways.keeps);
    if (!crosses || Math.hypot(goal.x - here.x, goal.z - here.z) < 3) return null;
    const N = 41;
    const half = (N - 1) / 2;
    const cost = new Float64Array(N * N).fill(Infinity);
    const came = new Int32Array(N * N).fill(-1);
    const done = new Uint8Array(N * N);
    const xz = (i: number): [number, number] => [here.x + ((i % N) - half) * 1.2, here.z + (Math.floor(i / N) - half) * 1.2];
    const weigh = (i: number): number => {
      const [x, z] = xz(i);
      if (!isFree(insides.outside, x, z, 0.3, here.level)) return Infinity;
      let sum = 1;
      for (const b of others) {
        const far = Math.hypot(b.at.x - x, b.at.z - z);
        if (far < ways.keeps) sum += ((ways.keeps - far) / ways.keeps) ** 2 * 40;
      }
      return sum;
    };
    const start = half * N + half;
    cost[start] = 0;
    const heap: number[] = [start];
    const aim = (i: number): number => {
      const [x, z] = xz(i);
      return Math.hypot(x - goal.x, z - goal.z);
    };
    let best = start;
    while (heap.length > 0) {
      let k = 0;
      for (let j = 1; j < heap.length; j++) if ((cost[heap[j] as number] as number) < (cost[heap[k] as number] as number)) k = j;
      const i = heap.splice(k, 1)[0] as number;
      if (done[i]) continue;
      done[i] = 1;
      if (aim(i) < aim(best)) best = i;
      if (aim(i) < 1.2) break;
      const [cx, cz] = [i % N, Math.floor(i / N)];
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]] as const) {
        const [x, z] = [cx + dx, cz + dz];
        if (x < 0 || z < 0 || x >= N || z >= N) continue;
        const j = z * N + x;
        if (done[j]) continue;
        const next = (cost[i] as number) + weigh(j) * Math.hypot(dx, dz);
        if (next < (cost[j] as number)) {
          cost[j] = next;
          came[j] = i;
          heap.push(j);
        }
      }
    }
    const line: number[] = [];
    for (let i = best; i !== -1 && i !== start; i = came[i] as number) line.unshift(i);
    const to = line[Math.min(line.length - 1, 4)];
    if (to === undefined) return null;
    const [x, z] = xz(to);
    return { x, z, level: here.level };
  };
  const toLine = (p: { x: number; z: number }, a: { x: number; z: number }, b: { x: number; z: number }): number => {
    const [dx, dz] = [b.x - a.x, b.z - a.z];
    const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.z - a.z) * dz) / (dx * dx + dz * dz || 1)));
    return Math.hypot(p.x - a.x - dx * t, p.z - a.z - dz * t);
  };
  /** Times today that somebody stood in their way indoors. After some of them they go past. */
  let backs = 0;
  const go = (spot: Spot, opts: { door?: Door; tries?: number } = {}): Gone => {
    const was = going;
    going = true;
    try {
      return goes(spot, opts);
    } finally {
      going = was;
    }
  };
  /** Sets out: all of the way when it is short, or as far as somebody goes at a walk, because whoever is sent further runs. */
  const sets = (spot: Spot, run: boolean, door: Door | undefined): 'whole' | 'leg' | 'none' => {
    const opts = { run, ...(door ? { door, enter: true } : {}) };
    walk.send(spot, opts);
    walk.find();
    const path = walk.path();
    if (!path) return 'whole';
    if (!path.reached) return 'none';
    if (path.length < FAR || run) return 'whole';
    let [left, last]: [number, Spot] = [FAR - 6, walk.at()];
    for (const p of path.points.slice(1)) {
      const far = Math.hypot(p.x - last.x, p.z - last.z);
      if (far >= left && !p.inside === !last.inside && !p.inside?.stair) {
        last = { ...p, x: last.x + ((p.x - last.x) * left) / far, z: last.z + ((p.z - last.z) * left) / far };
        break;
      }
      [left, last] = [left - far, p];
      if (left <= 0 && !p.inside?.stair) break;
    }
    walk.send(last, {});
    walk.find();
    return 'leg';
  };
  const goes = (spot: Spot, { door, tries = 7 }: { door?: Door; tries?: number }): Gone => {
    living.stop();
    let evaded = 0;
    for (let n = 0; n < tries; n++) {
      // Nobody sets out with no breath when there is time to get it back.
      if (who !== 'careless') for (let i = 0; i < 800 && living.body.stamina < 0.6 && !outbreak.isHunted() && threats(15).length === 0; i++) tick();
      const seen = broke;
      const began = life.played;
      let turnedAway = false;
      let [looked, sidesteps, wasRun] = [0, 0, ways.runs && living.body.stamina > 0.3];
      let how = sets(spot, wasRun, door);
      if (how === 'none') {
        walk.put(walk.at());
        return 'no-way';
      }
      while (broke === seen && life.played - began < 900) {
        if (!walk.busy()) {
          if (how === 'whole' || smith.before()) break;
          how = sets(spot, wasRun, door);
          if (how === 'none') return 'no-way';
        }
        tick();
        if (smith.before()) break;
        looked += FRAME;
        if (looked < 1) continue;
        looked = 0;
        const pack = !walk.at().inside && crowd && outbreak.begun() ? crowd.bodies.filter((b) => b.state === 'hunting' && !b.at.inside && near(b) < 22).length : 0;
        if (pack >= ways.pack) {
          turnedAway = true;
          break;
        }
        // Indoors one sees who stands in the next room before one goes in.
        const inside = walk.at().inside;
        if (inside && who !== 'careless' && crowd) {
          const ahead = crowd.bodies.filter((b) => b.at.inside?.building === inside.building && b.at.inside.floor === inside.floor && near(b) < 4.5 && (b.at.x - walk.at().x) * walk.heading().x + (b.at.z - walk.at().z) * walk.heading().z > 0.5 * near(b));
          if (backs < 3 && ahead.length > (armed() ? ways.fights.armed : ways.fights.bare)) {
            say(`goes back: ${ahead.length} stand there`);
            backs++;
            walk.put(walk.at());
            return 'given-up';
          }
        }
        // Nobody walks up to one who comes for them, unless it is to fight.
        const [first] = ways.runs || walk.at().inside ? [] : threats(15).filter((b) => (b.at.x - walk.at().x) * walk.heading().x + (b.at.z - walk.at().z) * walk.heading().z > 0.5 * near(b));
        if (first && !stands([first])) {
          turnedAway = true;
          break;
        }
        const after = ways.runs ? [] : threats(7);
        // As far as somebody who walks is seen, and nearer in the dark: whoever they are walking toward.
        const eyes = night() ? 14 : 27;
        const unseen = crowd?.bodies.some((b) => !b.at.inside && near(b) < eyes && near(b) > 3 && (near(b) < 12 || (b.at.x - walk.at().x) * walk.heading().x + (b.at.z - walk.at().z) * walk.heading().z > 0) && crowd.isAtHand(b, eyes)) ?? false;
        if (ways.creeps) life.crouch(!walk.at().inside && unseen && !outbreak.isHunted());
        // Who has one close behind them goes faster.
        const run = ways.runs ? living.body.stamina > 0.3 : after.length > 0 && living.body.stamina > 0.3;
        const aside = sidesteps < 80 ? around() : null;
        if (aside) {
          sidesteps++;
          walk.send(aside, { run });
          walk.find();
          how = 'leg';
        } else if (run !== wasRun) how = sets(spot, run, door);
        wasRun = run;
      }
      life.crouch(false);
      if (smith.before()) return 'locked';
      if (turnedAway) {
        if (++evaded === 1) say('turns away from those who come');
        shake();
        if (evaded >= (homeward ? 4 : 3)) return 'given-up';
        continue;
      }
      if (broke === seen) return life.played - began >= 900 ? 'given-up' : 'there';
      see();
    }
    return 'given-up';
  };
  /** Sees to wounds that will not wait, once nobody is near. */
  const see = (): void => {
    if (!wantsTreating || threats().length > 0 || (outbreak.isHunted() && bleeding(living.body, life.minute()) < 0.05) || walk.at().inside?.stair) return;
    wantsTreating = false;
    treat();
  };

  // Wheels.
  /** The one that they came with, and those that did not go. */
  let own: Vehicle | null = null;
  const useless = new Set<Vehicle>();
  const presses = (key: string): boolean => {
    const way = motoring.menu(true)?.ways.find((w) => w.key === key && w.can !== false);
    if (!way) return false;
    const seen = broke;
    way.does();
    const until = life.played + 70;
    while (living.doing() && broke === seen && life.played < until) tick();
    return broke === seen;
  };
  /** Gets on or in, and has it running. */
  const mounts = (v: Vehicle): boolean => {
    const seen = broke;
    going = true;
    motoring.go(v, ways.runs);
    walk.find();
    while (walk.busy() && broke === seen) tick();
    tick();
    going = false;
    if (broke !== seen) return false;
    for (let n = 0; n < 6 && !motoring.aboard(); n++) {
      if (!motoring.before()) return false;
      const did = presses('key') || presses('unlock') || (who !== 'careless' && presses('pick')) || (n > 0 && presses('cut')) || presses('on') || (who !== 'careful' && presses('smash'));
      if (!did || broke !== seen) return false;
      tick();
    }
    if (motoring.aboard() !== v) return false;
    if (v.facts.is === 'bicycle') return true;
    for (let n = 0; n < 6 && !motoring.runs(); n++) {
      if (!(presses('engine') || presses('wire'))) break;
      if (!motoring.aboard()) return false;
    }
    if (motoring.runs()) return true;
    motoring.getOut();
    return false;
  };
  /** Rides there. True when they stand near it, on their feet. */
  const rides = (to: { x: number; z: number }): boolean => {
    const v = motoring.aboard();
    if (!v) return false;
    const way = wayFor(insides.outside, walk.at(), to, v.facts);
    if (!way || way.length < 8) {
      motoring.getOut();
      tick();
      return false;
    }
    if (v.facts.is === 'car') out.drove++;
    let at_ = new Chauffeur(way, v.facts, ways.wheels.bold);
    const until = life.played + 50 + way.length / 2;
    for (let tries = 0; tries < 4 && motoring.aboard() && at_.left() > 2.5; tries++) {
      while (motoring.aboard() && life.played < until && at_.stuck < 4 && at_.left() > 2.5 && (motoring.runs() || v.facts.is === 'bicycle')) tick(FRAME, at_.hands(motoring.motion() as NonNullable<ReturnType<typeof motoring.motion>>, FRAME));
      // It does not get through there: another way from where it stands now.
      const other = at_.stuck >= 4 && motoring.aboard() ? wayFor(insides.outside, walk.at(), to, v.facts) : null;
      if (!other) break;
      at_ = new Chauffeur(other, v.facts, ways.wheels.bold);
    }
    for (let t = 0; t < 6 && motoring.aboard(); t += FRAME) {
      tick(FRAME, { wheel: 0, pedal: (motoring.motion()?.speed ?? 0) > 0.3 ? -0.8 : 0 });
      if (Math.abs(motoring.motion()?.speed ?? 0) < 0.4 && motoring.getOut()) break;
    }
    if (motoring.aboard()) motoring.getOut();
    tick();
    const near_ = Math.hypot(walk.at().x - to.x, walk.at().z - to.z) < 25;
    if (at_.left() > 30) useless.add(v);
    own = v;
    return near_;
  };
  /** On wheels for a long way, when there is something to ride near by. They go on foot from wherever that ends. */
  const wheeled = (to: { x: number; z: number }): void => {
    const here = walk.at();
    const far = Math.hypot(to.x - here.x, to.z - here.z);
    if (here.inside || here.level !== 0 || outbreak.isHunted()) return;
    const kinds = (v: Vehicle): boolean => (v.facts.is === 'bicycle' ? far > ways.wheels.bicycle : v.facts.is === 'car' && far > ways.wheels.car);
    const list = fleet.around(here.x, here.z, who === 'careless' ? 60 : 45).filter((v) => kinds(v) && !useless.has(v) && !v.at.inside && v.at.level === 0
      // One sees from outside whether a bicycle has a chain, or a flat tyre.
      && !(v.facts.is === 'bicycle' && (fleet.stateOf(v).locked || fleet.stateOf(v).flat > 0)))
      .sort((a, b) => Number(b === own) - Number(a === own) || Math.hypot(a.at.x - here.x, a.at.z - here.z) - Math.hypot(b.at.x - here.x, b.at.z - here.z));
    for (const v of list.slice(0, 2)) {
      if (!mounts(v)) {
        useless.add(v);
        if (motoring.aboard()) motoring.getOut();
        if (broke > 0 && outbreak.isHunted()) return;
        continue;
      }
      say(`rides a ${v.kind}, ${Math.round(far)} m to go`);
      rides(to);
      return;
    }
  };

  // Locks.
  /** Opens what stands locked before them, by the quietest way that they have. */
  const open = (): boolean => {
    const began = life.played;
    let noisy = false;
    while (life.played - began < 150) {
      const what = smith.before();
      if (!what) return true;
      if (living.body.winded || living.body.stamina < 0.25) {
        const [seen, until] = [broke, life.played + 20];
        while (living.body.stamina < 0.8 && life.played < until && broke === seen) tick();
        if (broke !== seen) return false;
      }
      const offers = smith.offers().filter((o) => o.how !== 'knock' && !(o.how === 'pick' && (o.chance ?? 0) < 0.1));
      const best = offers.sort((a, b) => a.seconds + (a.how === 'key' || a.how === 'pick' || a.how === 'cut' ? 0 : 25) - (b.seconds + (b.how === 'key' || b.how === 'pick' || b.how === 'cut' ? 0 : 25)))[0];
      if (!best || best.seconds > 120) return false;
      if (!noisy && best.how !== 'key') say(`${best.how}s a lock${best.with ? ` with ${best.with}` : ''}, about ${best.seconds.toFixed(0)} s`);
      noisy = true;
      const seen = broke;
      smith.does(best.how);
      while (living.doing() && broke === seen) tick();
      if (broke !== seen) return false;
      tick();
    }
    return smith.before() === null;
  };
  /** Goes there, through whatever is locked on the way. */
  const through = (spot: Spot, opts: { door?: Door } = {}, opens = true): boolean => {
    for (let n = 0; n < 5; n++) {
      const came = go(spot, opts);
      if (came === 'there') return true;
      if (came !== 'locked' || !opens || !open()) {
        smith.leave();
        return false;
      }
    }
    return false;
  };

  // Things.
  const refs = (): { ref: Ref; stack: Stack }[] => HOLDS.flatMap((hold: Hold) => listIn(things.moves.carry, hold).map((stack, i) => ({ ref: { from: hold, at: i } as Ref, stack })));
  /** What lies in their home, wherever they are. */
  const stashed = (): readonly Pile[] => (base ? things.stuff.lying(base.place).filter((p) => Math.hypot(p.x - (base as Base).spot.x, p.z - (base as Base).spot.z) < 1.5) : []);
  const has = (test: (id: ThingId) => boolean): boolean => allOf(things.moves.carry).some((s) => test(s.id)) || stashed().some((s) => test(s.id));
  const cooks = (): boolean => living.power();
  const isRotten = (s: Stack, cold: 'cold' | null = null): boolean => freshnessOf(s, cold, living.ages()) === 'spoiled';
  const stock = (list: readonly Stack[] = [...allOf(things.moves.carry).filter((s) => !isRotten(s)), ...stashed().filter((s) => !isRotten(s)), ...chilled().filter((s) => !isRotten(s, 'cold'))]): { food: number; water: number } => ({
    food: list.filter((s) => isGoodFood(s) && (!COOKS[s.id] || s.c || (cooks() && living.body.food > -300)) && !(THINGS[s.id].tags.includes('tin') && !opens())).reduce((n, s) => n + kcalOf(s), 0) / KCAL,
    water: list.filter((s) => !s.w).reduce((n, s) => n + mlOf(s), 0) / ML,
  });
  const opens = (): boolean => has((id) => id === 'tin-opener' || THINGS[id].tags.includes('cut') || THINGS[id].tags.includes('pry'));
  const isSpoiling = (ref: Ref): boolean => {
    const fresh = things.moves.freshness(ref);
    return fresh !== null && (fresh.is === 'spoiled' || fresh.is === 'going');
  };
  const rank = (id: ThingId): number => {
    const w = weaponOf(id);
    return (w.rank === 'proper' ? 100 : w.rank === 'grabbed' ? 40 : 0) + (w.harm / w.takes) * 0.4 + w.reach * 10 + Math.min(w.lasts, 100) * 0.1;
  };
  /** Few of these are worth their weight, and so many of each. */
  const WANTS: Readonly<Partial<Record<ThingId, number>>> = { antibiotics: 2, 'bandage-roll': 3, 'gauze-pack': 3, 'first-aid-kit': 2, disinfectant: 1, 'rubbing-alcohol': 1, ointment: 1, soap: 1, 'plaster-box': 1, 'suture-kit': 1, painkillers: 1, 'fever-pills': 1, 'tin-opener': 1, flashlight: 1, headlamp: 1, batteries: 2, crowbar: 1, 'lock-picks': 2, bleach: 1, 'water-filter': 1 } as Partial<Record<ThingId, number>>;
  /** How many of a thing they want. */
  const wanted = (s: Stack, ref: Ref): number => {
    const { food, water } = stock();
    const limit = WANTS[s.id];
    const many = (id: ThingId): number => [...allOf(things.moves.carry), ...stashed()].reduce((n, o) => n + (o.id === id ? o.n : 0), 0);
    if (limit !== undefined) return Math.max(0, (hasBag() ? limit : Math.min(1, limit)) - many(s.id));
    // Something to bind wounds with and to clean them, be it a towel.
    const of = (table: Readonly<Partial<Record<ThingId, unknown>>>): number => [...allOf(things.moves.carry), ...stashed()].reduce((n, o) => n + (table[o.id] ? o.n : 0), 0);
    if (BINDS[s.id] && who !== 'careless') return Math.max(0, (hasBag() ? 7 : 2) - of(BINDS));
    if (CLEANS[s.id] && who !== 'careless') return of(CLEANS) === 0 ? 1 : 0;
    if (LAMPS[s.id] && !has((id) => LAMPS[id] !== undefined)) return 1;
    if (PICKS[s.id] && who !== 'careless' && !has((id) => PICKS[id] !== undefined)) return 1;
    const ml = mlOf(s) / s.n;
    const kcal = kcalOf(s) / s.n;
    const grams = weightOf({ ...s, n: 1 });
    if (s.id === 'water-drum' || s.w) return 0;
    if (ml >= 200 && kcal < 400 && !THINGS[s.id].tags.includes('alcohol' as never)) return water < ways.stock.water * 1.4 ? Math.ceil(((ways.stock.water * 1.4 - water) * ML) / ml) : 0;
    // Whatever holds water: the taps will not run for ever.
    if (VESSELS[s.id] && ml < 1 && grams < 1000) return who === 'careless' ? 0 : Math.max(0, (grams > 700 ? 1 : 4) - many(s.id));
    if (!isGoodFood(s) || isSpoiling(ref)) return 0;
    if (HARD.has(s.id) && (!cooks() || who === 'careless')) return 0;
    if (THINGS[s.id].tags.includes('tin') && !opens() && who === 'careless') return 0;
    if (THINGS[s.id].tags.includes('raw') && !cooks()) return 0;
    if (kcal / grams < 0.5 && food > 1) return 0;
    return food < ways.stock.food * 1.5 ? Math.ceil(((ways.stock.food * 1.5 - food) * KCAL) / Math.max(1, kcal)) : 0;
  };
  const found = (s: Stack, n: number): void => {
    const { x, z } = walk.at();
    const ring = RINGS.findIndex((r) => Math.hypot(x - from.x, z - from.z) <= r);
    const nth = (ring < 0 ? 2 : ring) as 0 | 1 | 2;
    if (isGoodFood(s)) out.food[nth] += (kcalOf(s) / s.n) * n / KCAL;
    out.water[nth] += (mlOf(s) / s.n) * n / ML;
  };
  /** Takes what is worth it out of what stands open. */
  const takes = (): void => {
    const { moves } = things;
    for (let source = 0; source < moves.sources.length; source++) {
      if (moves.sources[source]?.kind === 'ground') continue;
      for (let i = 0; i < moves.inSource(source).length; ) {
        const s = moves.inSource(source)[i] as Stack;
        const ref: Ref = { from: 'source', source, at: i };
        const held = moves.carry.held;
        const before = moves.inSource(source).length;
        if (weaponOf(s.id).rank !== 'hands' && rank(s.id) > (held ? rank(held.id) + 4 : 0) && !(who === 'careful' && weaponOf(s.id).rank === 'gun') && moves.hold(ref)) {
          say(`holds ${s.id}`);
          if (moves.inSource(source).length < before) continue;
        }
        const bag = THINGS[s.id].bag;
        if (bag) {
          // Any bag at all where they have none yet.
          if (!moves.carry[bag.on] && (bag.on !== 'hand' || !hasBag())) {
            if (moves.putOn(ref)) {
              say(`wears ${s.id}`);
              if (moves.inSource(source).length < before) continue;
            }
          }
        }
        const over = ways.load - felt(moves.carry);
        const n = Math.min(s.n, wanted(s, ref), WANTS[s.id] ? 99 : Math.floor(over / Math.max(1, weightOf({ ...s, n: 1 }))));
        if (n > 0) {
          const went = moves.take(source, i, n);
          if (went > 0) found(s, went);
          if (moves.inSource(source).length < before) continue;
        }
        i++;
      }
    }
  };
  const hasBag = (): boolean => things.moves.carry.back !== null || things.moves.carry.shoulder !== null || things.moves.carry.hand !== null;
  const isFull = (): boolean => felt(things.moves.carry) > ways.load * 0.93;
  /** Looks into one piece. False when they did not get to it. */
  const search = (x: number, z: number): boolean => {
    if (!opened(x, z)) return false;
    takes();
    things.stop();
    return true;
  };
  /** Before a piece that stands open. */
  const opened = (x: number, z: number): boolean => {
    const piece = things.holderAt(x, z);
    if (!piece) return false;
    const seen = broke;
    living.stop();
    things.go(piece, false);
    const until = life.played + 60;
    while (!things.open() && broke === seen && life.played < until) {
      tick();
      if (smith.before()) {
        // A cupboard with a lock: only when it gives at once.
        const [quick] = smith.offers().filter((o) => o.how !== 'knock' && o.seconds < 12);
        if (!quick || !open()) {
          smith.leave();
          return false;
        }
      }
      if (!walk.busy() && !things.search() && !things.open() && !living.doing()) {
        tick();
        if (!things.open() && !things.search() && !walk.busy()) return false;
      }
    }
    return things.open() !== null;
  };
  const looked = new Set<string>();
  /** Nothing was left to look into there. */
  let dug = false;
  type Goods = ReturnType<typeof pieceOf>['goods'];
  /** Looks through what is near on this floor, by what it is likely to hold. */
  const forage = (goods: readonly Goods[], within: number, rooms?: readonly number[], enough?: () => boolean): number => {
    let n = 0;
    dug = false;
    const start = walk.at();
    const seen = broke;
    for (;;) {
      if (isFull() || enough?.()) break;
      const here = walk.at();
      if (!here.inside || broke > seen + 1) break;
      if (tooMany()) break;
      const list = things.holders().filter((p) => goods.includes(pieceOf(p.piece).goods) && (!rooms || rooms.includes(p.room)) && Math.hypot(p.x - start.x, p.z - start.z) < within && !looked.has(`${here.inside?.building} ${here.inside?.floor} ${p.x} ${p.z}`));
      list.sort((a, b) => Math.hypot(a.x - here.x, a.z - here.z) - Math.hypot(b.x - here.x, b.z - here.z));
      const next = list[0];
      if (!next) dug = true;
      if (!next || n > 60) break;
      looked.add(`${here.inside.building} ${here.inside.floor} ${next.x} ${next.z}`);
      if (search(next.x, next.z)) {
        n++;
        // There is more in it than they can carry: they know where to come again.
        if (isFull()) looked.delete(`${here.inside.building} ${here.inside.floor} ${next.x} ${next.z}`);
      }
      see();
    }
    return n;
  };
  /** Whether more of them are on this floor than they put up with. */
  const tooMany = (): boolean => {
    const here = walk.at();
    if (!crowd || !outbreak.begun() || !here.inside) return false;
    const n = crowd.bodies.filter((b) => b.at.inside?.building === here.inside?.building && b.at.inside?.floor === here.inside?.floor && near(b) < 30).length;
    return n > (who === 'careful' ? 1 : who === 'plain' ? 3 : 99);
  };

  // The fridge at home.
  const cooled = new Map<string, readonly Stack[]>();
  const chilled = (): readonly Stack[] => cooled.get(base?.place ?? '') ?? [];
  const perishes = (s: Stack): boolean => isGoodFood(s) && (keepsFor(s) ?? 99) < 9;
  const fridge = (): { x: number; z: number } | undefined => (isHome() && base ? things.holders().filter((p) => coldOf(p.piece) && (base as Base).rooms.includes(p.room)).sort((a, b) => Math.hypot(a.x - walk.at().x, a.z - walk.at().z) - Math.hypot(b.x - walk.at().x, b.z - walk.at().z))[0] : undefined);
  /** Takes out what they eat today, or puts away what would not keep in the room. */
  const chills = (puts: boolean): void => {
    const { moves } = things;
    if (who === 'careless') return;
    if (puts) {
      // What lies in the room is taken up first.
      if (!living.power() || !isHome()) return;
      moves.face([]);
      const ground = moves.sources.length - 1;
      for (let i = moves.inSource(ground).length - 1; i >= 0; i--) if (perishes(moves.inSource(ground)[i] as Stack)) moves.take(ground, i, 99);
      if (!refs().some((o) => perishes(o.stack))) return;
    } else if (chilled().length === 0 || living.body.food > 1500) return;
    const at_ = fridge();
    if (!at_ || !opened(at_.x, at_.z)) return;
    if (puts) for (const hold of HOLDS) for (let i = listIn(moves.carry, hold).length - 1; i >= 0; i--) {
      const s = listIn(moves.carry, hold)[i] as Stack;
      if (hold !== 'held' && perishes(s) && !isSpoiling({ from: hold, at: i })) moves.give(hold, i, s.n, 0);
    }
    else {
      let kcal = 0;
      const [inIt] = moves.sources;
      for (let i = 0; inIt && i < moves.inSource(0).length && kcal < 1800;) {
        const s = moves.inSource(0)[i] as Stack;
        const before = moves.inSource(0).length;
        if (perishes(s)) kcal += moves.take(0, i, 1) * (kcalOf(s) / s.n);
        if (moves.inSource(0).length === before) i++;
      }
    }
    if (base) cooled.set(base.place, moves.inSource(0).filter(perishes).map((s) => ({ ...s })));
    things.stop();
  };

  // The body.
  const eats = (): void => {
    for (let n = 0; n < 14; n++) {
      const { body } = living;
      const { moves } = things;
      const all = [...refs(), ...moves.sources.flatMap((_, source) => moves.inSource(source).map((stack, i) => ({ ref: { from: 'source', source, at: i } as Ref, stack })))];
      const thirsty = body.water < (who === 'careless' ? 700 : 1300);
      const hungry = body.food < (who === 'careless' ? 600 : 1500);
      const goodOne = ({ ref, stack }: { ref: Ref; stack: Stack }): boolean => {
        const h = living.helping(ref, 3);
        return typeof h !== 'string' && (h.bad === null || ((who === 'careless' || body.food < 0) && h.bad === 'going') || (body.food < -1500 && h.bad === 'raw')) && !(stack.id === 'wine-bottle' || stack.id === 'spirits-bottle');
      };
      const hours = (ref: Ref): number => things.moves.freshness(ref)?.hours ?? 1e6;
      const drink = thirsty ? all.filter((o) => mlOf(o.stack) / o.stack.n >= (body.water < 300 ? 60 : 150) && goodOne(o)).sort((a, b) => hours(a.ref) - hours(b.ref))[0] : undefined;
      const meal = hungry ? all.filter((o) => isGoodFood(o.stack) && kcalOf(o.stack) / o.stack.n > 60 && goodOne(o)).sort((a, b) => hours(a.ref) - hours(b.ref) || kcalOf(b.stack) - kcalOf(a.stack))[0] : undefined;
      const one = drink ?? meal;
      if (!one) return;
      const seen = broke;
      living.consume(one.ref, 3);
      if (!living.doing()) return;
      while (living.doing() && broke === seen) tick();
      if (broke !== seen) return;
    }
  };
  /** To something in this home that can be used, near enough and with nobody in the way. */
  const uses = (does: 'sleep' | 'sit' | 'water' | 'cook', clean = false, within = 14): boolean => {
    const found = things.nearestUse(within, does, true);
    if (!found || (clean && found.use?.use.does === 'water' && found.use.use.dirty)) return false;
    const seen = broke;
    things.go(found, false);
    const until = life.played + 40;
    while (life.played < until && broke === seen) {
      tick();
      if (smith.before()) {
        smith.leave();
        return false;
      }
      if (does === 'water' || does === 'cook' ? living.using() : living.posture()) return true;
      // What holds things is searched first, and used from there.
      if (things.open()) {
        const open = things.open();
        things.stop();
        if (open?.use) living.use(open);
        tick();
      } else if (!walk.busy() && !things.search()) {
        tick();
        if (!walk.busy() && !living.using() && !living.posture() && !things.search() && !things.open()) return false;
      }
    }
    return false;
  };
  /** Homes with a tap that ran. */
  const drinks = new Set<string>();
  const taps = (): void => {
    if (!base || !walk.at().inside) return;
    // Out of a cistern only when there is nothing else, and boiled where there is a stove.
    if (who !== 'careless' && isHome()) {
      const { moves } = things;
      moves.face([]);
      const ground = moves.sources.length - 1;
      for (let i = moves.inSource(ground).length - 1; i >= 0; i--) {
        const s = moves.inSource(ground)[i] as Stack;
        if (VESSELS[s.id] && mlOf(s) < 1) moves.take(ground, i, s.n);
      }
    }
    if (!uses('water', true) && !(living.body.water < 0 && uses('water'))) return void (living.body.water < 1200 && tapAt(living.utilities, life.minute()) === 'clean' && say(`has no tap here: ${things.nearestUse(14, 'water', true)?.piece ?? 'none near'}`));
    const u = living.using();
    if (u?.kind !== 'water' || u.source.ml <= 0) return living.stop();
    const isBad = u.source.bad;
    if (!isBad) drinks.add(base.place);
    if (!isBad || living.body.water < (who === 'careless' ? 200 : -200)) {
      for (let n = 0; n < 5 && living.body.water < 1900; n++) {
        const seen = broke;
        living.drinkHere();
        if (!living.doing()) break;
        while (living.doing() && broke === seen) tick();
        if (broke !== seen) return;
      }
    }
    if (who !== 'careless' && (!isBad || cooks() || living.canPurify())) {
      const seen = broke;
      living.fillHere();
      while (living.doing() && broke === seen) tick();
    }
    living.stop();
    if (refs().some((o) => o.stack.w)) boils();
  };
  /** Once the taps are dry: what stands in the boiler, and in the cistern behind the toilet, which is boiled or made safe first. */
  const emptiedTanks = new Set<string>();
  const tanks = (): void => {
    const here = walk.at().inside;
    const house = here && insides.house(here.building);
    if (!base || !isHome() || !house || !here) return;
    // A house has more of it up the stairs and in the cellar.
    const floors = house.frame.rule === 'house' ? house.frame.storeys.map((s) => s.floor).sort((a, b) => Math.abs(a) - Math.abs(b)) : [base.floor];
    const { rooms, floor: own } = base;
    const all = floors.flatMap((floor) => (planOf(house, floor) ? house.things(floor) : []).flatMap((p) => {
      const use = useOf(p.piece);
      return use?.does === 'water' && (floor !== own || rooms.includes(p.room)) && !emptiedTanks.has(`${here.building} ${floor} ${p.x} ${p.z}`) ? [{ p, use, floor }] : [];
    })).sort((a, b) => Number(a.use.dirty) - Number(b.use.dirty));
    for (const { p, floor } of all) {
      if (stock().water > ways.stock.water || (living.body.water > 1700 && refs().every((o) => mlOf(o.stack) >= 1 || !VESSELS[o.stack.id]))) return;
      if (!toFloor(floor)) continue;
      const map = house.mapOf({ building: here.building, floor, stair: null });
      if (!map) continue;
      const beside = Array.from({ length: 24 }, (_, i) => ({ x: p.x + Math.cos((i * Math.PI) / 6) * (i < 12 ? 0.7 : 1), z: p.z + Math.sin((i * Math.PI) / 6) * (i < 12 ? 0.7 : 1) })).find((o) => isFree(map, o.x, o.z, 0.25));
      if (!beside || !through({ ...beside, level: 0, inside: { building: here.building, floor, stair: null } }) || !uses('water', false, 1.3)) continue;
      const u = living.using();
      if (u?.kind !== 'water' || u.source.ml <= 0) {
        emptiedTanks.add(`${here.building} ${floor} ${p.x} ${p.z}`);
        living.stop();
        continue;
      }
      const { bad } = u.source;
      const does = (act: () => void): boolean => {
        const seen = broke;
        act();
        if (!living.doing()) return false;
        while (living.doing() && broke === seen) tick();
        return broke === seen;
      };
      if (!bad || living.body.water < -400) for (let n = 0; n < 4 && living.body.water < 1900 && does(() => living.drinkHere()); n++);
      if (!bad || living.canPurify() || cooks()) does(() => living.fillHere());
      living.stop();
      if (bad) boils();
    }
  };
  const boils = (): void => {
    if (cooks() && uses('cook')) {
      const seen = broke;
      living.boil();
      while (living.doing() && broke === seen) tick();
      return living.stop();
    }
    if (!living.canPurify()) return;
    for (let n = 0; n < 4; n++) {
      const bad = refs().find((o) => o.stack.w);
      if (!bad) return;
      const seen = broke;
      living.purify(bad.ref);
      while (living.doing() && broke === seen) tick();
    }
  };
  const cooksAll = (): void => {
    if (who === 'careless' || !cooks()) return;
    // What lies at home is taken to the stove.
    const { moves } = things;
    if (isHome() && living.body.food < 1500 && !refs().some((o) => COOKS[o.stack.id] && !o.stack.c)) {
      moves.face([]);
      const ground = moves.sources.length - 1;
      let took = 0;
      for (let i = moves.inSource(ground).length - 1; i >= 0 && took < 3; i--) {
        const s = moves.inSource(ground)[i] as Stack;
        if (COOKS[s.id] && !s.c && feeds(s.id) > 0) took += moves.take(ground, i, 1);
      }
    }
    if (!refs().some((o) => COOKS[o.stack.id] && !o.stack.c) || !uses('cook')) return;
    for (let n = 0; n < 4; n++) {
      // As much as they eat today and tomorrow: it does not keep.
      const ready = refs().filter((o) => o.stack.c).reduce((k, o) => k + kcalOf(o.stack), 0);
      const next = living.cookable()[0];
      if (!next || ready > KCAL * 0.5) break;
      const seen = broke;
      living.cook(next.ref, 2);
      if (!living.doing()) break;
      while (living.doing() && broke === seen) tick();
      if (broke !== seen) return;
    }
    living.stop();
  };
  const treat = (): void => {
    const { body } = living;
    if (body.wounds.length === 0 && body.ill.length === 0) return;
    for (let i = 0; i < living.body.wounds.length; i++) {
      const w = living.body.wounds[i];
      if (!w || (ways.treats === 'hardly' && !(w.kind === 'deep' || (w.kind === 'bite' && bleeding(living.body, life.minute()) > 0.02)))) continue;
      const did = new Set<string>();
      for (let n = 0; n < 4; n++) {
        const next = living.remedies(i).find((r) => r.with !== null && !did.has(r.does) && (ways.treats !== 'hardly' || r.does === 'bind'));
        if (!next) break;
        did.add(next.does);
        const seen = broke;
        living.treat(i, next.does);
        if (!living.doing()) break;
        while (living.doing() && broke === seen) tick();
        if (broke !== seen) return;
        out.treated++;
        say(`${next.does}s with ${next.with}`);
      }
    }
    const ill = living.body.ill.some((o) => o.kind !== 'stomach');
    const bitten = living.body.wounds.some((w) => w.kind === 'bite');
    const pill = refs().find((o) => PILLS[o.stack.id]?.against.includes('medicine'));
    const soon = living.body.pills.medicine;
    if (pill && (ill || (bitten && ways.treats === 'at once')) && soon === null) {
      living.takePill(pill.ref);
      while (living.doing()) tick();
      say('takes antibiotics');
    }
  };

  // A home.
  interface Base {
    building: number;
    floor: number;
    rooms: readonly number[];
    place: string;
    spot: Spot;
    door: Door;
    lost: boolean;
  }
  let base: Base | null = null;
  const middle = (building: number): { x: number; z: number } => {
    const [x = 0, z = 0] = place.buildings[building]?.rings[0] ?? [];
    return { x, z };
  };
  const planOf = (house: House, floor: number): FloorPlan | null => runAll(house.floorSteps(floor));
  const doorsOf = Map.groupBy(insides.doors.filter((d) => d.kind !== 'open' && d.kind !== 'ramp' && d.kind !== 'bay'), (d) => d.building);
  const main = (building: number): Door | undefined => (doorsOf.get(building) ?? []).toSorted((a, b) => Number(b.kind === 'main') - Number(a.kind === 'main'))[0];
  /** Into a building by its door. */
  const enter = (door: Door): boolean => {
    const inside = { building: door.building, floor: 0, stair: null };
    const here = walk.at();
    if (here.inside?.building === door.building && here.inside.floor === 0) return true;
    const step = outsideOf(door);
    const far = Math.hypot(step.x - here.x, step.z - here.z);
    if (far > Math.min(ways.wheels.car, ways.wheels.bicycle)) {
      // Out into the street first.
      const live = here.inside ? main(here.inside.building) : undefined;
      if (!live || go({ ...outsideOf(live), level: 0 }) === 'there') wheeled(step);
    }
    // Nobody goes in, or stands at a lock, with somebody after them.
    for (let n = 0; n < 4; n++) {
      const spot = outsideOf(door);
      if (Math.hypot(spot.x - walk.at().x, spot.z - walk.at().z) > 3 && go({ ...spot, level: 0 }) !== 'there') return false;
      if (Math.hypot(spot.x - walk.at().x, spot.z - walk.at().z) < 5 && !outbreak.isHunted()) break;
      if (!shake()) return false;
    }
    // They knock, or look through the glass: nobody opens a door on more than they can stand up to.
    if (who !== 'careless' && awaits(door) > (armed() ? ways.fights.armed : 0)) {
      say(`hears ${awaits(door)} behind the door`);
      return false;
    }
    return through({ ...behindDoor(door, 1.5), level: 0, inside }, { door });
  };
  const awaits = (d: Door): number => (crowd && outbreak.begun() ? crowd.bodies.filter((b) => b.at.inside?.building === d.building && b.at.inside.floor === 0 && Math.hypot(b.at.x - d.x, b.at.z - d.z) < 9).length : 0);
  const failed = new Set<string>();
  /** Breaks into the nearest home that they can have, and looks through it. */
  const settle = (byDay = false): boolean => {
    const here = walk.at();
    const list = place.buildings.flatMap((b, building) => {
      const door = b.kind === 'flats' || b.kind === 'house' || b.kind === 'hotel' ? main(building) : undefined;
      const at = door ?? middle(building);
      return door && !failed.has(b.id) ? [{ building, door, far: Math.hypot(at.x - here.x, at.z - here.z) + (b.kind === 'hotel' ? 150 : 0) }] : [];
    }).sort((a, b) => a.far - b.far).slice(0, 12);
    for (const { building, door } of list) {
      if (byDay && (hour() > ways.out[1] - 1 || hour() < ways.out[0] || living.body.health < 0.5)) return false;
      const id = place.buildings[building]?.id ?? '';
      at(`looking for a home`);
      if (!enter(door)) {
        failed.add(id);
        continue;
      }
      wait(1);
      const house = insides.house(building);
      if (!house) {
        failed.add(id);
        continue;
      }
      const floors = house.frame.rule === 'house' ? [0] : house.frame.storeys.map((s) => s.floor).filter((f) => f >= 0 && f <= 4).sort((a, b) => a - b);
      let tried = 0;
      for (const floor of floors) {
        const plan = planOf(house, floor);
        if (!plan || !hasHomes(plan, house.frame)) continue;
        if (house.frame.rule !== 'house' && (!toFloor(floor) || tooMany())) continue;
        for (const home of homesOf(plan, house.frame)) {
          const name = `${id} ${floor} ${home.id}`;
          const map = house.mapOf({ building, floor, stair: null });
          const room = plan.rooms[home.entry];
          const spot = map && room && middleOf(room, map);
          if (!spot || failed.has(name) || tried >= 5 || within(building, floor, home.rooms) > dares()) continue;
          tried++;
          failed.add(name);
          if (tooMany()) break;
          if (!through({ ...spot, level: 0, inside: { building, floor, stair: null } })) continue;
          wait(0.5);
          const rooms = home.rooms;
          const live = life.floorHere();
          if (!live) continue;
          const inIt = crowd?.bodies.filter((b) => b.at.inside?.building === building && b.at.inside.floor === floor && rooms.some((r) => inRoom(live, r, b.at))).length ?? 0;
          if (inIt > (armed() ? ways.fights.armed : ways.fights.bare)) {
            say(`${inIt} in this home`);
            continue;
          }
          base = { building, floor, rooms, place: `${id}:${floor}`, spot: { ...walk.at() }, door, lost: false };
          say(`a home in ${place.buildings[building]?.kind} ${building}, floor ${floor}, ${Math.round(Math.hypot(door.x - from.x, door.z - from.z))} m from where they began`);
          return true;
        }
      }
      failed.add(id);
    }
    return false;
  };
  /** How many of them stand in these rooms: whoever is on a floor sees all of it from above. */
  const within = (building: number, floor: number, rooms: readonly number[]): number => {
    const plan = insides.house(building)?.known(floor);
    if (!plan || !crowd || !outbreak.begun()) return 0;
    return crowd.bodies.filter((b) => b.at.inside?.building === building && b.at.inside.floor === floor && rooms.some((n) => {
      const r = plan.rooms[n];
      return r !== undefined && contains([r.ring, ...r.holes], b.at.x, b.at.z);
    })).length;
  };
  /** So many in a home they would still go in to. */
  const dares = (): number => (armed() ? (who === 'careless' ? 9 : 1) : who === 'careless' ? 2 : 0);
  /** Up or down to a floor of the building that they are in. */
  const toFloor = (floor: number): boolean => {
    const here = walk.at().inside;
    const house = here && insides.house(here.building);
    if (!here || !house) return false;
    if (here.floor === floor && !here.stair) return true;
    const c = house.frame.cores.find((o) => o.from <= Math.min(floor, here.floor) && o.to >= Math.max(floor, here.floor)) ?? house.frame.cores.find((o) => o.from <= floor && o.to >= floor);
    if (!c) return false;
    const [x, z] = floor > here.floor ? headOf(c) : footOf(c);
    return go({ x, z, level: 0, inside: { building: here.building, floor, stair: null } }) === 'there';
  };
  const inRoom = (live: LiveFloor, room: number, { x, z }: { x: number; z: number }): boolean => {
    const r = live.mesh.plan.rooms[room];
    return r !== undefined && contains([r.ring, ...r.holes], x, z);
  };
  let refuges = 0;
  /** Home, or to another one when they do not get there. */
  const goHome = (): boolean => {
    const [was, does] = [homeward, doing];
    homeward = true;
    if (!isHome()) at('on the way home');
    try {
      if (goesHome()) return true;
      // The way back is not to be had today: any other door that shuts, and what lay at home is lost to them.
      if (!base || base.lost || who === 'careless' || isHome() || refuges >= 6) return false;
      refuges++;
      say('gives up the way home, and looks for another door that shuts');
      const old = base;
      base = null;
      if (settle()) return true;
      base = old;
      return false;
    } finally {
      homeward = was;
      at(does);
    }
  };
  const goesHome = (): boolean => {
    if (!base || base.lost) return false;
    const { inside } = walk.at();
    if (inside?.building === base.building && inside.floor === base.floor && Math.hypot(walk.at().x - base.spot.x, walk.at().z - base.spot.z) < 0.5) return true;
    if (inside?.building !== base.building) {
      if (!enter(base.door)) return false;
    }
    if (!through(base.spot)) return false;
    if (ways.shuts) {
      shutTried.clear();
      shutUp();
      return through(base.spot);
    }
    return true;
  };
  const isHome = (): boolean => {
    const { inside } = walk.at();
    return base !== null && inside?.building === base.building && inside.floor === base.floor;
  };
  /** Puts down at home what is not for the way. */
  const stash = (): void => {
    if (!base || !goHome()) return;
    const { moves } = things;
    moves.face([]);
    const ground = moves.sources.length - 1;
    let kept = 0;
    for (const hold of HOLDS) for (let i = listIn(moves.carry, hold).length - 1; i >= 0; i--) {
      const s = listIn(moves.carry, hold)[i] as Stack;
      // Something to bind with goes along, and a few tools; the rest of the chemist's stays at home.
      const heals = BINDS[s.id] !== undefined || CLEANS[s.id] !== undefined || PILLS[s.id] !== undefined;
      if (heals && kept++ < 3) continue;
      if (hold === 'held' || (!heals && !isGoodFood(s) && mlOf(s) < 100 && !VESSELS[s.id])) continue;
      moves.give(hold, i, s.n, ground);
    }
  };
  /** A day's food and drink for the way. */
  const packs = (): void => {
    if (!base || !goHome()) return;
    const { moves } = things;
    moves.face([]);
    const ground = moves.sources.length - 1;
    let [ml, kcal] = [0, 0];
    for (let i = 0; i < moves.inSource(ground).length; i++) {
      const s = moves.inSource(ground)[i] as Stack;
      if (ml < 600 && mlOf(s) / s.n >= 200 && !s.w) ml += moves.take(ground, i, 1) * (mlOf(s) / s.n);
      else if (kcal < 500 && isGoodFood(s) && !HARD.has(s.id)) kcal += moves.take(ground, i, 1) * (kcalOf(s) / s.n);
    }
  };

  /** Shuts and locks what leads out of their home, until they are shut in. */
  const shutUp = (own: readonly number[] = base?.rooms ?? []): void => {
    for (let n = 0; n < 6 && living.closed() === false; n++) {
      const live = life.floorHere();
      const here = walk.at();
      if (!live || own.length === 0) return;
      const { plan } = live.mesh;
      const isOut = (d: HungDoor): boolean => {
        const p = plan.doors[d.door];
        return d.outer !== null || (p !== undefined && own.includes(p.a) !== own.includes(p.b));
      };
      const open = live.doors.filter((d) => outbreak.doors.isOpen(d) && !outbreak.doors.isBroken(d) && !shutTried.has(`${d.name} ${n > 2}`)).sort((a, b) => Number(isOut(b)) - Number(isOut(a)) || Math.hypot(a.x - here.x, a.z - here.z) - Math.hypot(b.x - here.x, b.z - here.z));
      const d = open.find((o) => isOut(o)) ?? open[0];
      if (!d) return;
      shutTried.add(`${d.name} ${n > 2}`);
      const p = plan.doors[d.door];
      const mine = p && d.outer === null ? (own.includes(p.b) && !own.includes(p.a) ? 1 : own.includes(p.a) && !own.includes(p.b) ? -1 : (here.x - d.x) * d.nx + (here.z - d.z) * d.nz < 0 ? -1 : 1) : -1;
      const inside = { building: live.building, floor: live.floor, stair: null };
      if (go({ x: d.x + d.nx * mine * 0.8, z: d.z + d.nz * mine * 0.8, level: 0, inside }) !== 'there') continue;
      if (outbreak.doorways.beside(walk.at())?.door.name === d.name && outbreak.doors.isOpen(d)) life.turnDoor();
      tick();
      if (!outbreak.doors.isOpen(d)) life.lockDoor();
      tick();
    }
    // What is shut and not locked yet.
    const live = life.floorHere();
    if (!live || own.length === 0) return;
    for (const d of live.doors) {
      const p = live.mesh.plan.doors[d.door];
      if (!p || outbreak.doors.isOpen(d) || outbreak.doors.isLocked(d) || !d.lock || outbreak.doors.isRuined(d)) continue;
      const a = own.includes(p.a);
      const b = d.outer === null && own.includes(p.b);
      if (d.outer === null ? a === b : !a) continue;
      const mine = d.outer !== null || a ? -1 : 1;
      if (go({ x: d.x + d.nx * mine * 0.8, z: d.z + d.nz * mine * 0.8, level: 0, inside: { building: live.building, floor: live.floor, stair: null } }) === 'there') life.lockDoor();
    }
  };
  const shutTried = new Set<string>();
  /** Lies down: in a bed on this floor or up the stairs of a house, on a sofa, or on the bare floor. */
  const lies = (): void => {
    if (uses('sleep')) return;
    const here = walk.at().inside;
    const house = here && insides.house(here.building);
    if (house?.frame.rule === 'house' && here && here.floor === 0 && house.storey(1)) {
      const c = house.frame.cores.find((o) => o.from <= 0 && o.to >= 1);
      if (c) {
        const [x, z] = headOf(c);
        if (go({ x, z, level: 0, inside: { building: here.building, floor: 1, stair: null } }) === 'there' && (wait(0.5), uses('sleep'))) return;
      }
    }
    if (uses('sit') && living.posture()?.soft != null) return;
    living.lieDown();
  };
  /** The nearest room of any building that shuts and that nobody is in, for whoever does not get home before the night. */
  const shelters = (): boolean => {
    at('looking for a door that shuts');
    const here = walk.at();
    const own = here.inside && main(here.inside.building);
    const list = [...(own ? [own] : []), ...insides.doors.filter((d) => d.kind !== 'open' && d.kind !== 'ramp' && d.kind !== 'bay' && d.building !== here.inside?.building)
      .map((d) => ({ d, far: Math.hypot(d.x - here.x, d.z - here.z) })).sort((a, b) => a.far - b.far).slice(0, 6).map((o) => o.d)];
    for (const door of list) {
      if (!enter(door)) continue;
      const live = life.floorHere();
      const map = live && insides.house(live.building)?.mapOf({ building: live.building, floor: live.floor, stair: null });
      if (!live || !map) continue;
      const at_ = walk.at();
      const { plan } = live.mesh;
      const rooms = plan.rooms.flatMap((r) => {
        const ways_ = plan.doors.filter((d) => d.a === r.id || d.b === r.id);
        const spot = middleOf(r, map);
        const leaves = live.doors.filter((d) => ways_.includes(plan.doors[d.door] as (typeof plan.doors)[number])).length;
        return spot && ways_.length > 0 && ways_.length <= 2 && leaves === ways_.length && within(live.building, live.floor, [r.id]) === 0 ? [{ r, spot, far: Math.hypot(spot.x - at_.x, spot.z - at_.z) }] : [];
      }).sort((a, b) => a.far - b.far).slice(0, 4);
      for (const { r, spot } of rooms) {
        if (!through({ ...spot, level: 0, inside: { building: live.building, floor: live.floor, stair: null } })) continue;
        shutTried.clear();
        shutUp([r.id]);
        if (living.closed() === false) continue;
        say(`shuts themselves in: ${r.use}`);
        return true;
      }
    }
    return false;
  };
  const sleeps = (): void => {
    at('going to bed');
    if (ways.shuts) {
      shutTried.clear();
      if (living.closed() === false || isHome()) {
        if (goHome()) shutUp();
        else shelters();
      }
    }
    lies();
    if (ways.shuts && living.closed() === false && isHome()) {
      shutTried.clear();
      shutUp();
      lies();
    }
    if (living.closed()) out.closed++;
    out.nights++;
    say(`sleeps, ${living.shutIn() ?? 'outside'}`);
    at('asleep');
    let wokeUp = 0;
    for (let n = 0; n < 12; n++) {
      if (!living.posture()) lies();
      living.sleep(false);
      if (!living.sleeping()) {
        if (outbreak.isHunted()) {
          const until = life.played + 90;
          while (outbreak.isHunted() && life.played < until) tick();
          continue;
        }
        break;
      }
      const seen = broke;
      const before = life.minute();
      while (living.sleeping()) tick(HURRIED);
      if (outbreak.isHunted() || broke !== seen) {
        if (wokeUp++ === 0) out.broken++;
        // They keep still until it is quiet again.
        const until = life.played + 180;
        while (outbreak.isHunted() && life.played < until) tick();
        see();
      } else if (life.minute() - before > 60 && (hour() > 5 && hour() < 20)) break;
      if (living.body.rest > 13 && hour() > 5 && hour() < 20) break;
    }
    living.stop();
    at('awake');
  };

  // Going out.
  interface Target {
    door: Door;
    trade: Trade;
    far: number;
  }
  const emptied = new Set<Door>();
  const shops: { door: Door; trade: Trade }[] = insides.doors.flatMap((door) => {
    if (door.kind === 'open' || door.kind === 'ramp' || door.kind === 'bay' || door.kind === 'back') return [];
    const b = place.buildings[door.building];
    if (!b) return [];
    if (door.shop !== null) return [{ door, trade: tradeOf(place.points[door.shop] as (typeof place.points)[number], seed, b) }];
    return b.kind === 'shop' || b.kind === 'food' || b.kind === 'supermarket' || b.kind === 'hospital' ? [{ door, trade: tradeOfKind(b, seed) }] : b.kind === 'mall' ? [{ door, trade: 'grocery' as Trade }] : [];
  });
  /** What they go out for. */
  interface Errand {
    goods: Goods;
    trades: readonly Trade[];
  }
  /** The most pressing that there is still somewhere to go for. */
  const errand = (): Errand | null => errands().find((e) => nextFor(e) !== undefined || (e.goods !== 'medicine' && base !== null)) ?? null;
  const nextFor = (e: Errand | null): Target | undefined => {
    const here = walk.at();
    const most = e?.goods === 'medicine' ? 330 : 800;
    return shops.filter((s) => !emptied.has(s.door) && (e ? e.trades.includes(s.trade) : TRADE_FACTS[s.trade].goods.some((g) => g === 'food' || g === 'tools' || g === 'medicine'))).map((s) => ({ ...s, far: Math.hypot(s.door.x - here.x, s.door.z - here.z) })).filter((s) => s.far < most).sort((a, b) => a.far - b.far)[0];
  };
  const errands = (): Errand[] => {
    const all: Errand[] = [];
    const { food, water } = stock();
    const { body } = living;
    // Before a fever comes: with one they are no faster than those outside, and it passes.
    const isIll = body.ill.some((i) => i.kind !== 'stomach');
    if (body.wounds.some((w) => w.kind === 'bite') && !isIll && body.health > 0.7 && who !== 'careless' && !has((id) => PILLS[id]?.against.includes('medicine') ?? false) && body.pills.medicine === null) all.push({ goods: 'medicine', trades: ['pharmacy', 'clinic', 'hospital'] });
    // While the tap runs nobody goes out for water, but somebody careful has some put by from the fifth day on.
    const dry = tapAt(living.utilities, life.minute()) !== 'clean';
    if (water < (dry ? ways.stock.water * 0.5 : who === 'careful' && life.minute() > 4 * 1440 ? 1.5 : 0)) all.push({ goods: 'drink', trades: ['convenience', 'grocery', 'cafe', 'fast_food', 'restaurant', 'noodles', 'bar', 'bakery'] });
    if (food < ways.stock.food * 0.6) all.push({ goods: 'food', trades: ['convenience', 'grocery', 'bakery', 'fast_food', 'restaurant', 'noodles', 'cafe'] });
    if (who !== 'careless' && (who === 'plain' || body.wounds.length > 0) && !has((id) => BINDS[id] !== undefined)) all.push({ goods: 'medicine', trades: ['pharmacy', 'clinic', 'hospital'] });
    if (!armed()) all.push({ goods: 'tools', trades: ['hardware', 'sports', 'homeware'] });
    // Who has nothing left to drink or to eat sees to that before all else.
    const isShort = (e: Errand): boolean => (e.goods === 'drink' && water < 0.6 && dry) || (e.goods === 'food' && food < 0.6);
    return all.sort((a, b) => Number(isShort(b)) - Number(isShort(a)));
  };
  /** Behind a door they keep still until nobody is after them any more, and then go on. */
  const listens = (): void => {
    if (who === 'careless') return;
    const until = life.played + 240;
    while (outbreak.isHunted() && living.closed() !== false && life.played < until) tick();
  };
  const tried = new Set<string>();
  /**
   * Another home of the same building: first those that stand open, which is found out by trying the handle, and by force
   * only when nothing else is left. The door is shut behind them while they look around.
   */
  const homes = (force: boolean): boolean => {
    const here = base;
    if (!here) return false;
    const house = insides.house(here.building);
    if (!house || walk.at().inside?.building !== here.building) return false;
    listens();
    for (const forces of force ? [false, true] : [false]) for (const s of house.frame.storeys.filter((o) => o.floor >= 0 && Math.abs(o.floor - here.floor) <= 4).sort((a, b) => Math.abs(a.floor - here.floor) - Math.abs(b.floor - here.floor))) {
      const plan = planOf(house, s.floor);
      if (!plan || !hasHomes(plan, house.frame)) continue;
      const open_ = homesOf(plan, house.frame).filter((h) => !failed.has(`${house.frame.id} ${s.floor} ${h.id}`) && (forces || !tried.has(`${house.frame.id} ${s.floor} ${h.id}`)));
      if (open_.length === 0) continue;
      if (!toFloor(s.floor)) return true;
      if (tooMany()) continue;
      for (const home of homesOf(plan, house.frame)) {
        const name = `${house.frame.id} ${s.floor} ${home.id}`;
        if (failed.has(name) || (!forces && tried.has(name)) || (s.floor === here.floor && home.rooms.some((r) => here.rooms.includes(r)))) continue;
        tried.add(name);
        if (within(here.building, s.floor, home.rooms) > dares()) continue;
        if (forces) failed.add(name);
        const map = house.mapOf({ building: here.building, floor: s.floor, stair: null });
        const room = plan.rooms[home.entry];
        const spot = map && room && middleOf(room, map);
        if (!spot) continue;
        at('in another home');
        const seen = broke;
        if (!through({ ...spot, level: 0, inside: { building: here.building, floor: s.floor, stair: null } }, {}, forces)) {
          if (broke !== seen || hour() > ways.out[1]) return true;
          continue;
        }
        failed.add(name);
        say(`in another home on floor ${s.floor}${forces ? ', by force' : ', which stood open'}`);
        if (ways.shuts) {
          shutTried.clear();
          shutUp(home.rooms);
        }
        forage(['food', 'drink', 'medicine', 'home', 'tools', 'clothes'], 40, home.rooms);
        listens();
        return true;
      }
    }
    return false;
  };
  /**
   * Into the next house that they can have, for what is in it, and back home with it. Where the old one has no water that
   * runs, or no way leads back, they stay.
   */
  const elsewhere = (): boolean => {
    const old = base;
    if (!old) return false;
    say(`goes to look in another house; has food for ${stock().food.toFixed(1)} and water for ${stock().water.toFixed(1)} days`);
    out.outings++;
    if (tapAt(living.utilities, life.minute()) !== 'dry') wet++;
    base = null;
    if (!settle(true)) {
      base = old;
      return false;
    }
    const now = base as Base | null;
    at('in another house');
    if (now) forage(['food', 'drink', 'medicine', 'home', 'tools', 'clothes'], 40, now.rooms);
    eats();
    taps();
    // Where there was water to drink they stay when the old home had none.
    if (now === null || drinks.has(old.place) || !drinks.has(now.place)) base = old;
    return true;
  };
  let wet = 0;
  const outing = (isTime = true): boolean => {
    const want = errand();
    const next = nextFor(want);
    // It may have taken them until now to get their breath back and have the door to themselves.
    const isLate = who !== 'careless' && (hour() > ways.out[1] - 0.5 || hour() < ways.out[0] - 0.5);
    const isDue = isTime && !isLate && next && next.far < 800;
    // Behind the doors of their own building it is quieter than in the street.
    const stays = who === 'careful' && want?.goods !== 'medicine' && (want?.goods === 'tools' || (next?.far ?? 999) > 90);
    if (!isDue || stays || (next.far > 250 && who !== 'careless' && want?.goods !== 'medicine')) if (homes(who === 'plain' || stock().food < 0.8 || (next?.far ?? 999) > 500)) return true;
    if (who === 'careful' && want?.goods === 'tools') return false;
    if (!isDue) return isTime && !isLate && who !== 'careless' && want !== null && want.goods !== 'tools' && want.goods !== 'medicine' ? elsewhere() : false;
    out.outings++;
    if (tapAt(living.utilities, life.minute()) !== 'dry') wet++;
    emptied.add(next.door);
    say(`goes out for ${want?.goods ?? 'whatever there is'} to a ${next.trade}, ${Math.round(next.far)} m off; has food for ${stock().food.toFixed(1)} and water for ${stock().water.toFixed(1)} days`);
    at(`on the way to a ${next.trade}`);
    if (!enter(next.door)) {
      say('does not get in');
      return true;
    }
    at(`in a ${next.trade}`);
    wait(0.5);
    if (tooMany()) {
      say('too many of them there');
      go({ ...outsideOf(next.door), level: 0 });
      return true;
    }
    const n = forage([...new Set([want?.goods ?? 'food', 'food', 'drink', ...(has((id) => BINDS[id] !== undefined) && has((id) => CLEANS[id] !== undefined) ? [] : ['medicine']), ...(armed() ? [] : ['tools'])] as Goods[])], 26, undefined);
    if (!dug && n > 0) emptied.delete(next.door);
    say(`looked into ${n}, now food for ${stock().food.toFixed(1)} and water for ${stock().water.toFixed(1)} days`);
    return true;
  };

  /** One day, from getting up to going to bed. */
  const day = (): void => {
    const day0 = Math.floor(life.minute() / 1440);
    let went = 0;
    backs = 0;
    if (!base || base.lost) {
      if (!settle()) {
        say('finds no home');
        // Then a shop will do.
        const [any] = shops.filter((s) => !emptied.has(s.door)).map((s) => ({ ...s, far: Math.hypot(s.door.x - walk.at().x, s.door.z - walk.at().z) })).sort((a, b) => a.far - b.far);
        if (any) {
          emptied.add(any.door);
          enter(any.door);
          forage(['food', 'drink', 'medicine', 'tools'], 26);
        }
        failed.clear();
      }
      at('looking through the home');
      if (base) forage(['food', 'drink', 'medicine', 'tools', 'home', 'clothes'], 40, (base as Base).rooms);
    }
    const { body: b } = living;
    const has_ = stock();
    say(`up: health ${b.health.toFixed(2)}, food ${Math.round(b.food)}, water ${Math.round(b.water)}, rest ${b.rest.toFixed(1)}; has food for ${has_.food.toFixed(1)}, water for ${has_.water.toFixed(1)} days, tap ${tapAt(living.utilities, life.minute())}, power ${living.power()}, wants ${errand()?.goods ?? 'nothing'}, holds ${life.gripped()?.id ?? 'nothing'}, wounds ${b.wounds.length}, ${isHome() ? 'at home' : 'not at home'}`);
    const chores = (): void => {
      at('at home');
      if (wantsTreating || ways.treats !== 'hardly') treat();
      wantsTreating = false;
      if (goHome()) {
        things.moves.face([]);
        chills(false);
        eats();
        cooksAll();
        eats();
        taps();
        if (tapAt(living.utilities, life.minute()) !== 'clean' && who !== 'careless' && (living.body.water < 1200 || stock().water < 1)) tanks();
        things.moves.face([]);
        if (ways.treats !== 'hardly') treat();
        if (ways.shuts) stash();
        else goHome();
        things.moves.face([]);
        eats();
        chills(true);
      } else eats();
    };
    chores();
    if (hour() < ways.out[0] && hour() > 3) {
      at('waiting for the morning');
      pass(day0 * 1440 + ways.out[0] * 60);
    }
    while (hour() < ways.out[1] && hour() >= ways.out[0] - 1 && Math.floor(life.minute() / 1440) === day0) {
      const need = errand();
      const { body } = living;
      const stages = stagesOf(body);
      const soon = nextFor(need)?.far;
      // There, a look around, and back before it is dark: a hundred seconds are an hour.
      const long = ((soon ?? 0) * 2.7) / 1.4 / 100 + 0.8;
      const isTime = who === 'careless' || hour() + long < ways.out[1] + 1;
      const isWell = living.effect().pace > (who === 'careless' ? 0 : who === 'plain' ? 0.84 : 0.93) && body.health > (who === 'careless' ? 0 : who === 'plain' ? 0.55 : 0.8) && stages.rest !== 'worst';
      const must = body.water < 200 && tapAt(living.utilities, life.minute()) !== 'clean' || stages.food !== 'fine' && stock().food < 0.3 || stages.water !== 'fine' && stock().water < 0.2;
      if ((need && (isTime || need.goods !== 'tools') && (isWell || must) && went < 6) || (went < ways.roams && isWell && isTime)) {
        went++;
        if (ways.shuts) packs();
        listens();
        const any = outing(isTime || (must && hour() < 14));
        if (went % 2 === 0 || isFull() || !any) chores();
        else see();
        if (!any) break;
      } else {
        chores();
        if (ways.shuts && !isHome()) break;
        at('waiting at home');
        pass(Math.min(life.minute() + 120, day0 * 1440 + ways.out[1] * 60));
      }
      if (living.body.water < 500 || living.body.food < 300) {
        things.moves.face([]);
        eats();
      }
    }
    chores();
    if (ways.shuts && !isHome() && living.closed() === false) shelters();
    if (life.minute() - day0 * 1440 < 20.5 * 60) {
      at('waiting for the night');
      pass(day0 * 1440 + 20.5 * 60);
      if (isHome() || !ways.shuts) chores();
    }
    if (living.body.rest > 12) pass(life.minute() + (living.body.rest - 12) * 60);
    sleeps();
    if (!living.closed() && base && !ways.shuts) void 0;
  };

  try {
    for (;;) {
      const before = life.minute();
      day();
      if (life.minute() - before < 30) pass(life.minute() + 60);
    }
  } catch (e) {
    if (e !== DEAD && e !== OVER) throw e;
    if (e === DEAD) {
      out.died = life.died;
      out.how = doing;
      say(`dies of ${life.died} while ${doing}`);
    }
  }
  out.days = (life.minute() - 480) / 1440;
  out.feet = life.feet / 1000;
  out.wheels = life.wheels / 1000;
  out.left = stock();
  out.outWet = tapAt(living.utilities, life.minute()) === 'dry' ? wet : null;
  return out;
}
