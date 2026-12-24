import type { PlaceFile, Street } from '../place/shape.ts';

/** How high a deck stands above the ground, in metres. */
export const DECK = 5;
/** A ramp is this long, or half the bridge when that is shorter. */
const RAMP = 40;
/** Bridges cut off by the edge of the place do not come down there. */
const RIM = 0.5;

/** The line of a deck: x, y and z of each point, with a point wherever the slope changes. */
export type DeckLine = [x: number, y: number, z: number][];

interface Stretch {
  a: number;
  b: number;
  long: number;
}

/**
 * The bridges of a place with their heights. The map cuts one bridge into many pieces, so pieces that meet are one:
 * it comes down only where nothing goes on. Raised rail never comes down.
 */
export function deckLines(place: PlaceFile): { street: Street; line: DeckLine }[] {
  const streets = place.streets.filter((s) => s.level === 'bridge');
  const rails = streets.filter((s) => s.cls === 'rail').map((street) => ({ street, line: points(street).map(([x, z]): [number, number, number] => [x, DECK, z]) }));
  const roads = streets.filter((s) => s.cls !== 'rail');

  const nodes = new Map<string, number>();
  const at: [number, number][] = [];
  const nodeOf = (x: number, z: number): number => {
    const key = `${Math.round(x * 10)},${Math.round(z * 10)}`;
    const node = nodes.get(key) ?? at.push([x, z]) - 1;
    nodes.set(key, node);
    return node;
  };
  const stretches = roads.map((street) => {
    const pts = points(street);
    return pts.slice(1).map(([x, z], i): Stretch => {
      const [px, pz] = pts[i] as [number, number];
      return { a: nodeOf(px, pz), b: nodeOf(x, z), long: Math.hypot(x - px, z - pz) };
    });
  });
  const all = stretches.flat();

  /** How many stretches meet at each point, and how far it is along the bridge to where it touches the ground. */
  const meet = at.map(() => 0);
  for (const { a, b } of all) {
    meet[a] = (meet[a] as number) + 1;
    meet[b] = (meet[b] as number) + 1;
  }
  const far = at.map(([x, z], i) => (meet[i] === 1 && Math.hypot(x, z) < place.radius - RIM ? 0 : Infinity));
  settle(all, (s) => {
    const [a, b] = [far[s.a] as number, far[s.b] as number];
    far[s.a] = Math.min(a, b + s.long);
    far[s.b] = Math.min(b, a + s.long);
    return far[s.a] !== a || far[s.b] !== b;
  });
  /** How far from the ground the furthest spot of the whole bridge is. */
  const reach = at.map(() => 0);
  settle(all, (s) => {
    const [a, b] = [reach[s.a] as number, reach[s.b] as number];
    const most = Math.max(a, b, ((far[s.a] as number) + (far[s.b] as number) + s.long) / 2);
    reach[s.a] = most;
    reach[s.b] = most;
    return a !== most || b !== most;
  });

  const lines = roads.map((street, i): { street: Street; line: DeckLine } => {
    const line: DeckLine = [];
    for (const { a, b, long } of stretches[i] ?? []) {
      const [ax, az] = at[a] as [number, number];
      const [bx, bz] = at[b] as [number, number];
      const [fa, fb] = [far[a] as number, far[b] as number];
      const ramp = Math.min(RAMP, reach[a] as number);
      const height = (s: number): number => DECK * Math.min(1, Math.min(fa + s, fb + long - s) / ramp);
      const bends = [(fb - fa + long) / 2, ramp - fa, long - (ramp - fb)]
        .filter((s) => s > 0.01 && s < long - 0.01)
        .sort((p, q) => p - q)
        .filter((s, k, sorted) => k === 0 || s - (sorted[k - 1] as number) > 0.01);
      if (line.length === 0) line.push([ax, height(0), az]);
      for (const s of bends) line.push([ax + ((bx - ax) * s) / long, height(s), az + ((bz - az) * s) / long]);
      line.push([bx, height(long), bz]);
    }
    return { street, line };
  });
  return [...lines, ...rails].filter(({ line }) => line.length > 1);
}

/** Goes over the stretches until none has anything left to change. */
function settle(all: readonly Stretch[], change: (s: Stretch) => boolean): void {
  for (let again = true, left = all.length + 1; again && left > 0; left--) {
    again = false;
    for (const s of all) again = change(s) || again;
  }
}

/** The points of a street, without repeats. */
function points({ pts }: Street): [number, number][] {
  const out: [number, number][] = [];
  for (let i = 0; i + 1 < pts.length; i += 2) {
    const [x, z] = [pts[i] as number, pts[i + 1] as number];
    const last = out.at(-1);
    if (!last || Math.hypot(last[0] - x, last[1] - z) > 0.15) out.push([x, z]);
  }
  return out;
}
