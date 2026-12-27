// node scripts/terrain-study/build_court_bundle.mjs [--check]
// Prepare the approved Blender exports once so a unit move never has to load a model.
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { gzipSync, gunzipSync } from 'node:zlib';
import { BufferAttribute, Color, MathUtils, Matrix4 } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { describeGeometryBundle, readGeometryBundle } from '../../src/terrainStudy/geometryBundle.js';
import { encode } from './encode_geometry_bundle.mjs';

const root = new URL('../../', import.meta.url);
const source = new URL('art/terrain-study/court-figures/', root);
const version = 'court-1';
const file = new URL('public/terrain-study/asset-bundle/' + version + '.bundle', root);
const data = name => JSON.parse(readFileSync(new URL('data/' + name + '.json', root), 'utf8'));
const ink = new Color(data('leaders').leaders.cleopatra.colors.primary);
const { camera, badges, pieces } = data('view3d');
const elevation = MathUtils.degToRad(camera.elevation);
const badgeRadius = badges.diameter * pieces.badgeScale / 2;
const loader = new GLTFLoader();

// The studio views, in degrees. The GLB local forward direction differs from the old pieces.
const views = {
  infantry: {
    warrior: -13, swordsman: -23, legionary: -17, naffatun: -12, longswordsman: -10, fireLance: -11, arquebusier: 7,
    conscript: 25, hypaspist: -16, eagleWarrior: -21, condottiere: -9, janissary: -14, companyGuard: -14,
  },
  foot: {
    spearman: -13, phalanx: -17, spearWall: -8, pikeman: 10, sparabara: -14, scout: 14,
    archer: 13, bowman: -9, compositeBowman: 8, crossbowman: 11, slinger: -8, qinCrossbowman: -13,
  },
  mounted: {
    chariot: -53, horseman: -52, cataphract: -56, knight: -52, knightsTemplar: -54,
    chariotArcher: -51, horseArcher: -50, xiongnuHorseArcher: -53, camelArcher: -56, numidianCavalry: -49,
    gendarme: -52, mandekalu: -56, leonardosKnight: -53, warElephant: -52, ballistaElephant: -57,
  },
  court: {
    worker: 31, settler: -8, trader: -48, rihlaCaravan: -55, prophet: -12, apostle: 12, inquisitor: -12,
    greatPerson: 11, greatPersonArtist: -17, greatPersonEngineer: -5, greatPersonMerchant: 19, greatPersonGeneral: -8,
    catapult: -58, trebuchet: -64, hwacha: -44, basilisk: -54,
  },
};

// A badge faces the camera. At board pitch, the back of a hood projects higher
// than its crown. Fit the circular badge over the silhouette with a small gap.
// Keeping this as the model's visual height also moves the click target and HP bar.
function visualHeight(p, yaw) {
  const angle = yaw + MathUtils.degToRad(camera.azimuth - 90);
  const c = Math.cos(angle), s = Math.sin(angle), up = Math.cos(elevation);
  const clearance = badgeRadius + .035;
  let centre = 0;
  for (let i = 0; i < p.count; i++) {
    const right = p.getX(i) * c + p.getZ(i) * s;
    if (Math.abs(right) >= clearance) continue;
    const depth = p.getZ(i) * c - p.getX(i) * s;
    const top = p.getY(i) * up - depth * Math.sin(elevation);
    centre = Math.max(centre, top + Math.sqrt(clearance ** 2 - right ** 2));
  }
  return centre / up - badgeRadius - badges.lift;
}

function prepare(g, turn) {
  // Match the Warrior in the approved board preview. Scale the entire set together.
  const scale = 0.9960321723793164;
  g.scale(scale, scale, scale);
  const { position: p, color, _tint: tint } = g.attributes;
  const owner = new Uint8Array(p.count), uv = new Float32Array(2 * p.count);
  const contacts = new Map([['0,0', [0, 0, 0]]]);
  let radius = 0;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    radius = Math.max(radius, Math.hypot(x, z));
    if (y < .002) contacts.set([x, z].join(','), [x, y, z]);
    uv[2 * i] = (x + z * .37) * 2;
    uv[2 * i + 1] = (y + z * .23) * 2;
    const role = tint.getX(i);
    if (!role) continue;
    // The two cloth tones take the primary ink. Keep the relative shade of the folds.
    owner[i] = role === 3 ? 2 : 1;
    if (role === 2) color.setXYZ(i, color.getX(i) / ink.r, color.getY(i) / ink.g, color.getZ(i) / ink.b);
    else color.setXYZ(i, 1, 1, 1);
  }
  g.deleteAttribute('_tint');
  g.setAttribute('paintedOwner', new BufferAttribute(owner, 1));
  g.setAttribute('uv', new BufferAttribute(uv, 2));
  g.computeBoundingBox();
  assert(g.index && g.boundingBox.min.y === 0 && contacts.size > 4 && owner.includes(1));
  const yaw = MathUtils.degToRad(turn);
  const height = Math.max(g.boundingBox.max.y, visualHeight(p, yaw));
  g.userData.piece = { height, radius, contacts: [...contacts.values()], yaw };
  return g;
}

const kit = {};
let bytes = 0;
for (const [group, turns] of Object.entries(views)) {
  for (const [id, turn] of Object.entries(turns)) {
    const raw = readFileSync(new URL(group + '/' + id + '.glb', source));
    bytes += raw.length;
    const { scene } = await loader.parseAsync(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength), '');
    assert.equal(scene.children.length, 1);
    const mesh = scene.children[0];
    scene.updateMatrixWorld();
    assert(mesh.isMesh && mesh.matrixWorld.equals(new Matrix4()));
    const key = id.startsWith('greatPerson') ? 'greatPerson:' + (id.slice(11).toLowerCase() || 'scholar') : id;
    assert(!kit[key]);
    kit[key] = prepare(mesh.geometry, turn);
  }
}
const names = Object.keys(kit).sort();
const land = Object.entries(data('units').units).filter(([, row]) => row.category !== 'naval').map(([k]) => k);
assert.deepEqual([...new Set(names.map(k => k.split(':')[0]))].sort(), land.sort());
const raw = encode(describeGeometryBundle(kit, names, version));
const decoded = readGeometryBundle(Uint8Array.from(raw).buffer, names, version);
for (const [name, g] of decoded) {
  const original = kit[name];
  assert.deepEqual(g.userData.piece, original.userData.piece);
  assert.deepEqual(g.index.array, original.index.array);
  for (const [key, attr] of Object.entries(original.attributes)) assert.deepEqual(g.attributes[key].array, attr.array);
}
if (process.argv.includes('--check')) assert.deepEqual(gunzipSync(readFileSync(file)), raw);
else writeFileSync(file, gzipSync(raw, { level: 6 }));
console.log(names.length, 'models,', bytes, 'GLB bytes,', readFileSync(file).length, 'bytes in', version);
