import { KIND_TABLE, KINDS } from '../content/kinds.ts';
import { followFingers } from '../render/fingers.ts';
import type { Building, PlaceFile, Street } from '../sim/place/shape.ts';

/** The place drawn flat, north up. */

export interface View {
  /** What the middle of the screen looks at, in metres from the place's middle. */
  cx: number;
  cz: number;
  metresPerPixel: number;
}

export interface Size {
  width: number;
  height: number;
}

export interface Tag {
  x: number;
  z: number;
  label: string;
  colour: string;
}

export type Drawable = Pick<PlaceFile, 'streets' | 'ground' | 'radius'> & Partial<Pick<PlaceFile, 'buildings'>>;

const CLOSEST = 0.1;
const FURTHEST = 12;

const clamp = (value: number, low: number, high: number): number => Math.min(high, Math.max(low, value));

export const toGround = (v: View, size: Size, px: number, py: number): { x: number; z: number } => ({
  x: v.cx + (px - size.width / 2) * v.metresPerPixel,
  z: v.cz + (py - size.height / 2) * v.metresPerPixel,
});

export const panView = (v: View, dx: number, dy: number): View => ({
  ...v,
  cx: v.cx - dx * v.metresPerPixel,
  cz: v.cz - dy * v.metresPerPixel,
});

/** A factor under 1 comes closer. What lies under the point stays under it. */
export function zoomView(v: View, size: Size, factor: number, px: number, py: number): View {
  const metresPerPixel = clamp(v.metresPerPixel * factor, CLOSEST, FURTHEST);
  const held = toGround(v, size, px, py);
  const moved = toGround({ ...v, metresPerPixel }, size, px, py);
  return { cx: v.cx + held.x - moved.x, cz: v.cz + held.z - moved.z, metresPerPixel };
}

/** The whole circle, with a little room round it. */
export const fitView = (size: Size, radius: number): View => ({
  cx: 0,
  cz: 0,
  metresPerPixel: clamp((radius * 2 * 1.06) / Math.max(1, Math.min(size.width, size.height)), CLOSEST, FURTHEST),
});

const COLOURS = {
  land: '#1e2127',
  water: '#24475f',
  green: '#2b3f31',
  field: '#4a4630',
  wood: '#22382a',
  paved: '#2d3037',
  railLand: '#292b30',
  main: '#6b6f78',
  street: '#50545d',
  lane: '#42464e',
  footpath: '#3b3f46',
  rail: '#76697f',
  lit: '#e8b04a',
  night: '#14161a',
} as const;

/** From low to high. The legend beside the map uses the same steps. */
export const HEIGHT_STEPS = [
  { below: 6, colour: '#46505e' },
  { below: 12, colour: '#5d7084' },
  { below: 25, colour: '#7f97a3' },
  { below: 50, colour: '#c0b48c' },
  { below: 100, colour: '#e9ad52' },
  { below: Number.POSITIVE_INFINITY, colour: '#f2703f' },
] as const;

/** Drawn from the bottom up. */
const STREET_ORDER = ['footpath', 'steps', 'lane', 'street', 'main', 'rail'] as const;
/** Pixels. A street is never thinner than this, however far away. */
const THINNEST: Record<Street['cls'], number> = { main: 2, street: 1.2, lane: 0.7, footpath: 0.4, steps: 0.4, rail: 1.2 };

interface Paths {
  ground: Map<string, Path2D>;
  streets: { colour: string; width: number; thinnest: number; path: Path2D }[];
  byKind: Map<string, Path2D>;
  byHeight: Map<string, Path2D>;
}

function addRing(path: Path2D, ring: readonly number[]): void {
  for (let i = 0; i + 1 < ring.length; i += 2) {
    const [x, z] = [ring[i] as number, ring[i + 1] as number];
    if (i === 0) path.moveTo(x, z);
    else path.lineTo(x, z);
  }
}

const pathIn = <K>(map: Map<K, Path2D>, key: K): Path2D => {
  const path = map.get(key) ?? new Path2D();
  map.set(key, path);
  return path;
};

