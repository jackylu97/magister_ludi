import { T } from '../court-of-seven/studio.js';

// Pack the broken dots and cold-pressed paper into the same mipmapped tile.
// Red is a mask, green is the relief of the paper lit from the upper left.
export function paperTexture() {
  const size = 256;
  const data = new Uint8Array(size * size * 2);
  const at = (x, y) => (y & (size - 1)) * size + (x & (size - 1));
  let seed = 412;
  const random = () => (seed = Math.imul(16807, seed) >>> 0) / 4294967296;

  // Stagger the rows and vary the impression left by each dab.
  for (let y = 0; y < size; y += 8) {
    for (let x = 0; x < size; x += 8) {
      const cx = x + (y % 16 ? 4 : 0) + random() * 4.8;
      const cy = y + random() * 5;
      const radius = 1.1 + random() * 2;
      for (let j = -3; j <= 3; j++) {
        for (let i = -3; i <= 3; i++) {
          const px = Math.round(cx) + i;
          const py = Math.round(cy) + j;
          const r = Math.hypot(px - cx, py - cy);
          const k = 2 * at(px, py);
          data[k] = Math.max(data[k], 255 * Math.min(1, radius + 0.48 - r));
        }
      }
    }
  }

  // Press a field of short fibres together, then take the slope across
  // the ridges. Wrapping each neighbour keeps the sheet seamless.
  const pulp = Float32Array.from({ length: size * size }, () => random() - 0.5);
  const relief = new Float32Array(pulp.length);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const height =
        pulp[at(x, y)] +
        0.72 * (pulp[at(x + 1, y)] + pulp[at(x, y + 1)]) +
        0.5 * (pulp[at(x - 1, y + 1)] + pulp[at(x + 1, y - 1)] + pulp[at(x, y + 2)]);
      relief[at(x, y)] = Math.abs(height);
    }
  }
  // Cluster a few fibres into each tooth of the sheet. The larger ridges
  // still read when the fine relief is filtered out at menu size.
  const tooth = new Float32Array(pulp.length);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      tooth[at(x, y)] =
        relief[at(x, y)] +
        0.8 * (relief[at(x + 1, y - 1)] + relief[at(x - 1, y + 1)]) +
        0.55 * (relief[at(x + 1, y)] + relief[at(x, y + 1)] + relief[at(x - 1, y)] + relief[at(x, y - 1)]);
    }
  }
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const slope =
        relief[at(x + 1, y)] + relief[at(x, y - 1)] - relief[at(x - 1, y)] - relief[at(x, y + 1)];
      const ridge = tooth[at(x + 2, y - 1)] - tooth[at(x - 2, y + 1)];
      data[2 * at(x, y) + 1] = Math.max(0, Math.min(255, 128 + slope * 56 + ridge * 48));
    }
  }
  const map = new T.DataTexture(data, size, size, T.RGFormat);
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.anisotropy = 4;
  map.generateMipmaps = true;
  map.minFilter = T.LinearMipmapLinearFilter;
  map.magFilter = T.LinearFilter;
  map.needsUpdate = true;
  return map;
}
