// The physical book is ten units across by six high. Its projection matches
// the two columns of selectable type in library.css. Only the margins curl.
import { T, anchor, bake, ball, box, canvas, glow, plate, ring, shape, star } from '../court-of-seven/studio';
import { brush } from '../hermes-table/paint';
import { interior } from './interior';

const brass = '#c47c39',
  gold = '#ffd082',
  wood = '#7d3623',
  leather = '#78232c';

function vellum(side) {
  return canvas(1024, 1280, (p, w, h) => {
    const wash = p.createLinearGradient(0, 0, w, 0);
    for (const [at, color] of [
      [0, '#6e402d'],
      [0.009, '#ad7549'],
      [0.033, '#dbb37e'],
      [0.09, '#efd19f'],
      [0.23, '#f6deb3'],
      [0.56, '#ffedc9'],
      [0.89, '#fae3b4'],
      [0.98, '#efcb96'],
      [1, '#d7a467'],
    ])
      wash.addColorStop(at, color);
    p.fillStyle = wash;
    p.fillRect(0, 0, w, h);
    const light = p.createRadialGradient(w, h * 0.5, 0, w, h * 0.5, w);
    light.addColorStop(0, side < 0 ? '#ffce6d68' : '#68588224');
    light.addColorStop(0.8, '#fff6c900');
    p.fillStyle = light;
    p.fillRect(0, 0, w, h);
    const edge = p.createLinearGradient(0, 0, 0, h);
    for (const [at, color] of [
      [0, '#a3492e40'],
      [0.06, '#c0824200'],
      [0.86, '#c0824200'],
      [1, '#92412138'],
    ])
      edge.addColorStop(at, color);
    p.fillStyle = edge;
    p.fillRect(0, 0, w, h);
    brush(p, 0.49);
    // Rules follow the curve of the paper at the head and tail.
    for (const inset of [29, 37]) {
      p.strokeStyle = '#8a45268a';
      p.lineWidth = inset === 29 ? 2.3 : 1.3;
      p.strokeRect(inset + 20, inset, w - 2 * inset - 20, h - 2 * inset);
    }
    p.fillStyle = '#974321';
    for (const x of [53, w - 33])
      for (const y of [33, h - 33]) {
        p.save();
        p.translate(x, y);
        p.rotate(Math.PI / 4);
        p.fillRect(-7, -7, 14, 14);
        p.restore();
      }
  });
}

function pages(g, side, single) {
  const ink = new T.MeshBasicMaterial({ map: vellum(side), side: T.DoubleSide });
  // Each successive signature draws inward at the outside edge. Raise the
  // paper nearest the stitching, with a broader roll down to the corner.
  const edges = ['#a86131', '#fee2a2', '#d29a5e', '#f1bc78', '#ba7841', '#fbe3a4', '#d4a566', '#ffeda9'];
  for (let i = 0; i <= edges.length; i++) {
    const t = i / edges.length;
    const mesh = new T.PlaneGeometry(1, 1, 64, 1);
    const { position, uv } = mesh.attributes;
    for (let j = 0; j < position.count; j++) {
      const u = uv.getX(j),
        y = uv.getY(j) * 2 - 1;
      const x = single ? 10 * u - 5 : side * 5 * u;
      const rise = 0.46 * (1 - Math.exp(-u * 13)) + 0.12 * Math.sin(Math.PI * u) - 0.25 * u * u;
      position.setXYZ(
        j,
        x * (1 - 0.016 * y + 0.024 * (1 - t)),
        3.117 * y - 0.114 + t * (0.037 + 0.15 * rise),
        -0.265 + 0.25 * t + (0.48 + 0.52 * t) * rise,
      );
    }
    mesh.computeVertexNormals();
    const leaf = shape(g, mesh, edges[i] ?? ink, 0, 0, 0, 'FLAT');
    if (i < edges.length) leaf.geometry.deleteAttribute('uv');
  }
}

