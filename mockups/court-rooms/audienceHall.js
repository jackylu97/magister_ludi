import {
  T,
  anchor,
  box,
  pin,
  ball,
  curve,
  lathe,
  ring,
  rod,
  star,
  plate,
  patch,
  glow,
  canvas,
  bake,
  tau,
} from '../court-of-seven/studio';
import { brush, opaque, sunlight } from '../hermes-table/paint';
import { folio, quill, scroll } from '../hermes-table/loggia';
import { cumulus, cypress } from '../hermes-table/bay';
import { LEADER_BANNERS, leaderBannerInk } from '../../src/art/leaderBanners';
import { leaderDef } from '../../src/sim/leaderData';
import { interior } from './interior';
import { candle } from './cabinet';
import { courtLeaders } from './checkpoint';
import { treatyDesk } from './treatyDesk';
import { courtEffigy } from './courtEffigy';

const honey = '#ffcb6b',
  gold = '#d58132',
  bronze = '#8a4622',
  ivory = '#f8d99c';
const sides = [-1, 1];

// A distant shore painted on the back of the loggia. The nearer towers and
// cypresses stand in front of it, leaving an open channel behind the scales.
function harbour(g) {
  const sky = canvas(1600, 960, (p, w, h) => {
    const wash = p.createLinearGradient(0, 0, 0, h);
    for (const [t, c] of [
      [0, '#172878'],
      [0.42, '#496fc4'],
      [0.65, '#fda55f'],
      [0.71, '#ffdd98'],
      [0.711, '#426fbb'],
      [1, '#0f3466'],
    ])
      wash.addColorStop(t, c);
    p.fillStyle = wash;
    p.fillRect(0, 0, w, h);
    for (let layer = 0; layer < 3; layer++) {
      p.fillStyle = ['#6869a2', '#414c87', '#22386a'][layer];
      p.beginPath();
      p.moveTo(0, 685);
      for (let i = 0; i <= 80; i++) {
        const edge = Math.abs(i - 40) / 40;
        p.lineTo(
          i * 20,
          668 +
            45 * layer -
            edge * (116 + layer * 34 + 53 * Math.sin(i * 0.48 + layer) + 16 * Math.cos(i * 2.48)),
        );
      }
      p.lineTo(w, 685);
      p.fill();
    }
    for (let i = 0; i < 125; i++) {
      p.fillStyle = i % 4 ? '#ffebaa70' : '#9dd9fa75';
      p.fillRect((i * 347) % w, 685 + ((i * 131) % 270), 8 + ((i * 31) % 61), 1 + (i % 3));
    }
    brush(p, 0.86);
  });
  opaque(g, 0, 3.6, -10, 12, 8, sky);
  for (const d of sides) {
    cumulus(g, d * 3.7, 3.08, -8, 1.54);
    cumulus(g, d * 2.2, 3.18, -7.4, 0.73);
    const land = anchor(g, 0, 1.32, -5);
    for (let i = 0; i < 11; i++) {
      const x = d * (1.85 + i * 0.255),
        h = 0.48 + i * 0.046 + 0.38 * Math.cos(i * 3.3 + d);
      const tower = i === 3 || i === 7;
      const b = anchor(land, x, 0, 0.2 * Math.sin(i * 2.34));
      b.rotation.y = -d * 0.48;
      const top = tower ? h + 0.86 : h;
      box(b, 0, top / 2, 0, 0.37, top, 0.46, i % 2 ? '#fff1cb' : '#ffcf87');
      pin(b, 0, top + 0.16, 0, 0.365, 0.33, '#e54118', 'MATTE', 4, 0.012).rotation.y = Math.PI / 4;
      if (tower) {
        box(b, 0, top - 0.2, 0.24, 0.075, 0.18, 0.012, '#643244');
        box(b, 0, top - 0.53, 0.24, 0.075, 0.18, 0.012, '#643244');
      }
    }
    for (const [x, h] of [
      [3.18, 2.26],
      [3.67, 2.95],
      [3.94, 2.42],
      [1.94, 0.75],
    ])
      cypress(land, d * x, 0.86, h + (d === 1 ? 0.28 : 0));
    for (let j = 0; j < 3; j++) {
      if (d < 0 && j === 1) continue;
      const s = anchor(g, d * (0.88 + j * 0.43), 1.18 + j * 0.12 - (d === 1 ? 0.085 : 0), -3.6);
      s.scale.setScalar(1 - j * 0.16);
      s.scale.x *= d;
      plate(
        s,
        0,
        0,
        0,
        [
          [-0.24, 0],
          [0.22, 0],
          [0.14, -0.1],
          [-0.12, -0.1],
        ],
        '#713126',
        'MATTE',
      );
      plate(
        s,
        0,
        0,
        0,
        [
          [-0.17, 0.03],
          [0.09, 0.03],
          [0.08, 0.4],
        ],
        ivory,
        'MATTE',
      );
    }
  }
  sunlight(bake(g), { afternoon: true });
}

