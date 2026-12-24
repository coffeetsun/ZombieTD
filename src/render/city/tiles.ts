import * as THREE from 'three';
import { drawTile, TILE } from '../../art/surfaces/index.ts';
import { SURFACES } from '../../content/surfaces.ts';

let made: THREE.DataArrayTexture | null = null;

/**
 * Every tile as one stack, in the order of `SURFACES`. How much a texel shines at night is kept in its alpha. There is
 * one for the whole game: it is the same for every place.
 */
export function tileStack(): THREE.DataArrayTexture {
  if (made) return made;
  const size = TILE * TILE * 4;
  const data = new Uint8Array(size * SURFACES.length);
  SURFACES.forEach((id, layer) => {
    const { rgba, glow } = drawTile(id);
    data.set(rgba, layer * size);
    for (let i = 0; i < glow.length; i++) data[layer * size + i * 4 + 3] = glow[i] as number;
  });
  const texture = new THREE.DataArrayTexture(data, TILE, TILE, SURFACES.length);
  texture.format = THREE.RGBAFormat;
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  // The shader keeps the edges of texels hard. Smooth filters serve the last pixel between two, and the distance.
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.anisotropy = 8;
  texture.needsUpdate = true;
  made = texture;
  return texture;
}

/** Bytes of graphics memory the tiles take, with their smaller copies. */
export const tileBytes = (): number => Math.round(TILE * TILE * 4 * SURFACES.length * (4 / 3));
