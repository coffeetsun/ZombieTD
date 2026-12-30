import { type Stage, STAGES } from '../content/body.ts';
import { type Place, PLACES, WOUND_KINDS, type WoundKind } from '../content/wounds.ts';
import { type Weather, WEATHERS } from '../content/sky.ts';
import { clampOrbit, DEFAULT_ORBIT } from '../render/orbit.ts';
import { QUALITIES, type Quality } from '../render/quality.ts';
import { DOORS_RULE, type DoorsRule } from '../sim/building/doors.ts';

/** A fixed still picture, asked for in the address. */
export interface Shot {
  yaw: number;
  pitch: number;
  distance: number;
  quality: Quality;
  ui: boolean;
  /** A recorded landmark to stand in, or null for the grey scene. */
  place: string | null;
  /** Where in it to stand, in metres from its middle. */
  x: number;
  z: number;
  /** Whether the address says where. In a building without it they stand in the middle of a room. */
  at: boolean;
  /** They stand on the deck of a bridge or a platform there, and not under it. */
  deck: boolean;
  /** The building they are in, by its place in the list or by its id, and on which floor. */
  building: number | string | null;
  floor: number;
  /** Which version of the rule for doors its city has: the newest, or an older one as saves have it. */
  doors: DoorsRule;
  /** The hour of the day, from 0 to 24, and the weather. */
  hour: number;
  weather: Weather;
  /** Hours since the outbreak began, or null for a place where nothing has happened. */
  after: number | null;
  /** A piece of the floor that is searched already and stands open: `fridge`, or `car` in the street. `bag` shows only what they carry, and `dead` what the nearest of those has on them who were put down. */
  open: string | null;
  /** What they were given, and what lies around their feet: ids with how many of each. */
  carry: readonly (readonly [id: string, n: number])[];
  lay: readonly (readonly [id: string, n: number])[];
  /** Somebody by chance in place of the usual man, by the number of their luck. */
  as: number | null;
  /** Which tile of the screen of things is chosen, counted from its first. */
  choose: number | null;
  /** Their lamp is on, or that of the room they are in is switched. */
  torch: boolean;
  lamp: boolean | null;
  /** What they do: they sit or lie on the nearest thing for it, or stand worn out. */
  pose: 'sit' | 'lie' | 'worn' | null;
  /** What of the screen of the days is shown: what stands there in play, with the panel of the body, asleep, or dead of thirst. */
  hud: 'play' | 'body' | 'asleep' | 'dead' | 'drive' | 'drive-more' | null;
  /** They stand before the nearest vehicle of a kind (`car` for any car, `taxi`), or with `ride` sit in it or on it: where it stands, or looking `turn` round where they are; with its engine on, and after so many seconds of going with the wheel turned so far. */
  vehicle: { kind: string; ride: boolean; turn: number | null; runs: boolean; go: number; wheel: number; /** What of its engine is gone, and which panes are. */ damage: number; panes: number } | null;
  /** How bad all of their needs are, and what they stand at. */
  needs: Stage | null;
  uses: 'water' | 'cook' | null;
  /** What they hold to fight with, their wounds as `kind:place:deep`, and whether those are treated already. */
  hold: string | null;
  wounds: readonly { kind: WoundKind; place: Place; deep: number }[];
  treated: boolean;
  /** How far a fever is on, from 0 to 1. */
  fever: number;
  /** How many rounds are in the gun they hold, and what of clothes they have put on. */
  rounds: number | null;
  worn: readonly string[];
  /** They stand before a door that is locked in that way (`home`, `steel`, `cell`), or before the nearest such piece (`safe`), and are half way through opening it. */
  lock: string | null;
  does: 'pick' | 'force' | 'key' | null;
  /** Metres off at which the turned stand, or null for as near as the moment asks. */
  far: number | null;
  /** So many of the turned stand before them, and so many lie around them for good. */
  foes: number;
  dead: number;
  /** The moment of the fight that is shown: a lurch being drawn back for, a blow that lands, a shove, a kick, one that falls, and being held by all of them. */
  fight: Moment | null;
  /** What of climbing is shown, how far along it they are (less than 0 before anything is set), and how panes stand. */
  climb: 'pane' | 'ladder' | 'rope' | 'over' | 'roof' | null;
  share: number;
  glass: 'open' | 'broken' | 'padded' | null;
  /** They are at treating their first wound just now, half done. */
  treats: 'clean' | 'bind' | 'sew' | null;
}
export const MOMENTS = ['winds', 'ready', 'back', 'hits', 'shove', 'kick', 'falls', 'held', 'aims', 'shoots', 'loads'] as const;
export type Moment = (typeof MOMENTS)[number];

const woundsIn = (text: string | null): Shot['wounds'] => (text ?? '').split(',').flatMap((one) => {
  const [kind, place, deep] = one.split(':');
  const [k, p] = [WOUND_KINDS.find((o) => o === kind), PLACES.find((o) => o === place)];
  return k && p ? [{ kind: k, place: p, deep: Math.max(0, Math.min(1, Number(deep ?? 0.5) || 0)) }] : [];
});

const things = (text: string | null): Shot['carry'] => (text ?? '').split(',').flatMap((one) => {
  const [, id, n] = /^([a-z-]+)(?::(\d+))?$/.exec(one) ?? [];
  return id ? [[id, Number(n ?? 1)] as const] : [];
});

const NOON = 12;

