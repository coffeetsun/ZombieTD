/** Things on the ground, found again by where they are. */
export interface Near<T> {
  add(item: T, x: number, z: number): void;
  /** Everything within `r` metres, in the order it was added. */
  within(x: number, z: number, r: number): T[];
}

export function createNear<T>(cell: number): Near<T> {
  const cells = new Map<string, { item: T; x: number; z: number; order: number }[]>();
  let order = 0;
  return {
    add(item, x, z) {
      const key = `${Math.floor(x / cell)},${Math.floor(z / cell)}`;
      const list = cells.get(key);
      const entry = { item, x, z, order: order++ };
      if (list) list.push(entry);
      else cells.set(key, [entry]);
    },
    within(x, z, r) {
      const found = [];
      for (let cx = Math.floor((x - r) / cell); cx <= Math.floor((x + r) / cell); cx++) {
        for (let cz = Math.floor((z - r) / cell); cz <= Math.floor((z + r) / cell); cz++) {
          for (const e of cells.get(`${cx},${cz}`) ?? []) if (Math.hypot(e.x - x, e.z - z) <= r) found.push(e);
        }
      }
      return found.sort((a, b) => a.order - b.order).map((e) => e.item);
    },
  };
}

/** The middle value, or the mean of the two middle ones. Zero for an empty list. */
export function median(values: readonly number[]): number {
  const sorted = values.toSorted((a, b) => a - b);
  const half = sorted.length >> 1;
  const high = sorted[half] ?? 0;
  return sorted.length % 2 === 1 ? high : ((sorted[half - 1] ?? 0) + high) / 2;
}
