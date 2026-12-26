import type { PieceId } from '../furniture.ts';
import { back, centred, counters, deep, g, instead, may, maybe, one, type Part, type Pattern, type Role, row, run, single, table, wide, with_ } from './kit.ts';

/** Firms: a floor of desks looks different for whoever draws, sells by telephone or goes to court. */

/** Desks face to face with a chair at each place. Between two chairs somebody else gets to the drawers. */
const bench = (id: 'bench-four' | 'bench-six', chair: PieceId = 'chair-task'): Part[] => {
  const n = id === 'bench-four' ? 2 : 3;
  const aside = (i: number): number => (n === 3 ? 0 : i === 0 ? -0.07 : 0.07);
  return [{ piece: id, u: 0, v: 0, turn: 0 }, ...Array.from({ length: n }, (_, i) => (wide(id) * (i + 0.5)) / n - wide(id) / 2).flatMap((u, i): Part[] => [
    may({ piece: chair, u: u + aside(i), v: deep(id) / 2 + 0.2 + deep(chair) / 2, turn: 2 }), may({ piece: chair, u: u + aside(i), v: -deep(id) / 2 - 0.2 - deep(chair) / 2, turn: 0 }),
  ])];
};
/** One desk at the wall. */
const place = (on: PieceId | null = 'computer', chair: PieceId = 'chair-task'): Part[] => [{ piece: 'desk-office', u: 0, v: 0.35, turn: 0 }, ...(on ? [may({ piece: on, u: 0.1, v: 0.22, turn: 0, y: 0.74 })] : []), may({ piece: chair, u: 0.24, v: 1, turn: 2 }), may({ piece: 'pedestal', u: 0.95, v: 0.27, turn: 0 })];
const corner = (side: 1 | -1 = 1): Part[] => [{ piece: 'desk-corner', u: 0, v: 0.75 * side, turn: side > 0 ? 0 : 2 }, may({ piece: 'chair-task', u: 0.2 * side, v: 1.12 * side, turn: side > 0 ? 2 : 0 })];
/** Whoever works here looks at the door, with the wall behind them and two chairs before the desk. */
const boss = (chairs: 0 | 1 | 2, on: PieceId | null = 'computer', backs: PieceId | null = null): Part[] => {
  const v = (backs ? deep(backs) : 0) + 1.42;
  return [
    { piece: 'desk-boss', u: 0, v, turn: 2 }, may({ piece: 'chair-boss', u: 0, v: v - 0.86, turn: 0 }),
    ...(on ? [may({ piece: on, u: -0.45, v: v + 0.1, turn: 2, y: 0.77 })] : []),
    ...Array.from({ length: chairs }, (_, i): Part => may({ piece: 'chair-pad', u: chairs === 1 ? 0 : i * 0.9 - 0.45, v: v + 0.78, turn: 2 })),
    ...(backs ? [-1, 0, 1].map((k): Part => may({ piece: backs, u: k * (wide(backs) + 0.004), v: deep(backs) / 2, turn: 0 })) : []),
  ];
};
/** A chair stands so far aside that one gets to the desk beside it. */
const SIDE = 0.31;
const pairOf = (id: PieceId, chair: PieceId, gap = 0.02): Part[] => [
  { piece: id, u: 0, v: deep(id) / 2 + gap / 2, turn: 0 }, { piece: id, u: 0, v: -deep(id) / 2 - gap / 2, turn: 2 },
  may({ piece: chair, u: SIDE, v: deep(id) + gap / 2 + deep(chair) / 2 + 0.02, turn: 2 }), may({ piece: chair, u: -SIDE, v: -deep(id) - gap / 2 - deep(chair) / 2 - 0.02, turn: 0 }),
];
/** Seats around a low table. */
const lounge = (low: PieceId = 'table-coffee', sofa: PieceId = 'sofa-block'): Part[] => [
  { piece: sofa, u: 0, v: deep(sofa) / 2, turn: 0 }, may({ piece: low, u: 0, v: deep(sofa) + 0.4 + deep(low) / 2, turn: 0 }),
  may({ piece: 'seat-block', u: -0.5, v: deep(sofa) + 0.85 + deep(low) + 0.4, turn: 2 }), may({ piece: 'seat-block', u: 0.5, v: deep(sofa) + 0.85 + deep(low) + 0.4, turn: 2 }),
];
const drawing: Part[] = [{ piece: 'table-drawing', u: 0, v: 0, turn: 0 }, may({ piece: 'stool-round', u: 0.1, v: 0.78, turn: 2 })];
/** A large table that one walks around, with samples or a model on it. */
const large = (id: PieceId, chair: PieceId, each: number): Part[] => centred(table(id, chair, [each, each, 0, 0]));
const screened = (id: PieceId, chair: PieceId, sides: readonly [number, number, number, number]): Part[] => table(id, chair, sides, 0.9);
/** Where one works standing up. */
const high: Part[] = [{ piece: 'desk-high-work', u: 0, v: 0, turn: 0 }, may({ piece: 'monitor-two', u: 0, v: -0.18, turn: 0, y: 1.08 })];
const booths = (n: number): Part[][] => run('box-phone', n);
/** With so many of its chairs at least: every other one first, so that they are not all at one side. */
const seated = (parts: readonly Part[], least: number): Part[] => {
  let n = 0;
  return parts.map((p) => (p.may && n++ % 2 === 0 && n / 2 <= least ? { piece: p.piece, u: p.u, v: p.v, turn: p.turn } : p));
};
const meet = (n: 'four' | 'eight' | 'long', chair: PieceId, ends: 0 | 1 = 1): Part[] => seated(centred(table(`table-meet-${n}`, chair, n === 'four' ? [2, 2, 0, 0] : n === 'eight' ? [4, 4, ends, 0] : [6, 6, ends, 0])), n === 'four' ? 1 : n === 'eight' ? 3 : 5);
const desk = (id: PieceId, n: number, backs: readonly PieceId[] = []): Part[][] => counters(id, n, { gap: 1, back: backs });