function portico(g) {
  const lights = [];
  const arch = anchor(g, 0, 2.04, -1.3);
  arch.scale.y = 1.06;
  for (const [r, t, c] of [
    [4.6, 0.58, '#bc7648'],
    [4.44, 0.27, ivory],
    [4.14, 0.062, gold],
    [4.69, 0.06, gold],
  ])
    ring(arch, 0, 0, 0, r, t, c, 'MATTE', 72, Math.PI);
  for (const d of sides) {
    box(g, d * 10.17, 3, -2, 12, 8, 0.4, '#382135');
    const pillar = anchor(g, d * 4.23, 0, -0.95);
    pin(pillar, 0, 1.75, 0, 0.29, 3.5, ivory, 'MATTE', 12, 0.246);
    for (const y of [0.34, 3.06]) {
      box(pillar, 0, y, 0, 0.96, 0.24, 0.87, '#edb375', 0.036);
      for (const u of sides) pin(pillar, 0, y + u * 0.16, 0, 0.417, 0.087, gold);
    }
    // Velvet gathered at the columns with a twisted gold cord.
    const folds = Array.from({ length: 49 }, (_, i) => {
      const t = i / 48,
        z = 0.23 * Math.cos(t * 10 * Math.PI);
      return [
        [d * (3.01 + t * 3.1), 7, 0.42 + z],
        [d * (4.18 + t * 1.44), 4.88, 0.52 + z],
        [d * (4.61 + t * 0.52), 3.54, 0.54 + z * 0.5],
        [d * (4.3 + t * 1.67), -0.28, 0.45 + z],
      ];
    });
    patch(g, folds, '#b92024');
    for (const i of [0, 2]) curve(g, folds[i], i ? 0.016 : 0.05, honey);
    rod(g, [4.52 * d, 3.52, 0.93], [5.34 * d, 3.66, 0.93], 0.061, gold);
    box(g, d * 9.59, 3.3, 0, 0.59, 7.4, 0.53, bronze, 0.04);
    for (const x of [9.34, 9.78]) box(g, d * x, 3.3, 0.32, 0.055, 7.4, 0.09, honey);
    for (let i = 0; i < 9; i++) star(g, d * 9.55, i * 0.78 + 0.37, 0.32, 0.14, honey);
  }
  for (let j = -7; j <= 7; j++) pin(g, j * 0.59, 0.45, -1.57, 0.119, 0.8, '#c8865b', 'MATTE', 8, 0.09);
  box(g, 0, 0.84, -1.5, 9.5, 0.19, 0.62, '#f8be7e', 0.03);
  box(g, 0, 0.36, 0.64, 32, 0.48, 2.7, '#7d3326', 0.054, 'WOOD').rotation.x = 0.13;
  box(g, 0, 0.19, 2.03, 32, 0.11, 0.09, gold);
  interior(bake(g), [0.89, 0.43, 0.12, -1.3], 4.74, 0.34);
  for (const d of sides) {
    const cluster = anchor(g, d * 3.56, 0.58, 0.85);
    cluster.rotation.x = 0.12;
    candle(cluster, 0, 0, 1.18);
    candle(cluster, -d * 0.47, 0.3, 0.59);
    interior(bake(cluster));
    lights.push(cluster);
  }
  return lights;
}

