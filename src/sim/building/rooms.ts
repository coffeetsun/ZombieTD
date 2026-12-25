import type { FloorPlan, InnerDoor } from './plan.ts';

/** A room that somebody sleeps in for a night: its bathroom, and its number on the wall beside its door. */
export interface HotelRoom {
  room: number;
  bath: number;
  number: string;
  door: InnerDoor;
}

const SLEEPS: ReadonlySet<string> = new Set(['room-single', 'room-double', 'room-twin', 'room-family', 'suite']);
const WAYS: ReadonlySet<string> = new Set(['corridor', 'core', 'hotel-lobby', 'hall']);

/** The rooms of a hotel's floor. Their numbers begin with the floor and go on from door to door, as one walks. */
export function roomsOf(plan: FloorPlan): HotelRoom[] {
  const left = plan.rooms.flatMap((r): Omit<HotelRoom, 'number'>[] => {
    if (!SLEEPS.has(r.use)) return [];
    const own = plan.doors.filter((d) => d.outer === null && (d.a === r.id || d.b === r.id));
    const beyond = (d: InnerDoor): number => (d.a === r.id ? d.b : d.a);
    const door = own.find((d) => WAYS.has(plan.rooms[beyond(d)]?.use ?? ''));
    const bath = own.map(beyond).find((o) => plan.rooms[o]?.use === 'hotel-bath');
    return door && bath !== undefined ? [{ room: r.id, bath, door }] : [];
  });
  // Beginning at one end of the corridors: at the door that is furthest from all others.
  const far = (d: InnerDoor): number => left.reduce((s, o) => s + Math.hypot(o.door.x - d.x, o.door.z - d.z), 0);
  let here: InnerDoor | null = null;
  const out: HotelRoom[] = [];
  while (left.length > 0) {
    let best = 0;
    let least = Infinity;
    for (const [i, { door }] of left.entries()) {
      const off = here ? Math.hypot(door.x - here.x, door.z - here.z) : -far(door);
      if (off < least) [best, least] = [i, off];
    }
    const [next] = left.splice(best, 1) as [Omit<HotelRoom, 'number'>];
    here = next.door;
    out.push({ ...next, number: `${plan.floor + 1}${String(out.length + 1).padStart(2, '0')}` });
  }
  return out;
}