/** In a narrow room the table stands at the wall, with nobody behind it. */
const AT_WALL = instead('wall', 'table', seated(table('table-meet-four', 'chair-pad', [2, 0, 1, 1]), 2), seated(table('table-small', 'chair-pad', [1, 0, 1, 1]), 2));
const LOUNGE = [lounge(), lounge('table-round-low')] as const;
/** What stands where no desk may: far from the windows. */
const INNER: readonly (readonly Part[])[] = [meet('four', 'chair-pad'), LOUNGE[0], back('cabinet-low'), LOUNGE[1], [{ piece: 'planter-row', u: 0, v: 0, turn: 0 }]];

export const OFFICE_PATTERNS: Partial<Record<Role, readonly Pattern[]>> = {
  'office-lobby': [
    { name: 'gates before the lifts', groups: [g('facing', ...desk('desk-lobby', 1), ...desk('desk-front', 1)), maybe('blank', one('board-tenants')), maybe('wall', LOUNGE[0]), maybe('wall', LOUNGE[1], one('sofa-block')), maybe('corner', one('plant-tall')), maybe('corner', one('plant-tall')), maybe('blank', one('screen-info')), maybe('middle', gates(4), gates(3), gates(2)), maybe('wall', one('planter-row')), maybe('middle', lounge('table-round-low'))] },
    { name: 'sofas at the glass', groups: [g('blank', ...desk('desk-lobby', 1), ...desk('desk-front', 1)), g('glass', LOUNGE[1], one('sofa-block')), maybe('glass', LOUNGE[0], row('seat-block', 'side-table', 'seat-block')), maybe('blank', one('board-tenants')), maybe('corner', one('plant-tall')), maybe('blank', one('picture')), maybe('middle', gates(3), gates(2))] },
    { name: 'an old house of offices', groups: [g('blank', ...desk('desk-lobby', 1, ['mail-slots']), ...desk('desk-front', 1, ['mail-slots'])), maybe('blank', ...run('panel-wood', 4)), maybe('blank', one('board-tenants')), g('wall', row('armchair', 'side-table?', 'armchair'), one('armchair')), maybe('corner', one('umbrella-stand')), maybe('corner', one('plant-tall')), maybe('blank', one('clock'))] },
    { name: 'plants and benches', groups: [g('blank', ...desk('desk-lobby', 1), ...desk('desk-front', 1)), maybe('blank', one('board-tenants')), maybe('wall', ...run('planter-row', 3)), maybe('wall', ...run('bench-wait', 2)), maybe('corner', one('water-cooler')), maybe('blank', one('screen-wall-wide'))], rows: { units: [[{ piece: 'bench-wait', u: 0, v: 0.3, turn: 0 }, may({ piece: 'planter-row', u: 0, v: -0.2, turn: 0 })]], aisle: 1.8, end: 1.6, front: 3, most: 1, only: 2 } },
  ],
  'floor-open': [
    { name: 'benches of six', groups: [maybe('door', ...desk('desk-front', 1)), g('blank', ...run('cabinet-low', 5)), maybe('blank', one('printer-large'), one('copier')), maybe('blank', ...booths(2)), maybe('corner', one('plant-tall')), maybe('corner', one('water-cooler')), maybe('blank', one('whiteboard'))], rows: { units: [bench('bench-six')], aisle: 1.25, end: 1.1, gap: 14, lie: 'in' }, fill: [bench('bench-six'), bench('bench-four'), ...INNER] },
    { name: 'benches of four and planters', groups: [maybe('door', LOUNGE[0], one('sofa-block')), g('blank', ...run('cabinet-low', 4)), maybe('blank', ...run('cabinet-high', 3)), maybe('blank', one('printer-large'), one('copier')), maybe('corner', one('plant-tall'))], rows: { units: [bench('bench-four'), [{ piece: 'planter-row', u: 0, v: 0, turn: 1 }]], aisle: 1.25, end: 1, lie: 'across' }, fill: [bench('bench-four'), ...INNER] },
    { name: 'corner desks', groups: [maybe('door', ...desk('desk-front', 1)), g('blank', ...run('cabinet-high', 4)), maybe('glass', ...run('cabinet-low', 3)), maybe('blank', one('copier')), maybe('blank', one('board-pins')), maybe('corner', one('plant-tall')), maybe('corner', one('coat-stand'))], rows: { units: [with_(corner(1), ...corner(-1))], aisle: 1, end: 0.9 }, fill: [with_(corner(1), ...corner(-1)), pairOf('desk-office', 'chair-task'), ...INNER] },
    { name: 'desks and dividers', groups: [g('blank', ...run('filing-cabinet', 6)), maybe('blank', ...run('cabinet-high', 3)), maybe('blank', one('copier')), maybe('blank', one('clock')), maybe('corner', one('water-cooler'))], rows: { units: [with_(cubes(), may({ piece: 'divider', u: -0.8, v: 0.75, turn: 1 }), may({ piece: 'divider', u: -0.8, v: -0.75, turn: 1 }))], aisle: 1, end: 0.9, lie: 'across' }, fill: [cubes(), ...INNER] },
    { name: 'a few and their papers', size: [0, 70], groups: [g('glass', place(), one('desk-office')), maybe('wall', place()), maybe('wall', place('papers')), g('blank', ...run('cabinet-low', 3)), maybe('blank', one('copier')), maybe('corner', one('plant-tall'))], fill: [bench('bench-four'), pairOf('desk-office', 'chair-task')] },
  ],
  'floor-studio': [
    { name: 'drawing tables', groups: [g('blank', ...run('rolls-plans', 3)), g('blank', ...run('rack-samples', 3)), maybe('blank', one('plotter')), maybe('blank', one('board-pins')), maybe('blank', one('board-pins')), maybe('middle', single('table-model')), maybe('corner', one('plant-tall'))], rows: { units: [drawing], aisle: 1.1, end: 1, lie: 'across' }, fill: [drawing, large('table-long', 'stool-round', 3), single('table-model'), LOUNGE[1], back('rack-samples')] },
    { name: 'around one long table', groups: [g('middle', large('table-meet-long', 'stool-round', 5), large('table-meet-eight', 'stool-round', 3)), maybe('middle', single('table-model')), g('blank', ...run('rack-samples', 4)), maybe('blank', one('plotter')), maybe('blank', one('board-pins')), maybe('blank', one('rolls-plans')), maybe('corner', one('easel'))], rows: { units: [bench('bench-four')], aisle: 1.3, end: 1.2 }, fill: [drawing, single('table-model'), high, LOUNGE[0], back('rack-samples')] },
    { name: 'models everywhere', groups: [maybe('door', single('table-model')), g('middle', single('table-model')), maybe('middle', single('table-model')), g('blank', ...run('rack-samples', 3)), maybe('blank', ...run('bookcase', 3)), maybe('blank', one('plotter')), maybe('blank', one('board-pins')), maybe('corner', one('easel'))], rows: { units: [large('table-meet-eight', 'stool-round', 3), drawing], aisle: 1.2, end: 1.1 }, fill: [large('table-long', 'stool-round', 2), drawing, single('table-model'), LOUNGE[1]] },
    { name: 'pinned up', groups: [g('blank', one('board-pins')), maybe('blank', one('board-pins')), g('blank', ...run('rolls-plans', 3)), maybe('blank', one('plotter')), maybe('glass', drawing.map((p) => ({ ...p, v: p.v + 0.5 }))), maybe('corner', one('dummy')), maybe('corner', one('plant-tall'))], rows: { units: [large('table-long', 'stool-round', 2)], aisle: 1.1, end: 1, lie: 'long' }, fill: [large('table-long', 'stool-round', 2), drawing, high, back('rack-samples'), LOUNGE[0]] },
  ],
  'floor-tech': [
    { name: 'clusters and sofas', groups: [maybe('door', LOUNGE[0], one('sofa-block')), g('blank', one('whiteboard')), maybe('blank', ...booths(2)), maybe('middle', single('football-table')), maybe('blank', one('snacks-machine')), maybe('corner', one('beanbag')), maybe('corner', one('beanbag')), maybe('corner', one('bike-one'))], rows: { units: [bench('bench-four'), LOUNGE[0].map((p) => ({ ...p, v: p.v - 1.2 }))], aisle: 1.3, end: 1.2 }, fill: [bench('bench-four'), LOUNGE[1], bench('bench-four'), high, meet('four', 'stool-round')] },
    { name: 'standing up', groups: [g('blank', one('whiteboard')), maybe('blank', one('whiteboard')), maybe('wall', LOUNGE[1], one('sofa-block')), maybe('blank', ...booths(2)), maybe('corner', one('plant-tall')), maybe('blank', one('drinks-machine')), maybe('corner', one('bike-one'))], rows: { units: [with_(highs())], aisle: 1.2, end: 1.1 }, fill: [highs(), bench('bench-four'), LOUNGE[0], meet('four', 'stool-round')] },
    { name: 'half a playground', groups: [g('middle', single('table-tennis'), single('football-table')), maybe('wall', LOUNGE[0]), g('blank', one('whiteboard')), maybe('blank', one('arcade')), maybe('blank', ...booths(1)), maybe('corner', one('beanbag')), maybe('corner', one('water-cooler'))], rows: { units: [bench('bench-six')], aisle: 1.3, end: 1.2 }, fill: [bench('bench-four'), LOUNGE[1], bench('bench-four'), high, meet('four', 'stool-round')] },
  ],
  'floor-calls': [
    { name: 'row after row', groups: [maybe('blank', one('screen-wall-wide')), g('blank', ...run('locker', 4)), maybe('corner', one('water-cooler')), maybe('blank', one('clock')), maybe('blank', one('whiteboard'))], rows: { units: [pairOf('desk-calls', 'chair-task')], aisle: 0.95, end: 0.95, gap: 9, lie: 'across' }, fill: [pairOf('desk-calls', 'chair-task'), LOUNGE[1], back('locker')] },
    { name: 'before the numbers', groups: [g('blank', one('screen-wall-wide')), maybe('blank', one('screen-wall-wide')), maybe('blank', ...run('locker', 5)), maybe('door', place()), maybe('corner', one('fan'))], rows: { units: [pairOf('desk-calls', 'chair-office')], aisle: 1, end: 1, gap: 7.5, lie: 'in' }, fill: [pairOf('desk-calls', 'chair-office'), LOUNGE[0]] },
    { name: 'someone listens in', groups: [g('wall', boss(0), place()), g('blank', ...run('locker', 3)), maybe('blank', one('whiteboard')), maybe('blank', one('notice')), maybe('corner', one('drinks-machine')), maybe('corner', one('plant-tall'))], rows: { units: [pairOf('desk-calls', 'chair-task')], aisle: 0.95, end: 1, gap: 12, lie: 'long' }, fill: [pairOf('desk-calls', 'chair-task'), back('locker')] },
  ],
  'hall-cells': [
    { name: 'a desk and two chairs', groups: [g('door', ...desk('desk-front', 1), place()), maybe('wall', row('chair-pad', 'chair-pad', 'side-table?')), maybe('corner', one('plant-tall')), maybe('blank', one('copier')), maybe('blank', one('notice'))], fill: [cubes(), meet('four', 'chair-pad'), LOUNGE[1], back('cabinet-low')] },
    { name: 'cabinets along the wall', groups: [maybe('door', ...desk('desk-front', 1)), g('blank', ...run('cabinet-low', 3)), maybe('blank', ...run('cabinet-low', 2)), maybe('blank', one('clock')), maybe('corner', one('water-cooler')), maybe('corner', one('coat-stand'))], fill: [cubes(), meet('four', 'chair-pad'), LOUNGE[1], back('cabinet-low')] },
    { name: 'names on doors', groups: [g('wall', ...run('chairs-row', 1), one('chair-pad')), maybe('door', ...desk('desk-front', 1)), maybe('blank', one('mail-slots')), maybe('corner', one('plant-tall')), maybe('corner', one('umbrella-stand'))], fill: [cubes(), meet('four', 'chair-pad'), LOUNGE[1], back('cabinet-low')] },
  ],
  'hall-legal': [
    { name: 'panels and leather', groups: [maybe('blank', ...run('panel-wood', 4)), g('door', ...desk('desk-high', 1), ...desk('desk-front', 1)), maybe('wall', row('armchair', 'side-table', 'armchair'), one('armchair')), maybe('blank', ...run('bookcase-law', 3)), maybe('blank', ...run('panel-wood', 3)), maybe('corner', one('plant-tall'))], fill: [cubes(), back('bookcase-law'), LOUNGE[1], meet('four', 'chair-pad')] },
    { name: 'books to the ceiling', groups: [g('blank', ...run('bookcase-law', 5)), maybe('blank', ...run('bookcase-law', 4)), maybe('door', ...desk('desk-high', 1), ...desk('desk-front', 1)), maybe('wall', row('chair-pad', 'chair-pad')), maybe('blank', ...run('panel-wood', 2)), maybe('corner', one('umbrella-stand'))], fill: [cubes(), back('bookcase-law'), LOUNGE[1], meet('four', 'chair-pad')] },
    { name: 'a clock and a long wait', groups: [g('wall', ...run('sofa-three', 1), one('sofa-two')), maybe('blank', ...run('panel-wood', 5)), maybe('door', ...desk('desk-high', 1), ...desk('desk-front', 1)), maybe('blank', ...run('bookcase-law', 2)), maybe('blank', one('clock')), maybe('blank', one('picture-tall'))], fill: [cubes(), back('bookcase-law'), LOUNGE[1], meet('four', 'chair-pad')] },
  ],
  'hall-board': [
    { name: 'a front of its own', groups: [g('door', ...desk('desk-lobby', 1), ...desk('desk-front', 1)), maybe('wall', LOUNGE[0], one('sofa-three')), maybe('blank', ...run('panel-wood', 3)), maybe('corner', one('vase'), one('plant-tall')), maybe('blank', one('picture'))], fill: [LOUNGE[0], meet('four', 'chair-pad'), LOUNGE[1]] },
    { name: 'glass cases', groups: [g('blank', ...run('cupboard-glass', 3)), maybe('door', ...desk('desk-front', 1)), maybe('wall', row('armchair', 'table-round-low', 'armchair'), one('armchair')), maybe('blank', ...run('panel-wood', 2)), maybe('corner', one('plant-tall'))], fill: [LOUNGE[0], meet('four', 'chair-pad'), LOUNGE[1]] },
    { name: 'pictures of old men', groups: [g('blank', one('picture-tall')), maybe('blank', one('picture-tall')), maybe('blank', one('picture-tall')), maybe('wall', one('console')), maybe('wall', one('sofa-three')), maybe('blank', ...run('panel-wood', 4)), maybe('corner', one('plant-tall'))], fill: [LOUNGE[0], meet('four', 'chair-pad'), LOUNGE[1]] },
  ],
  'to-let': [
    { name: 'swept and empty', groups: [maybe('corner', one('box')), maybe('corner', one('ladders')), maybe('wall', one('table-folding'))] },
    { name: 'half painted', groups: [g('corner', one('ladders')), maybe('wall', one('wall-paint')), maybe('corner', one('boxes')), maybe('corner', one('mop')), maybe('middle', single('table-folding'))] },
    { name: 'what they left', groups: [g('corner', one('boxes')), maybe('wall', one('desk-office')), maybe('corner', one('chair-task')), maybe('blank', one('filing-cabinet')), maybe('corner', one('chairs-stacked')), maybe('blank', one('whiteboard')), maybe('corner', one('plant'))] },
  ],
  cell: [
    { name: 'at the window', groups: [g('glass', place(), one('desk-office')), maybe('blank', row('cabinet-high', 'cabinet-low?')), maybe('corner', one('coat-stand')), maybe('wall', one('chair-pad'))] },
    { name: 'facing the door', groups: [g('wall', boss(1), place()), maybe('blank', ...run('cabinet-low', 2)), maybe('corner', one('plant-tall'))] },
    { name: 'round the corner', groups: [g('corner', corner(1), place()), maybe('blank', ...run('bookcase', 2)), maybe('wall', one('chair-pad')), maybe('blank', one('whiteboard'))] },
    { name: 'two of them', groups: [g('wall', place(), one('desk-office')), maybe('facing', place('papers')), maybe('blank', one('cabinet-high')), maybe('corner', one('bin-paper'))] },
    { name: 'under papers', groups: [g('wall', place('papers'), one('desk-office')), g('blank', ...run('wall-files', 2)), maybe('corner', one('boxes')), maybe('blank', one('cabinet-low')), maybe('corner', one('book-pile'))] },
    { name: 'somewhere to talk', groups: [g('wall', place(), one('desk-office')), maybe('corner', one('armchair')), maybe('blank', one('sideboard')), maybe('corner', one('lamp-floor'))] },
    { name: 'thinks on the wall', groups: [g('glass', boss(1), place()), maybe('blank', one('whiteboard')), maybe('corner', one('table-round')), maybe('wall', one('bookcase-low'))] },
    { name: 'moving out', groups: [g('wall', one('desk-office')), maybe('corner', one('chair-task')), maybe('corner', one('boxes')), maybe('blank', one('filing-cabinet')), maybe('corner', one('boxes'))] },
  ],
  partner: [
    { name: 'books behind the desk', groups: [g('blank', boss(2, null, 'bookcase-law'), boss(2, null), place()), maybe('blank', ...run('bookcase-law', 2)), maybe('wall', row('armchair', 'side-table?', 'armchair?')), maybe('blank', ...run('panel-wood', 3)), maybe('corner', one('plant-tall'))] },
    { name: 'back to the view', groups: [g('glass', boss(2, 'lamp-table'), boss(1)), g('blank', ...run('bookcase-law', 3)), maybe('wall', one('sofa-two')), maybe('blank', ...run('panel-wood', 2)), maybe('corner', one('coat-stand'))] },
    { name: 'a table for clients', groups: [g('wall', boss(1), place()), maybe('middle', table('table-round', 'chair-pad', [1, 1, 1, 0])), maybe('blank', ...run('bookcase-law', 3)), maybe('blank', one('picture-tall')), maybe('blank', ...run('panel-wood', 2)), maybe('corner', one('plant'))] },
    { name: 'sits with whoever comes', groups: [g('wall', row('sofa-two', 'side-table?'), one('sofa-two')), g('glass', boss(1), place()), maybe('blank', one('sideboard')), maybe('blank', ...run('bookcase-law', 2)), maybe('corner', one('lamp-floor')), maybe('middle', single('rug'))] },
    { name: 'a corner of their own', groups: [g('corner', corner(1), boss(1), place()), maybe('wall', row('armchair', 'side-table?')), maybe('blank', one('cupboard-glass')), maybe('blank', ...run('panel-wood', 3)), maybe('corner', one('plant-tall'))] },
    { name: 'one table for everything', groups: [g('middle', table('table-meet-four', 'chair-pad', [1, 1, 1, 1]), table('table-round', 'chair-pad', [1, 1, 1, 1])), g('wall', place('papers'), one('desk-office')), maybe('blank', row('sideboard', 'cabinet-low?')), maybe('blank', one('picture-wide')), maybe('corner', one('coat-stand'))] },
    { name: 'three cases at once', groups: [g('wall', boss(2, 'papers'), place('papers')), g('blank', ...run('bookcase-law', 2)), maybe('blank', ...run('wall-files', 2)), maybe('corner', one('boxes')), maybe('corner', one('book-pile')), maybe('blank', ...run('panel-wood', 2))] },
  ],
  manager: [
    { name: 'a desk and two chairs', groups: [g('wall', boss(2), boss(1), place()), maybe('blank', row('cabinet-low', 'cabinet-low?')), maybe('wall', one('sofa-block')), maybe('corner', one('plant-tall')), maybe('blank', one('whiteboard'))] },
    { name: 'before the window', groups: [g('glass', boss(1), place()), maybe('middle', table('table-round', 'chair-pad', [1, 1, 0, 1])), maybe('blank', ...run('cabinet-high', 2)), maybe('corner', one('coat-stand')), maybe('blank', one('picture'))] },
    { name: 'round the corner', groups: [g('corner', corner(1), place()), g('wall', row('seat-block', 'side-table?', 'seat-block?'), one('chair-pad')), maybe('blank', ...run('bookcase', 2)), maybe('corner', one('plant-tall')), maybe('blank', one('clock'))] },
    { name: 'golf in the corner', groups: [g('wall', boss(2), boss(0), place()), maybe('blank', one('cupboard-glass')), maybe('wall', one('sofa-two')), maybe('corner', one('umbrella-stand')), maybe('blank', one('picture-tall')), maybe('corner', one('fish-tank'))] },
  ],
  boardroom: [
    { name: 'the long table', groups: [g('middle', seated(centred(table('table-board', 'chair-boss', [6, 6, 1, 0])), 5), seated(centred(table('table-meet-eight', 'chair-boss', [3, 3, 1, 0])), 3)), maybe('blank', one('screen-wall-wide')), maybe('blank', ...run('panel-wood', 4)), maybe('blank', row('sideboard', 'sideboard?')), maybe('corner', one('plant-tall'))] },
    { name: 'under portraits', groups: [g('middle', seated(centred(table('table-board', 'chair-office', [6, 6, 1, 0])), 5), seated(centred(table('table-meet-eight', 'chair-office', [3, 3, 1, 0])), 3)), maybe('blank', one('picture-tall')), maybe('blank', one('picture-tall')), maybe('blank', one('picture-tall')), maybe('blank', one('sideboard')), maybe('corner', one('flag-pole'))] },
    { name: 'far from each other', groups: [g('middle', seated(centred(table('table-meet-long', 'chair-boss', [5, 5, 0, 0])), 4), seated(centred(table('table-meet-eight', 'chair-boss', [3, 3, 0, 0])), 3)), g('blank', one('screen-wall-wide')), maybe('corner', one('chart-flip')), maybe('wall', one('sofa-block')), maybe('blank', one('cabinet-low'))] },
  ],
  'meeting-room': [
    { name: 'eight and a screen', groups: [maybe('middle', meet('eight', 'chair-office'), meet('eight', 'chair-office', 0), meet('four', 'chair-office')), AT_WALL, maybe('blank', one('screen-wall-wide')), maybe('corner', one('plant-tall')), maybe('corner', one('chart-flip'))] },
    { name: 'fourteen', size: [28, 99], groups: [maybe('middle', meet('long', 'chair-task'), meet('eight', 'chair-task')), g('blank', one('screen-wall-wide')), AT_WALL, maybe('blank', row('cabinet-low', 'cabinet-low?')), maybe('blank', one('whiteboard')), maybe('corner', one('plant-tall'))] },
    { name: 'four in a glass box', size: [0, 22], groups: [maybe('middle', meet('four', 'chair-pad'), centred(table('table-round', 'chair-pad', [1, 1, 1, 1]))), AT_WALL, maybe('blank', one('whiteboard')), maybe('blank', one('screen-wall-wide'))] },
    { name: 'against the wall', groups: [g('wall', screened('table-meet-four', 'chair-task', [2, 2, 0, 1]), table('table-meet-four', 'chair-task', [2, 0, 1, 1])), AT_WALL, maybe('blank', one('whiteboard')), maybe('corner', one('chart-flip')), maybe('corner', one('plant-tall'))] },
    { name: 'soft seats', groups: [g('wall', LOUNGE[0], one('sofa-block')), maybe('wall', one('sofa-block'), one('seat-block')), maybe('blank', one('whiteboard')), maybe('corner', one('plant-tall')), maybe('blank', one('cabinet-low'))] },
    { name: 'chairs in rows', size: [24, 99], groups: [g('blank', one('screen-wall-wide')), maybe('corner', one('chart-flip')), maybe('wall', one('table-folding'))], rows: { units: [single('chair-pad')], aisle: 0.6, end: 0.8, front: 1.2, lie: 'across' } },
    { name: 'drawn on every wall', groups: [g('blank', one('whiteboard')), maybe('blank', one('whiteboard')), maybe('middle', centred(table('table-high', 'stool-bar', [1, 1, 1, 1])), meet('four', 'stool-round')), AT_WALL, maybe('corner', one('beanbag')), maybe('blank', one('board-pins')), maybe('corner', one('chart-flip'))] },
  ],
  pantry: [
    { name: 'a run and a table', groups: [g('blank', row('pantry-run', 'fridge?'), one('pantry-run'), one('sink-small')), maybe('middle', table('table-dine', 'chair-metal', [2, 2, 0, 0]), table('table-two', 'chair-metal', [1, 1, 0, 0])), maybe('blank', one('fridge')), maybe('blank', one('snacks-machine')), maybe('corner', one('bin-kitchen'))] },
    { name: 'standing round', groups: [g('blank', row('fridge', 'pantry-run', 'pantry-run?'), one('pantry-run'), one('sink-small')), maybe('middle', centred(table('table-high', 'stool-bar', [1, 1, 1, 1]))), maybe('blank', one('drinks-machine')), maybe('corner', one('water-cooler')), maybe('blank', one('notice'))] },
    { name: 'machines', groups: [g('blank', row('snacks-machine', 'drinks-machine?'), one('snacks-machine')), g('blank', one('pantry-run'), one('sink-small')), maybe('wall', table('table-dine', 'chair-metal', [2, 0, 1, 1]), table('table-two', 'chair-metal', [0, 0, 1, 1])), maybe('corner', one('water-cooler')), maybe('corner', one('bins-sorted'))] },
    { name: 'someone baked', groups: [g('blank', row('worktop', 'sink-unit', 'worktop?', 'fridge?'), one('pantry-run'), one('sink-small')), maybe('wall', one('booth')), maybe('middle', table('table-round', 'chair-soft', [1, 1, 1, 1])), maybe('blank', one('shelf-cubes')), maybe('corner', one('plant'))] },
  ],
  print: [
    { name: 'one large machine', groups: [g('blank', one('printer-large'), one('copier')), g('blank', ...run('wall-paper', 2)), maybe('corner', one('shredder')), maybe('corner', one('bin-paper')), maybe('blank', one('cabinet-low'))] },
    { name: 'plans on a roll', groups: [g('blank', one('plotter'), one('printer-large'), one('copier')), maybe('blank', one('copier')), maybe('blank', one('rolls-plans')), maybe('wall', one('table-folding')), maybe('corner', one('boxes'))] },
    { name: 'three that work at times', groups: [g('blank', row('copier', 'copier?'), one('copier')), maybe('blank', one('printer-large')), maybe('blank', ...run('wall-paper', 2)), maybe('corner', one('box')), maybe('corner', one('shredder')), maybe('blank', one('notice'))] },
  ],
  archive: [
    { name: 'shelves on rails', groups: [maybe('blank', ...run('cabinet-high', 3)), maybe('wall', one('table-small')), maybe('corner', one('ladders'))], rows: { units: [[{ piece: 'shelf-mobile', u: 0, v: 0, turn: 0 }]], aisle: 0.95, end: 0.9 } },
    { name: 'cabinets', groups: [g('blank', ...run('cabinet-high', 6)), maybe('blank', ...run('cabinet-high', 5)), maybe('blank', ...run('filing-cabinet', 4)), maybe('wall', one('table-small')), maybe('corner', one('shredder'))] },
    { name: 'boxes of years', groups: [g('blank', ...run('wall-files', 5)), maybe('blank', ...run('wall-files', 4)), maybe('corner', one('boxes')), maybe('corner', one('box')), maybe('corner', one('hand-truck'))], rows: { units: [back('wall-files')], aisle: 0.95, end: 0.9 } },
  ],
  servers: [
    { name: 'racks in a row', groups: [g('blank', ...run('server-rack', 6)), maybe('blank', one('cool-unit')), maybe('blank', one('switch-board')), maybe('corner', one('extinguisher'))], rows: { units: [single('server-rack')], aisle: 1.1, end: 0.9 } },
    { name: 'one rack and its wires', groups: [g('blank', ...run('server-rack', 2)), maybe('blank', one('cool-unit')), maybe('wall', one('table-tools')), maybe('corner', one('boxes')), maybe('corner', one('fan'))] },
    { name: 'cold air', groups: [g('blank', one('cool-unit')), g('blank', ...run('server-rack', 4)), maybe('blank', one('cool-unit')), maybe('wall', place()), maybe('corner', one('extinguisher'))] },
  ],
  'post-room': [
    { name: 'a slot for each firm', groups: [g('blank', ...run('mail-slots', 3)), g('wall', one('table-long'), one('table-folding')), maybe('blank', ...run('wall-cartons', 2)), maybe('corner', one('hand-truck')), maybe('wall', one('parcels'))] },
    { name: 'parcels', groups: [g('blank', ...run('mail-slots', 2)), g('blank', ...run('wall-cartons', 3)), maybe('wall', one('parcels')), maybe('wall', one('parcels')), maybe('corner', one('roll-cage')), maybe('wall', one('table-folding')), maybe('corner', one('scales'))] },
    { name: 'sorted by hand', groups: [g('middle', single('table-long'), single('table-folding')), g('blank', ...run('mail-slots', 3)), maybe('blank', one('filing-cabinet')), maybe('corner', one('boxes')), maybe('corner', one('hand-truck')), maybe('blank', one('clock'))] },
  ],
  guard: [
    { name: 'eyes on every door', groups: [g('wall', guard(), one('desk-guard')), maybe('blank', ...run('locker', 2)), maybe('corner', one('coat-stand')), maybe('blank', one('map-wall'))] },
    { name: 'the long night', groups: [g('wall', guard(), one('desk-guard')), maybe('wall', one('armchair')), maybe('blank', row('fridge-small', 'sink-small?')), maybe('blank', one('locker')), maybe('corner', one('heater'))] },
    { name: 'keys', groups: [g('wall', guard(), one('desk-guard')), maybe('blank', row('filing-cabinet', 'safe?')), maybe('wall', one('chair-metal')), maybe('blank', one('notice')), maybe('corner', one('radiator'))] },
  ],
  'landing-work': [
    { name: 'plants', groups: [maybe('corner', one('plant-tall')), maybe('corner', one('extinguisher')), maybe('blank', one('board-ways'))] },
    { name: 'someone is cleaning', groups: [maybe('wall', one('cart-cleaner')), maybe('corner', one('extinguisher')), maybe('blank', one('notice'))] },
    { name: 'nothing much', groups: [maybe('corner', one('extinguisher')), maybe('blank', one('board-ways')), maybe('corner', one('water-cooler')), maybe('blank', one('picture'))] },
  ],
};

