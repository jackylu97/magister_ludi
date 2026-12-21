// Two mounts for the court's paintings. Dimensions are in model space,
// with the camera framed by the corresponding window in the ribbon.
import {
  T,
  anchor,
  bake,
  ball,
  box,
  canvas,
  patch,
  picture,
  pin,
  plate,
  ring,
  star,
  tau,
} from '../court-of-seven/studio';
import { brush } from '../hermes-table/paint';
import { leaderPortraitUrl, leaderPortraitFace } from '../../src/ui/leaderPortraits';
import { interior } from './interior';

const gold = '#eca344',
  gilt = '#ffda80',
  brass = '#ad5323',
  blue = '#172c70',
  cherry = '#851e20';

function jewel(g, x, y, z, r, color) {
  pin(g, x, y, z, r, 0.07, gold, 'METAL', 12).rotation.x = Math.PI / 2;
  ring(g, x, y, z + 0.037, r * 0.88, r * 0.105, gilt, 'METAL', 12);
  ball(g, x, y, z + 0.054, r * 0.72, r * 0.72, r * 0.46, color, 'GEM', 9);
}

function sword() {
  const g = new T.Group();
  // A central ridge catches a different plane of light on each bevel.
  for (const sign of [-1, 1]) {
    const blade = [
      [-1.78, 0.152],
      [-1.58, 0.176],
      [2.59, 0.117],
      [3.34, 0],
    ].map(([y, r]) => [
      [0, y, (0.058 * r) / 0.16],
      [r * sign, y, 0],
    ]);
    patch(g, sign > 0 ? blade : blade.reverse(), sign > 0 ? '#8493be' : '#fff2d5', 'FLAT');
  }
  plate(
    g,
    0,
    -1.79,
    0.066,
    [
      [-0.08, 0],
      [0, 0.33],
      [0.08, 0],
    ],
    gold,
  );
  star(g, 0, 1.36, 0.073, 0.066, brass);
  // Quillons curl back towards the hand, with garnets at their ends.
  plate(
    g,
    0,
    -1.77,
    -0.08,
    [
      [-0.54, -0.13],
      [-0.42, 0.03],
      [0, 0.12],
      [0.42, 0.03],
      [0.54, -0.13],
      [0.44, -0.17],
      [0.32, -0.094],
      [0, -0.07],
      [-0.32, -0.094],
      [-0.44, -0.17],
    ],
    gold,
    'METAL',
    0.15,
    0.025,
  );
  for (const s of [-1, 1]) jewel(g, 0.48 * s, -1.9, 0.066, 0.086, cherry);
  jewel(g, 0, -1.78, 0.12, 0.166, '#b91a12');
  pin(g, 0, -2.23, 0, 0.092, 0.77, '#672026', 'WOOD');
  for (let i = 0; i < 10; i++) {
    const end = i === 0 || i === 9;
    const band = pin(
      g,
      0,
      -1.93 - i * 0.071,
      0,
      end ? 0.121 : 0.096,
      end ? 0.084 : 0.017,
      end ? gold : brass,
    );
    if (!end) band.rotation.z = 0.27;
  }
  jewel(g, 0, -2.71, 0, 0.194, blue);
  star(g, 0, -2.71, 0.154, 0.099, gilt);
  interior(bake(g));
  return g;
}

function warMedal(g) {
  pin(g, 0, 0, -0.073, 1.08, 0.19, cherry, 'GEM', 72).rotation.x = Math.PI / 2;
  for (const [r, t, c] of [
    [1.064, 0.045, brass],
    [1.04, 0.027, gilt],
    [0.89, 0.043, gold],
    [0.845, 0.015, gilt],
  ])
    ring(g, 0, 0, 0.04, r, t, c, 'METAL', 80);
  for (let i = 0; i < 64; i++) {
    const ray = anchor(g);
    ray.rotation.z = (i * tau) / 64;
    if (i % 8 === 0) jewel(ray, 0, 0.974, 0.06, 0.092, '#ba2117');
    else if (i % 2 === 0) star(ray, 0, 0.967, 0.06, 0.052, gilt);
    else ball(ray, 0, 0.967, 0.06, 0.014, 0.014, 0.01, gold);
    const d = i % 2 ? 1.15 : i % 8 === 0 ? 1.355 : 1.228;
    plate(
      ray,
      0,
      0,
      -0.06,
      [
        [-0.06, 1.07],
        [0, d],
        [0.06, 1.07],
      ],
      i % 2 ? brass : gold,
    );
  }
  return new T.CircleGeometry(0.85, 96);
}

const spring = 0.59,
  foot = -1.77;
function arch(r) {
  const edge = [[r, foot]];
  for (let i = 0; i <= 64; i++) {
    const angle = (i * Math.PI) / 64;
    edge.push([r * Math.cos(angle), spring + r * Math.sin(angle)]);
  }
  edge.push([-r, foot]);
  return edge;
}

