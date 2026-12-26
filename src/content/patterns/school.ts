import type { PieceId } from '../furniture.ts';
import { back, centred, deep, g, instead, may, maybe, one, type Part, type Pattern, type Role, row, type Rows, run, single, table, wide } from './kit.ts';

/** Schools: rooms that all look at a board, and those for running, eating, singing and sleeping. */

/** The board with whoever teaches before it. The rows of a room look at this. */
const front = (board: PieceId = 'blackboard', side = 1): Part[] => [
  { piece: board, u: 0, v: deep(board) / 2, turn: 0 },
  may({ piece: 'desk-teacher', u: side * 1.15, v: 1.75, turn: 2 }), may({ piece: 'chair-office', u: side * 0.9, v: 1.1, turn: 0 }),
];
const FRONT = [front(), front('blackboard-small'), front('whiteboard')] as const;
const lecture = (board: PieceId): Part[] => [{ piece: board, u: 0, v: deep(board) / 2, turn: 0 }, may({ piece: 'lectern', u: 1.3, v: 1.4, turn: 0 }), may({ piece: 'desk-teacher', u: -0.9, v: 1.6, turn: 2 })];
/** One place: who sits there looks at the board, which is where the wall is. */
const pupil = (desk: PieceId = 'desk-pupil', chair: PieceId = 'chair-pupil'): Part[] => [{ piece: desk, u: 0, v: -0.18, turn: 0 }, may({ piece: chair, u: 0, v: -0.18 + deep(desk) / 2 + deep(chair) / 2 + 0.02, turn: 2 })];
const couple = (chair: PieceId = 'chair-pupil'): Part[] => [{ piece: 'desk-pair', u: 0, v: -0.2, turn: 0 }, ...[-0.31, 0.31].map((u): Part => may({ piece: chair, u, v: -0.2 + 0.25 + deep(chair) / 2 + 0.02, turn: 2 }))];
/** Four desks pushed together. */
const four = (desk: PieceId = 'desk-pupil', chair: PieceId = 'chair-pupil'): Part[] => [-0.302, 0.302].flatMap((u): Part[] => [
  { piece: desk, u, v: deep(desk) / 2 + 0.002, turn: 0 }, { piece: desk, u, v: -deep(desk) / 2 - 0.002, turn: 2 },
  may({ piece: chair, u, v: deep(desk) + deep(chair) / 2 + 0.03, turn: 2 }), may({ piece: chair, u, v: -deep(desk) - deep(chair) / 2 - 0.03, turn: 0 }),
]);
/** Three desks for two, in one block. */
const six = (): Part[] => [-0.62, 0.62].flatMap((u): Part[] => [
  { piece: 'desk-pair', u, v: 0.262, turn: 0 }, { piece: 'desk-pair', u, v: -0.262, turn: 2 },
  ...[-0.3, 0.3].flatMap((o): Part[] => [may({ piece: 'chair-pupil', u: u + o, v: 0.76, turn: 2 }), may({ piece: 'chair-pupil', u: u + o, v: -0.76, turn: 0 })]),
]);
const looks = (unit: readonly (readonly Part[])[], between: number, aisle: number, more: Partial<Rows> = {}): Rows => ({ units: unit, face: true, front: 2.5, aisle, end: 0.66, between, gap: 99, ...more });
/** Desks in a bow around the board. */
const horseshoe = (n: number): Part[] => {
  const w = wide('desk-pair') + 0.02;
  const half = (n * w) / 2;
  const across = Array.from({ length: n }, (_, i): Part[] => {
    const u = -half + w * (i + 0.5);
    return [{ piece: 'desk-pair', u, v: 1.9, turn: 0 }, may({ piece: 'chair-pupil', u: u - 0.31, v: 2.38, turn: 2 }), may({ piece: 'chair-pupil', u: u + 0.31, v: 2.38, turn: 2 })];
  }).flat();
  const sides = [-1, 1].flatMap((s) => [0, 1].flatMap((k): Part[] => {
    const v = 1.9 - 0.27 - w * (k + 0.5) - 0.01;
    return [{ piece: 'desk-pair', u: s * (half - 0.25), v, turn: 1, may: true }, ...[-0.31, 0.31].map((o): Part => may({ piece: 'chair-pupil', u: s * (half + 0.24), v: v + o, turn: s > 0 ? 1 : 3 }))];
  }));
  return centred([...across, ...sides]);
};
const bench = (): Part[] => [{ piece: 'bench-science', u: 0, v: -0.2, turn: 2 }, ...[-0.85, 0, 0.85].map((u): Part => may({ piece: 'stool-lab', u, v: 0.42, turn: 2 }))];
const paints = (): Part[] => [{ piece: 'table-art', u: 0, v: 0, turn: 0 }, ...[-0.45, 0.45].flatMap((u): Part[] => [may({ piece: 'stool-lab', u, v: 0.66, turn: 2 }), may({ piece: 'stool-lab', u, v: -0.66, turn: 0 })])];
const reading = (): Part[] => centred(table('table-read', 'chair-pupil', [2, 2, 0, 0]));
const small = (n = 4): Part[] => [{ piece: 'table-low', u: 0, v: 0, turn: 0 }, ...Array.from({ length: n }, (_, i): Part => {
  const [u, v, turn] = ([[0, 0.76, 2], [0, -0.76, 0], [0.76, 0, 1], [-0.76, 0, 3]] as const)[i] as readonly [number, number, 0 | 1 | 2 | 3];
  return may({ piece: 'chair-pupil-small', u, v, turn });
})];
const screens = (): Part[] => [{ piece: 'desk-screens', u: 0, v: -0.2, turn: 0 }, ...[-0.36, 0.36].map((u): Part => may({ piece: 'chair-pupil', u: u * 1.15, v: 0.36, turn: 2 }))];
const WALL_WORK: readonly PieceId[] = ['work-pupils', 'map-wall', 'clock', 'poster', 'work-pupils', 'notice', 'calendar'];
const stage = (n: number): Part[] => Array.from({ length: n * 2 }, (_, i): Part => ({ piece: 'stage-block', u: (Math.floor(i / 2) - (n - 1) / 2) * 2.004, v: 0.52 + (i % 2) * 1.004, turn: 0 }));
/** Desks in the classroom of a school, with something along the walls. */
const walls = (...ids: PieceId[]) => ids.map((id) => maybe('blank', ...run(id, 2)));

