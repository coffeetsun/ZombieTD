import type { Crowding } from '../content/crowding.ts';
import { S } from '../content/strings/zh.ts';
import { fill } from '../core/fill.ts';
import { createRng } from '../core/rng.ts';
import { type LatLon, toLatLon, toMetres } from '../core/geo.ts';
import { crowdingOf, peopleAround } from '../sim/outbreak/crowding.ts';
import { betterPin, FEW_BUILDINGS, makePlace, sketchPlace } from '../sim/place/make.ts';
import type { RawFeatures } from '../sim/place/raw.ts';
import { type FetchProblem, type MapSource, type Theme, THEMES } from '../sim/place/source.ts';
import type { Need } from '../sim/place/shape.ts';
import { summarise } from '../sim/place/summary.ts';
import type { Look } from '../sim/person/look.ts';
import { newSave, type Save } from '../sim/save/shape.ts';
import type { SaveStore } from '../sim/save/store.ts';
import { button, h, randomId } from './dom.ts';
import { attachPanZoom, type Drawable, drawPlace, fitView, HEIGHT_STEPS, kindColours, liveCanvas, type View } from './flatMap.ts';
import { type Maker, makePerson } from './makePerson.ts';
import { type BetterPin, FIRST, type NewGameEvent, type NewGameState, type SearchMessage, step } from './newGameSteps.ts';
import { notify } from './notice.ts';
import { oneAtATime } from './once.ts';
import { newSaveName } from './title.ts';

/** Metres around the pin that become the place. */
export const PLACE_RADIUS = 800;
/** The small map reaches this far, so that the circle stays filled while the pin moves about. */
const SMALL_MAP_RADIUS = 1400;
/** The pin screen opens on about 2 km. */
const PIN_VIEW_RADIUS = 1000;

export interface NewGameDeps {
  map: MapSource;
  store: SaveStore;
  /** Milliseconds. */
  now(): number;
  seed(): number;
}

const SEARCH_WORDS: Record<SearchMessage, string> = {
  empty: S.searchEmpty,
  offline: S.searchOffline,
  busy: S.searchBusy,
  failed: S.searchFailed,
  'too-few': S.tooFewBuildings,
};
const FETCH_WORDS: Record<FetchProblem, string> = { offline: S.fetchOffline, 'no-release': S.fetchNoRelease, failed: S.fetchFailed };
const CROWDED_WORDS: Record<Crowding, string> = { crowded: S.crowdedHard, very_crowded: S.crowdedHardest };
const THEME_WORDS: Record<Theme, string> = {
  buildings: S.theme_buildings,
  transportation: S.theme_transportation,
  base: S.theme_base,
  places: S.theme_places,
};

type At<K extends NewGameState['at']> = Extract<NewGameState, { at: K }>;

const alert = (text: string): HTMLElement => {
  const p = h('p', 'warning', text);
  p.setAttribute('role', 'alert');
  return p;
};
const swatch = (colour: string): HTMLElement => {
  const el = h('i', 'swatch');
  el.style.background = colour;
  return el;
};
const fact = (name: string, value: string | number): HTMLElement => h('div', '', h('dt', '', name), h('dd', '', String(value)));

