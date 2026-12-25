import type { PieceId } from '../furniture.ts';
import { back, booths, counters, deep, g, may, maybe, one, type Part, type Pattern, type Role, row, run, single, table, wide } from './kit.ts';

/** Police and fire stations. */

const place = (on: PieceId = 'computer'): Part[] => [{ piece: 'desk-office', u: 0, v: 0.35, turn: 0 }, may({ piece: on, u: 0.12, v: 0.22, turn: 0, y: 0.74 }), may({ piece: 'chair-office', u: 0.24, v: 1, turn: 2 })];
/** Cells side by side: a bunk and a toilet behind bars, with the door slid open before them. */
export function cells(most: number, bunk: PieceId = 'bunk-cell'): Part[][] {
  const [each, long] = [2.26, wide('wall-cell')];
  const front = long * 2 + 0.05;
  return Array.from({ length: most }, (_, less) => {
    const n = most - less;
    const wall = (u: number, must: boolean): Part[] => [0, 1].map((k): Part => ({ piece: 'wall-cell', u, v: long * (k + 0.5) + k * 0.004, turn: 1, ...(must ? {} : { may: true }) }));
    return [
      ...Array.from({ length: n }, (_, i): Part[] => {
        const u = (i - (n - 1) / 2) * each;
        return [
          { piece: 'bars-cell', u: u - 0.48, v: front, turn: 0 },
          { piece: 'bars-open', u: u - 0.42, v: front + 0.09, turn: 0 },
          { piece: bunk, u: u - 0.66, v: deep(bunk) / 2 + 0.02, turn: 0 },
          may({ piece: 'toilet-steel', u: u + 0.7, v: 0.3, turn: 0 }),
        ];
      }).flat(),
      ...Array.from({ length: n + 1 }, (_, i) => wall((i - n / 2) * each, i > 0 && i < n)).flat(),
    ];
  });
}
/** Behind its door, with its nose to it: the largest that the hall holds. */
const engine = (id: PieceId, u = 0): Part[] => [{ piece: id, u, v: 1.26 + deep(id) / 2, turn: 2 }];
const engines = (u = 0): Part[][] => (['engine-fire', 'engine-short', 'engine-small'] as const).map((id) => engine(id, u));
const bunks = (id: PieceId, n: number): Part[][] => Array.from({ length: n }, (_, less) => Array.from({ length: n - less }, (_, i): Part[] => {
  const u = (i - (n - less - 1) / 2) * 1.72;
  return [{ piece: id, u, v: deep(id) / 2 + 0.02, turn: 0 }, may({ piece: 'locker-bed', u: u + 0.78, v: 0.25, turn: 0 })];
}).flat());

/** Benches back to back, where there is space for them. */
const WAIT = { rows: { units: [[{ piece: 'bench-wait', u: 0, v: -0.26, turn: 2 }, { piece: 'bench-wait', u: 0, v: 0.26, turn: 0 }]], aisle: 1.4, end: 1.4, front: 2.2, most: 3, lie: 'across' } } as const satisfies Pick<Pattern, 'rows'>;
const FRONT: readonly Pattern[] = [
  { name: 'a high desk and a bench', groups: [g('facing', ...counters('desk-high', 2, { back: ['filing-cabinet', 'wall-files'], gap: 1 }), one('desk-high')), g('wall', ...run('bench-wait', 2)), maybe('wall', one('bench-wait')), maybe('blank', one('board-cases')), maybe('corner', one('flag-pole')), maybe('corner', one('plant-tall'))], ...WAIT },
  { name: 'behind the counter', groups: [g('blank', ...counters('desk-high', 2, { back: ['wall-files'], gap: 1 }), one('desk-high')), g('wall', ...run('chairs-row', 2)), maybe('wall', place()), maybe('blank', one('map-wall')), maybe('corner', one('water-cooler')), maybe('corner', one('flag-pole'))], ...WAIT },
  { name: 'the radio in the corner', groups: [g('blank', ...counters('desk-high', 1, { gap: 1 }), one('desk-high')), g('wall', [{ piece: 'desk-radio', u: 0, v: 0.41, turn: 0 }, may({ piece: 'chair-office', u: 0, v: 1.12, turn: 2 })], one('desk-radio')), g('wall', one('bench-wait'), one('chair-metal')), maybe('blank', one('notice')), maybe('blank', one('map-wall')), maybe('corner', one('coat-stand'))], ...WAIT },
  { name: 'forms to fill in', groups: [g('blank', ...counters('desk-front', 2, { back: ['filing-cabinet'], gap: 1 }), one('desk-front')), maybe('wall', one('writing-desk')), g('wall', ...run('chairs-row', 2)), maybe('corner', one('ticket-stand')), maybe('blank', one('board-cases')), maybe('corner', one('plant-tall'))], ...WAIT },
];