// A change of terms nudges the beam; the pans remain suspended vertically.
// This is feedback for the gesture, not the opponent's private valuation.
export function balance(g) {
  const base = anchor(g);
  lathe(
    base,
    0,
    0,
    0,
    [
      [0, 0],
      [1.04, 0],
      [1.04, 0.14],
      [0.85, 0.24],
      [0.71, 0.24],
      [0.38, 0.39],
      [0.21, 0.48],
      [0.13, 0.81],
      [0.08, 2.69],
      [0.16, 3.02],
      [0, 3.21],
    ],
    gold,
  );
  for (const y of [0.61, 0.88, 2.68]) pin(base, 0, y, 0, 0.226, 0.091, honey);
  ball(base, 0, 0.74, 0, 0.22, 0.21, 0.22, bronze);
  for (const d of sides)
    curve(
      base,
      [
        [0, 0.38, 0],
        [d * 0.47, 0.78, 0],
        [d * 0.387, 1.12, 0],
        [0, 1.49, 0],
      ],
      0.045,
      gold,
    );
  const pivot = anchor(g, 0, 3.07, 0.11);
  const arm = anchor(pivot);
  const pans = [];
  for (const d of sides) {
    curve(
      arm,
      [
        [0, 0, 0],
        [d * 0.78, -0.1, 0],
        [d * 1.41, -0.038, 0],
        [d * 1.81, 0.15, 0],
      ],
      0.084,
      gold,
    );
    curve(
      arm,
      [
        [0, 0.13, 0],
        [d * 0.69, 0.28, 0],
        [d * 1.49, 0.073, 0],
      ],
      0.028,
      honey,
    );
    ball(arm, d * 1.76, 0.13, 0, 0.139, 0.14, 0.14, honey, 'METAL');
    const pan = anchor(pivot, d * 1.76, 0.1, 0);

    ring(pan, 0, -0.114, 0, 0.1, 0.025, honey);
    for (let j = 0; j < 3; j++) {
      const a = (tau * j) / 3;
      rod(pan, [0, -0.2, 0], [Math.sin(a) * 0.68, -1.41, Math.cos(a) * 0.68], 0.021, honey);
    }
    lathe(
      pan,
      0,
      -1.44,
      0,
      [
        [0, -0.34],
        [0.35, -0.28],
        [0.64, -0.1],
        [0.72, 0.025],
        [0.72, 0.073],
        [0.65, 0.05],
        [0, -0.19],
      ],
      gold,
    );
    ring(pan, 0, -1.38, 0, 0.7, 0.035, honey).rotation.x = Math.PI / 2;
    interior(bake(pan));
    const weights = anchor(pan, 0, -1.44, 0);
    for (const [x, z, h] of [
      [-0.24, 0, 4],
      [0.15, 0.09, 2],
      [0.08, -0.27, 5],
    ]) {
      for (let i = 0; i < h; i++)
        pin(weights, x, 0.03 + 0.068 * i, z, 0.18, 0.065, i % 2 === 0 ? honey : gold, 'METAL', 16);
    }
    interior(bake(weights));
    weights.visible = false;
    pans.push({ pan, weights });
  }
  interior(bake(arm));
  star(base, 0, 3.08, 0.39, 0.52, honey, 8, 0.52);
  pin(base, 0, 3.08, 0.47, 0.24, 0.13, bronze).rotation.x = Math.PI / 2;
  ball(base, 0, 3.08, 0.55, 0.174, 0.174, 0.09, '#c41d20');
  interior(bake(base));
  // A calibrated arc behind the long beam. The pointer travels with the
  // pivot, so a change of terms is visible even with both pans loaded.
  const dial = anchor(g, 0, 3.07, 0.04);
  ring(dial, 0, 0, 0, 0.83, 0.024, honey, 'METAL', 48, 1.34).rotation.z = -Math.PI / 2 - 0.67;
  for (let i = -6; i <= 6; i++) {
    const mark = anchor(dial);
    mark.rotation.z = i / 10;
    box(mark, 0, -0.85, 0, 0.019, i % 3 ? 0.084 : 0.18, 0.021, bronze);
  }
  interior(bake(dial));
  const needle = plate(pivot, 0, 0, 0.26, [[-0.088, -0.17], [0, -0.98], [0.088, -0.17]], '#a22f24');
  interior(needle);
  return (angle, left, right, large) => {
    dial.visible = needle.visible = large;
    arm.scale.x = large ? 1.34 : 1;
    pivot.rotation.z = angle;
    for (const { pan, weights } of pans) {
      pan.position.x = Math.sign(pan.position.x) * 1.76 * arm.scale.x;
      pan.rotation.z = -angle;
      weights.visible = (pan.position.x < 0 ? left : right) > 0;
    }
  };
}