function stand(g) {
  // Shaped trestle feet and a walnut rail projecting in front of the binding.
  glow(g, 0.17, -3.83, -1.7, 14.4, 1.23, '#110716', 0.96, false);
  for (const s of [-1, 1]) {
    const foot = anchor(g, s * 3.66, -3.47, -0.57);
    glow(foot, 0.12, -0.37, -0.74, 2.45, 0.59, '#100617', 1, false);
    box(foot, 0, 0.32, 0, 0.49, 1.28, 0.43, wood, 0.045, 'WOOD');
    box(foot, 0, -0.22, 0.12, 0.65, 0.14, 0.6, '#a0472a', 0.034, 'WOOD');
    box(foot, 0, -0.32, 0.15, 0.76, 0.11, 0.64, '#552220', 0.025, 'WOOD');
    box(foot, 0, -0.154, 0.13, 0.617, 0.02, 0.54, brass, 0, 'METAL');
    box(g, s * 4.76, -0.06, -0.92, 0.42, 5.94, 0.34, wood, 0.06, 'WOOD');
  }
  const rail = anchor(g, 0, -3.35, 0.92);
  rail.rotation.x = 0.29;
  box(rail, 0, 0.04, 0, 10.99, 0.18, 1.04, '#9a4625', 0.049, 'WOOD');
  box(rail, 0, -0.074, 0.13, 10.86, 0.13, 0.66, '#53212a', 0.02, 'WOOD');
  box(rail, 0, 0.06, 0.527, 10.85, 0.033, 0.013, brass, 0, 'METAL');
  box(rail, 0, -0.12, 0.45, 10.71, 0.035, 0.049, wood, 0.014, 'WOOD');
  for (const side of [-1, 1]) {
    const x = side * 4.75;
    const clasp = anchor(rail, x, 0.21, 0.48);
    plate(
      clasp,
      0,
      0,
      0,
      [
        [-0.11, -0.24],
        [-0.11, 0.14],
        [-0.04, 0.23],
        [0, 0.45],
        [0.04, 0.23],
        [0.11, 0.14],
        [0.11, -0.24],
      ],
      brass,
      'METAL',
      0.06,
      0.012,
    );
    ball(clasp, 0, 0.11, 0.063, 0.062, 0.062, 0.03, gold, 'METAL');
    for (const i of [1, 2, 3, 4, 5]) star(rail, side * i * 0.804, 0.007, 0.535, i % 2 ? 0.045 : 0.03, gold);
    box(rail, side * 5.24, 0.035, 0.521, 0.15, 0.18, 0.045, brass, 0.012, 'METAL');
  }
  // A short silk marker hangs out of the gutter and over the lip.
  const tail = anchor(g, 0, -3.33, 1.64);
  tail.rotation.z = -0.052;
  plate(
    tail,
    0,
    0,
    0,
    [
      [-0.127, 0.55],
      [0.127, 0.55],
      [0.127, -0.52],
      [0, -0.39],
      [-0.127, -0.52],
    ],
    '#ac2424',
    'CLOTH',
    0.018,
  );
  for (const s of [-1, 1]) box(tail, s * 0.095, 0.034, 0.023, 0.01, 0.979, 0.012, gold, 0, 'METAL');
  ring(tail, 0, -0.013, 0.041, 0.162, 0.025, brass, 'METAL');
  ball(tail, 0, -0.013, 0.04, 0.15, 0.15, 0.046, '#202359', 'MATTE');
  star(tail, 0, -0.013, 0.095, 0.136, gold, 8, 0.34);
}

export function lectern(scene) {
  const base = anchor(scene);
  stand(base);
  const volume = anchor(base);
  volume.rotation.x = -0.285;
  box(volume, 0, -0.082, -0.494, 10.67, 6.31, 0.21, leather, 0.075, 'CLOTH');
  box(volume, 0, -0.082, -0.38, 10.59, 6.25, 0.03, brass, 0.017, 'METAL');
  box(volume, 0, -0.082, -0.338, 10.52, 6.22, 0.064, '#4c1e24', 0.022, 'CLOTH');
  for (const side of [-1, 1]) {
    for (const y of [-2.85, 2.85]) {
      box(volume, side * 5.274, y, -0.372, 0.157, 0.39, 0.173, brass, 0.017, 'METAL');
      ball(volume, side * 5.29, y, -0.26, 0.039, 0.04, 0.019, gold, 'METAL');
    }
  }
  interior(bake(base));
  const spread = anchor(volume),
    page = anchor(volume);
  pages(spread, -1, false);
  pages(spread, 1, false);
  pages(page, 1, true);
  for (const group of [spread, page]) interior(bake(group));
  return ({ left, top, width, height }, narrow) => {
    spread.visible = !narrow;
    page.visible = narrow;
    base.position.set(left + width / 2, -top - height / 2, 260);
    base.scale.set(width / 10, height / 6, height / 6);
  };
}
