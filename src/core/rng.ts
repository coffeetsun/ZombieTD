/** Seeded random numbers. The same seed gives the same numbers on every device. */
export interface Rng {
  /** A number in [0, 1). */
  next(): number;
  /** A whole number from min to max, both included. */
  int(min: number, max: number): number;
  pick<T>(items: readonly T[]): T;
  /** A new stream made from this seed and the parts, however many numbers were drawn. */
  fork(...parts: (number | string)[]): Rng;
}

const mix = (h: number, word: number): number => {
  let k = Math.imul(word, 0xcc9e2d51);
  k = Math.imul((k << 15) | (k >>> 17), 0x1b873593);
  const x = h ^ k;
  return (Math.imul((x << 13) | (x >>> 19), 5) + 0xe6546b64) | 0;
};

const finish = (h: number): number => {
  let x = h ^ (h >>> 16);
  x = Math.imul(x, 0x85ebca6b);
  x = Math.imul(x ^ (x >>> 13), 0xc2b2ae35);
  return (x ^ (x >>> 16)) >>> 0;
};

/** An unsigned 32-bit hash of the parts. Their order, type and edges all count. */
export function hash32(...parts: (number | string)[]): number {
  let h = parts.length;
  const number = new DataView(new ArrayBuffer(8));
  for (const part of parts) {
    if (typeof part === 'string') {
      h = mix(mix(h, 1), part.length);
      for (let i = 0; i < part.length; i++) h = mix(h, part.charCodeAt(i));
    } else {
      // Adding 0 turns -0 into 0: a save read back from a file has lost the difference.
      number.setFloat64(0, part + 0);
      h = mix(mix(mix(h, 2), number.getInt32(0)), number.getInt32(4));
    }
  }
  return finish(h);
}

export function createRng(seed: number): Rng {
  let state = hash32(seed);
  // mulberry32
  const next = (): number => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32;
  };
  return {
    next,
    int: (min, max) => min + Math.floor(next() * (max - min + 1)),
    pick: (items) => {
      if (items.length === 0) throw new Error('pick: the list is empty');
      return items[Math.floor(next() * items.length)] as (typeof items)[number];
    },
    fork: (...parts) => createRng(hash32(seed, ...parts)),
  };
}