/** What a building covers of the ground: its main outline, and any other piece that stands on the ground. */
const shapesOf = (b: Building): number[][][] => [b.rings, ...b.parts.filter((p) => p.base === 0).map((p) => p.rings)];

/** The paths are made once for each place, so that moving the map only draws them again. */
const made = new WeakMap<Drawable, Paths>();

function pathsOf(place: Drawable): Paths {
  const before = made.get(place);
  if (before) return before;
  const paths: Paths = { ground: new Map(), streets: [], byKind: new Map(), byHeight: new Map() };
  for (const g of place.ground) {
    const path = pathIn(paths.ground, g.cls);
    // Holes turn the other way from outlines, so shapes that overlap do not cut each other.
    for (const ring of g.rings) {
      addRing(path, ring);
      path.closePath();
    }
  }
  for (const cls of STREET_ORDER) {
    const widths = new Map<number, Path2D>();
    for (const s of place.streets) if (s.cls === cls && s.level !== 'tunnel') addRing(pathIn(widths, s.width), s.pts);
    const colour = cls === 'steps' ? COLOURS.footpath : COLOURS[cls];
    for (const [width, path] of widths) paths.streets.push({ colour, width, thinnest: THINNEST[cls], path });
  }
  for (const b of place.buildings ?? []) {
    const step = HEIGHT_STEPS.find((s) => b.height < s.below) ?? HEIGHT_STEPS[0];
    for (const path of [pathIn(paths.byKind, KIND_TABLE[b.kind].colour), pathIn(paths.byHeight, step.colour)]) {
      for (const ring of shapesOf(b).flat()) {
        addRing(path, ring);
        path.closePath();
      }
    }
  }
  made.set(place, paths);
  return paths;
}

export interface DrawOptions {
  colourBy: 'kind' | 'height';
  /** The most important first. */
  tags?: readonly Tag[];
  player?: { x: number; z: number };
  /** Where to draw the circle and the pin. The middle of the place when left out. */
  pin?: { x: number; z: number } | null;
}

/** Draws the place on the whole canvas. Sizes in `view` are for points on the page, not for the canvas's own pixels. */
export function drawPlace(ctx: CanvasRenderingContext2D, place: Drawable, view: View, opts: DrawOptions): void {
  const { canvas } = ctx;
  const ratio = canvas.width / Math.max(1, canvas.clientWidth);
  const size = { width: canvas.width / ratio, height: canvas.height / ratio };
  const scale = 1 / view.metresPerPixel;
  const page = (): void => ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  const at = (p: { x: number; z: number }): [number, number] => [
    size.width / 2 + (p.x - view.cx) * scale,
    size.height / 2 + (p.z - view.cz) * scale,
  ];

  page();
  ctx.fillStyle = COLOURS.land;
  ctx.fillRect(0, 0, size.width, size.height);

  const [ox, oy] = at({ x: 0, z: 0 });
  ctx.setTransform(ratio * scale, 0, 0, ratio * scale, ratio * ox, ratio * oy);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'butt';
  const paths = pathsOf(place);
  for (const [cls, colour] of [['green', COLOURS.green], ['field', COLOURS.field], ['wood', COLOURS.wood], ['paved', COLOURS.paved], ['rail', COLOURS.railLand], ['water', COLOURS.water]] as const) {
    const path = paths.ground.get(cls);
    if (path === undefined) continue;
    ctx.fillStyle = colour;
    ctx.fill(path, 'nonzero');
  }
  for (const s of paths.streets) {
    ctx.strokeStyle = s.colour;
    ctx.lineWidth = Math.max(s.width, s.thinnest * view.metresPerPixel);
    ctx.stroke(s.path);
  }
  ctx.strokeStyle = COLOURS.night;
  ctx.lineWidth = Math.min(0.6, view.metresPerPixel * 0.6);
  for (const [colour, path] of opts.colourBy === 'kind' ? paths.byKind : paths.byHeight) {
    ctx.fillStyle = colour;
    ctx.fill(path, 'nonzero');
    ctx.stroke(path);
  }

  page();
  const pin = opts.pin === undefined ? { x: 0, z: 0 } : opts.pin;
  if (pin !== null) drawCircle(ctx, size, at(pin), place.radius * scale);
  drawTags(ctx, opts.tags ?? [], at);
  if (pin !== null && opts.player === undefined) drawPin(ctx, at(pin));
  if (opts.player !== undefined) drawPlayer(ctx, at(opts.player));
}

