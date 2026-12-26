import type { Squeezer } from '../sim/save/file.ts';

const [PLAIN, GZIP] = [0, 1];

interface Streams {
  press: () => GenericTransformStream;
  spread: () => GenericTransformStream;
}
const own = (): Streams | null => (typeof CompressionStream === 'undefined' || typeof DecompressionStream === 'undefined' ? null : { press: () => new CompressionStream('gzip'), spread: () => new DecompressionStream('gzip') });

const through = async (bytes: Uint8Array, by: GenericTransformStream): Promise<Uint8Array> => new Uint8Array(await new Response(new Blob([bytes as Uint8Array<ArrayBuffer>]).stream().pipeThrough(by)).arrayBuffer());

/** Makes saves small with what the browser has for it. Without that they are as large as they are. */
export function createSqueezer(streams: Streams | null = own()): Squeezer {
  return {
    async squeeze(text) {
      const bytes = new TextEncoder().encode(text);
      return streams ? { how: GZIP, bytes: await through(bytes, streams.press()) } : { how: PLAIN, bytes };
    },
    async expand(how, bytes) {
      if (how !== PLAIN && (how !== GZIP || !streams)) throw new Error('it was made small in a way that is not known here');
      return new TextDecoder().decode(how === GZIP && streams ? await through(bytes, streams.spread()) : bytes);
    },
  };
}
