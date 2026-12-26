import { T, anchor, bake, ball, box, glow, pin, plate, ring, shape, star, tau } from '../court-of-seven/studio';
import { DIPLOMACY_PORTRAITS } from '../../src/ui/diplomacyPortraits';
import { leaderPortraitUrl } from '../../src/ui/leaderPortraits';
import { leaderDef } from '../../src/sim/leaderData';
import { interior } from './interior';

const gilt = '#ffc466', gold = '#d8822c', bronze = '#90411e';

// The same painted relief sits on the trade stand and on the smaller
// freestanding pieces in Relations. Its origin is the base of the carving.
export function portraitCarving(mount, id, draw) {
  const { outline, mirror } = DIPLOMACY_PORTRAITS[id];
  const base = outline[0][1];
  const center = (outline[0][0] + outline.at(-1)[0]) / 2;
  const step = 5.17 / (base - Math.min(...outline.map(p => p[1])));
  const dx = mirror ? -step : step;
  const edge = outline.map(([x, y]) => [(x - center) * dx, (base - y) * step]);
  plate(mount, 0, 0, -0.24, edge, gold, 'METAL', 0.19, 0.05);
  // Lay the original painting on the face of the carving. Do not stretch
  // different portraits into the same rectangular window.
  const face = new T.ShapeGeometry(new T.Shape(edge.map(([x, y]) => new T.Vector2(x, y))));
  const { position, uv } = face.attributes;
  for (let i = 0; i < position.count; i++)
    uv.setXY(i, (center + position.getX(i) / dx) / 720, 1 - (base - position.getY(i) / step) / 960);
  const map = new T.TextureLoader().load(leaderPortraitUrl(id), draw);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  const panel = shape(mount, face, new T.MeshBasicMaterial({ map }), 0, 0, 0.006);
  panel.userData.ground = 'CHART';
}

function effigy(root, id, draw) {
  const g = anchor(root);
  portraitCarving(anchor(g, 0, 0.47, 0), id, draw);
  const color = leaderDef(id).colors.primary;
  pin(g, 0, 3.15, -0.66, 2.46, 0.11, color, 'MATTE', 64).rotation.x = Math.PI / 2;
  interior(bake(g), [0.37, -0.81, 0, 1.25], 5.1, 0.65);
  return g;
}

// The portrait, halo and base are at different depths. The same small
// sculpture can stand in the side niche or come forward into the light.
export function courtEffigy(scene, draw) {
  const root = anchor(scene);
  const stand = anchor(root);
  const medallion = anchor(stand, 0, 3.15, -0.53);
  for (const [r, t, c] of [[2.49, 0.095, bronze], [2.46, 0.055, gilt], [2.28, 0.025, gilt], [1.91, 0.04, gold]])
    ring(medallion, 0, 0, 0, r, t, c, 'METAL', 80);
  for (let i = 0; i < 64; i++) {
    const a = i * tau / 64;
    const ray = anchor(medallion);
    ray.rotation.z = a;
    plate(ray, 0, 0, 0, [[-0.045, 1.86], [0, i % 2 ? 2.07 : 2.24], [0.045, 1.86]], gilt);
    if (i % 4 === 0) star(ray, 0, 2.37, 0, 0.079, gilt);
  }
  const foot = anchor(stand, 0, 0.35, 0.1);
  foot.rotation.x = 0.2;
  for (const [w, y, d, h, c] of [
    [4.94, -0.23, 1.62, 0.21, '#742922'], [4.92, -0.12, 1.58, 0.07, gilt],
    [4.58, 0.06, 1.32, 0.32, bronze], [4.85, 0.25, 1.44, 0.09, gilt],
  ]) box(foot, 0, y, 0, w, h, d, c, 0.028, 'WOOD');
  for (const d of [-1, 1]) {
    for (let i = 1; i <= 5; i++) star(foot, d * i * 0.41, 0.04, 0.68, 0.075, gilt);
    box(foot, d * 1.89, 0.3, 0.29, 0.132, 0.48, 0.16, gold, 0.028, 'METAL');
    ball(foot, d * 1.89, 0.53, 0.29, 0.082, 0.082, 0.082, gilt);
  }
  pin(foot, 0, 0.05, 0.68, 0.26, 0.12, gold).rotation.x = Math.PI / 2;
  star(foot, 0, 0.05, 0.755, 0.19, '#ffde83');
  glow(stand, 0.31, 0.02, 0.99, 8.6, 1.05, '#210c1c', 0.96, false);
  interior(bake(stand));
  const step = anchor(root);
  box(step, 0, -0.27, 0, 5.36, 0.46, 1.71, '#68282b', 0.04, 'WOOD');
  box(step, 0, -0.06, 0, 5.44, 0.068, 1.77, '#df9654', 0.032, 'METAL');
  interior(bake(step));
  const figures = new Map();
  let current;
  return (id, x, raised, size, dx) => {
    root.visible = !!id && Object.hasOwn(DIPLOMACY_PORTRAITS, id);
    if (!root.visible) return;
    if (!figures.has(id)) figures.set(id, effigy(root, id, draw));
    if (current) current.visible = false;
    current = figures.get(id);
    current.visible = true;
    root.scale.setScalar(size);
    root.rotation.y = -0.25 + dx * 0.08;
    step.visible = raised;
    root.position.set(x + dx * 0.1, 0.52 + (raised ? 0.46 * size : 0), 2.58);
  };
}
