// The seven sockets on the instrument follow the Abacus. The stone changes
// material as stages finish. The outer register stays still as the sun turns.
import {
  anchor,
  ball,
  bake,
  canvas,
  glow,
  lathe,
  patch,
  pin,
  ring,
  rod,
  star,
  tau,
} from '../court-of-seven/studio';
import { brush, opaque } from '../hermes-table/paint';
import { folio } from '../hermes-table/loggia';
import { abacusBeadInk } from '../../src/ui/abacusFamilies';
const socketCount = 7;
import { writingDesk } from './scholarship';
import { casework, runner } from './countingRoom';
import { interior } from './interior';

const dark = '#241931',
  bronze = '#a94320',
  gold = '#ed962d',
  gilt = '#ffda79',
  blue = '#152a69';
const halfPi = Math.PI / 2;

function night() {
  return canvas(1600, 1200, (p, w, h) => {
    const sky = p.createLinearGradient(0, 0, 0, h);
    ['#100f30', '#202964', '#284aa8', '#6874b5', '#f78a51'].forEach((c, i) => sky.addColorStop(i / 4, c));
    p.fillStyle = sky;
    p.fillRect(0, 0, w, h);
    // Leave the centre of the window clear, with a town along the water.
    let seed = 775;
    const random = () => (seed = Math.imul(seed, 16807) >>> 0) / 4294967296;
    for (let i = 0; i < 525; i++) {
      const x = random() * w,
        y = random() * 950,
        r = random() ** 5 * 2.8 + 0.55;
      p.fillStyle = i % 4 ? '#ffebbeaf' : '#ddd4f3b0';
      p.fillRect(x - r / 2, y - r / 2, r, r);
      if (i % 19 === 0) {
        p.fillRect(x - 1, y - 7, 1.8, 14);
        p.fillRect(x - 6, y - 1, 12, 1.8);
      }
    }
    function shape(color, points) {
      p.beginPath();
      for (const [x, y] of points) p.lineTo(x, y);
      p.fillStyle = color;
      p.fill();
    }
    for (let j = 0; j < 3; j++) {
      for (let i = 0; i < 15; i++) {
        const x = random() * w,
          y = 793 + 95 * j + random() * 157;
        shape(['#485698', '#343977', '#272857'][j], [
          [x - 420, h],
          [x, y],
          [x + 66, y + 17],
          [x + 333, h],
        ]);
      }
    }
    for (let i = 0; i < 74; i++) {
      const x = random() * w,
        y = h - 35 - random() ** 3 * 179,
        b = 24 + random() * 33;
      shape(i % 2 ? '#241d48' : '#2b2954', [
        [x - b / 2, h],
        [x - b / 2, y],
        [x, y - b],
        [x + b / 2, y],
        [x + b / 2, h],
      ]);
      p.fillStyle = '#eca455';
      if (i % 3) p.fillRect(x - 4, y + 8, 6, 14);
    }
    // Cut through concentric layers of masonry to expose the night sky.
    for (const [r, c] of [
      [698, '#110d27'],
      [711, '#b6734e'],
      [720, '#422035'],
      [757, '#75413a'],
      [789, '#281729'],
      [822, '#472437'],
      [838, '#151026'],
    ]) {
      p.fillStyle = c;
      p.beginPath();
      p.rect(0, 0, w, h);
      p.moveTo(800 - r, h);
      p.arc(800, 804, r, Math.PI, tau);
      p.lineTo(800 + r, h);
      p.fill('evenodd');
    }
    for (const x of [0, 1496]) {
      for (const [y, b, c] of [
        [792, 48, '#251727'],
        [813, 9, '#bc6533'],
        [846, 20, '#6c3830'],
        [1102, 98, '#1b1327'],
      ]) {
        p.fillStyle = c;
        p.fillRect(x, y, 104, b);
      }
    }
    brush(p, 0.72);
  });
}

