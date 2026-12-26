import type { Goods } from '../goods.ts';
import { STORE_GOODS, STORES, type Stores } from '../works.ts';
import { piece, type Piece, store } from './kit.ts';

/** Industry: racks and what lies on them, machines, lorries, animals and plants. */
const STEELS = ['metal 2', 'tile 2', 'green 0', 'blue 1'] as const;
const MACHINE = ['green 1', 'blue 1', 'tile 2', 'yellow 1'] as const;
const WARN = ['yellow 1', 'warmLight 0', 'red 1'] as const;
const CARS = ['paint 2', 'metal 2', 'metal 0', 'asphalt 0', 'red 1', 'blue 1', 'green 0', 'plaster 1'] as const;
const LORRIES = ['paint 2', 'blue 1', 'green 1', 'red 1'] as const;
const machine = (wide: number, deep: number, high: number, finishes: readonly string[] = MACHINE, holds: Goods | null = null): Piece => piece('machine', wide, deep, high, 'own', finishes, { stand: 'front', ...(holds ? { holds: true, goods: holds } : {}) });

type Loads = { [K in `rack-${Stores}` | `rack-${Stores}-low` | `pallet-${Stores}`]: Piece };
/** For each kind of goods a high rack, a low one and a pallet on the floor. The colour is that of the beams. */
const LOADS = Object.fromEntries(STORES.flatMap((s): [string, Piece][] => [
  [`rack-${s}`, store(2.7, 1.1, 4.6, 'own', ['warmLight 0', 'yellow 1', 'red 1'], { goods: STORE_GOODS[s] })],
  [`rack-${s}-low`, store(2.7, 1.1, 2.7, 'own', ['warmLight 0', 'yellow 1', 'red 1'], { goods: STORE_GOODS[s] })],
  [`pallet-${s}`, piece('storage', 1.2, 1, s === 'chemicals' ? 1.05 : 1.35, 'own', ['wood 2', 'plaster 1'], { holds: true, goods: STORE_GOODS[s], stand: 'any' })],
])) as Loads;