// The writer's side of the audience. Use the same device and two inks
// as the banner strip, with light catching the folds above the writing kit.
function writingAlcove(g) {
  const leader = courtLeaders[0];
  const { primary, secondary } = leaderDef(leader).colors;
  const flag = canvas(480, 640, (p, w, h) => {
    p.fillStyle = primary;
    p.fillRect(0, 0, w, h);
    const ink = leaderBannerInk(leader, primary, secondary);
    for (const [inset, size, color] of [[10, 15, gold], [22, 5, honey], [37, 3, ink]]) {
      p.lineWidth = size;
      p.strokeStyle = color;
      p.strokeRect(inset, inset, w - 2 * inset, h - 2 * inset);
    }
    p.save();
    p.translate(64, 102);
    p.scale(5.5, 5.5);
    p.fillStyle = ink;
    for (const { d, fillRule } of LEADER_BANNERS[leader].paths)
      p.fill(new Path2D(d), fillRule ?? 'nonzero');
    p.restore();
    brush(p, 0.85);
  });
  const hanging = anchor(g, -0.56, 4.75, -0.26);
  const silk = opaque(hanging, 0, 0, 0, 1, 1, flag);
  silk.geometry.dispose();
  silk.geometry = new T.PlaneGeometry(2.6, 1, 44, 6);
  const { position, uv } = silk.geometry.attributes;
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i), v = 1 - uv.getY(i);
    position.setXYZ(i, x, -v * (3.02 - Math.abs(x) * 0.44), Math.cos(x * 7.8) * 0.065 * (1 + v));
  }
  silk.geometry.computeVertexNormals();
  silk.userData.ground = 'BROCADE';
  rod(hanging, [-1.68, 0, 0.12], [1.68, 0, 0.12], 0.061, gold);
  for (const d of sides) {
    ball(hanging, d * 1.7, 0, 0.12, 0.13, 0.13, 0.13, honey);
    for (const i of [0.43, 1.14]) box(hanging, d * i, 0, 0.16, 0.22, 0.33, 0.115, primary, 0.028, 'CLOTH');
  }
  const desk = anchor(g, 0, 0, 1.15);
  desk.rotation.x = 0.24;
  box(desk, 0, -0.24, 0, 4.6, 0.46, 2.4, '#9a4029', 0.06, 'WOOD');
  box(desk, 0, -0.10, 1.2, 4.58, 0.048, 0.04, honey);
  const volumes = anchor(desk, -0.85, 0, 0);
  volumes.scale.setScalar(1.17);
  folio(volumes, 0, 0);
  const letter = anchor(volumes, 0, 0.62, 0.09);
  scroll(letter, 0, 0, 0.156, -0.23, Math.PI / 2);
  const pen = anchor(desk, 0.87, 0, 0.35);
  pen.scale.setScalar(1.47);
  quill(pen, 0, 0, -0.39);
  for (const [x, count] of [[1.66, 5], [1.32, 2], [0.25, 1]])
    for (let n = 0; n < count; n++)
      pin(desk, x, 0.033 + 0.065 * n, 0.73, 0.17, 0.063, n % 2 ? gold : honey, 'METAL', 16);
  interior(bake(g), [0.44, 1, 0.06, 0.51], 2.62, 0.51);
}

