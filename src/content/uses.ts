import { type PieceId, pieceOf } from './furniture.ts';

/**
 * What a piece of furniture is good for beside holding things. Lists by name say what `is` alone does not know: an
 * operating table is a bed to whoever furnishes, and nobody sleeps there.
 */
export type Use =
  /** Somebody lies down on it: `soft` says how well they sleep. */
  | { does: 'sleep'; soft: number }
  /** They sit; on a sofa they can sleep as well. */
  | { does: 'sit'; soft: number | null }
  /** It gives water while the mains run. What stands in it after that is a tank of so many litres, and bad to drink where `dirty`. */
  | { does: 'water'; mains: boolean; tank: number; dirty: boolean }
  /** One can cook at it. `needs` power, or burns a gas of its own; `flat` ones boil no water. */
  | { does: 'cook'; needs: 'power' | 'gas'; boils: boolean };

const NO_BEDS: ReadonlySet<string> = new Set(['cot', 'cot-ward', 'table-theatre']);
/** Beds are 1, and what is not made for a night is less. */
const SOFT: Readonly<Record<string, number>> = { 'bed-king': 1.05, 'bed-king-undone': 1.05, futon: 0.95, 'bunk-cell': 0.75, stretcher: 0.7, couch: 0.7, 'massage-table': 0.7, 'bed-ward-bare': 0.85 };
const SOFAS: Readonly<Record<string, number>> = { 'sofa-two': 0.75, 'sofa-three': 0.85, 'sofa-old': 0.8, 'sofa-two-throw': 0.78, 'sofa-three-throw': 0.88, 'sofa-block': 0.8, 'seat-low': 0.7, lounger: 0.75, 'deck-chair': 0.6, booth: 0.6, 'bench-wait': 0.55, 'chairs-row': 0.55, pew: 0.55, 'bench-station': 0.55, 'bench-mall': 0.55, 'bench-block': 0.55 };
/** Nobody sits down on these to rest. */
const NO_SEATS: ReadonlySet<string> = new Set(['chairs-stacked', 'dryer-chair', 'dentist-chair', 'stand-rows', 'cushion-kneel', 'chair-pupil-small']);
/** Litres that are in what stands beside the taps: cisterns, boilers and jugs, and none in a basin. */
const TANKS: Readonly<Record<string, { tank: number; dirty?: boolean; mains?: boolean }>> = {
  toilet: { tank: 7, dirty: true }, 'toilet-box': { tank: 9, dirty: true }, 'toilet-cover': { tank: 7, dirty: true }, 'toilet-low': { tank: 6, dirty: true }, 'toilet-steel': { tank: 6, dirty: true },
  'bath-full': { tank: 140, dirty: true, mains: true },
  boiler: { tank: 90, mains: false }, 'boiler-large': { tank: 900, mains: false, dirty: true }, 'water-tank': { tank: 1200, mains: false, dirty: true }, 'water-cooler': { tank: 14, mains: false }, 'machine-ice': { tank: 8 },
};
const DRY: ReadonlySet<string> = new Set(['urinal', 'machine-ice']);
const COOKERS: Readonly<Record<string, { needs: 'power' | 'gas'; boils: boolean }>> = {
  hob: { needs: 'power', boils: true }, 'gas-stove': { needs: 'gas', boils: true }, microwave: { needs: 'power', boils: false }, range: { needs: 'gas', boils: true }, 'noodle-boiler': { needs: 'gas', boils: true }, 'wok-range': { needs: 'gas', boils: true },
  fryer: { needs: 'power', boils: false }, griddle: { needs: 'power', boils: false }, 'deck-oven': { needs: 'power', boils: false }, 'stove-wood': { needs: 'gas', boils: true },
};

const known = new Map<string, Use | null>();
/** What somebody can do at a piece, or null. */
export function useOf(piece: PieceId | string): Use | null {
  const had = known.get(piece);
  if (had !== undefined) return had;
  const { is } = pieceOf(piece);
  const tank = DRY.has(piece) ? undefined : TANKS[piece];
  const use: Use | null =
    COOKERS[piece] ? { does: 'cook', ...COOKERS[piece] }
      : tank ? { does: 'water', mains: tank.mains ?? true, tank: tank.tank, dirty: tank.dirty ?? false }
        : is === 'bed' && !NO_BEDS.has(piece) ? { does: 'sleep', soft: SOFT[piece] ?? 1 }
          : is === 'seat' && !NO_SEATS.has(piece) ? { does: 'sit', soft: SOFAS[piece] ?? null }
            : (is === 'sink' || is === 'bath') && !DRY.has(piece) ? { does: 'water', mains: true, tank: 0, dirty: false }
              : null;
  known.set(piece, use);
  return use;
}