function iconStand(g) {
  // The same arch is cut into the painted surface and stepped into its
  // gilded surround. Split columns and the lower mouldings stand proud.
  plate(g, 0, 0, -0.24, arch(1.486), brass, 'WOOD', 0.13, 0.03);
  plate(g, 0, 0, -0.092, arch(1.423), blue, 'GEM', 0.11, 0.018);
  for (const [r, t, c] of [
    [1.471, 0.045, gold],
    [1.412, 0.014, gilt],
    [1.273, 0.024, gold],
    [1.234, 0.014, gilt],
  ])
    ring(g, 0, spring, 0.037, r, t, c, 'METAL', 72, Math.PI);
  for (let i = 1; i < 40; i++) {
    const ray = anchor(g, 0, spring, 0.044);
    ray.rotation.z = ((i - 20) * Math.PI) / 40;
    if (i % 2 === 0) star(ray, 0, 1.343, 0, 0.052, gilt);
    else ball(ray, 0, 1.343, 0, 0.017, 0.017, 0.013, gold);
  }
  for (const s of [-1, 1]) {
    const x = s * 1.364;
    pin(g, x, -0.602, 0.05, 0.102, 2.31, gold, 'METAL', 10, 0.076);
    for (const y of [0.525, -1.69]) {
      box(g, x, y, 0.05, 0.313, 0.135, 0.29, brass, 0.014, 'WOOD');
      for (const d of [-1, 1]) box(g, x, y + d * 0.07, 0.062, 0.344, 0.031, 0.314, gilt, 0.007, 'METAL');
      jewel(g, x, y, 0.198, 0.069, '#aa2518');
    }
  }
  for (const [width, y, height, c] of [
    [3.09, -1.82, 0.11, gold],
    [3.025, -1.965, 0.18, '#60202a'],
    [3.175, -2.088, 0.082, gold],
    [3.2, -2.18, 0.102, brass],
  ]) {
    box(g, 0, y, 0.05, width, height, 0.4, c, 0.02, 'WOOD');
  }
  for (let i = -7; i <= 7; i++) star(g, i * 0.197, -1.966, 0.256, i % 2 ? 0.028 : 0.06, gilt);
  // Enamel sun on the keystone.
  star(g, 0, 2.055, 0.077, 0.301, gold, 12, 0.55);
  jewel(g, 0, 2.055, 0.11, 0.181, blue);
  star(g, 0, 2.055, 0.266, 0.105, gilt);
  return new T.ShapeGeometry(new T.Shape(arch(1.234).map(([x, y]) => new T.Vector2(x, y))));
}

// The two leaves share the arch's light, pigments and shadow. Their paper
// follows the typeset bounds so long rules can still make a leaf taller.
function portraitLeaf(scene, panel) {
  const side = panel.classList.contains('abilities') ? -1 : 1;
  const leaf = anchor(scene);
  const frame = anchor(leaf);
  box(frame, 0, -0.024, -0.12, 4.1, 4.12, 0.2, '#6a2322', 0.032, 'WOOD');
  box(frame, 0, 0, -0.019, 4.09, 4.09, 0.082, gold, 0.023, 'METAL');
  box(frame, 0, 0, 0.021, 3.99, 3.99, 0.035, '#6a2b23', 0.012, 'WOOD');

  // Gouache laid over the warm sheet, with a narrow shadow under the
  // raised top rail. The inside edge picks up colour from the binding.
  const paper = canvas(768, 768, (p, w, h) => {
    const wash = p.createLinearGradient(0, 0, w, h * 0.31);
    wash.addColorStop(0, '#e7b575');
    wash.addColorStop(0.18, '#f6d79f');
    wash.addColorStop(0.56, '#fbe3b3');
    wash.addColorStop(1, '#edbf82');
    p.fillStyle = wash;
    p.fillRect(0, 0, w, h);
    const fold = p.createLinearGradient(side < 0 ? w : 0, 0, side < 0 ? w - 94 : 94, 0);
    fold.addColorStop(0, '#6b292886');
    fold.addColorStop(0.36, '#85452825');
    fold.addColorStop(1, '#8c491e00');
    p.fillStyle = fold;
    p.fillRect(0, 0, w, h);
    p.fillStyle = '#80352a30';
    p.beginPath();
    p.lineTo(0, 0);
    p.lineTo(w, 0);
    p.lineTo(w, 9);
    p.lineTo(11, 14);
    p.lineTo(6, h);
    p.lineTo(0, h);
    p.fill();
    brush(p, 0.55);
  });
  const page = picture(frame, 0, 0, 0.047, 3.92, 3.92, paper);
  page.userData.ground = 'CHART';
  for (const x of [-1, 1]) {
    for (const y of [-1, 1]) {
      const stud = anchor(frame, x * 1.98, y * 1.98, 0.063);
      box(stud, 0, 0, 0, 0.16, 0.16, 0.03, gold, 0.012, 'METAL').rotation.z = Math.PI / 4;
      ball(stud, 0, 0, 0.036, 0.05, 0.05, 0.028, '#983720', 'GEM', 8);
    }
  }
  interior(bake(frame), [0.46, -0.79, 0, -0.54], 2.87, 0.66);

  const hinges = [-1, 1].map(() => {
    const hinge = anchor(scene);
    box(hinge, 0, 0, 0, 0.37, 0.185, 0.055, brass, 0.016, 'METAL');
    pin(hinge, 0, 0, 0.04, 0.062, 0.26, gold);
    for (const d of [-1, 1]) {
      pin(hinge, 0, d * 0.118, 0.04, 0.074, 0.026, brass);
      ball(hinge, d * 0.132, 0, 0.037, 0.025, 0.025, 0.014, cherry, 'GEM', 8);
    }
    interior(bake(hinge));
    return hinge;
  });

  return (cx, cy, scale) => {
    const { left, top, width, height } = panel.getBoundingClientRect();
    const x = (left + width / 2 - cx) / scale;
    const y = (cy - top - height / 2) / scale;
    const alongside = Math.abs(x) > 1.6 + width / (2 * scale) - 0.01;
    leaf.position.set(x, y, -0.12);
    leaf.scale.set(width / (4 * scale), height / (4 * scale), 1);
    leaf.rotation.y = alongside ? side * 0.067 : 0;
    hinges.forEach((hinge, i) => {
      hinge.visible = alongside;
      hinge.position.set((x - (side * width) / (2 * scale) + side * 1.4) / 2, i ? 0.94 : -1.15, 0.31);
    });
  };
}

