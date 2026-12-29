import { writeFileSync } from 'node:fs';
import { CRASH, RUNS_DOWN, THROWN, VEHICLE_KINDS, VEHICLES } from '../src/content/vehicles.ts';
import { createRng } from '../src/core/rng.ts';
import { freshBody, isDead, passed } from '../src/sim/body/body.ts';
import { hurt } from '../src/sim/body/body.ts';
import { wounded } from '../src/sim/body/wounds.ts';
import { battered, killsFrom, runsInto, thrown } from '../src/sim/vehicle/crash.ts';
import type { Condition } from '../src/sim/vehicle/found.ts';
import { foundLike } from '../src/sim/vehicle/found.ts';
import { RECORDED } from '../tests/helpers/landmarks.ts';
import { fleetOf } from '../tests/helpers/fleet.ts';
import { driveIn } from '../tests/helpers/motoring.ts';

/**
 * What driving comes to in numbers, with no screen, for tuning `src/content/vehicles.ts`:
 * `node scripts/drives.ts [table|crash|found|street]`. How far a tank goes and how they pull away; what a crash costs
 * the machine and whoever sits in it, over 2,000 of each; how vehicles are found by what happened there; and what a
 * drive through a street full of the turned brings after one. All of it takes about a minute. With `write` last it is
 * kept for `scripts/driving-gallery.ts`.
 */
const [what = 'all'] = process.argv.slice(2);
const WHOLE: Condition = { locked: false, key: 'in', wired: false, fuel: 20, battery: true, flat: 0, engine: 1, glass: 0 };
const pc = (n: number): string => `${Math.round(n * 100)}%`;
const out: Record<string, { head: string[]; rows: string[][] }> = {};
const table = (name: string, head: string[], rows: string[][]): void => {
  out[name] = { head, rows };
  console.log(`\n${name}\n| ${head.join(' | ')} |\n|${'---|'.repeat(head.length)}`);
  for (const r of rows) console.log(`| ${r.join(' | ')} |`);
};

