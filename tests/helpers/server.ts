import type { Connect, Plugin } from 'vite';
import { makePlace } from '../../src/sim/place/make.ts';
import { landmark, LANDMARKS } from './landmarks.ts';
import { fullSize } from './places.ts';

/** Answers `/places/<landmark>.json` with a recorded public landmark, for `?shot=1&place=`. The build never holds them. */
export function recordedPlaces(): Plugin {
  const made = new Map<string, string>();
  const answer: Connect.NextHandleFunction = (request, response, next) => {
    // As full as a real place gets, for measuring.
    if (request.url === '/places/full-size.json') {
      response.setHeader('content-type', 'application/json');
      return void response.end(JSON.stringify(fullSize()));
    }
    const asked = /^\/places\/([a-z-]+)\.json$/.exec(request.url ?? '')?.[1];
    const name = LANDMARKS.find((l) => l === asked);
    if (name === undefined) return next();
    let text = made.get(name);
    if (text === undefined) {
      const { raw, centre, radius } = landmark(name);
      const place = makePlace(raw, 1, centre, radius);
      text = JSON.stringify(place.ok ? place.value : null);
      made.set(name, text);
    }
    response.setHeader('content-type', 'application/json');
    response.end(text);
  };
  return {
    name: 'recorded-places',
    configureServer: (server) => void server.middlewares.use(answer),
    configurePreviewServer: (server) => void server.middlewares.use(answer),
  };
}
