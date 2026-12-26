import type { Connect, Plugin } from 'vite';
import { makePlace } from '../../src/sim/place/make.ts';
import { landmark, RECORDED } from './landmarks.ts';
import { fullSize } from './places.ts';
import { thin } from './thin.ts';

/**
 * Answers `/places/<landmark>.json` with a recorded public landmark, for `?shot=1&place=`, and `<landmark>-thin.json` with
 * what a poor map would know of it. The build never holds them.
 */
export function recordedPlaces(): Plugin {
  const made = new Map<string, string>();
  const answer: Connect.NextHandleFunction = (request, response, next) => {
    // As full as a real place gets, for measuring.
    if (request.url === '/places/full-size.json') {
      response.setHeader('content-type', 'application/json');
      return void response.end(JSON.stringify(fullSize()));
    }
    const asked = /^\/places\/([a-z-]+)\.json$/.exec(request.url ?? '')?.[1];
    const poor = asked?.endsWith('-thin');
    const name = RECORDED.find((l) => l === (poor ? asked?.slice(0, -5) : asked));
    if (name === undefined || asked === undefined) return next();
    let text = made.get(asked);
    if (text === undefined) {
      const { raw, centre, radius } = landmark(name);
      const place = makePlace(poor ? thin(raw, 'heights', 'kinds', 'points') : raw, 1, centre, radius);
      text = JSON.stringify(place.ok ? place.value : null);
      made.set(asked, text);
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