function kiln(g) {
  // Turned foot, fluted bowl, lapis inlay and two recurved handles.
  lathe(
    g,
    0,
    0,
    0,
    [
      [0, 0],
      [1.35, 0],
      [1.38, 0.11],
      [1.19, 0.18],
      [1.19, 0.33],
      [1.38, 0.38],
      [1.32, 0.47],
      [0.94, 0.52],
      [0.59, 0.63],
      [0.47, 0.87],
      [0.62, 0.96],
      [0.65, 1.07],
      [0.89, 1.18],
      [1.09, 1.5],
      [1.07, 1.57],
      [0, 1.57],
    ],
    bronze,
    'METAL',
    48,
  );
  for (const [y, r, t, c] of [
    [0.04, 1.39, 0.05, gold],
    [0.19, 1.25, 0.03, gilt],
    [0.28, 1.26, 0.035, gold],
    [0.44, 1.35, 0.057, gold],
    [0.52, 1, 0.05, gilt],
    [0.61, 0.66, 0.052, gold],
    [0.91, 0.55, 0.082, gold],
    [1.07, 0.7, 0.05, gilt],
    [1.46, 1.08, 0.031, gilt],
    [1.56, 1.1, 0.07, gold],
  ]) {
    ring(g, 0, y, 0, r, t, c).rotation.x = halfPi;
  }
  pin(g, 0, 0.245, 0, 1.255, 0.16, blue, 'GEM', 48);
  pin(g, 0, 1.265, 0, 0.723, 0.35, blue, 'GEM', 48, 1.091);
  pin(g, 0, 1.57, 0, 1.05, 0.04, '#ffbb37');
  for (let i = 0; i < 30; i++) {
    const leaf = anchor(g);
    leaf.rotation.y = (tau * i) / 30;
    star(leaf, 0, 0.242, 1.26, 0.062, gilt);
    star(leaf, 0, 1.291, 0.948, i % 3 ? 0.057 : 0.104, gilt).rotation.x = 0.8;
  }
  for (const d of [-1, 1]) {
    ring(g, d * 1.14, 1.29, 0, 0.285, 0.048, gold);
    ball(g, d * 1.37, 1.44, 0, 0.11, 0.11, 0.11, gilt);
    rod(g, [d * 1.18, 1.045, 0], [d * 1.18, 0.71, 0], 0.082, gold, 'METAL', 0);
  }
}

function dial(g) {
  for (const [r, t, c, z] of [
    [2.56, 0.052, bronze, 0],
    [2.49, 0.095, blue, 0],
    [2.57, 0.024, gilt, 0.039],
    [2.38, 0.039, gold, 0],
    [2.25, 0.013, gilt, 0],
    [1.71, 0.025, gold, 0],
    [1.57, 0.01, gilt, 0],
  ]) {
    ring(g, 0, 0, z, r, t, c, 'METAL', 104);
  }
  for (let i = 0; i < 96; i++) {
    const arm = anchor(g);
    arm.rotation.z = (tau * i) / 96;
    if (!(i % 8)) star(arm, 0, 2.485, 0.107, 0.085, gilt);
    else rod(arm, [0, 2.44, 0.095], [0, 2.524, 0.095], 0.012, gilt, 'METAL', 0.01, 5);
    if (i % 2 === 0)
      rod(arm, [0, 1.72, 0], [0, i % 4 === 0 ? 2.234 : 1.965, 0], 0.026, gold, 'METAL', 0.003, 5);
    if (i % 4 === 2) star(arm, 0, 2.1, 0, 0.047, gilt);
  }
}

function glass(g, ink) {
  lathe(
    g,
    0,
    0,
    0,
    [
      [0, 0],
      [0.25, 0],
      [0.38, 0.19],
      [0.36, 0.48],
      [0.14, 0.67],
      [0.125, 1.02],
      [0.17, 1.05],
      [0.17, 1.12],
      [0, 1.13],
    ],
    ink,
    'GEM',
    10,
  );
  pin(g, 0, 1.115, 0, 0.126, 0.25, '#a0522d', 'WOOD', 8, 0.143);
  pin(g, 0, 1.053, 0, 0.181, 0.09, gold);
  ring(g, 0, 0.19, 0, 0.389, 0.03, gold).rotation.x = halfPi;
  star(g, 0, 0.38, 0.389, 0.131, gilt);
}

// Facets have individual underpaint so the silhouette and the lighter crown
// stay legible even when the stone is turned away from the incident light.
function crystal(g, colors) {
  const at = (i, y, r) => [r * Math.sin((tau * i) / 6), y, r * Math.cos((tau * i) / 6)];
  for (let i = 0; i < 6; i++) {
    const a = at(i, 0.32, 0.72),
      b = at(i + 1, 0.32, 0.72);
    const c = at(i + 0.5, -0.24, 0.66),
      d = at(i + 1.5, -0.24, 0.66);
    for (const [j, pts] of [
      [0, [a, b, [0, 1.19, 0]]],
      [1, [c, b, a]],
      [2, [c, d, b]],
      [3, [[0, -1.1, 0], d, c]],
    ]) {
      const [u, v, w] = pts;
      patch(
        g,
        [
          [u, v],
          [w, w],
        ],
        colors[(j + (i % 2)) % colors.length],
        'GEM',
      );
    }
  }
  interior(bake(g));
}