/** The edge of the place. What lies beyond it is dimmed. */
function drawCircle(ctx: CanvasRenderingContext2D, size: Size, [x, y]: [number, number], r: number): void {
  ctx.beginPath();
  ctx.rect(0, 0, size.width, size.height);
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = 'rgb(20 22 26 / 0.55)';
  ctx.fill('evenodd');
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.strokeStyle = COLOURS.lit;
  ctx.lineWidth = 2;
  ctx.stroke();
}

/** Its point is on the spot. */
function drawPin(ctx: CanvasRenderingContext2D, [x, y]: [number, number]): void {
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.bezierCurveTo(x - 3, y - 11, x - 13, y - 17, x - 13, y - 27);
  ctx.arc(x, y - 27, 13, Math.PI, 0);
  ctx.bezierCurveTo(x + 13, y - 17, x + 3, y - 11, x, y);
  ctx.fillStyle = COLOURS.lit;
  ctx.fill();
  ctx.strokeStyle = COLOURS.night;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x, y - 27, 4.5, 0, Math.PI * 2);
  ctx.fillStyle = COLOURS.night;
  ctx.fill();
}

function drawPlayer(ctx: CanvasRenderingContext2D, [x, y]: [number, number]): void {
  for (const [r, colour] of [[11, COLOURS.night], [9, '#ffffff'], [6, COLOURS.lit]] as const) {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fillStyle = colour;
    ctx.fill();
  }
}

export interface Box {
  left: number;
  top: number;
  width: number;
  height: number;
}

/** Which of these boxes to draw so that none covers another. Earlier ones win. */
export function clearOf(boxes: readonly Box[]): boolean[] {
  const kept: Box[] = [];
  return boxes.map((b) => {
    const covers = kept.some(
      (k) => b.left < k.left + k.width && k.left < b.left + b.width && b.top < k.top + k.height && k.top < b.top + b.height,
    );
    if (!covers) kept.push(b);
    return !covers;
  });
}

const TAG_HEIGHT = 24;

/** Coming closer makes room for the tags that were left out. */
function drawTags(ctx: CanvasRenderingContext2D, tags: readonly Tag[], at: (p: Tag) => [number, number]): void {
  ctx.font = "600 13px 'PingFang SC', 'Microsoft YaHei', 'Noto Sans SC', system-ui, sans-serif";
  ctx.textBaseline = 'middle';
  const boxes = tags.map((tag): Box => {
    const [x, y] = at(tag);
    const width = ctx.measureText(tag.label).width + 28;
    return { left: x - width / 2, top: y - 34, width, height: TAG_HEIGHT };
  });
  const clear = clearOf(boxes);
  tags.forEach((tag, i) => {
    const box = boxes[i];
    if (box && clear[i]) drawTag(ctx, tag, at(tag), box);
  });
}

function drawTag(ctx: CanvasRenderingContext2D, tag: Tag, [x, y]: [number, number], { left, top, width }: Box): void {
  ctx.beginPath();
  ctx.moveTo(x - 5, top + TAG_HEIGHT);
  ctx.lineTo(x, y);
  ctx.lineTo(x + 5, top + TAG_HEIGHT);
  ctx.roundRect(left, top, width, TAG_HEIGHT, 5);
  ctx.fillStyle = 'rgb(20 22 26 / 0.92)';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(left + 12, top + 12, 4.5, 0, Math.PI * 2);
  ctx.fillStyle = tag.colour;
  ctx.fill();
  ctx.fillStyle = '#ece8df';
  ctx.fillText(tag.label, left + 21, top + 12.5);
}