/** Gates to walk through, side by side, with a way between any two. */
function gates(n: number): Part[] {
  return Array.from({ length: n }, (_, i): Part => ({ piece: 'turnstile', u: (i - (n - 1) / 2) * 1.02, v: 0, turn: 0 }));
}
function guard(): Part[] {
  return [{ piece: 'desk-guard', u: 0, v: 0.4, turn: 0 }, may({ piece: 'chair-task', u: 0.26, v: 1.1, turn: 2 })];
}
function cubes(): Part[] {
  return [...pairOf('desk-office', 'chair-task', 0.06), may({ piece: 'computer', u: 0.24, v: 0.24, turn: 0, y: 0.74 }), may({ piece: 'computer', u: -0.24, v: -0.24, turn: 2, y: 0.74 })];
}
function highs(): Part[] {
  return [{ piece: 'desk-high-work', u: 0, v: 0.36, turn: 0 }, { piece: 'desk-high-work', u: 0, v: -0.36, turn: 2 }, may({ piece: 'monitor-two', u: 0, v: 0.2, turn: 0, y: 1.08 }), may({ piece: 'monitor-two', u: 0, v: -0.2, turn: 2, y: 1.08 }), may({ piece: 'stool-bar', u: 0.3, v: 0.95, turn: 2 }), may({ piece: 'stool-bar', u: -0.3, v: -0.95, turn: 0 })];
}