export const SCHOOL_PATTERNS: Partial<Record<Role, readonly Pattern[]>> = {
  classroom: [
    { name: 'one behind the other', groups: [g('head', ...FRONT), ...walls('cubbies')], rows: looks([pupil()], 0.84, 0.22), spare: [pupil()] },
    { name: 'two by two', groups: [g('head', ...FRONT), ...walls('bookcase-low'), maybe('corner', one('plant'))], rows: looks([couple()], 0.86, 0.25), spare: [couple()] },
    { name: 'in groups of four', groups: [g('head', ...FRONT), ...walls('cubbies', 'bookcase-low'), maybe('corner', one('easel'))], rows: { units: [four()], aisle: 0.95, end: 0.9, between: 0.9, front: 1.6, gap: 99 }, fill: [four()] },
    { name: 'a horseshoe', groups: [g('head', ...FRONT), maybe('middle', horseshoe(4), horseshoe(3), horseshoe(2)), instead('middle', 'seat', four()), ...walls('cubbies'), maybe('corner', one('plant-tall'))], fill: [couple()] },
    { name: 'before a test', groups: [g('head', ...FRONT), maybe('corner', one('coat-stand')), maybe('blank', one('cabinet'))], rows: looks([pupil()], 1.15, 0.55), spare: [pupil()] },
    { name: 'for the small ones', groups: [g('head', front('blackboard-small'), front('whiteboard')), ...walls('cubbies', 'cubbies'), maybe('corner', one('toy-box')), maybe('blank', one('bookcase-low'))], rows: { units: [four('desk-pupil-small', 'chair-pupil-small')], aisle: 0.85, end: 0.8, between: 0.85, front: 1.6, gap: 99 }, fill: [four('desk-pupil-small', 'chair-pupil-small')] },
    { name: 'in long rows', groups: [g('head', ...FRONT), ...walls('bookcase-low'), maybe('blank', one('cabinet')), maybe('corner', one('coat-stand'))], rows: looks([couple()], 0.03, 0.35), spare: [couple()] },
    { name: 'three columns', groups: [g('head', ...FRONT), maybe('blank', row('locker-school', 'locker-school', 'locker-school?')), maybe('corner', one('plant-tall'))], rows: looks([couple()], 0.03, 0.3, { gap: 2.7 }), spare: [pupil()] },
    { name: 'sixes at the windows', groups: [g('head', ...FRONT), maybe('glass', table('table-read', 'chair-pupil', [3, 0, 1, 1])), maybe('blank', ...run('cubbies', 3)), maybe('corner', one('beanbag'))], rows: { units: [six()], aisle: 1, end: 0.9, between: 1, front: 1.7, gap: 99 }, fill: [four(), couple()] },
    { name: 'half of them in a circle', groups: [g('head', ...FRONT), maybe('middle', single('rug-play')), maybe('blank', ...run('bookcase-low', 2)), maybe('blank', ...run('cubbies', 2)), maybe('corner', one('armchair'))], fill: [couple(), pupil()] },
    { name: 'desks pushed aside', groups: [g('head', ...FRONT), g('wall', row('desk-pupil', 'desk-pupil', 'desk-pupil', 'desk-pupil?'), row('desk-pupil', 'desk-pupil')), maybe('wall', row('desk-pupil', 'desk-pupil', 'desk-pupil')), maybe('corner', one('chairs-stacked')), maybe('corner', one('chairs-stacked')), ...walls('cubbies')], fill: [couple(), pupil()] },
  ],
  'class-small': [
    { name: 'a few rows', groups: [g('head', front('whiteboard', 0.8), front('blackboard-small'), one('whiteboard')), maybe('corner', one('coat-stand'))], rows: looks([couple()], 0.86, 0.2, { front: 2.1 }), spare: [couple()] },
    { name: 'one table for all', groups: [g('middle', centred(table('table-meet-eight', 'chair-pupil', [4, 4, 0, 1])), centred(table('table-six', 'chair-pupil', [3, 3, 0, 0])), four()), maybe('blank', one('whiteboard')), maybe('blank', one('bookcase'))] },
    { name: 'one by one', groups: [g('head', front('blackboard-small'), one('whiteboard')), maybe('blank', one('bookcase-low'))], rows: looks([pupil()], 0.84, 0.22, { front: 2.1 }), spare: [pupil()] },
    { name: 'booths to cram in', groups: [g('wall', row('desk-calls', 'desk-calls', 'desk-calls', 'desk-calls?'), row('desk-calls', 'desk-calls'), one('desk-pair')), maybe('wall', row('desk-calls', 'desk-calls', 'desk-calls?')), maybe('blank', one('whiteboard')), maybe('blank', one('clock'))], fill: [couple(), pupil()] },
  ],
  playroom: [
    { name: 'a town on the floor', groups: [g('middle', [{ piece: 'rug-play', u: 0, v: 0, turn: 0 }, may({ piece: 'blocks', u: 0.6, v: 0.4, turn: 0 })]), g('blank', ...run('cubbies', 3)), maybe('corner', one('house-play')), maybe('corner', one('toy-box')), maybe('blank', one('coats-school'))], fill: [small(), small(3)] },
    { name: 'tables to paint at', groups: [g('middle', small()), g('blank', ...run('cubbies', 2)), maybe('corner', one('easel')), maybe('corner', one('easel')), maybe('blank', one('rack-drying')), maybe('blank', one('basin-low'))], fill: [small(), small(3)] },
    { name: 'a slide indoors', groups: [g('wall', [{ piece: 'slide', u: 0, v: 0.35, turn: 1 }], [{ piece: 'slide', u: 0, v: 0.9, turn: 0 }]), g('blank', ...run('cubbies', 3)), maybe('middle', single('rug-play')), maybe('corner', one('toy-box')), maybe('corner', one('blocks'))], fill: [small()] },
    { name: 'a story at the end', groups: [g('blank', row('bookcase-low', 'bookcase-low?')), g('corner', one('rocking-chair'), one('armchair')), maybe('middle', single('rug-play')), maybe('blank', ...run('cubbies', 2)), maybe('corner', one('house-play'))], fill: [small(), small(3)] },
  ],
  nap: [
    { name: 'mats in rows', groups: [maybe('blank', ...run('wall-linen', 2)), maybe('corner', one('rocking-chair'))], rows: { units: [single('mat-nap')], aisle: 0.5, end: 0.4, between: 0.3, gap: 99 }, fill: [single('mat-nap')] },
    { name: 'small beds', groups: [g('blank', beds(4), beds(3), beds(2), one('cot')), maybe('facing', beds(4), beds(3), beds(2)), maybe('blank', one('wall-linen')), maybe('corner', one('armchair'))], fill: [single('mat-nap')] },
    { name: 'half and half', groups: [g('blank', beds(3), beds(2), one('cot')), maybe('blank', one('cubbies')), maybe('corner', one('rocking-chair'))], rows: { units: [single('mat-nap')], aisle: 0.5, end: 0.4, between: 0.3, gap: 99 } },
  ],
  'toilet-low': [
    { name: 'low doors', groups: [g('blank', lows(5), lows(4), lows(3), lows(2), one('toilet-low')), g('blank', one('basin-low')), maybe('blank', lows(3), lows(2)), maybe('blank', one('cubbies')), maybe('corner', one('bin-paper'))] },
    { name: 'a trough to wash at', groups: [g('blank', row('basin-low', 'basin-low?'), one('basin-low')), g('blank', lows(4), lows(3), lows(2), one('toilet-low')), maybe('wall', one('bench')), maybe('corner', one('laundry-basket'))] },
    { name: 'towels with names', groups: [g('blank', lows(3), lows(2), one('toilet-low')), g('blank', one('basin-low')), maybe('blank', one('coats-school')), maybe('corner', one('basin')), maybe('corner', one('mop'))] },
  ],
  science: [
    { name: 'benches to the board', groups: [g('head', ...FRONT), maybe('blank', one('hood-lab')), maybe('blank', ...run('cupboard-glass', 2)), maybe('corner', one('skeleton'))], rows: looks([bench()], 0.9, 0.35, { end: 0.7 }), fill: [bench()] },
    { name: 'benches at the windows', groups: [g('head', ...FRONT), g('glass', one('bench-science')), maybe('glass', one('bench-science')), maybe('blank', one('hood-lab')), maybe('blank', one('cupboard-glass')), maybe('corner', one('skeleton'))], fill: [bench(), couple('stool-lab')] },
    { name: 'something was cooking', groups: [g('head', ...FRONT), g('blank', one('hood-lab'), one('cupboard-glass')), maybe('blank', ...run('bench-flasks', 2)), maybe('corner', one('extinguisher')), maybe('corner', one('skeleton'))], rows: looks([bench()], 1.2, 0.5, { end: 0.7 }), fill: [bench()] },
  ],
  prep: [
    { name: 'glasses behind glass', groups: [g('blank', ...run('cupboard-glass', 4)), g('blank', one('sink-steel'), one('sink-small')), maybe('wall', one('bench-flasks')), maybe('corner', one('skeleton'))] },
    { name: 'a bench and a sink', groups: [g('blank', ...run('bench-flasks', 2)), g('blank', one('cupboard-glass')), maybe('blank', one('sink-steel'), one('sink-small')), maybe('blank', ...run('shelf-metal', 2))] },
    { name: 'locked away', groups: [g('blank', ...run('cupboard-glass', 2)), maybe('blank', ...run('cabinet', 2)), maybe('blank', one('fridge-medicine')), maybe('wall', one('table-small')), maybe('corner', one('box'))] },
  ],
  art: [
    { name: 'tables full of paint', groups: [g('blank', one('rack-drying')), maybe('blank', ...run('wall-paint', 2)), maybe('blank', one('sink-steel'), one('sink-unit')), maybe('corner', one('easel')), maybe('corner', one('kiln'))], rows: { units: [paints()], aisle: 0.9, end: 0.9, between: 0.9, gap: 99 }, fill: [paints(), [{ piece: 'easel', u: 0, v: 0, turn: 0 }]] },
    { name: 'easels in a ring', groups: [g('middle', easels(6), easels(5)), maybe('blank', one('rack-drying')), maybe('blank', one('sink-steel'), one('sink-unit')), maybe('blank', ...run('wall-paper', 2)), maybe('corner', one('dummy'))], fill: [paints(), [{ piece: 'easel', u: 0, v: 0, turn: 0 }, may({ piece: 'stool-lab', u: 0, v: 0.6, turn: 2 })]] },
    { name: 'clay', groups: [g('blank', one('kiln')), g('blank', ...run('wall-ceramics', 2)), maybe('blank', one('sink-steel'), one('sink-unit')), maybe('corner', one('sacks-stack'))], rows: { units: [paints()], aisle: 1, end: 0.9, between: 1.1, gap: 99 }, fill: [paints()] },
  ],
  music: [
    { name: 'a piano and chairs', groups: [g('head', one('piano')), maybe('corner', one('drums')), maybe('blank', one('blackboard-small')), maybe('corner', one('case-strings')), maybe('corner', one('case-strings'))], rows: { units: [[{ piece: 'chair-pupil', u: 0, v: 0, turn: 2 }]], face: true, front: 2.2, aisle: 0.32, end: 0.6, between: 0.35, gap: 99, most: 5 } },
    { name: 'an orchestra', groups: [g('corner', one('drums')), g('blank', one('piano')), maybe('blank', one('case-strings')), maybe('blank', ...run('locker-school', 2))], rows: { units: [[{ piece: 'chair-pupil', u: 0, v: 0.35, turn: 2 }, may({ piece: 'stand-music', u: 0, v: -0.35, turn: 2 })]], face: true, front: 1.8, aisle: 0.3, end: 0.6, between: 0.55, gap: 99, most: 4 } },
    { name: 'to sing in', groups: [g('blank', one('piano')), g('facing', stage(2), stage(1)), maybe('blank', one('blackboard-small')), maybe('blank', one('bookcase')), maybe('corner', one('guitar'))], fill: [[{ piece: 'stand-music', u: 0, v: 0, turn: 0 }, may({ piece: 'stool-lab', u: 0, v: 0.55, turn: 2 })]] },
  ],
  library: [
    { name: 'shelves and tables', groups: [g('door', issue(), one('desk-issue')), g('blank', ...run('bookcase', 6)), maybe('blank', ...run('bookcase', 5)), maybe('corner', one('cart-books')), maybe('corner', one('plant-tall'))], rows: [{ units: [single('shelf-library')], aisle: 1.1, end: 1, most: 3 }, { units: [reading()], aisle: 0.9, end: 0.9, between: 0.8 }], fill: [reading(), [{ piece: 'shelf-library', u: 0, v: 0, turn: 0 }]] },
    { name: 'to read by the window', groups: [g('glass', row('armchair', 'side-table', 'armchair?'), one('armchair')), maybe('glass', one('sofa-two')), g('blank', ...run('bookcase', 6)), maybe('door', issue(), one('desk-issue')), maybe('blank', ...run('bookcase', 4))], rows: { units: [single('shelf-library')], aisle: 1.1, end: 1 }, fill: [reading()] },
    { name: 'long rows', groups: [g('blank', ...run('bookcase', 5)), maybe('blank', issue(), one('desk-issue')), maybe('corner', one('cart-books')), maybe('blank', one('notice'))], rows: { units: [single('shelf-library')], aisle: 1.05, end: 1, gap: 7 }, fill: [reading()] },
  ],
  computers: [
    { name: 'all to the front', groups: [g('head', ...FRONT), maybe('blank', one('server-rack')), maybe('corner', one('printer-large'), one('copier'))], rows: looks([screens()], 0.86, 0.3), fill: [screens()] },
    { name: 'along the walls', groups: [g('blank', ...wallScreens(4)), g('blank', ...wallScreens(4)), maybe('blank', ...wallScreens(3)), maybe('middle', reading()), maybe('blank', one('whiteboard'))] },
    { name: 'back to back', groups: [maybe('blank', one('whiteboard')), maybe('blank', one('server-rack')), maybe('blank', one('copier'))], rows: { units: [[{ piece: 'desk-screens', u: 0, v: 0.33, turn: 0 }, { piece: 'desk-screens', u: 0, v: -0.33, turn: 2 }, ...[-0.41, 0.41].flatMap((u): Part[] => [may({ piece: 'chair-pupil', u, v: 0.9, turn: 2 }), may({ piece: 'chair-pupil', u, v: -0.9, turn: 0 })])]], aisle: 0.9, end: 0.9, between: 0.6 }, fill: [screens()] },
  ],
  lecture: [
    { name: 'rows of benches', groups: [g('head', lecture('blackboard'), lecture('blackboard-small')), maybe('blank', one('screen-wall-wide')), maybe('corner', one('extinguisher'))], rows: { units: [[{ piece: 'row-lecture', u: 0, v: 0, turn: 2 }]], face: true, front: 2.6, aisle: 0.12, end: 0.95, between: 0.006, gap: 8.6 } },
    { name: 'under a screen', groups: [g('head', lecture('screen-wall-wide'), lecture('blackboard-small')), maybe('blank', one('blackboard-small')), maybe('corner', one('flag-pole'))], rows: { units: [[{ piece: 'row-lecture', u: 0, v: 0, turn: 2 }]], face: true, front: 3, aisle: 0.2, end: 1, between: 0.006, gap: 6.2 } },
    { name: 'chairs set out', groups: [g('head', lecture('blackboard'), lecture('blackboard-small')), maybe('corner', one('chairs-stacked')), maybe('wall', one('table-folding'))], rows: { units: [single('chair-pad')], face: true, front: 2.6, aisle: 0.34, end: 0.95, between: 0.08, gap: 6 } },
  ],
  seminar: [
    { name: 'round one table', groups: [g('middle', centred(table('table-meet-long', 'chair-pad', [6, 6, 0, 1])), centred(table('table-meet-eight', 'chair-pad', [4, 4, 0, 1])), centred(table('table-meet-four', 'chair-pad', [2, 2, 0, 0]))), instead('wall', 'table', table('table-meet-four', 'chair-pad', [2, 0, 1, 1])), maybe('blank', one('blackboard-small'), one('whiteboard')), maybe('corner', one('plant'))] },
    { name: 'a horseshoe', groups: [g('head', front('blackboard-small'), one('whiteboard')), maybe('middle', horseshoe(3), horseshoe(2)), instead('middle', 'seat', couple()), maybe('blank', one('bookcase'))], fill: [couple()] },
    { name: 'to the board', groups: [g('head', front('blackboard-small'), front('whiteboard'), one('whiteboard')), maybe('blank', one('bookcase')), maybe('corner', one('coat-stand'))], rows: looks([couple('chair-pad')], 0.86, 0.25, { front: 2.2 }), spare: [couple('chair-pad')] },
  ],
  caretaker: [
    { name: 'a desk by the pane', groups: [g('wall', keys(), one('desk')), g('blank', one('tool-wall'), one('tool-chest')), maybe('blank', ...run('shelf-metal', 2)), maybe('corner', one('ladders')), maybe('corner', one('mop'))] },
    { name: 'a bench and a radio', groups: [g('wall', one('tool-bench')), maybe('wall', keys(), one('desk')), maybe('blank', one('tool-chest')), maybe('blank', one('locker')), maybe('corner', one('mop')), maybe('corner', one('heater'))] },
    { name: 'what was found', groups: [g('wall', keys(), one('desk')), g('blank', one('tool-chest')), maybe('blank', ...run('wall-cartons', 2)), maybe('corner', one('ball-cage')), maybe('corner', one('boxes')), maybe('corner', one('umbrella-stand'))] },
  ],
  'sick-room': [
    { name: 'a couch and a screen', groups: [g('wall', [{ piece: 'couch', u: 0, v: 0.34, turn: 1 }, may({ piece: 'screen-fold', u: 0, v: 1.35, turn: 0 })], one('couch')), g('blank', one('medicine-cupboard')), maybe('wall', keys(), one('desk')), maybe('blank', one('basin')), maybe('corner', one('scales'))] },
    { name: 'two beds', groups: [g('blank', row('bed-single'), one('couch')), maybe('blank', one('bed-single')), g('blank', one('medicine-cupboard')), maybe('blank', one('basin')), maybe('blank', one('eye-chart')), maybe('wall', one('chair-metal'))] },
    { name: 'the nurse is out', groups: [g('wall', keys(), one('desk')), g('blank', one('medicine-cupboard')), g('wall', [{ piece: 'couch', u: 0, v: 0.34, turn: 1 }], one('couch')), maybe('blank', one('filing-cabinet')), maybe('corner', one('scales')), maybe('corner', one('bin-paper'))] },
  ],
  'desk-hall': [
    { name: 'a desk and a row of chairs', groups: [g('facing', ...desks(1)), g('wall', ...run('chairs-row', 2), one('chair-pad')), maybe('blank', one('shelf-magazines')), maybe('corner', one('water-cooler')), maybe('corner', one('plant-tall'))] },
    { name: 'shoes off', groups: [g('blank', ...desks(1)), g('wall', ...run('shoes-cubby', 2)), maybe('wall', one('bench-locker')), maybe('blank', one('trophies')), maybe('corner', one('umbrella-stand'))] },
    { name: 'who came first', groups: [g('blank', ...desks(1)), g('blank', one('trophies')), maybe('wall', one('sofa-two')), maybe('blank', one('notice')), maybe('corner', one('plant-tall'))] },
  ],
  'school-hall': [
    { name: 'shoes by the hundred', groups: [g('blank', ...run('shoes-cubby', 5)), maybe('blank', ...run('shoes-cubby', 4)), maybe('wall', ...run('bench-gym', 2)), maybe('corner', one('umbrella-stand')), maybe('blank', one('board-ways'))], rows: { units: [back('shoes-cubby')], aisle: 1.5, end: 1.4, front: 2.6, most: 3, lie: 'in' } },
    { name: 'cups behind glass', groups: [g('blank', ...run('trophies', 3)), g('blank', ...run('coats-school', 4)), maybe('wall', ...run('bench-gym', 2), one('bench')), maybe('corner', one('flag-pole')), maybe('corner', one('plant-tall'))], rows: { units: [single('bench-gym')], aisle: 1.6, end: 1.5, front: 2.6, most: 2, only: 4, lie: 'in' } },
    { name: 'the school bell', groups: [g('blank', one('trophies')), g('wall', ...run('bench-wait', 2), one('bench')), maybe('blank', ...run('coats-school', 3)), maybe('blank', ...run('shoes-cubby', 3)), maybe('blank', one('notice')), maybe('corner', one('plant-tall'))], rows: { units: [back('cubbies')], aisle: 1.5, end: 1.4, front: 2.6, most: 2, lie: 'in' } },
  ],
  'sports-hall': [
    { name: 'mats and a horse', groups: [maybe('middle', single('court-lines'), single('court-small')), g('blank', hoop()), maybe('facing', hoop()), g('blank', ...run('bars-wall', 6)), g('middle', vault(), single('mat-fall')), maybe('wall', ...run('bench-gym', 3)), maybe('corner', one('ball-cage')), maybe('corner', one('ball-cage'))], fill: [single('mat-fall')] },
    { name: 'a match later', groups: [maybe('middle', single('court-lines'), single('court-small')), g('blank', hoop()), g('facing', hoop()), g('wall', ...run('bench-gym', 4)), maybe('wall', ...run('bench-gym', 3)), maybe('blank', ...run('bars-wall', 4)), maybe('corner', one('ball-cage')), maybe('corner', one('ball-cage')), maybe('corner', one('cones'))] },
    { name: 'mats rolled out', groups: [maybe('middle', single('court-lines'), single('court-small')), g('blank', ...run('bars-wall', 8)), maybe('blank', hoop()), maybe('corner', one('horse')), maybe('wall', ...run('bench-gym', 2)), maybe('corner', one('ball-cage'))], rows: { units: [single('mat-fall')], aisle: 0.9, end: 1.4, between: 0.1, most: 3 } },
  ],
  assembly: [
    { name: 'chairs before the stage', groups: [g('head', stage(5), stage(4), stage(3), stage(2)), maybe('corner', one('piano')), maybe('corner', one('flag-pole')), maybe('corner', one('chairs-stacked'))], rows: { units: [single('chair-pupil')], face: true, front: 3.2, aisle: 0.36, end: 1, between: 0.1, gap: 7 } },
    { name: 'put away until friday', groups: [g('head', stage(5), stage(4), stage(3), stage(2)), maybe('wall', stacks(5), stacks(3)), maybe('wall', stacks(4), stacks(2)), maybe('corner', one('piano')), maybe('corner', one('lectern')), maybe('wall', ...run('bench-gym', 3))] },
    { name: 'benches', groups: [g('head', stage(4), stage(3), stage(2)), maybe('blank', ...run('bars-wall', 5)), maybe('corner', one('piano')), maybe('blank', one('trophies'))], rows: { units: [single('bench-gym')], face: true, front: 3.2, aisle: 0.62, end: 1.1, between: 0.05, gap: 9 } },
  ],
  canteen: [
    { name: 'long tables', groups: [g('blank', ...run('counter-trays', 3)), maybe('corner', one('tray-stand')), maybe('blank', ...run('bins-sorted', 1)), maybe('corner', one('water-cooler')), maybe('corner', one('tray-bin'))], rows: { units: [[{ piece: 'table-canteen', u: 0, v: 0, turn: 0 }]], aisle: 0.95, end: 1.1, between: 0.12, gap: 8 } },
    { name: 'tables in lines', groups: [g('blank', ...run('counter-trays', 2)), maybe('corner', one('tray-stand')), maybe('blank', one('drinks-machine')), maybe('blank', one('bins-sorted')), maybe('corner', one('tray-bin'))], rows: { units: [[{ piece: 'table-canteen', u: 0, v: 0, turn: 0 }]], aisle: 1.05, end: 1.1, between: 0.7 } },
    { name: 'tables of six', groups: [g('blank', ...run('counter-trays', 2)), maybe('corner', one('tray-stand')), maybe('blank', one('snacks-machine')), maybe('blank', one('bins-sorted')), maybe('corner', one('plant-tall'))], rows: { units: [centred(table('table-six', 'chair-pupil', [3, 3, 0, 0]))], aisle: 0.8, end: 0.9, between: 0.7 }, fill: [centred(table('table-six', 'chair-pupil', [3, 3, 0, 0]))] },
  ],
  'school-way': [
    { name: 'lockers', groups: [maybe('blank', ...run('locker-school', 6)), maybe('blank', ...run('locker-school', 5)), maybe('blank', ...run('locker-school', 4)), maybe('corner', one('extinguisher'))] },
    { name: 'coats and drawings', groups: [maybe('blank', ...run('coats-school', 3)), maybe('blank', ...run('coats-school', 3)), maybe('blank', one('work-pupils')), maybe('blank', one('work-pupils')), maybe('corner', one('extinguisher'))] },
    { name: 'cups and a bench', groups: [maybe('blank', one('trophies')), maybe('blank', ...run('locker-school', 4)), maybe('wall', one('bench')), maybe('blank', one('work-pupils')), maybe('corner', one('plant'))] },
  ],
};
function beds(n: number): Part[] {
  return Array.from({ length: n }, (_, i): Part => ({ piece: 'cot', u: (i - (n - 1) / 2) * 0.98, v: deep('cot') / 2 + 0.02, turn: 0 }));
}
function lows(n: number): Part[] {
  return Array.from({ length: n }, (_, i): Part => ({ piece: 'toilet-low', u: (i - (n - 1) / 2) * 0.72, v: deep('toilet-low') / 2, turn: 0 }));
}
function easels(n: number): Part[] {
  return [{ piece: 'stool-lab', u: 0, v: 0, turn: 0 }, ...Array.from({ length: n }, (_, i): Part => {
    // In a ring as far as quarter turns make one.
    const [u, v, turn] = ([[1.5, 0, 3], [-1.5, 0, 1], [0.8, 1.35, 2], [-0.8, 1.35, 2], [0.8, -1.35, 0], [-0.8, -1.35, 0]] as const)[i] as readonly [number, number, 0 | 1 | 2 | 3];
    return may({ piece: 'easel', u, v, turn });
  })];
}
function issue(): Part[] {
  return [{ piece: 'desk-issue', u: 0, v: 1.45, turn: 0 }, may({ piece: 'chair-office', u: -0.35, v: 0.7, turn: 0 }), may({ piece: 'cart-books', u: 0.85, v: 0.25, turn: 0 })];
}
function wallScreens(most: number): Part[][] {
  return Array.from({ length: most }, (_, less) => Array.from({ length: most - less }, (_, i): Part[] => {
    const u = (i - (most - less - 1) / 2) * 1.52;
    return [{ piece: 'desk-screens', u, v: 0.33, turn: 0 }, may({ piece: 'chair-pupil', u: u + 0.4, v: 0.9, turn: 2 }), may({ piece: 'chair-pupil', u: u - 0.4, v: 0.9, turn: 2 })];
  }).flat());
}
function keys(): Part[] {
  return [{ piece: 'desk-office', u: 0, v: 0.35, turn: 0 }, may({ piece: 'computer', u: 0.24, v: 0.22, turn: 0, y: 0.74 }), may({ piece: 'chair-office', u: 0.24, v: 1, turn: 2 })];
}
function desks(n: number): Part[][] {
  return [Array.from({ length: n }, (_, i): Part[] => [{ piece: 'desk-front', u: i * 1.7, v: 1.35, turn: 0 }, may({ piece: 'chair-office', u: i * 1.7 + 0.3, v: 0.6, turn: 0 }), may({ piece: 'filing-cabinet', u: i * 1.7 - 0.5, v: 0.3, turn: 0 })]).flat(), one('desk-front')];
}
function hoop(): Part[] {
  return [{ piece: 'hoop', u: 0, v: deep('hoop') / 2, turn: 0, y: 2.02 }];
}
function vault(): Part[] {
  return [{ piece: 'horse', u: 0, v: 0, turn: 0 }, may({ piece: 'mat-fall', u: 0, v: 1.35, turn: 0 }), may({ piece: 'bench-gym', u: 0, v: -1.2, turn: 1 })];
}
function stacks(n: number): Part[] {
  return Array.from({ length: n }, (_, i): Part => ({ piece: 'chairs-stacked', u: (i - (n - 1) / 2) * 0.62, v: 0.3, turn: 0 }));
}