export function portraitMount(slot, kind, draw) {
  const scene = new T.Scene();
  const camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 40);
  camera.position.z = 12;
  const war = kind === 'war';
  const leaves = Array.from(slot.parentElement.querySelectorAll('.leader-wings'), (panel) =>
    portraitLeaf(scene, panel),
  );
  const mount = anchor(scene);
  const opening = war ? warMedal(mount) : iconStand(mount);
  interior(bake(mount));
  const print = new T.Mesh(opening, new T.MeshBasicMaterial());
  // Sit above the bevel of the blue backing, just inside the gilt lip.
  print.position.z = war ? 0.03 : 0.044;
  mount.add(print);
  const swords = [];
  if (war) {
    const steel = sword();
    swords.push(steel, steel.clone());
    scene.add(...swords);
  }
  const reduced = matchMedia('(prefers-reduced-motion:reduce)');
  let started, lastId;
  const images = new Map();
  function portrait(id) {
    started = performance.now();
    if (lastId === id) return;
    lastId = id;
    const at = leaderPortraitFace(id);
    const { position, uv } = opening.attributes;
    // The round miniature takes a close crop at the eyes. The longer
    // arched painting keeps the robes visible under the name.
    for (let i = 0; i < position.count; i++) {
      const x = position.getX(i),
        y = position.getY(i);
      if (war)
        uv.setXY(
          i,
          T.MathUtils.clamp(at.x, 0.37, 0.63) + x * 0.43,
          1 - Math.max(at.y + 0.045, 0.275) + y * 0.3225,
        );
      else uv.setXY(i, 0.5 + x / 2.72, 1 - (1.83 - y) / 3.6267);
    }
    uv.needsUpdate = true;
    if (!images.has(id)) {
      const texture = new T.TextureLoader().load(leaderPortraitUrl(id), draw);
      texture.colorSpace = T.SRGBColorSpace;
      texture.anisotropy = 4;
      images.set(id, texture);
    }
    print.material.map = images.get(id);
    print.material.needsUpdate = true;
  }
  function render(renderer) {
    const { left, top, width, height } = slot.getBoundingClientRect();
    if (!width) return;
    const scale = width / (war ? 6.4 : 3.2);
    for (const fit of leaves) fit(left + width / 2, top + height / 2, scale);
    camera.left = -((left + width / 2) / scale);
    camera.right = camera.left + innerWidth / scale;
    camera.top = (top + height / 2) / scale + (war ? 0.275 : 0);
    camera.bottom = camera.top - innerHeight / scale;
    camera.updateProjectionMatrix();
    const t =
      started === undefined || reduced.matches
        ? 1
        : Math.min(1, (performance.now() - started) / (war ? 680 : 410));
    const u = (1 - t) ** 3;
    mount.rotation.y = (war ? 0.58 : 0.24) * u;
    mount.position.y = -0.21 * u;
    swords.forEach((blade, i) => {
      const side = i ? 1 : -1;
      const lift = 1 - T.MathUtils.smootherstep(t, 0.03 + i * 0.09, 0.71 + i * 0.09);
      blade.rotation.z = side * (1.157 - 0.46 * lift);
      blade.position.set(side * 1.45 * lift, 0.32 + lift * 0.72, -0.48 - i * 0.31);
    });
    if (t === 1) started = undefined;
    const alpha = renderer.getClearAlpha();
    renderer.setClearAlpha(0);
    renderer.render(scene, camera);
    renderer.setClearAlpha(alpha);
  }
  return { portrait, render, isStill: () => started === undefined };
}
