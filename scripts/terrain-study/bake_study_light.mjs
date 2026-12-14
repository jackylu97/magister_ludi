// Small, view-independent contact study. Sample the isolated geometry once at build time.
// Run from the project root. Arguments are a destination directory and one or more
// directories containing upright game GLBs. No changes are made to the input assets.
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import assert from 'node:assert/strict';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { bakeSettlementScene } from '../../src/terrainStudy/settlementAssets.js';

// With no arguments, regenerate the board's bundled contact data.
const board = process.argv.length === 2;
const [out, ...roots] = board
  ? ['art/terrain-study', 'art/terrain-study/charter-studies', 'art/terrain-study/countryside-studies']
  : process.argv.slice(2);
const footprints = {};
assert(out && roots.length, 'Specify the output folder and one or more GLB folders.');
mkdirSync(out, { recursive: true });
const loader = new GLTFLoader();
const edge = 288, scale = edge / 2.7, side = 96, extent = 2.1;
const samples = 152, tau = Math.PI * 2;
const sat = n => Math.max(0, Math.min(1, n));
const depth = new Float32Array(edge * edge);

// Each orthographic view covers the work and a little margin around its footprint.
function view(p, indices, directions) {
  const [ax, ay, az] = directions;
  const h = Math.hypot(ax, az);
  const ux = az / h, uz = -ax / h;
  // Up vector orthogonal to u and the sample direction
  const tx = -ay * ax / h, ty = h, tz = -ay * az / h;
  const X = new Float32Array(p.count), Y = new Float32Array(p.count), Z = new Float32Array(p.count);
  depth.fill(-10);
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i), y = p.getY(i) - .33, z = p.getZ(i);
    X[i] = (x * ux + z * uz) * scale + edge / 2;
    Y[i] = (x * tx + y * ty + z * tz) * scale + edge / 2;
    Z[i] = x * ax + y * ay + z * az;
  }
  for (let j = 0; j < indices.length; j += 3) {
    const a = indices[j], b = indices[j + 1], c = indices[j + 2];
    const l = Math.max(0, Math.ceil(Math.min(X[a], X[b], X[c]))), r = Math.min(edge - 1, Math.floor(Math.max(X[a], X[b], X[c])));
    const m = Math.max(0, Math.ceil(Math.min(Y[a], Y[b], Y[c]))), n = Math.min(edge - 1, Math.floor(Math.max(Y[a], Y[b], Y[c])));
    if (r < l || n < m)
      continue;
    const x = X[a], y = Y[a], z = Z[a], dx = X[b] - x, dy = Y[b] - y, ex = X[c] - x, ey = Y[c] - y, det = dx * ey - dy * ex;
    if (Math.abs(det) < .0001)
      continue;
    const q = 1 / det;
    for (let k = m; k <= n; k++)
      for (let w = l; w <= r; w++) {
        const u = ((w - x) * ey - (k - y) * ex) * q, v = ((k - y) * dx - (w - x) * dy) * q;
        if (u < 0 || v < 0 || u + v > 1)
          continue;
        const i = k * edge + w;
        depth[i] = Math.max(depth[i], z + (Z[b] - z) * u + (Z[c] - z) * v);
      }
  }
  return (x, y, z) => {
    y -= .33;
    const i = Math.round((x * ux + z * uz) * scale + edge / 2), j = Math.round((x * tx + y * ty + z * tz) * scale + edge / 2);
    return i < 0 || i >= edge || j < 0 || j >= edge ? -1 : depth[j * edge + i] - x * ax - y * ay - z * az;
  };
}

function bake(g) {
  const p = g.attributes.position, n = g.attributes.normal;
  const occ = new Float32Array(p.count), full = new Float32Array(p.count);
  const footprint = new Float32Array(side * side);
  let energy = 0;
  // The golden angle distributes views over the sphere. The fraction of
  // blocked samples at each vertex approximates diffuse ambient occlusion.
  for (let k = 0; k < samples; k++) {
    const a = k * tau * .61803398875, y = 1 - 2 * (k + .5) / samples, h = Math.sqrt(1 - y * y), x = h * Math.sin(a), z = h * Math.cos(a);
    const ray = view(p, g.index.array, [x, y, z]);
    for (let i = 0; i < p.count; i++) {
      const nx = n.getX(i), ny = n.getY(i), nz = n.getZ(i), cosine = x * nx + y * ny + z * nz;
      if (cosine < .075)
        continue;
      const weight = cosine * (.69 + .31 * y);
      const a = p.getX(i) + nx * .008, b = p.getY(i) + ny * .008, c = p.getZ(i) + nz * .008;
      const d = ray(a, b, c), cut = .009 + .004 / cosine;
      const blocked = d > cut ? 1 / (1 + 1.5 * d * d) : 0;
      const contact = y < 0 ? .59 * sat(1 - b / (-y * .42)) : 0;
      occ[i] += weight * Math.max(blocked, contact);
      full[i] += weight;
    }
    if (y < .14)
      continue;
    // The upper hemisphere casts a soft footprint on a plane at the base.
    const weight = y * (1 + 3.3 * Math.pow(Math.max(0, x * .48 + y * .8 - z * .36), 8));
    energy += weight;
    for (let i = 0; i < side * side; i++) {
      const px = ((i % side + .5) / side - .5) * extent, pz = ((Math.floor(i / side) + .5) / side - .5) * extent;
      const d = ray(px, .008, pz);
      if (d > 0)
        footprint[i] += weight / (1 + .74 * d * d);
    }
  }
  // Store the occlusion byte for every welded vertex, then the 96 x 96
  // shadow. A tent filter softens the footprint and the border fades to zero.
  const bytes = Buffer.alloc(p.count + side * side);
  for (let i = 0; i < p.count; i++)
    bytes[i] = Math.round(255 * sat(occ[i] / Math.max(.001, full[i])));
  for (let v = 0; v < side; v++)
    for (let u = 0; u < side; u++) {
      let sum = 0;
      for (let a = -2; a <= 2; a++)
        for (let b = -2; b <= 2; b++) {
          if (v + a >= 0 && v + a < side && u + b >= 0 && u + b < side)
            sum += footprint[(v + a) * side + u + b] * (3 - Math.abs(a)) * (3 - Math.abs(b));
        }
      // Leave clean grass around each work, even after rotation and filtering.
      // At the largest placement scale the fade ends inside the hex apothem.
      const radius = Math.hypot(u + .5 - side / 2, v + .5 - side / 2) * extent / side;
      const t = sat((.78 - radius) / .20);
      const fade = t * t * (3 - 2 * t);
      const coverage = Math.max(0, sum / (81 * energy) - .025);
      bytes[p.count + v * side + u] = Math.round(255 * fade * sat(1.52 * Math.pow(coverage, .78)));
    }
  return bytes;
}

for (const root of roots)
  for (const filename of readdirSync(root).filter(f => f.endsWith('.glb'))) {
    const id = filename.slice(0, -4);
    if (board && (id === 'mountain' || id === 'nazca-lines')) continue;
    const data = readFileSync(join(root, filename));
    const model = await loader.parseAsync(data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength), '');
    const shape = bakeSettlementScene(model.scene, id);
    const result = bake(shape);
    assert(result.some(v => v > 0), 'Empty shade for ' + id);
    if (board) footprints[id] = result.toString('base64');
    else writeFileSync(join(out, id + '.ao'), result);
    console.log(id, shape.attributes.position.count, shape.index.count / 3, result.length);
    shape.dispose();
  }

if (board) writeFileSync(join(out, 'work-light.json'), JSON.stringify({ side, extent, footprints }, null, 2) + '\n');