export const STATION_PATTERNS: Partial<Record<Role, readonly Pattern[]>> = {
  'front-desk': FRONT,
  police: [
    ...FRONT.map((p): Pattern => ({ ...p, size: [16, 999] })),
    { name: 'a desk and a chair', size: [0, 18], groups: [g('wall', place(), one('desk')), g('wall', one('chair-metal')), maybe('blank', one('map-wall')), maybe('corner', one('coat-stand')), maybe('blank', one('notice'))] },
    { name: 'on watch', size: [0, 18], groups: [g('glass', place(), one('desk')), g('wall', one('bench-wait'), one('chair-metal')), maybe('blank', one('filing-cabinet')), maybe('corner', one('bike-police')), maybe('blank', one('clock'))] },
    { name: 'the kettle is on', size: [0, 18], groups: [g('wall', place('papers'), one('desk')), g('wall', row('chair-metal', 'side-table?')), maybe('blank', one('board-cases')), maybe('corner', one('heater')), maybe('corner', one('water-cooler'))] },
  ],
  interview: [
    { name: 'a table that does not move', groups: [g('middle', table('table-bolted', 'chair-metal', [2, 1, 0, 0])), g('blank', one('mirror-wide')), maybe('corner', one('chair-metal'))] },
    { name: 'under the lamp', groups: [g('middle', [...table('table-bolted', 'chair-metal', [1, 1, 0, 0]), may({ piece: 'lamp-shade', u: 0, v: 0.8, turn: 0 })], table('table-bolted', 'chair-metal', [1, 1, 0, 0])), maybe('blank', one('mirror-wide')), maybe('blank', one('filing-cabinet'))] },
    { name: 'on tape', groups: [g('wall', table('table-bolted', 'chair-metal', [1, 0, 1, 1])), maybe('blank', one('mirror-wide')), maybe('wall', one('television-old')), maybe('blank', one('clock'))] },
  ],
  cells: [
    { name: 'all along one wall', groups: [g('blank', ...cells(5)), maybe('facing', ...cells(4)), maybe('wall', one('bench-wait')), maybe('blank', one('post-measure')), maybe('wall', place())] },
    { name: 'on both sides', groups: [g('blank', ...cells(3)), maybe('facing', ...cells(3)), maybe('blank', ...cells(2)), maybe('wall', one('desk-high')), maybe('corner', one('cupboard-rounds'))] },
    { name: 'a guard at the door', groups: [g('blank', ...cells(4)), g('door', place(), one('desk')), maybe('facing', ...cells(3)), maybe('blank', one('post-measure')), maybe('blank', one('locker'))] },
  ],
  armoury: [
    { name: 'racked', groups: [g('blank', ...run('rack-guns', 3)), g('blank', ...run('cupboard-rounds', 2)), maybe('wall', one('rack-shields')), maybe('wall', one('rail-vests')), maybe('blank', one('tool-bench'))] },
    { name: 'counted', groups: [g('blank', ...run('rack-guns', 2)), maybe('blank', ...run('cupboard-rounds', 3)), maybe('wall', one('desk-office')), maybe('wall', one('rail-vests')), maybe('corner', one('safe'))] },
    { name: 'half empty', groups: [g('blank', one('rack-guns')), maybe('blank', one('cupboard-rounds')), maybe('wall', one('rail-vests')), maybe('wall', one('rack-shields')), maybe('corner', one('box'))] },
  ],
  records: [
    { name: 'files in rows', groups: [g('blank', ...run('wall-files', 5)), maybe('blank', ...run('shelf-evidence', 3)), maybe('wall', place())], rows: { units: [back('wall-files'), back('shelf-evidence')], aisle: 0.95, end: 0.9 } },
    { name: 'things in bags', groups: [g('blank', ...run('shelf-evidence', 4)), g('blank', ...run('filing-cabinet', 4)), maybe('wall', place()), maybe('corner', one('boxes'))], rows: { units: [back('shelf-evidence')], aisle: 1, end: 0.9 } },
    { name: 'cabinets', groups: [g('blank', ...run('filing-cabinet', 6)), maybe('blank', ...run('filing-cabinet', 5)), maybe('wall', place('papers')), maybe('blank', one('copier')), maybe('corner', one('boxes'))] },
  ],
  mess: [
    { name: 'one long table', groups: [g('middle', table('table-long', 'chair-metal', [4, 4, 0, 0]), table('table-six', 'chair-metal', [3, 3, 0, 0]), table('table-dine', 'chair-metal', [2, 2, 0, 0])), g('blank', row('fridge-steel', 'range', 'worktop', 'sink-unit', 'worktop?'), row('fridge', 'hob', 'worktop', 'sink-unit'), row('fridge', 'sink-small')), maybe('blank', one('television')), maybe('corner', one('drinks-machine')), maybe('wall', one('sofa-three'))] },
    { name: 'a kitchen like at home', groups: [g('blank', row('fridge', 'worktop', 'hob', 'worktop', 'sink-unit', 'worktop?'), row('fridge', 'hob', 'sink-unit'), row('fridge', 'sink-small')), g('middle', table('table-six', 'chair-dine', [3, 3, 1, 1]), table('table-dine', 'chair-dine', [2, 2, 0, 0])), maybe('wall', one('sofa-two')), maybe('blank', one('television')), maybe('corner', one('plant-tall'))] },
    { name: 'benches at the wall', groups: [g('wall', ...booths(3, 'condiments'), table('table-dine', 'chair-metal', [2, 0, 1, 1])), g('blank', row('fridge', 'worktop', 'hob', 'sink-unit'), row('fridge', 'sink-small')), maybe('middle', table('table-long', 'chair-metal', [3, 3, 0, 0])), maybe('corner', one('drinks-machine')), maybe('blank', one('notice')), maybe('wall', one('pool-table'))] },
  ],
  bunks: [
    { name: 'two by two', groups: [g('blank', ...bunks('bed-bunk', 4)), maybe('facing', ...bunks('bed-bunk', 4)), maybe('blank', ...run('locker', 3)), maybe('corner', one('coat-stand'))] },
    { name: 'a bed each', groups: [g('blank', ...bunks('bed-single', 4)), maybe('facing', ...bunks('bed-single', 4)), maybe('blank', ...run('locker', 4)), maybe('wall', one('armchair'))] },
    { name: 'iron beds', groups: [g('wall', ...bunks('bed-iron', 4)), maybe('facing', ...bunks('bed-iron', 3)), maybe('blank', ...run('locker', 4)), maybe('middle', table('table-two', 'chair-metal', [1, 1, 0, 0])), maybe('corner', one('television-old'))] },
  ],
  gear: [
    { name: 'coats and boots', groups: [g('blank', ...run('rack-gear', 4)), maybe('blank', ...run('rack-gear', 3)), maybe('wall', one('bench-locker')), maybe('blank', one('rack-air')), maybe('wall', one('boots-row'))], rows: { units: [single('bench-locker')], aisle: 0.9, end: 0.8, most: 1 } },
    { name: 'hoses', groups: [g('blank', ...run('rack-hoses', 3)), g('blank', ...run('rack-air', 2)), maybe('blank', one('rack-gear')), maybe('corner', one('cones')), maybe('wall', one('generator')), maybe('blank', one('ladder-wall'))] },
    { name: 'all of it', groups: [g('blank', row('rack-gear', 'rack-hoses'), one('rack-gear')), maybe('blank', row('rack-air', 'tool-chest?')), maybe('blank', ...run('rack-gear', 2)), maybe('wall', one('hand-truck')), maybe('corner', one('cones')), maybe('wall', one('generator'))] },
  ],
  workshop: [
    { name: 'a bench and tools', groups: [g('wall', one('tool-bench')), maybe('wall', one('tool-bench')), g('blank', one('tool-wall')), maybe('blank', ...run('wall-parts', 2)), maybe('wall', one('tool-chest')), maybe('wall', one('generator')), maybe('corner', one('ladders'))] },
    { name: 'parts', groups: [g('blank', ...run('wall-parts', 3)), g('wall', one('tool-bench')), maybe('blank', one('wall-tools')), maybe('blank', one('tool-wall')), maybe('corner', one('tool-chest')), maybe('middle', single('table-folding')), maybe('corner', one('boxes'))] },
    { name: 'something taken apart', groups: [g('middle', single('table-folding'), single('table-steel-long')), g('wall', one('tool-bench')), maybe('blank', one('tool-wall')), maybe('blank', ...run('wall-tools', 2)), maybe('wall', one('generator')), maybe('wall', one('generator')), maybe('corner', one('tool-chest'))] },
  ],
  showers: [
    { name: 'side by side', groups: [g('blank', ...run('shower', 4)), g('blank', row('basin', 'basin?')), maybe('wall', one('bench-locker')), maybe('blank', one('locker'))] },
    { name: 'and a place to change', groups: [g('blank', ...run('shower', 3)), g('wall', one('bench-locker'), one('stool')), maybe('blank', ...run('locker', 2)), maybe('blank', row('basin', 'basin?')), maybe('corner', one('laundry-basket'))] },
    { name: 'steamed up', groups: [g('corner', one('shower')), g('corner', one('shower')), maybe('corner', one('shower')), g('blank', row('basin', 'basin', 'basin?'), one('basin')), maybe('blank', one('toilet')), maybe('corner', one('mop'))] },
  ],
  engines: [
    { name: 'coats by the engine', groups: [g('bay', ...engines()), maybe('bay', ...engines(3.4), ...engines(-3.4)), maybe('bay', ...engines(6.8), ...engines(-6.8)), g('blank', ...run('rack-gear', 4)), maybe('blank', ...run('rack-hoses', 2)), maybe('blank', one('reel-hose')), maybe('blank', one('ladder-wall')), maybe('corner', one('cones')), maybe('blank', one('lamp-alarm')), maybe('wall', one('boots-row')), maybe('corner', one('pole-slide'))] },
    { name: 'hoses along the wall', groups: [g('bay', ...engines()), maybe('bay', ...engines(3.4), ...engines(-3.4)), maybe('bay', ...engines(6.8), ...engines(-6.8)), g('blank', ...run('rack-hoses', 3)), maybe('blank', ...run('rack-gear', 3)), maybe('blank', ...run('rack-air', 2)), maybe('wall', one('tool-chest')), maybe('blank', one('ladder-wall')), maybe('blank', one('reel-hose')), maybe('corner', one('pole-slide')), maybe('wall', one('generator'))] },
    { name: 'being mended', groups: [g('bay', ...engines()), maybe('bay', ...engines(3.4), ...engines(-3.4)), g('wall', one('tool-bench')), maybe('blank', one('tool-wall')), maybe('corner', one('tool-chest')), maybe('blank', ...run('rack-gear', 3)), maybe('blank', ...run('rack-hoses', 2)), maybe('corner', one('cones')), maybe('corner', one('cones')), maybe('blank', one('reel-hose'))] },
  ],
  'gear-hall': [
    { name: 'laid out', groups: [g('blank', ...run('rack-gear', 5)), g('blank', ...run('rack-hoses', 3)), maybe('blank', ...run('rack-air', 2)), maybe('blank', one('ladder-wall')), maybe('corner', one('pole-slide')), maybe('blank', one('reel-hose')), maybe('corner', one('cones'))], rows: { units: [back('rack-gear'), back('rack-hoses')], aisle: 1.5, end: 1.4, front: 2.4, most: 2 } },
    { name: 'to train in', groups: [g('blank', ...run('rack-gear', 4)), maybe('blank', ...run('rack-hoses', 2)), g('wall', one('tool-bench')), maybe('wall', one('generator')), maybe('blank', one('ladder-wall')), maybe('corner', one('boxing-bag')), maybe('wall', one('weights-rack')), maybe('corner', one('cones')), maybe('corner', one('pole-slide'))], rows: { units: [single('mat-gym')], aisle: 0.9, end: 0.9, front: 3, most: 2 } },
    { name: 'benches between the racks', groups: [g('blank', ...run('rack-hoses', 3)), g('blank', ...run('rack-gear', 4)), maybe('blank', ...run('rack-air', 3)), maybe('wall', one('tool-chest')), maybe('blank', one('reel-hose')), maybe('corner', one('cones'))], rows: { units: [single('bench-locker'), single('rack-air')], aisle: 1.4, end: 1.4, front: 2.4, most: 2 } },
  ],
};

