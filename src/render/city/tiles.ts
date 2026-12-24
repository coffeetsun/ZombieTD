import * as THREE from 'three';
import { drawTile, TILE } from '../../art/surfaces/index.ts';
import { INSIDES, SURFACES } from '../../content/surfaces.ts';

const made: Partial<Record<Stack, THREE.DataArrayTexture>> = {};
/** The tiles of the city, or those of insides. */
export type Stack = 'city' | 'inside';

/**
 * Every tile as one stack, in the order of `SURFACES` or `INSIDES`. How much a texel shines at night is kept in its
 * alpha. There is one of each for the whole game: they are the same for every place.
 */
export function tileStack(stack: Stack = 'city'): THREE.DataArrayTexture {
  const known = made[stack];
  if (known) return known;
  const names = stack === 'city' ? SURFACES : INSIDES;
  const size = TILE * TILE * 4;
  const data = new Uint8Array(size * names.length);
  names.forEach((id, layer) => {
    const { rgba, glow } = drawTile(id);
    data.set(rgba, layer * size);
    for (let i = 0; i < glow.length; i++) data[layer * size + i * 4 + 3] = glow[i] as number;
  });
  const texture = new THREE.DataArrayTexture(data, TILE, TILE, names.length);
  texture.format = THREE.RGBAFormat;
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  // The shader keeps the edges of texels hard. Smooth filters serve the last pixel between two, and the distance.
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.anisotropy = 8;
  texture.needsUpdate = true;
  made[stack] = texture;
  return texture;
}