/** Reads `?shot=1&yaw=&pitch=&distance=&quality=&ui=&place=&x=&z=&deck=1&hour=&weather=&building=&floor=&doors=&after=&open=&carry=&lay=&choose=&as=<n>&torch=1&lamp=0|1&pose=sit|lie|worn&hud=play|body|asleep|dead&needs=<stage>&use=water|cook&hold=<id>&wounds=<kind>:<place>:<deep>,…&treated=1&fever=&foes=&dead=&fight=<moment>&treats=clean|bind|sew&rounds=&far=&worn=<id>,…&lock=<lock or piece>&pick=1&force=1&key=1&vehicle=<kind>&ride=1&turn=&engine=1&go=<seconds>&wheel=&damage=<0-1>&panes=<0-3>&climb=pane|ladder|rope|over|roof&share=<-1 to 1>&glass=open|broken|padded`. Angles in the address are in degrees. */
export function parseShot(search: string): Shot | null {
  const query = new URLSearchParams(search);
  if (query.get('shot') !== '1') return null;
  const number = (key: string, scale: number, fallback: number): number => {
    const text = query.get(key) ?? '';
    const value = text.trim() === '' ? Number.NaN : Number(text) * scale;
    return Number.isFinite(value) ? value : fallback;
  };
  const degrees = Math.PI / 180;
  const { yaw, pitch, distance } = clampOrbit({
    ...DEFAULT_ORBIT,
    yaw: number('yaw', degrees, DEFAULT_ORBIT.yaw),
    pitch: number('pitch', degrees, DEFAULT_ORBIT.pitch),
    distance: number('distance', 1, DEFAULT_ORBIT.distance),
  });
  const hour = Math.max(0, Math.min(24, number('hour', 1, NOON)));
  const weather = WEATHERS.find((w) => w === query.get('weather')) ?? 'clear';
  const quality = QUALITIES.find((q) => q === query.get('quality')) ?? 'high';
  const named = query.get('place') ?? '';
  const place = /^[a-z-]+$/.test(named) ? named : null;
  const inside = query.get('building') ?? '';
  const building = inside === '' ? null : /^\d+$/.test(inside) ? Number(inside) : inside;
  const at = query.has('x') || query.has('z');
  return { yaw, pitch, distance, quality, ui: query.get('ui') !== '0', place, x: number('x', 1, 0), z: number('z', 1, 0), at, deck: query.get('deck') === '1', as: query.has('as') ? Math.round(number('as', 1, 0)) : null, building, floor: Math.round(number('floor', 1, 0)), doors: ([1, 2, 3, 4] as const).find((v) => v === number('doors', 1, 0)) ?? DOORS_RULE, hour, weather, after: query.has('after') ? Math.max(0, number('after', 1, 0)) : null, open: /^[a-z-]+$/.exec(query.get('open') ?? '')?.[0] ?? null, carry: things(query.get('carry')), lay: things(query.get('lay')), choose: query.has('choose') ? number('choose', 1, 0) : null, torch: query.get('torch') === '1', lamp: query.has('lamp') ? query.get('lamp') === '1' : null, pose: (['sit', 'lie', 'worn'] as const).find((p) => p === query.get('pose')) ?? null, hud: (['play', 'body', 'asleep', 'dead', 'drive', 'drive-more'] as const).find((p) => p === query.get('hud')) ?? null, needs: STAGES.find((s) => s === query.get('needs')) ?? null, uses: (['water', 'cook'] as const).find((p) => p === query.get('use')) ?? null,
    hold: /^[a-z-]+$/.exec(query.get('hold') ?? '')?.[0] ?? null, wounds: woundsIn(query.get('wounds')), treated: query.get('treated') === '1', fever: Math.max(0, Math.min(1, number('fever', 1, 0))), foes: Math.max(0, Math.min(40, Math.round(number('foes', 1, 0)))), dead: Math.max(0, Math.min(60, Math.round(number('dead', 1, 0)))), fight: MOMENTS.find((m) => m === query.get('fight')) ?? null, treats: (['clean', 'bind', 'sew'] as const).find((t) => t === query.get('treats')) ?? null,
    climb: (['pane', 'ladder', 'rope', 'over', 'roof'] as const).find((c) => c === query.get('climb')) ?? null, share: Math.max(-1, Math.min(1, number('share', 1, 0))), glass: (['open', 'broken', 'padded'] as const).find((g) => g === query.get('glass')) ?? null,
    rounds: query.has('rounds') ? Math.max(0, Math.round(number('rounds', 1, 0))) : null, worn: things(query.get('worn')).map(([id]) => id), lock: /^[a-z-]+$/.exec(query.get('lock') ?? '')?.[0] ?? null, does: (['pick', 'force', 'key'] as const).find((d) => query.get(d) === '1') ?? null, vehicle: /^[a-z]+$/.test(query.get('vehicle') ?? '') ? { kind: query.get('vehicle') as string, ride: query.get('ride') === '1', turn: query.has('turn') ? number('turn', degrees, 0) : null, runs: query.get('engine') === '1', go: Math.max(0, Math.min(30, number('go', 1, 0))), wheel: Math.max(-1, Math.min(1, number('wheel', 1, 0))), damage: Math.max(0, Math.min(1, number('damage', 1, 0))), panes: Math.max(0, Math.min(3, Math.round(number('panes', 1, 0)))) } : null, far: query.has('far') ? Math.max(0.6, Math.min(80, number('far', 1, 3))) : null };
}