export const WORKS_PIECES = {
  ...LOADS,
  // About the hall.
  'pallets-empty': piece('decor', 1.2, 1, 1.05, 'own', ['wood 2', 'plaster 1']),
  forklift: piece('engine', 1.15, 2.75, 2.15, 'own', ['yellow 1', 'warmLight 0', 'red 1'], { stand: 'any', holds: true, goods: 'tools' }),
  'jack-pallet': piece('decor', 0.6, 1.4, 1.22, 'own', ['yellow 1', 'red 1', 'blue 1']),
  charger: piece('machine', 0.7, 0.45, 1.35, 'own', ['yellow 1', 'tile 2'], { stand: 'front' }),
  wrapper: piece('machine', 1.6, 2.2, 2.25, 'own', ['blue 1', 'yellow 1'], { stand: 'any' }),
  'lines-floor': piece('decor', 2.8, 2.2, 0.012, 'own', ['yellow 1', 'paint 2'], { flat: true }),
  'post-guard': piece('decor', 1.2, 0.16, 0.5, 'own', ['yellow 1', 'warmLight 0']),
  'fence-mesh': piece('wall', 1.5, 0.06, 2.1, 'own', STEELS),
  'glass-inner': piece('decor', 1.4, 0.04, 1, 'own', ['paint 2', 'metal 3'], { hangs: 1 }),
  'board-safety': piece('decor', 0.9, 0.03, 0.7, 'own', ['yellow 1', 'green 1'], { hangs: 1.3 }),
  'board-shifts': piece('decor', 1.5, 0.05, 1, 'own', ['metal 3', 'wood 2'], { hangs: 0.95 }),
  'bin-scrap': piece('storage', 1.6, 1.1, 1, 'own', ['blue 1', 'green 0', 'warmLight 0'], { holds: true, goods: 'materials', stand: 'any' }),
  'panel-control': machine(0.8, 0.45, 1.6, ['tile 2', 'metal 3']),
  compressor: machine(1.35, 0.65, 1.3, ['blue 1', 'red 1', 'green 0']),
  'drum-oil': piece('storage', 0.6, 0.6, 0.9, 'own', ['blue 1', 'red 1', 'asphalt 1', 'green 0'], { holds: true, goods: 'fuel', stand: 'any', show: true }),
  conveyor: piece('machine', 2, 0.75, 0.95, 'own', ['metal 2', 'blue 1', 'green 1'], { stand: 'any' }),
  // What a base is built from.
  'stack-timber': piece('storage', 3, 1.05, 1.1, 'own', ['wood 2', 'plaster 1'], { holds: true, goods: 'materials', stand: 'any' }),
  'stack-steel': piece('storage', 2.4, 1.1, 0.7, 'own', ['metal 2', 'metal 3'], { holds: true, goods: 'materials', stand: 'any' }),
  'stack-pipes': piece('storage', 3, 0.95, 1, 'own', ['metal 3', 'warmLight 0', 'tile 2'], { holds: true, goods: 'materials', stand: 'any' }),
  'stack-cement': piece('storage', 1.2, 1, 1.15, 'own', ['plaster 2', 'tile 3'], { holds: true, goods: 'materials', stand: 'any' }),
  'stack-bricks': piece('storage', 1.1, 1, 0.95, 'own', ['brick 2', 'brick 1'], { holds: true, goods: 'materials', stand: 'any' }),
  'rack-bars': store(3, 0.75, 2.2, 'own', ['blue 1', 'green 0', 'red 1'], { goods: 'materials' }),
  // Machines, by what they make.
  lathe: machine(2.2, 0.95, 1.5),
  'press-metal': machine(1.5, 1.4, 2.6),
  'bench-weld': piece('machine', 1.6, 0.8, 1.35, 'own', ['metal 1', 'metal 2'], { stand: 'front', holds: true, goods: 'tools' }),
  'press-print': machine(4.2, 1.6, 1.8, ['tile 3', 'blue 1', 'paint 2']),
  guillotine: machine(1.5, 1.5, 1.5, ['tile 2', 'green 1']),
  vat: machine(1.5, 1.5, 2.5, ['metal 3', 'paint 2'], 'food'),
  'oven-tunnel': machine(3.6, 1.4, 1.85, ['metal 3', 'paint 2'], 'food'),
  'bench-sew': piece('machine', 1.2, 0.65, 1.2, 'own', ['paint 2', 'tile 3', 'wood 2'], { stand: 'any' }),
  'table-cutting': piece('table', 3, 1.5, 1.15, 'own', ['wood 2', 'paint 2'], { stand: 'any', holds: true, goods: 'clothes' }),
  'rack-cloth': store(1.8, 0.6, 1.8, 'own', ['metal 2', 'blue 1'], { goods: 'clothes' }),
  moulder: machine(4.2, 1.35, 2.1, ['paint 2', 'green 1', 'blue 1']),
  'bench-solder': piece('machine', 1.5, 0.75, 1.55, 'own', ['tile 3', 'blue 2'], { stand: 'any', holds: true, goods: 'electronics' }),
  'placer-parts': machine(2.1, 1.35, 1.55, ['paint 2', 'tile 3'], 'electronics'),
  'saw-table': machine(1.8, 1.3, 1.15, ['green 1', 'blue 1', 'metal 2']),
  'saw-band': machine(0.9, 0.8, 2.05, ['green 1', 'blue 1']),
  planer: machine(1.9, 1, 1.25, ['green 1', 'metal 2']),
  // Cars and those who mend them.
  'car-saloon': piece('engine', 1.78, 4.4, 1.44, 'own', CARS, { holds: true, goods: 'tools', stand: 'any' }),
  'car-hatch': piece('engine', 1.72, 3.9, 1.5, 'own', CARS, { holds: true, goods: 'tools', stand: 'any' }),
  'car-boxy': piece('engine', 1.48, 3.4, 1.72, 'own', CARS, { holds: true, goods: 'tools', stand: 'any' }),
  'car-tall': piece('engine', 1.8, 4.4, 1.7, 'own', CARS, { holds: true, goods: 'fuel', stand: 'any', show: true }),
  'car-van': piece('engine', 1.72, 4.4, 1.95, 'own', LORRIES, { holds: true, goods: 'tools', stand: 'any', show: true }),
  /** On a lift with two posts, high enough to stand under. */
  'car-lifted': piece('engine', 2.9, 4.4, 3.1, 'own', CARS, { holds: true, goods: 'tools', stand: 'any' }),
  'lift-car': piece('machine', 2.9, 1.1, 2.75, 'own', WARN, { stand: 'any' }),
  'pit-inspection': piece('decor', 1.1, 4.2, 0.012, 'own', ['yellow 1', 'warmLight 0'], { flat: true }),
  'rack-tyres': store(1.8, 0.55, 2, 'own', ['metal 2', 'red 1', 'blue 1'], { goods: 'tools' }),
  'changer-tyres': machine(0.95, 0.9, 1.5, ['red 1', 'blue 1', 'yellow 1']),
  'crane-engine': piece('decor', 1, 1.5, 1.95, 'own', ['red 1', 'yellow 1', 'blue 1']),
  lorry: piece('engine', 2.4, 7.4, 3.1, 'own', LORRIES, { holds: true, goods: 'fuel', stand: 'any', show: true }),
  bus: piece('engine', 2.5, 9.6, 3.05, 'own', ['red 1', 'green 1', 'blue 1', 'yellow 1'], { holds: true, goods: 'fuel', stand: 'any', show: true }),
  'pump-fuel': piece('machine', 0.85, 0.55, 1.75, 'own', ['red 1', 'yellow 1', 'green 1'], { stand: 'front', holds: true, goods: 'fuel' }),
  'tank-fuel': piece('storage', 2, 1.05, 1.55, 'own', ['green 0', 'paint 2', 'metal 2'], { holds: true, goods: 'fuel', stand: 'any', show: true }),
  'cans-fuel': store(0.9, 0.42, 1.25, 'own', ['metal 2', 'red 1'], { goods: 'fuel' }),
  'brush-wash': piece('machine', 0.95, 0.95, 2.7, 'own', ['blue 2', 'red 1', 'green 1']),
  'board-keys': piece('decor', 1, 0.08, 0.8, 'own', ['wood 2', 'metal 3'], { hangs: 1.05 }),
  // Farms.
  'stall-cow': piece('decor', 1.4, 2.4, 1.35, 'own', ['metal 3', 'wood 2']),
  trough: piece('storage', 2, 0.6, 0.62, 'own', ['metal 3', 'metal 2'], { holds: true, goods: 'food', stand: 'any' }),
  'bales-hay': piece('storage', 1.6, 1, 1.45, 'own', ['yellow 1', 'plaster 1'], { holds: true, goods: 'food', stand: 'any' }),
  tractor: piece('engine', 1.9, 3.4, 2.5, 'own', ['green 1', 'red 1', 'blue 1'], { holds: true, goods: 'fuel', stand: 'any', show: true }),
  'bench-plants': piece('storage', 2.4, 1.1, 1.25, 'own', ['metal 3', 'wood 2'], { holds: true, goods: 'food', stand: 'any' }),
  'bench-seedlings': piece('storage', 2.4, 1.1, 0.98, 'own', ['metal 3', 'wood 2'], { holds: true, goods: 'food', stand: 'any' }),
  'ladder-tank': piece('decor', 0.6, 0.18, 2.9, 'own', ['metal 3', 'yellow 1'], { hangs: 0.05 }),
  'hatch-tank': piece('machine', 1.1, 0.4, 1.3, 'own', ['metal 2', 'red 0'], { stand: 'front' }),
} as const satisfies Record<string, Piece>;