export function athanor(view, frame) {
  const desk = writingDesk();
  const { scene } = desk;
  const wall = opaque(scene, 0, 0, -385, 1, 1, night());
  const silk = opaque(scene, 0, 0, -380, 1, 1, runner());
  const place = casework(scene, frame);
  const books = desk.prop((g) => folio(g, 0, 0), 0.34);
  const potions = desk.prop((g) => {
    glass(g, '#135970');
    const second = anchor(g, 0.52, 0, 0.34);
    second.scale.setScalar(0.61);
    glass(second, '#981828');
  }, 0.19);
  const mount = anchor(scene);
  glow(mount, 0.49, -3.17, -1.4, 4.7, 1.03, '#0d0726', 0.94, false);
  const support = anchor(mount, 0, -3.23, 0);
  support.rotation.x = 0.21;
  kiln(support);
  interior(bake(support));
  const clock = anchor(mount, 0, 0, -0.63);
  dial(clock);
  interior(bake(clock));
  const sockets = Array.from({ length: socketCount }, (_, i) => {
    const arm = anchor(clock);
    arm.rotation.z = 1.8 - (i * 3.6) / (socketCount - 1);
    const bezel = anchor(arm, 0, 2.486, 0.13);
    pin(bezel, 0, 0, 0, 0.305, 0.111, dark, 'GEM', 16).rotation.x = halfPi;
    ring(bezel, 0, 0, 0.052, 0.283, 0.044, gold, 'METAL', 20);
    ring(bezel, 0, 0, 0.097, 0.234, 0.014, gilt);
    interior(bake(bezel));
    return { bezel };
  });
  const sun = anchor(mount, 0, 0, -0.46);
  for (let i = 0; i < 24; i++) {
    const ray = anchor(sun);
    ray.rotation.z = (i * tau) / 24;
    rod(ray, [0, 0.72, 0], [0, i % 3 ? 1.18 : 1.521, 0], 0.048, i % 3 ? gold : gilt, 'METAL', 0, 5);
    if (i % 3) ball(ray, 0, 1.348, 0, 0.035, 0.035, 0.035, gilt);
  }
  ring(sun, 0, 0, 0, 1.05, 0.019, gilt);
  interior(bake(sun));
  const stones = [
    ['#645cb3', '#413993', '#272051', '#141337', '#302161'],
    ['#fff6de', '#a7c7ed', '#68afe2', '#4164a7', '#2855b2'],
    ['#fff2a2', '#ffc131', '#ff831d', '#c94111', '#f67119'],
    ['#ffe993', '#ff9425', '#ff4314', '#c31419', '#810f24'],
  ].map((colors) => {
    const g = anchor(mount);
    crystal(g, colors);
    return g;
  });
  glow(mount, 0, 0, -0.55, 5.75, 5.75, '#ff8a23', 0.81);
  const ember = glow(mount, 0, -1.43, 0.52, 3, 1.3, '#ff7511', 0.94);
  const shaft = glow(mount, 0, 0.62, 0.03, 1.42, 9.6, '#ffa128', 0.84);
  const sparks = Array.from({ length: 22 }, (_, i) => {
    const r = 0.07 + 0.061 * (i % 3);
    return glow(mount, 0, 0, 0.82, r, r, '#ffdd6b');
  });
  return (renderer, t, look, progress, beads) => {
    place();
    const { x, y, width: w, height: h } = view.getBoundingClientRect();
    const k = Math.min(w / 7.38, h / 6.97);
    const cx = x + w / 2,
      cy = y + h / 2 - 0.21 * k;
    const sill = cy + 1.66 * k;
    const top = view.closest('.aw-room').getBoundingClientRect().top;
    wall.scale.set(w * 1.07, sill - top + 2, 1);
    wall.position.set(cx, -(top + sill) / 2, -385);
    const length = Math.max(1, innerHeight - sill);
    silk.scale.set(w * 0.84, length, 1);
    silk.position.set(cx, -sill - length / 2, -380);
    books(x + w * 0.039, cy + k * 3.04, k * 0.94, -0.12);
    potions(x + w * 0.86, cy + 2.77 * k, k * 1.2, 0.26);
    mount.position.set(cx, -cy, 0);
    mount.scale.setScalar(k);
    clock.rotation.y = 0.057 * look.x;
    sun.rotation.z = 0.061 * t;
    stones.forEach((g, i) => {
      g.visible = i === progress.stages;
      g.rotation.y = t * 0.27 + 0.37 + look.x * 0.16;
      g.position.y = 0.083 * Math.sin(1.44 * t);
    });
    beads = beads.slice(-socketCount);
    sockets.forEach((socket, i) => {
      const ink = beads[i] && abacusBeadInk(beads[i].family);
      if (socket.ink === ink) return;
      if (socket.jewel) {
        socket.jewel.traverse((m) => {
          if (!m.isMesh) return;
          m.geometry.dispose();
          m.material.dispose();
        });
        socket.jewel.removeFromParent();
      }
      socket.ink = ink;
      if (!ink) return;
      const jewel = (socket.jewel = anchor(socket.bezel, 0, 0, 0.115));
      ball(jewel, 0, 0, 0, 0.222, 0.222, 0.203, ink, 'GEM', 16);
      ball(jewel, -0.08, 0.084, 0.169, 0.045, 0.045, 0.028, '#fff4d2', 'FLAT', 8);
      interior(bake(jewel));
    });
    shaft.visible = !!progress.projection;
    ember.material.opacity = 0.84 + 0.13 * Math.sin(4 * t);
    sparks.forEach((m, i) => {
      const f = (i * 0.617 + t * (0.12 + 0.023 * (i % 4))) % 1;
      m.position.set(0.85 * Math.cos(i * 8 + t * 0.51), -1.53 + 3 * f, 0.86);
      m.material.opacity = Math.sin(f * Math.PI);
    });
    desk.render(renderer);
  };
}