export const OFFICE_NEEDS: Partial<Record<Role, readonly (readonly PieceId[])[]>> = {
  'office-lobby': [['desk-lobby', 'desk-front']], 'floor-open': [['bench-four', 'desk-office']], 'floor-studio': [['table-drawing', 'table-long', 'table-model']], 'floor-tech': [['bench-four', 'desk-high-work', 'desk-office']], 'floor-calls': [['desk-calls']],
  cell: [['desk-office', 'desk']], partner: [['desk-boss', 'desk-office', 'desk']], manager: [['desk-boss', 'desk-office', 'desk']], boardroom: [['table-board', 'table-meet-eight', 'table-meeting'], ['chair-boss', 'chair-office']], 'meeting-room': [['table-meet-four', 'table-round', 'table-coffee'], ['chair-office', 'chair-pad']],
  pantry: [['pantry-run'], ['fridge', 'fridge-small']], print: [['printer-large', 'copier']], archive: [['cabinet-high', 'wall-files', 'filing-cabinet']], servers: [['server-rack']], 'post-room': [['mail-slots']], guard: [['desk-guard', 'desk-office', 'desk']],
};
export const OFFICE_EXTRAS: Partial<Record<Role, readonly PieceId[]>> = {
  'office-lobby': ['plant-tall', 'planter-row', 'sofa-block', 'seat-block', 'umbrella-stand', 'bench-wait'], 'floor-open': ['cabinet-low', 'cabinet-high', 'plant-tall', 'coat-stand', 'water-cooler', 'bookcase', 'shredder', 'cabinet-low'], 'floor-studio': ['rack-samples', 'rolls-plans', 'bookcase', 'easel', 'plant-tall', 'rack-samples', 'dummy'],
  'floor-tech': ['beanbag', 'sofa-block', 'shelf-cubes', 'plant-tall', 'bike-one', 'cabinet-low', 'locker'], 'floor-calls': ['locker', 'cabinet-low', 'fan', 'water-cooler', 'plant-tall', 'coat-stand'], 'hall-cells': ['cabinet-low', 'plant-tall', 'coat-stand'], 'hall-legal': ['bookcase-law', 'plant-tall', 'chair-pad'], 'hall-board': ['plant-tall', 'console', 'armchair'],
  cell: ['cabinet-low', 'bookcase', 'plant', 'coat-stand', 'cabinet-high', 'chair-pad', 'plant-tall', 'side-table', 'pedestal', 'bookcase-low', 'fan', 'lamp-floor', 'heater-fan', 'armchair', 'boxes', 'umbrella-stand'], partner: ['bookcase-law', 'armchair', 'plant-tall', 'coat-stand', 'safe', 'sideboard', 'lamp-floor', 'console', 'plant', 'cabinet-low', 'ottoman', 'fish-tank'], manager: ['cabinet-low', 'plant-tall', 'seat-block', 'bookcase', 'coat-stand', 'sideboard', 'lamp-floor', 'plant', 'console', 'armchair'], boardroom: ['sideboard', 'plant-tall', 'cabinet-low', 'water-cooler'], 'meeting-room': ['plant-tall', 'cabinet-low', 'water-cooler'],
  pantry: ['snacks-machine', 'bins-sorted', 'plant', 'fridge-small', 'water-cooler'], print: ['wall-paper', 'cabinet-low', 'shredder', 'boxes'], archive: ['cabinet-high', 'wall-files', 'filing-cabinet', 'boxes'], servers: ['server-rack', 'cool-unit', 'switch-board', 'boxes'], 'post-room': ['wall-cartons', 'parcels', 'mail-slots', 'boxes'], guard: ['locker', 'filing-cabinet', 'coat-stand', 'chair-metal'],
};
export const OFFICE_ON_WALLS: Partial<Record<Role, readonly PieceId[]>> = {
  'office-lobby': ['picture', 'screen-info', 'clock', 'board-tenants'], 'floor-open': ['whiteboard', 'clock', 'board-pins', 'calendar', 'picture', 'map-wall'], 'floor-studio': ['board-pins', 'poster', 'board-pins', 'picture', 'photos'], 'floor-tech': ['whiteboard', 'poster', 'screen-wall-wide', 'whiteboard', 'clock'], 'floor-calls': ['clock', 'whiteboard', 'notice', 'poster', 'calendar'],
  'hall-cells': ['picture', 'notice', 'clock'], 'hall-legal': ['picture-tall', 'clock', 'picture-tall', 'picture'], 'hall-board': ['picture', 'picture-tall', 'clock'], cell: ['calendar', 'picture', 'whiteboard', 'clock'], partner: ['picture-tall', 'picture', 'clock'], manager: ['picture', 'calendar', 'photos', 'whiteboard'], boardroom: ['picture-tall', 'clock', 'picture'], 'meeting-room': ['whiteboard', 'picture', 'clock', 'poster'],
  pantry: ['notice', 'clock', 'poster', 'calendar'], print: ['notice', 'calendar'], archive: ['notice'], servers: ['pipes', 'notice'], 'post-room': ['notice', 'clock', 'map-wall'], guard: ['map-wall', 'clock', 'notice', 'calendar'], 'landing-work': ['picture', 'notice'],
};
export const OFFICE_ON_TOP: Partial<Record<Role, readonly PieceId[]>> = {
  'floor-open': ['papers', 'plant-small', 'books', 'phone-desk', 'papers'], 'floor-studio': ['papers', 'papers', 'books', 'lamp-table', 'papers'], 'floor-tech': ['glasses', 'plant-small', 'papers', 'headset'], 'floor-calls': ['papers', 'plant-small'], 'hall-cells': ['papers', 'plant-small', 'phone-desk'], 'hall-legal': ['papers', 'books', 'phone-desk'], 'hall-board': ['vase', 'phone-desk'],
  cell: ['papers', 'phone-desk', 'books', 'plant-small', 'papers'], partner: ['papers', 'books', 'phone-desk', 'papers', 'lamp-table'], manager: ['papers', 'phone-desk', 'plant-small', 'books'], boardroom: ['papers', 'glasses', 'papers', 'glasses', 'vase'], 'meeting-room': ['papers', 'glasses', 'papers', 'phone-desk'], pantry: ['dishes', 'fruit', 'kettle', 'glasses', 'papers'], 'post-room': ['papers', 'papers', 'phone-desk'], print: ['papers', 'papers'], archive: ['papers'], guard: ['radio'],
};
export const OFFICE_ABOUT: Partial<Record<Role, readonly PieceId[]>> = {
  'floor-open': ['bin-paper', 'papers', 'box', 'bags'], 'floor-studio': ['papers', 'box', 'bin-paper', 'papers'], 'floor-tech': ['box', 'bags', 'bin-paper', 'shoes'], 'floor-calls': ['papers', 'bin-paper', 'bags'], 'hall-cells': ['papers'], 'hall-legal': ['papers', 'box'], cell: ['bin-paper', 'papers', 'box'], partner: ['bin-paper', 'book-pile', 'box'], manager: ['bin-paper', 'papers'], print: ['papers', 'box', 'papers'], archive: ['box', 'papers', 'boxes'], 'post-room': ['box', 'papers', 'box'], guard: ['bags', 'papers'],
  'to-let': ['papers', 'box', 'papers', 'box'], pantry: ['papers'], servers: ['box'],
};
/** The same for each firm, in square metres of furniture for each of floor. */
export const OFFICE_FULL: Partial<Record<Role, number>> = {
  'office-lobby': 0.1, 'floor-open': 0.26, 'floor-studio': 0.26, 'floor-tech': 0.24, 'floor-calls': 0.24, 'hall-cells': 0.08, 'hall-legal': 0.1, 'hall-board': 0.08, 'to-let': 0.02, cell: 0.3, partner: 0.28, manager: 0.26, boardroom: 0.24, 'meeting-room': 0.26, pantry: 0.3, print: 0.36, archive: 0.42, servers: 0.32, 'post-room': 0.34, guard: 0.32, 'landing-work': 0.03,
};