export const STATION_NEEDS: Partial<Record<Role, readonly (readonly PieceId[])[]>> = {
  'front-desk': [['desk-high', 'desk-front', 'desk-office'], ['bench-wait', 'chairs-row', 'chair-metal']], police: [['desk-office', 'desk', 'desk-high', 'table-small']], interview: [['table-bolted', 'table-two']], armoury: [['rack-guns']], records: [['wall-files', 'filing-cabinet']],
  mess: [['table-long', 'table-dine', 'table-two'], ['fridge', 'fridge-small'], ['sink-unit', 'sink-small']], bunks: [['bed-single', 'bed-iron', 'bed-bunk']], gear: [['rack-gear', 'rack-hoses']], workshop: [['tool-bench', 'table-folding']], showers: [['shower'], ['basin', 'basin-small']], 'gear-hall': [['rack-gear', 'rack-hoses']],
};
export const STATION_EXTRAS: Partial<Record<Role, readonly PieceId[]>> = {
  'front-desk': ['filing-cabinet', 'plant-tall', 'bench-wait', 'water-cooler', 'coat-stand', 'chairs-row'], police: ['filing-cabinet', 'coat-stand', 'chair-metal', 'plant', 'bike-police'], interview: ['chair-metal'], cells: ['bench-wait', 'locker', 'mop'], armoury: ['cupboard-rounds', 'rack-guns', 'locker'],
  records: ['wall-files', 'filing-cabinet', 'shelf-evidence', 'boxes'], mess: ['sofa-two', 'plant-tall', 'bookcase-low', 'drinks-machine', 'locker', 'chair-metal'], bunks: ['locker', 'armchair', 'bookcase-low', 'coat-stand', 'fan'], gear: ['rack-air', 'rack-gear', 'rack-hoses', 'locker', 'cones', 'tool-chest'],
  workshop: ['wall-parts', 'wall-tools', 'tool-chest', 'boxes', 'wall-paint'], showers: ['bench-locker', 'laundry-basket', 'locker'], engines: ['rack-gear', 'rack-hoses', 'tool-chest', 'rack-air', 'generator', 'locker', 'cones'], 'gear-hall': ['rack-gear', 'rack-hoses', 'rack-air', 'tool-chest', 'locker', 'generator', 'cones'],
};
export const STATION_ON_WALLS: Partial<Record<Role, readonly PieceId[]>> = {
  'front-desk': ['notice', 'clock', 'map-wall', 'poster', 'board-cases'], police: ['notice', 'map-wall', 'clock', 'poster'], interview: ['clock', 'notice'], cells: ['clock', 'notice', 'pipes'], armoury: ['notice'], records: ['clock', 'notice'], mess: ['clock', 'poster', 'calendar', 'picture', 'notice'], bunks: ['poster', 'clock', 'photos', 'lamp-alarm'],
  gear: ['lamp-alarm', 'notice', 'clock'], workshop: ['clock', 'calendar', 'pipes'], showers: ['mirror', 'pipes'], engines: ['lamp-alarm', 'clock', 'notice', 'pipes', 'reel-hose', 'map-wall'], 'gear-hall': ['lamp-alarm', 'clock', 'notice', 'map-wall', 'ladder-wall'],
};
export const STATION_ON_TOP: Partial<Record<Role, readonly PieceId[]>> = { 'front-desk': ['papers', 'papers', 'glasses'], police: ['papers', 'kettle'], interview: ['papers', 'glasses'], records: ['papers', 'books'], mess: ['dishes', 'condiments', 'bottles', 'fruit', 'kettle', 'papers', 'glasses'], bunks: ['radio', 'books', 'lamp-table', 'glasses'], workshop: ['papers', 'radio'], cells: ['papers'], armoury: ['papers'] };
export const STATION_ABOUT: Partial<Record<Role, readonly PieceId[]>> = { 'front-desk': ['papers'], police: ['papers'], records: ['papers', 'box', 'papers'], bunks: ['shoes', 'clothes', 'bags'], gear: ['shoes', 'box'], workshop: ['box', 'papers'], mess: ['papers', 'bags'], engines: ['box', 'crates-drinks'], cells: ['clothes', 'shoes', 'papers'], showers: ['clothes', 'shoes'], armoury: ['box'], 'gear-hall': ['box', 'shoes'] };
