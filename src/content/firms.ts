import type { WingUse } from './wings.ts';

/**
 * Who rents a part of an office floor. Each type of firm has a plan of its own and things of its own: one large room
 * with a few beside it, or a corridor of small ones.
 */
export const FIRM_TYPES = ['open', 'cells', 'studio', 'calls', 'legal', 'tech', 'board', 'empty'] as const;
export type FirmType = (typeof FIRM_TYPES)[number];

interface FirmFacts {
  /** The room that its front door opens into. What a firm is is read from it, also in floors from the save. */
  main: WingUse;
  /** One floor with rooms at its edges, or rooms on both sides of a corridor. */
  plan: 'floor' | 'rows';
  /** From so many square metres on. A smaller firm of the kind is not told apart from others. */
  from: number;
  /** For a floor: the rooms beside it by the size of the firm, the most important first. */
  beside?: readonly (readonly [from: number, uses: readonly WingUse[]])[];
  /** For rows: what it cannot do without, and what all else is, with windows and without, with how much of it is wanted. */
  must?: readonly WingUse[];
  lit?: Readonly<Partial<Record<WingUse, number>>>;
  dark?: Readonly<Partial<Record<WingUse, number>>>;
  /** Metres along the corridor of rooms with windows. */
  wide?: readonly [least: number, most: number];
}

export const FIRMS: Readonly<Record<FirmType, FirmFacts>> = {
  open: { main: 'floor-open', plan: 'floor', from: 0, beside: [[420, ['meeting', 'pantry', 'manager', 'print', 'meeting', 'archive', 'manager', 'meeting', 'servers']], [240, ['meeting', 'pantry', 'manager', 'print', 'meeting', 'archive']], [140, ['meeting', 'pantry', 'manager', 'print']], [80, ['meeting', 'pantry']], [44, ['meeting']]] },
  studio: { main: 'floor-studio', plan: 'floor', from: 0, beside: [[420, ['meeting', 'print', 'pantry', 'manager', 'archive', 'meeting', 'print']], [240, ['meeting', 'print', 'pantry', 'manager', 'archive']], [140, ['meeting', 'print', 'pantry', 'archive']], [80, ['meeting', 'print']], [44, ['meeting']]] },
  tech: { main: 'floor-tech', plan: 'floor', from: 0, beside: [[420, ['servers', 'pantry', 'meeting', 'meeting', 'manager', 'meeting', 'print', 'servers']], [240, ['servers', 'pantry', 'meeting', 'meeting', 'manager']], [140, ['servers', 'pantry', 'meeting', 'meeting']], [80, ['servers', 'pantry']], [44, ['servers']]] },
  calls: { main: 'floor-calls', plan: 'floor', from: 60, beside: [[420, ['pantry', 'manager', 'meeting', 'servers', 'pantry', 'manager', 'archive']], [240, ['pantry', 'manager', 'meeting', 'servers']], [140, ['pantry', 'manager', 'meeting']], [80, ['pantry', 'manager']], [44, ['pantry']]] },
  cells: { main: 'hall-cells', plan: 'rows', from: 90, must: ['meeting', 'cell', 'print', 'pantry', 'archive'], lit: { cell: 8, manager: 1, meeting: 1 }, dark: { archive: 1.4, meeting: 1, print: 0.8, pantry: 0.6 }, wide: [2.6, 3.7] },
  legal: { main: 'hall-legal', plan: 'rows', from: 90, must: ['partner', 'archive', 'meeting', 'pantry', 'archive'], lit: { partner: 6, cell: 1.4, meeting: 1 }, dark: { archive: 3, meeting: 1, print: 0.6, pantry: 0.4 }, wide: [3.4, 4.8] },
  board: { main: 'hall-board', plan: 'rows', from: 120, must: ['boardroom', 'partner', 'pantry', 'meeting', 'manager'], lit: { partner: 3, manager: 2, meeting: 1.4, boardroom: 0.5 }, dark: { pantry: 1, meeting: 1.4, archive: 1, print: 0.4 }, wide: [4.4, 7] },
  empty: { main: 'to-let', plan: 'floor', from: 0, beside: [] },
};
/** What a firm is, by its first room. */
export const firmOfRoom = (use: string): FirmType | null => FIRM_TYPES.find((t) => FIRMS[t].main === use) ?? null;
/** The types that take turns, floor by floor. */
export const TURNS: readonly FirmType[] = ['open', 'cells', 'studio', 'calls', 'legal', 'tech'];
/** Whoever works at one of these needs daylight. */
export const DESKS: ReadonlySet<string> = new Set(['desk-office', 'bench-four', 'bench-six', 'desk-corner', 'desk-boss', 'desk-high-work', 'desk-calls', 'table-drawing']);
/** Metres from a window beyond which nobody has a desk. */
export const DESK_LIGHT = 9;
