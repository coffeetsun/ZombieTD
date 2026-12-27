import * as THREE from 'three';
import { FIGURE, figureSteps, INKS } from '../art/person/turned.ts';
import type { Steps } from '../core/steps.ts';
import type { Look } from '../sim/person/look.ts';

/** Who wants to be drawn: the name of a figure and how it looks. */
export interface Wants {
  figure: string;
  look: Look;
}

/**
 * The figures of the turned that are ready to be drawn, each a layer of one stack of pictures in palette slots. There
 * is room for so many: whoever is nearest has theirs, and the ones not asked for longest make room. They are drawn a
 * few cells a frame.
 */
export class Figures {
  readonly texture: THREE.DataArrayTexture;
  private readonly pixels: Uint8Array;
  private readonly layers = new Map<string, number>();
  /** What each layer holds, and when it was asked for last. */
  private readonly holds: ({ name: string; used: number } | null)[];
  private work: { name: string; layer: number; steps: Steps<Uint8Array> } | null = null;
  private turn = 0;

  /** The first layer is `first`: what is drawn in it is up to whoever made this. */
  constructor(room: number, first: Uint8Array) {
    const size = FIGURE.width * FIGURE.height;
    this.pixels = new Uint8Array(size * room);
    this.pixels.set(first);
    this.holds = Array.from({ length: room }, (_, i) => (i === 0 ? { name: '', used: Infinity } : null));
    this.texture = new THREE.DataArrayTexture(this.pixels, FIGURE.width, FIGURE.height, room);
    this.texture.format = THREE.RedFormat;
    this.texture.magFilter = this.texture.minFilter = THREE.NearestFilter;
    // From here on only layers that changed are sent.
    this.texture.addLayerUpdate(0);
    this.texture.needsUpdate = true;
  }

  /** One frame: those who are there, the nearest first. With `all` everything is drawn that there is room for. */
  update(wanted: readonly Wants[], cells: number, all = false): void {
    this.turn++;
    const names = new Map<string, Look>();
    for (const { figure, look } of wanted) {
      if (names.has(figure)) continue;
      if (names.size >= this.holds.length - 1) break;
      names.set(figure, look);
      const layer = this.layers.get(figure);
      if (layer !== undefined) (this.holds[layer] as { used: number }).used = this.turn;
    }
    let left = all ? Infinity : cells;
    while (left > 0) {
      if (!this.work) {
        const next = [...names].find(([name]) => !this.layers.has(name));
        if (!next || !this.begin(next[0], next[1])) return;
      }
      const work = this.work as unknown as NonNullable<Figures['work']>;
      const step = work.steps.next();
      left--;
      if (!step.done) continue;
      this.pixels.set(step.value, work.layer * FIGURE.width * FIGURE.height);
      this.layers.set(work.name, work.layer);
      this.texture.addLayerUpdate(work.layer);
      this.texture.needsUpdate = true;
      this.work = null;
    }
  }

  private begin(name: string, look: Look): boolean {
    let at = this.holds.indexOf(null);
    if (at < 0) {
      // Whoever was asked for in this very frame stays.
      at = this.holds.reduce((best, h, i) => ((h?.used ?? 0) < (this.holds[best]?.used ?? 0) ? i : best), 0);
      const had = this.holds[at];
      if (!had || had.used >= this.turn) return false;
      this.layers.delete(had.name);
    }
    this.holds[at] = { name, used: this.turn };
    this.work = { name, layer: at, steps: figureSteps(look) };
    return true;
  }

  /** The layer of a figure. Until it is drawn another of the same clothes stands in for it, or anybody. Null when nobody is there yet. */
  layerOf(figure: string): number | null {
    const own = this.layers.get(figure);
    if (own !== undefined) return own;
    const clothes = figure.slice(0, figure.indexOf(' ') + 1);
    let any: number | null = null;
    for (const [name, layer] of this.layers) {
      if (name.startsWith(clothes)) return layer;
      any ??= layer;
    }
    return any;
  }

  /** How many are ready. */
  get ready(): number {
    return this.layers.size;
  }

  dispose(): void {
    this.texture.dispose();
  }
}

/** The colours of everybody, a row for each: whoever comes takes a free one, and gives it back. */
export class Inks<K extends object> {
  readonly texture: THREE.DataTexture;
  private readonly pixels: Uint8Array;
  private readonly rows = new Map<K, number>();
  /** Which state of somebody their colours are of. */
  private readonly states = new Map<K, number>();
  private readonly free: number[];

  /** Row 0 is `first`. */
  constructor(room: number, first: Uint8Array) {
    this.pixels = new Uint8Array(room * INKS * 4);
    this.pixels.set(first);
    this.free = Array.from({ length: room - 1 }, (_, i) => room - 1 - i);
    this.texture = new THREE.DataTexture(this.pixels, INKS, room, THREE.RGBAFormat);
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.texture.magFilter = this.texture.minFilter = THREE.NearestFilter;
    this.texture.needsUpdate = true;
  }

  /** Their row. With another `state` than before their colours are made anew. */
  rowOf(key: K, make: () => Uint8Array, state = 0): number | null {
    const known = this.rows.get(key);
    if (known !== undefined && this.states.get(key) !== state) {
      this.pixels.set(make(), known * INKS * 4);
      this.states.set(key, state);
      this.texture.needsUpdate = true;
    }
    if (known !== undefined) return known;
    const row = this.free.pop();
    if (row === undefined) return null;
    this.pixels.set(make(), row * INKS * 4);
    this.rows.set(key, row);
    this.states.set(key, state);
    this.texture.needsUpdate = true;
    return row;
  }

  /** Those who are not there any more give their row back. */
  keep(there: ReadonlySet<K>): void {
    for (const [key, row] of this.rows) {
      if (there.has(key)) continue;
      this.rows.delete(key);
      this.states.delete(key);
      this.free.push(row);
    }
  }

  get used(): number {
    return this.rows.size;
  }

  dispose(): void {
    this.texture.dispose();
  }
}