export function audienceHall(view, wood, draw) {
  const scene = new T.Scene();
  scene.background = new T.Color('#2f1627');
  const camera = new T.OrthographicCamera(-10, 10, 7, -7, 0.1, 60);
  camera.position.z = 22;
  const opening = anchor(scene);
  const bay = anchor(opening);
  harbour(bay);
  const lights = portico(anchor(opening));
  const portrait = courtEffigy(scene, draw);
  let guest, empty = false, rotation = 0;
  const stillLife = anchor(scene);
  const books = anchor(stillLife);
  books.rotation.x = 0.17;
  folio(books, 0, 0);
  quill(books, 1.41, 0.39, -0.34);
  interior(bake(stillLife));
  const alcove = anchor(scene);
  writingAlcove(alcove);
  const desk = treatyDesk(scene, wood);
  const scale = anchor(scene, 0, 0.42, 1.26);
  scale.rotation.x = 0.18;
  const tilt = balance(scale);
  const sun = anchor(scene, 0, 3.87, -6.18);
  pin(sun, 0, 0, 0, 1.28, 0.042, '#fff0a8', 'FLAT', 64).rotation.x = Math.PI / 2;
  sunlight(sun);
  glow(sun, 0, 0, 0.21, 5.1, 5.1, '#ffb145', 0.63);
  const contact = glow(scene, 0.24, 0.36, 1.09, 4.8, 0.78, '#331328', 0.91, false);
  const look = new T.Vector2(), target = new T.Vector2();
  view.parentElement.addEventListener('pointermove', (event) => {
    if (event.pointerType === 'mouse')
      target.set(2 * event.clientX / innerWidth - 1, 1 - 2 * event.clientY / innerHeight);
  });
  view.parentElement.addEventListener('pointerleave', () => target.set(0, 0));
  let angle = 0,
    velocity = 0,
    left = 0,
    right = 0;
  return {
    sync(body, leaders=courtLeaders) {
      desk.sync(body);
      empty = !!body.querySelector('.dp-empty');
      guest = leaders[body.querySelector('.is-them .dp-portrait')?.dataset.seat];
      const count = (half) => body.querySelectorAll('.dp-paper [data-half="' + half + '"] .dp-chip').length;
      const give = count('give'),
        take = count('take');
      velocity = Math.sign(give - left - (take - right)) * 1.14;
      left = give;
      right = take;
    },
    update(t, dt) {
      if (!t) look.set(0, 0);
      else look.lerp(target, 1 - Math.exp(-dt * 4));
      // Only an empty pan rises. The AI's proposed price belongs on the paper.
      const rest = (Number(!!left) - Number(!!right)) * 0.085;
      if (!t) {
        angle = rest;
        velocity = 0;
      } else {
        velocity -= (39 * (angle - rest) + 6 * velocity) * dt;
        angle += velocity * dt;
      }
      rotation = angle + Math.sin(t * 1.25) * 0.013;
    },
    paint(renderer, chamber, cases) {
      const { height, width, bottom } = view.getBoundingClientRect();
      if (!height) return;
      const unit = height / 6.4;
      const span = width / unit;
      const dressed = chamber !== 'original';
      const compact = innerWidth <= 900;
      const wide = dressed && !compact;
      const dx = wide ? look.x : 0;
      // With no visiting leader, compose the scales directly over the letter.
      const featured = !empty && chamber === 'portrait', large = !empty && chamber === 'balance';
      const sculpted = featured || large || chamber === 'banner';
      const archX = featured ? -0.19 : large ? -0.087 : 0;
      opening.position.x = archX * span;
      bay.position.set(-dx * 0.18, wide ? -look.y * 0.08 : 0, 0);
      opening.scale.x = span / (empty ? 14 : featured ? 16.8 : large ? 14.8 : 20);
      alcove.visible = chamber === 'desk' || chamber === 'banner';
      alcove.scale.setScalar(Math.min(1, span / 20.5));
      alcove.position.set((compact ? -0.345 : -0.37) * span + 0.055 * dx, 1.1, 0.38);
      const figureSize = featured ? Math.min(0.958, span / 16.6) :
        large ? Math.min(0.718, span / 21.2) : Math.min(0.91, span / 22.3);
      const figureX = featured ? 0.202 : large ? 0.342 : 0.36;
      portrait(sculpted && guest, figureX * span, !featured && !compact, figureSize, dx);
      stillLife.visible = (featured || large) && span > 18;
      stillLife.position.set(span * (featured ? 0.374 : -0.454), 0.66, 1.72);
      stillLife.scale.setScalar(Math.min(1.28, span / 23));
      if (featured) {
        lights[0].position.x = -4.05;
        lights[1].position.x = 3.33;
      } else if (large) {
        lights[0].position.x = -3.65;
        lights[1].position.x = 3.66;
      } else {
        lights[0].position.x = -3.56;
        lights[1].position.x = 3.56;
      }
      tilt(rotation, left, right, large);
      const size = featured ? Math.min(1.08, span / 12.8) :
        large ? Math.min(1.58, span / 12.2) :
        wide ? Math.min(1.43, span / 13.85) : Math.min(1.26, span / 15.4);
      scale.scale.setScalar(size);
      scale.position.x = archX * span + 0.085 * dx;
      contact.visible = dressed;
      contact.position.x = scale.position.x + 0.24;
      contact.scale.x = scale.scale.x;
      sun.scale.setScalar(size * (large ? 0.95 : wide ? 0.84 : 1));
      sun.position.set(archX * span - 0.17 * dx, featured ? 3.68 : wide ? 4.1 : 3.87, -6.18);
      desk.place(unit, width, bottom, dressed, cases);
      camera.left = -span / 2;
      camera.right = span / 2;
      camera.top = bottom / unit;
      camera.bottom = (bottom - innerHeight) / unit;
      camera.updateProjectionMatrix();
      renderer.render(scene, camera);
    },
  };
}