/** Kinds in the order of the legend. */
export const kindColours = KINDS.map((kind) => ({ kind, colour: KIND_TABLE[kind].colour }));

const WHEEL = 0.0015;
/** A trackpad pinch arrives as a wheel with ctrl held and much smaller steps. */
const WHEEL_PINCH = 0.01;
const LINE = 16;

/**
 * One finger drags, two pinch, the wheel zooms. `middle` zooms about the middle of the screen, for a pin that stays there.
 * `rest` is told when the last finger is gone and when the wheel turns. Gives back how to stop.
 */
export function attachPanZoom(
  canvas: HTMLCanvasElement,
  get: () => View,
  set: (v: View) => void,
  opts: { middle?: boolean; rest?: () => void } = {},
): () => void {
  const sizeOf = (): Size => ({ width: canvas.clientWidth, height: canvas.clientHeight });
  const place = (e: { clientX: number; clientY: number }): { x: number; y: number } => {
    const box = canvas.getBoundingClientRect();
    return { x: e.clientX - box.left, y: e.clientY - box.top };
  };
  const zoom = (factor: number, p: { x: number; y: number }): void => {
    const size = sizeOf();
    const about = opts.middle ? { x: size.width / 2, y: size.height / 2 } : p;
    set(zoomView(get(), size, factor, about.x, about.y));
  };

  const off = new AbortController();
  const down = followFingers<{ x: number; y: number }>(
    canvas,
    {
      down(e) {
        canvas.setPointerCapture(e.pointerId);
        return place(e);
      },
      move(e, was) {
        const now = place(e);
        down.set(e.pointerId, now);
        const share = 1 / down.size;
        set(panView(get(), (now.x - was.x) * share, (now.y - was.y) * share));
        if (down.size !== 2) return;
        const other = [...down].find(([id]) => id !== e.pointerId)?.[1];
        if (other === undefined) return;
        const before = Math.hypot(was.x - other.x, was.y - other.y);
        const after = Math.hypot(now.x - other.x, now.y - other.y);
        if (before > 0 && after > 0) zoom(before / after, { x: (now.x + other.x) / 2, y: (now.y + other.y) / 2 });
      },
      gone() {
        if (down.size === 0) opts.rest?.();
      },
    },
    off.signal,
  );
  canvas.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault();
      const points = e.deltaMode === 0 ? e.deltaY : e.deltaY * LINE;
      zoom(Math.exp(points * (e.ctrlKey ? WHEEL_PINCH : WHEEL)), place(e));
      opts.rest?.();
    },
    { passive: false, signal: off.signal },
  );
  return () => off.abort();
}

/** Keeps a canvas as sharp as the screen and draws it at most once a frame. Whoever takes the canvas away must stop it. */
export function liveCanvas(canvas: HTMLCanvasElement, draw: (ctx: CanvasRenderingContext2D, size: Size) => void): { draw(): void; stop(): void } {
  let waiting: number | null = null;
  let stopped = false;
  const now = (): void => {
    waiting = null;
    const size = { width: canvas.clientWidth, height: canvas.clientHeight };
    const ctx = canvas.getContext('2d');
    if (ctx === null || size.width === 0 || size.height === 0) return;
    const ratio = Math.min(2, window.devicePixelRatio || 1);
    const [width, height] = [Math.round(size.width * ratio), Math.round(size.height * ratio)];
    if (canvas.width !== width || canvas.height !== height) [canvas.width, canvas.height] = [width, height];
    draw(ctx, size);
  };
  const ask = (): void => {
    if (!stopped) waiting ??= requestAnimationFrame(now);
  };
  const watcher = new ResizeObserver(ask);
  watcher.observe(canvas);
  return {
    draw: ask,
    stop() {
      stopped = true;
      watcher.disconnect();
      if (waiting !== null) cancelAnimationFrame(waiting);
      waiting = null;
    },
  };
}
