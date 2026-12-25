import { KIND_TABLE, type Kind } from '../content/kinds.ts';
import { S } from '../content/strings/zh.ts';
import { centroid } from '../core/poly.ts';
import type { PlaceFile } from '../sim/place/shape.ts';
import { button, h } from './dom.ts';
import { attachPanZoom, drawPlace, fitView, liveCanvas, toGround, type View } from './flatMap.ts';
import { attachTaps } from './tap.ts';

/** The kinds a survivor looks for. */
const TAGGED: ReadonlySet<Kind> = new Set(['supermarket', 'shop', 'food', 'hospital', 'police_fire']);
/** Metres. Two tags with the same words must be at least this far apart. */
const SAME_WORDS_APART = 40;
const MOST_TAGS = 12;

export interface PlaceTag {
  x: number;
  z: number;
  label: string;
  kind: Kind;
}

/** The nearest few buildings worth knowing about, nearest first. */
export function tagsFor(place: PlaceFile, around: { x: number; z: number }, limit: number): PlaceTag[] {
  const near = place.buildings
    .filter((b) => TAGGED.has(b.kind))
    .map((b) => ({ ...centroid(b.rings[0] ?? []), label: b.name ?? S[`kind_${b.kind}`], kind: b.kind }))
    .map((tag) => ({ tag, far: Math.hypot(tag.x - around.x, tag.z - around.z) }))
    .sort((a, b) => a.far - b.far);
  const tags: PlaceTag[] = [];
  for (const { tag } of near) {
    if (tags.length >= limit) break;
    if (!tags.some((t) => t.label === tag.label && Math.hypot(t.x - tag.x, t.z - tag.z) < SAME_WORDS_APART)) tags.push(tag);
  }
  return tags;
}

/** The whole place, flat, over the game. It opens on the player. A tap on it closes it and walks there. Gives back how to close it from outside. */
export function showAreaMap(root: HTMLElement, place: PlaceFile, player: { x: number; z: number }, on: { close(): void; walk(x: number, z: number): void }): () => void {
  const canvas = h('canvas', 'flat');
  const shut = (): void => {
    for (const stop of running) stop();
    screen.remove();
    on.close();
  };
  const close = button(S.close, shut);
  const screen = h('section', 'areamap', canvas, close);
  screen.setAttribute('aria-label', S.areaMap);
  const tags = tagsFor(place, player, MOST_TAGS).map((t) => ({ ...t, colour: KIND_TABLE[t.kind].colour }));

  let view: View | null = null;
  const live = liveCanvas(canvas, (ctx, size) => {
    view ??= { ...fitView(size, place.radius / 2), cx: player.x, cz: player.z };
    drawPlace(ctx, place, view, { colourBy: 'kind', tags, player });
  });
  const noPan = attachPanZoom(
    canvas,
    () => view ?? { cx: player.x, cz: player.z, metresPerPixel: 1 },
    (next) => {
      view = next;
      live.draw();
    },
  );
  const noTaps = attachTaps(
    canvas,
    (x, y) => {
      if (!view) return;
      const spot = toGround(view, { width: canvas.clientWidth, height: canvas.clientHeight }, x, y);
      shut();
      on.walk(spot.x, spot.z);
    },
    false,
  );
  const running = [live.stop, noPan, noTaps];
  root.append(screen);
  return shut;
}