if (what === 'all' || what === 'table') {
  table('What each is', ['', 'Top km/h', 's to 10 m/s', 'm to stop from its top', 'turning circle m', 'Tank l', 'km on a full tank at 30 km/h', 'minutes of play on it', 'puts all of them down from km/h'], VEHICLE_KINDS.map((k) => {
    const f = VEHICLES[k];
    let [v, t] = [0, 0];
    while (v < Math.min(10, f.top * 0.9) && t < 60) [v, t] = [v + f.gains * (1 - (v / f.top) ** 2 * 0.85) * 0.01, t + 0.01];
    const pace = Math.min(30 / 3.6, f.top);
    // An hour of the game is a hundred seconds of play.
    const each = f.each + (1000 / pace / 100) * f.idles;
    const km = f.tank / each;
    return [k, `${Math.round(f.top * 3.6)}`, f.top * 0.9 < 10 ? `${t.toFixed(1)} (to ${(f.top * 0.9).toFixed(1)})` : t.toFixed(1), (f.top ** 2 / 2 / f.brakes).toFixed(0), (f.circle * 2).toFixed(1), `${f.tank}`, f.tank === 0 ? '-' : km.toFixed(0), f.tank === 0 ? '-' : ((km * 1000) / pace / 60).toFixed(0), `${Math.round(killsFrom(f) * 3.6)}`];
  }));
}
if (what === 'all' || what === 'crash') {
  const rows: string[][] = [];
  for (const kind of ['saloon', 'van', 'motorbike', 'bicycle'] as const) for (const kmh of kind === 'bicycle' ? [15, 22] : [15, 25, 35, 50, 65]) {
    const f = VEHICLES[kind];
    if (kmh / 3.6 > f.top + 0.2) continue;
    const N = 2000;
    let [engine, wrecks, glass, tyres, unhurt, died, harm, bones] = [0, 0, 0, 0, 0, 0, 0, 0];
    for (let n = 0; n < N; n++) {
      const luck = createRng(n).fork('crash', kind, kmh);
      const now = battered(f, WHOLE, kmh / 3.6, 1, luck);
      engine += now.engine;
      if (now.engine <= 0) wrecks++;
      if (now.glass) glass++;
      if (now.flat) tyres++;
      const own = thrown(f, kmh / 3.6, luck);
      let body = freshBody();
      if (own.health > 0) body = hurt(body, own.health);
      for (const w of own.wounds) body = wounded(body, w, 0);
      if (own.wounds.length === 0 && own.health === 0) unhurt++;
      if (isDead(body)) died++;
      harm += 1 - body.health;
      if (own.wounds.some((w) => w.kind === 'break' || w.kind === 'deep')) bones++;
    }
    rows.push([kind, `${kmh}`, pc(engine / N), pc(wrecks / N), f.is === 'car' ? pc(glass / N) : '-', pc(tyres / N), pc(unhurt / N), pc(harm / N), pc(bones / N), pc(died / N)]);
  }
  table('Into a wall', ['', 'km/h', 'Engine left', 'Wrecked', 'Windscreen gone', 'A tyre flat', 'Not hurt', 'Health lost', 'Deep wound or bone', 'Dead at once'], rows);
  table('Into one of the turned', ['', 'km/h', 'Harm (they take 78 to 128)', 'It', 'Pace kept', 'Engine lost each'], (['saloon', 'van', 'motorbike', 'scooter', 'bicycle'] as const).flatMap((kind) => [8, 15, 30, 50].filter((k) => k / 3.6 <= VEHICLES[kind].top).map((kmh) => {
    const r = runsInto(VEHICLES[kind], kmh / 3.6);
    return [kind, `${kmh}`, r.harm.toFixed(0), r.does, pc(r.keeps), pc(RUNS_DOWN.engine * (kmh / 3.6))];
  })));
}
if (what === 'all' || what === 'found') {
  const N = 6000;
  table('How a car is found', ['What happened there', 'Open', 'Key in it', 'Key beside it', 'Litres in the tank', 'As good as dry', 'Flat battery, day 1', 'day 14', 'A flat tyre'], (['none', 'early', 'shut', 'hurry', 'turned', 'died'] as const).map((story) => {
    const all = Array.from({ length: N }, (_, n) => foundLike(5, `car@${n},1`, 'saloon', story, 0));
    const later = Array.from({ length: N }, (_, n) => foundLike(5, `car@${n},1`, 'saloon', story, 14));
    const of = (list: Condition[], test: (c: Condition) => boolean): string => `${((100 * list.filter(test).length) / N).toFixed(1)}%`;
    return [story, of(all, (c) => !c.locked), of(all, (c) => c.key === 'in'), of(all, (c) => c.key === 'by'), (all.reduce((a, c) => a + c.fuel, 0) / N).toFixed(1), of(all, (c) => c.fuel < 1), of(all, (c) => !c.battery), of(later, (c) => !c.battery), of(all, (c) => c.flat > 0)];
  }));
  table('What stands in each landmark', ['', ...VEHICLE_KINDS, 'all'], RECORDED.map((name) => {
    const { all } = fleetOf(name);
    return [name, ...VEHICLE_KINDS.map((k) => `${all.filter((v) => v.kind === k).length}`), `${all.length}`];
  }));
}
if (what === 'all' || what === 'street') {
  // Four hours in, through the middle of a town: on foot, on a bicycle and in a car, along the same road and for the same time.
  const rows: string[][] = [];
  for (const name of ['levittown', 'digbeth', 'shibuya-crossing'] as const) for (const kind of ['on foot', 'bicycle', 'scooter', 'saloon'] as const) {
    const place = driveIn(name, { x: 0, z: 0 }).place;
    const s = [...place.streets].filter((o) => (o.cls === 'main' || o.cls === 'street') && o.level === 'ground').map((o) => ({ o, long: Math.hypot((o.pts[2] as number) - (o.pts[0] as number), (o.pts[3] as number) - (o.pts[1] as number)), off: Math.hypot(o.pts[0] as number, o.pts[1] as number) })).filter((o) => o.long > 55 && o.off < 150).sort((a, b) => a.off - b.off)[0]?.o;
    if (!s) continue;
    const [ax, az, bx, bz] = s.pts as [number, number, number, number];
    const from = { x: ax + (bx - ax) * 0.12, z: az + (bz - az) * 0.12, turn: Math.atan2(bz - az, bx - ax) };
    const d = driveIn(name, from, { empty: undefined as never, before: (spread) => spread.turned.forEach((_, i) => i >= place.buildings.length && (spread.turned[i] = 2)) });
    if (kind !== 'on foot') d.sit(kind, from);
    let [after, most, met] = [0, 0, 0];
    d.play(24, () => ({ wheel: 0, pedal: (d.motoring.motion()?.speed ?? 0) < 6 ? 1 : 0 }), () => {
      after = d.scene.crowd.bodies.filter((b) => b.state === 'hunting' || b.state === 'drawn' || b.state === 'beating').length;
      most = Math.max(most, after);
      met = Math.max(met, d.scene.crowd.dead.lying.length);
    });
    rows.push([name, kind, `${d.scene.crowd.bodies.length}`, `${most}`, `${met}`, kind === 'on foot' ? '-' : d.motoring.aboard() ? pc(d.fleet.stateOf(d.motoring.aboard() as never).engine) : 'thrown off']);
  }
  table('What comes of the noise: 24 seconds along one road, two of them in every stretch of street', ['', '', 'Near', 'Come or hunt at the most', 'Run down', 'Engine left'], rows);
}
void [CRASH, THROWN, passed];
if (process.argv.includes('write')) writeFileSync('scripts/driving-numbers.json', `${JSON.stringify(out, null, 1)}\n`);