/** The screens of a new game: search, pin, download, confirm, a warning where it is too crowded, and the player's own person. It takes the whole of `root`. */
export function showNewGame(root: HTMLElement, deps: NewGameDeps, on: { start(save: Save): void; cancel(): void }): void {
  let state: NewGameState = FIRST;
  /** Raised when what is being waited for no longer matters. Late answers are then dropped. */
  let round = 0;
  const failed = (): void => notify(S.actionFailed);
  const once = oneAtATime(failed);

  const canvas = h('canvas', 'flat');
  const panel = h('section', 'panel');
  const screen = h('main', 'newgame', canvas, panel);

  // The map behind the panel.
  let view: View | null = null;
  /** Until the player moves the map, it is fitted again when the screen turns. */
  let touched = false;
  let fittedTo = '';
  let shown: Drawable | null = null;
  let shownFor: unknown = null;
  /** Where the pin is, in metres from the middle of the map that is shown. */
  const pinOn = (s: At<'pin' | 'downloading' | 'problem'>): { x: number; z: number } =>
    toMetres(s.map?.centre ?? s.centre, s.centre);

  const live = liveCanvas(canvas, (ctx, size) => {
    if (state.at === 'search' || state.at === 'results' || state.at === 'person') return;
    const shape = `${size.width}x${size.height}`;
    if (!touched && shape !== fittedTo) view = null;
    fittedTo = shape;
    if (state.at === 'confirm' || state.at === 'crowded') {
      view ??= fitView(size, PLACE_RADIUS);
      drawPlace(ctx, state.place, view, { colourBy: state.colourBy });
      return;
    }
    view ??= { ...fitView(size, PIN_VIEW_RADIUS), cx: pinOn(state).x, cz: pinOn(state).z };
    const empty: Drawable = { streets: [], ground: [], radius: PLACE_RADIUS };
    drawPlace(ctx, shown ?? empty, view, { colourBy: 'kind', pin: state.at === 'pin' ? { x: view.cx, z: view.cz } : pinOn(state) });
  });
  const setView = (next: View): void => {
    view = next;
    live.draw();
  };
  const noPan = attachPanZoom(
    canvas,
    () => view ?? fitView({ width: canvas.clientWidth, height: canvas.clientHeight }, PLACE_RADIUS),
    (next) => {
      if (state.at !== 'pin' && state.at !== 'confirm' && state.at !== 'crowded') return;
      touched = true;
      setView(next);
    },
    {
      // The pin stays in the middle of the screen, so zooming must not carry the map away from under it.
      get middle() {
        return state.at === 'pin';
      },
      rest() {
        if (state.at === 'pin' && touched && view !== null) {
          send({ type: 'move', centre: toLatLon(state.map?.centre ?? state.centre, view.cx, view.cz) });
          // With no map to measure from, the spot itself is the middle.
          if (state.map === null) setView({ ...view, cx: 0, cz: 0 });
        }
      },
    },
  );

  /** These screens are gone for good. */
  const close = (): void => {
    live.stop();
    noPan();
    maker?.stop();
  };

  /** Moves on, does what the new state asks for, and draws it. */
  function send(event: NewGameEvent): void {
    const before = state;
    state = step(before, event);
    if (state === before) return;
    if (state.at !== before.at) round++;
    if (state.at === 'pin' && state.loading && (event.type === 'map' || !(before.at === 'pin' && before.loading))) void readSmallMap(state.centre);
    if (state.at === 'downloading' && before.at !== 'downloading') void readPlace(state.centre, state.resume);
    if ((state.at === 'confirm' && before.at !== 'confirm') || (state.at === 'pin' && before.at === 'results')) {
      view = null;
      touched = false;
    }
    render(before);
  }

  /** Runs what waits for the network. An answer that comes after the player has moved on is dropped. */
  async function waitFor(work: (stillWanted: () => boolean) => Promise<NewGameEvent>, broken: NewGameEvent): Promise<void> {
    const mine = round;
    const stillWanted = (): boolean => mine === round && screen.isConnected;
    let event: NewGameEvent;
    try {
      event = await work(stillWanted);
    } catch {
      event = broken;
    }
    if (stillWanted()) send(event);
  }

  const readSmallMap = (centre: LatLon): Promise<void> =>
    waitFor(
      async () => {
        const got = await deps.map.fetchPlace(centre, SMALL_MAP_RADIUS, { themes: ['transportation', 'base'], onProgress() {} });
        return got.ok ? { type: 'map', centre, raw: got.value } : { type: 'mapFailed', problem: got.error.problem };
      },
      { type: 'mapFailed', problem: 'failed' },
    );

  const readPlace = (centre: LatLon, resume: Partial<RawFeatures>): Promise<void> =>
    waitFor(
      async (stillWanted) => {
        const got = await deps.map.fetchPlace(centre, PLACE_RADIUS, {
          resume,
          onProgress: (progress) => stillWanted() && send({ type: 'progress', progress }),
        });
        if (!got.ok) return { type: 'fetchFailed', ...got.error };
        const seed = deps.seed();
        const place = makePlace(got.value, seed, centre, PLACE_RADIUS);
        const few = !place.ok || place.value.buildings.length < FEW_BUILDINGS;
        const better = few ? betterPin(got.value, centre, PLACE_RADIUS) : null;
        return place.ok ? { type: 'made', place: place.value, seed, better, crowding: crowdingOf(peopleAround(place.value, seed)) } : { type: 'tooFew', better };
      },
      { type: 'fetchFailed', problem: 'failed', partial: resume },
    );

  const search = (query: string): void => {
    if (query.trim() === '') return;
    const before = state;
    send({ type: 'search', query });
    if (state === before) return;
    void waitFor(
      async () => {
        const got = await deps.map.search(query);
        return got.ok ? { type: 'found', found: got.value } : { type: 'searchFailed', problem: got.error };
      },
      { type: 'searchFailed', problem: 'failed' },
    );
  };

  /** The person as they are being made. Going back to the map and on again keeps them. */
  let maker: Maker | null = null;
  const start = once(async () => {
    if (state.at !== 'person' || !maker) return;
    const person: Look = maker.look();
    const { place, seed } = state;
    send({ type: 'save' });
    try {
      const listed = await deps.store.list();
      const save: Save = { ...newSave(randomId(), newSaveName(listed.ok ? listed.value : []), seed, person), place };
      const written = await deps.store.write(save, deps.now());
      if (written.ok) {
        close();
        return on.start(save);
      }
    } catch (error) {
      send({ type: 'saveFailed' });
      throw error;
    }
    send({ type: 'saveFailed' });
  });

  // The box is made once, so that it keeps what is typed and the keyboard.
  const box = h('input', '');
  box.type = 'search';
  box.placeholder = S.searchHint;
  box.setAttribute('aria-label', S.searchHint);
  box.enterKeyHint = 'search';
  box.autocomplete = 'off';
  const searchButton = h('button', 'primary', S.search);
  searchButton.type = 'submit';
  const form = h('form', 'search', box, searchButton);
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    box.blur();
    search(box.value);
  });

  /** Offers the spot where there are more buildings. */
  const betterButton = (better: BetterPin | null | undefined): HTMLElement | null =>
    better ? button(fill(S.betterPin, { m: better.metres, n: better.buildings }), () => send({ type: 'better' })) : null;

  const searchPanel = (s: At<'search' | 'results'>): HTMLElement[] => {
    searchButton.disabled = s.busy;
    const results = s.found.map((found) => {
      const row = button('', () => send({ type: 'pick', found }));
      row.append(h('span', '', found.name), ...(found.tooLarge ? [h('small', '', S.tooLarge)] : []));
      row.disabled = found.tooLarge || s.busy;
      return h('li', '', row);
    });
    return [
      h('h2', '', S.searchTitle),
      form,
      ...(s.busy ? [h('p', 'quiet', S.searching)] : s.message === null ? [] : [alert(SEARCH_WORDS[s.message]), ...(s.better ? [h('div', 'choices', betterButton(s.better))] : [])]),
      ...(s.at === 'results' ? [h('ul', 'results', ...results)] : []),
      h('div', 'choices', button(S.backToTitle, () => {
        close();
        on.cancel();
      })),
    ];
  };

  const pinPanel = (s: At<'pin'>): HTMLElement[] => [
    h('h2', '', S.pinTitle),
    h('p', 'quiet', s.loading ? S.mapLoading : fill(S.pinNote, { r: PLACE_RADIUS })),
    ...(s.message === null ? [] : [alert(FETCH_WORDS[s.message])]),
    h(
      'div',
      'choices',
      button(S.here, () => send({ type: 'here' }), 'primary'),
      s.message === null ? null : button(S.retry, () => send({ type: 'retry' })),
      button(S.back, () => send({ type: 'back' })),
    ),
  ];

  const bars = new Map(
    THEMES.map((theme) => {
      const bar = h('progress', '');
      bar.max = 1;
      bar.setAttribute('aria-label', THEME_WORDS[theme]);
      return [theme, bar];
    }),
  );
  const megabytes = h('p', 'quiet');
  /** Changes the numbers alone: a new button under a finger would lose the tap. */
  const showProgress = (s: At<'downloading'>): void => {
    const held: Partial<Record<Theme, unknown>> = { buildings: s.resume.buildings, transportation: s.resume.roads, base: s.resume.areas };
    for (const [theme, bar] of bars) {
      const now = s.progress[theme];
      bar.value = held[theme] ? 1 : now && now.total > 0 ? now.done / now.total : 0;
    }
    megabytes.textContent = fill(S.megabytes, { mb: (s.bytes / 1e6).toFixed(1) });
  };
  const downloadPanel = (s: At<'downloading'>): HTMLElement[] => {
    showProgress(s);
    return [
      h('h2', '', S.downloadTitle),
      h('p', 'quiet', S.downloadNote),
      h('ul', 'themes', ...[...bars].map(([theme, bar]) => h('li', '', h('span', '', THEME_WORDS[theme]), bar))),
      megabytes,
      // Away from where the last screen had its main button: a double tap there must not turn back.
      h('div', 'choices end', button(S.back, () => send({ type: 'back' }))),
    ];
  };

  const problemPanel = (s: At<'problem'>): HTMLElement[] => [
    h('h2', '', S.downloadStopped),
    alert(FETCH_WORDS[s.problem]),
    h('div', 'choices', button(S.retry, () => send({ type: 'retry' }), 'primary'), button(S.back, () => send({ type: 'back' }))),
  ];

  const confirmPanel = (s: At<'confirm'>): HTMLElement[] => {
    const sum = summarise(s.place);
    const colourButton = (by: 'kind' | 'height', label: string): HTMLElement => {
      const el = button(label, () => send({ type: 'colour', by }));
      el.setAttribute('aria-pressed', String(s.colourBy === by));
      return el;
    };
    const need = (name: string, what: Need): HTMLElement => fact(name, sum.guessed[what] ? fill(S.guessedCount, { n: sum.essentials[what] }) : sum.essentials[what]);
    const kinds = kindColours
      .filter(({ kind }) => sum.byKind[kind] > 0)
      .toSorted((a, b) => sum.byKind[b.kind] - sum.byKind[a.kind])
      .map(({ kind, colour }) =>
        h('li', '', s.colourBy === 'kind' ? swatch(colour) : null, h('span', '', S[`kind_${kind}`]), h('b', '', String(sum.byKind[kind]))),
      );
    const steps = HEIGHT_STEPS.map(({ below, colour }, i) =>
      h('li', '', swatch(colour), below === Number.POSITIVE_INFINITY ? fill(S.above, { m: HEIGHT_STEPS[i - 1]?.below ?? 0 }) : fill(S.below, { m: below })),
    );
    return [
      h('h2', '', S.confirmTitle),
      h('p', '', `${fill(S.buildingCount, { n: sum.buildings })} · ${fill(S.tallest, { m: Math.round(sum.tallest) })}`),
      ...(sum.buildings < FEW_BUILDINGS ? [alert(S.fewBuildings), h('div', 'choices', betterButton(s.better))] : []),
      h('div', 'switch', colourButton('kind', S.byKind), colourButton('height', S.byHeight)),
      h(
        'div',
        'facts',
        ...(s.colourBy === 'height' ? [h('ul', 'legend', ...steps)] : []),
        h('h3', '', S.essentials),
        h('dl', '', need(S.needFood, 'food'), need(S.needMedicine, 'medicine'), need(S.needTools, 'tools')),
        h('h3', '', S.heights),
        h('dl', '', fact(S.heightReal, sum.heightFrom.real), fact(S.heightFloors, sum.heightFrom.floors), fact(S.heightGuessed, sum.heightFrom.guessed)),
        h('h3', '', S.kinds),
        h('ul', 'legend', ...kinds),
      ),
      h('div', 'choices', button(S.next, () => send({ type: 'chosen' }), 'primary'), button(S.chooseAgain, () => send({ type: 'back' }))),
    ];
  };

  const crowdedPanel = (s: At<'crowded'>): HTMLElement[] => [
    h('h2', '', S.crowdedTitle),
    h('p', '', S.crowdedNote),
    ...(s.crowding === null ? [] : [alert(CROWDED_WORDS[s.crowding])]),
    // Right under the words, away from where the last screen had its main button: a double tap there must not answer.
    h('div', 'choices near', button(S.stayHere, () => send({ type: 'stay' }), 'primary'), button(S.elsewhere, () => send({ type: 'back' }))),
  ];

  const panelFor = (s: NewGameState): HTMLElement[] => {
    switch (s.at) {
      case 'search':
      case 'results':
        return searchPanel(s);
      case 'pin':
        return pinPanel(s);
      case 'downloading':
        return downloadPanel(s);
      case 'problem':
        return problemPanel(s);
      case 'confirm':
        return confirmPanel(s);
      case 'crowded':
        return crowdedPanel(s);
      case 'person':
        return [];
    }
  };

  function render(before: NewGameState | null): void {
    if (state.at === 'downloading' && before?.at === 'downloading') return showProgress(state);
    if (state.at === 'person') {
      maker ??= makePerson(null, createRng(state.seed).fork('person'), { note: S.personNote, back: () => send({ type: 'back' }), done: start });
      maker.tell(state.message === null ? null : S.notKept);
      maker.busy(state.saving);
      if (!maker.element.isConnected) root.replaceChildren(maker.element);
      maker.start();
      return;
    }
    maker?.stop();
    if (before?.at === 'person') root.replaceChildren(screen);
    screen.dataset.at = state.at;
    canvas.hidden = state.at === 'search' || state.at === 'results';
    // A new small map has a new middle: the view moves over to it, so that nothing jumps.
    const map = 'map' in state ? state.map : null;
    if (map !== shownFor) {
      const old = before && 'map' in before ? before.map : null;
      if (view !== null && map !== null && 'centre' in state) {
        const spot = toLatLon(old?.centre ?? state.centre, view.cx, view.cz);
        const at = toMetres(map.centre, old === null ? state.centre : spot);
        view = { ...view, cx: at.x, cz: at.z };
      }
      shown = map === null ? null : { ...sketchPlace(map.raw, map.centre, SMALL_MAP_RADIUS), radius: PLACE_RADIUS };
      shownFor = map;
    }
    const scrolled = panel.querySelector('.facts')?.scrollTop ?? 0;
    panel.replaceChildren(...panelFor(state));
    const facts = panel.querySelector('.facts');
    if (facts) facts.scrollTop = scrolled;
    live.draw();
  }

  root.replaceChildren(screen);
  render(null);
}