export const SCHOOL_NEEDS: Partial<Record<Role, readonly (readonly PieceId[])[]>> = {
  classroom: [['desk-pupil', 'desk-pair', 'desk-pupil-small'], ['chair-pupil', 'chair-pupil-small']], 'class-small': [['desk-pair', 'desk-pupil'], ['chair-pupil']], playroom: [['table-low'], ['cubbies']], 'toilet-low': [['toilet-low'], ['basin-low', 'basin-small']],
  science: [['bench-science', 'desk-pair']], prep: [['cupboard-glass', 'cabinet']], art: [['table-art', 'table-long']], music: [['piano']], library: [['bookcase', 'shelf-library']], computers: [['desk-screens', 'desk-office']], lecture: [['row-lecture', 'chair-pad']], seminar: [['table-meet-four', 'desk-pair'], ['chair-pad', 'chair-pupil']],
  caretaker: [['tool-chest', 'tool-wall', 'tool-bench']], 'sick-room': [['couch', 'bed-single'], ['medicine-cupboard']], 'desk-hall': [['desk-front']], 'school-hall': [['shoes-cubby', 'trophies']], canteen: [['counter-trays'], ['table-canteen', 'table-six', 'table-dine']],
};
export const SCHOOL_EXTRAS: Partial<Record<Role, readonly PieceId[]>> = {
  classroom: ['cubbies', 'bookcase-low', 'plant', 'cabinet', 'bin-paper', 'coat-stand', 'bookcase', 'cart-books', 'fish-tank', 'trolley', 'locker-school', 'broom', 'television-old', 'skeleton', 'heater-fan', 'boxes', 'plant-tall'], 'class-small': ['bookcase-low', 'coat-stand', 'plant', 'bin-paper', 'cabinet', 'cart-books', 'locker-school', 'broom'], playroom: ['cubbies', 'toy-box', 'blocks', 'bookcase-low', 'house-play', 'beanbag', 'plant'], nap: ['cubbies', 'laundry-basket', 'plant'],
  science: ['cupboard-glass', 'cabinet', 'bench-flasks', 'skeleton'], prep: ['cupboard-glass', 'shelf-metal', 'cabinet', 'boxes'], art: ['rack-drying', 'wall-paper', 'easel', 'shelf-metal', 'wall-paint'], music: ['case-strings', 'bookcase-low', 'stand-music', 'cabinet', 'guitar'], library: ['bookcase', 'plant-tall', 'cart-books', 'armchair', 'bookcase'],
  computers: ['cabinet', 'plant', 'copier', 'server-rack'], lecture: ['plant', 'cabinet-low'], seminar: ['bookcase', 'plant-tall', 'cabinet-low', 'coat-stand'], caretaker: ['shelf-metal', 'locker', 'boxes', 'mop', 'vacuum', 'wall-cartons'], 'sick-room': ['chair-metal', 'cabinet', 'bedside', 'plant'], 'desk-hall': ['chairs-row', 'plant-tall', 'coat-stand', 'bookcase-low'],
  'school-hall': ['shoes-cubby', 'plant-tall', 'umbrella-stand', 'bench', 'trophies'], 'sports-hall': ['stand-rows', 'cones', 'horse', 'bench-gym', 'boxing-bag', 'weights-rack'], assembly: ['chairs-stacked', 'bench-gym', 'plant-tall'], canteen: ['bins-sorted', 'plant-tall', 'drinks-machine', 'water-cooler'],
};
export const SCHOOL_ON_WALLS: Partial<Record<Role, readonly PieceId[]>> = {
  classroom: WALL_WORK, 'class-small': ['clock', 'poster', 'map-wall', 'notice', 'calendar'], playroom: ['work-pupils', 'photos', 'work-pupils', 'clock', 'poster'], nap: ['photos', 'picture'], science: ['eye-chart', 'poster', 'clock', 'work-pupils', 'notice'], prep: ['notice'], art: ['work-pupils', 'picture', 'work-pupils', 'poster', 'board-pins'], music: ['poster', 'clock', 'photos', 'picture'],
  library: ['clock', 'map-wall', 'picture', 'notice'], computers: ['clock', 'poster', 'notice'], lecture: ['clock', 'notice', 'picture'], seminar: ['clock', 'map-wall', 'picture', 'notice'], caretaker: ['calendar', 'clock', 'notice'], 'sick-room': ['eye-chart', 'poster', 'clock'], 'desk-hall': ['notice', 'clock', 'board-pins', 'poster'],
  'school-hall': ['work-pupils', 'clock', 'photos', 'notice', 'work-pupils', 'picture'], 'sports-hall': ['clock', 'notice', 'lamp-alarm'], assembly: ['picture', 'clock', 'photos'], canteen: ['chalkboard', 'clock', 'work-pupils', 'poster'], 'school-way': ['work-pupils', 'photos', 'notice', 'work-pupils', 'clock', 'board-pins'],
};
export const SCHOOL_ON_TOP: Partial<Record<Role, readonly PieceId[]>> = {
  classroom: ['papers', 'books', 'homework', 'papers', 'papers', 'books', 'homework'], 'class-small': ['papers', 'papers', 'books', 'glasses'], playroom: ['toy-bear', 'papers', 'books'], science: ['microscope', 'papers', 'flasks', 'microscope'], art: ['bottles', 'papers'], seminar: ['papers', 'glasses', 'papers', 'books'], caretaker: ['radio', 'kettle', 'papers'], 'sick-room': ['bottles', 'papers'], canteen: ['dishes', 'bowls', 'glasses'],
};
export const SCHOOL_ABOUT: Partial<Record<Role, readonly PieceId[]>> = {
  classroom: ['bags', 'papers', 'bags', 'bin-paper'], 'class-small': ['bags', 'papers'], playroom: ['toys', 'toys', 'shoes', 'cushion'], nap: ['cushion', 'shoes', 'toys'], science: ['bags', 'bin-paper'], art: ['papers', 'box', 'papers'], music: ['bags', 'papers'], library: ['book-pile', 'bags'], lecture: ['papers', 'bags'], seminar: ['bags', 'papers'], caretaker: ['box', 'papers'],
  'school-hall': ['shoes', 'bags', 'shoes'], 'sports-hall': ['bags', 'shoes', 'ball-large'], assembly: ['papers', 'bags'], canteen: ['bags', 'papers'], 'school-way': ['bags', 'papers', 'shoes'],
};
export const SCHOOL_FULL: Partial<Record<Role, number>> = {
  classroom: 0.3, 'class-small': 0.32, playroom: 0.2, nap: 0.16, 'toilet-low': 0.2, science: 0.3, prep: 0.36, art: 0.28, music: 0.18, library: 0.32, computers: 0.3, lecture: 0.36, seminar: 0.28, caretaker: 0.34, 'sick-room': 0.28, 'desk-hall': 0.22, 'school-hall': 0.14, 'sports-hall': 0.07, assembly: 0.16, canteen: 0.26, 'school-way': 0.08,
};
