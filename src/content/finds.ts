import type { Part } from './people.ts';

/**
 * Who is found in a room, by whose house it is and what the room is for: each part as often as it is named. `student`
 * stands for whoever learns in a college; in schools for children only those who teach are ever found.
 */
type House = 'hospital' | 'station' | 'office' | 'school' | 'hotel' | 'mall' | 'works' | 'terminal' | 'parking' | 'public' | 'small' | 'below';
export const FOUND_IN: Readonly<Record<House, readonly Part[]>> = {
  hospital: ['patient', 'nurse', 'visitor', 'patient'],
  station: ['officer'],
  office: ['worker'],
  school: ['student', 'student', 'student', 'teacher'],
  hotel: ['guest', 'guest', 'staff'],
  mall: ['customer', 'customer', 'customer', 'staff'],
  works: ['mechanic'],
  terminal: ['traveller', 'traveller', 'traveller', 'traveller', 'staff'],
  parking: ['passer'],
  public: ['visitor', 'visitor', 'staff'],
  small: ['passer'],
  below: ['staff', 'mechanic'],
};
/** The same for rooms where others are than in the rest of the house. */
export const FOUND_IN_ROOM: Readonly<Record<string, readonly Part[]>> = {
  ward: ['patient', 'patient', 'patient', 'nurse'], theatre: ['nurse', 'nurse', 'patient'], nurses: ['nurse'], laboratory: ['nurse'], medicines: ['nurse'], waiting: ['patient', 'visitor'], recovery: ['patient', 'nurse'],
  mortuary: ['nurse'], washhouse: ['staff'], plant: ['mechanic'], staffroom: ['staff'], 'back-office': ['staff'], bureau: ['worker'], office: ['worker'],
  cells: ['visitor'], 'front-desk': ['officer', 'visitor'], stock: ['staff'], galley: ['staff'], linen: ['staff'], canteen: ['student', 'staff'], guard: ['officer'],
  'office-lobby': ['worker', 'visitor', 'staff'], 'food-court': ['customer', 'customer', 'customer', 'staff'], service: ['staff'], 'ticket-office': ['staff'], 'control-room': ['staff'],
  'floor-studio': ['worker'], 'light-unit': ['mechanic'], 'works-office': ['worker'],
};
/** Of those in the room that customers come into, the share that works there. */
export const BEHIND_COUNTER = 0.34;
/** Of the turned of a block of flats, the share that is not in a home. */
export const ON_STAIRS = 0.09;
/** How often there is a second and a third of a family where there is one. */
export const MORE_OF_HOME = [0.42, 0.4, 0.3] as const;
