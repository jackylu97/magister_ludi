// A curving gallery. Each bay and its pedestal share one radial axis.
import {
  T,
  anchor,
  ball,
  bake,
  box,
  canvas,
  glow,
  pin,
  plate,
  rod,
  shade,
  star,
  tau,
} from '../court-of-seven/studio';
import { brush, sunlight, opaque } from '../hermes-table/paint';
import { honey, gold, copper, ebony, ivory, flat, lamp, rankSeal, scorePlate, waxSeal } from './regalia';

const blue = '#173046',
  stone = '#d6af84';
function wallpaper() {
  return canvas(550, 1100, (p) => {
    const wash = p.createRadialGradient(275, 480, 55, 275, 500, 565);
    wash.addColorStop(0, '#387278');
    wash.addColorStop(0.6, '#204455');
    wash.addColorStop(1, '#10192e');
    p.fillStyle = wash;
    p.fillRect(0, 0, 550, 1100);
    for (let j = 0; j < 21; j++)
      for (let i = 0; i < 7; i++) {
        p.save();
        p.translate(i * 100 + (j % 2) * 50, j * 55);
        p.strokeStyle = '#ccbb8b33';
        p.lineWidth = 1.25;
        p.beginPath();
        p.moveTo(-50, 0);
        p.bezierCurveTo(-20, 0, -10, -37, 0, -55);
        p.bezierCurveTo(10, -37, 20, 0, 50, 0);
        p.stroke();
        p.fillStyle = '#cbb07842';
        for (const a of [-0.83, 0, 0.83]) {
          p.save();
          p.rotate(a);
          p.beginPath();
          p.ellipse(0, -10, 2.5, 9, 0, 0, tau);
          p.fill();
          p.restore();
        }
        p.restore();
      }
  });
}
export function roomFloor() {
  return canvas(1536, 1536, (p) => {
    const size = 96;
    for (let i = 0; i < 16; i++)
      for (let j = 0; j < 16; j++) {
        p.fillStyle = (i + j) % 2 ? '#774839' : '#ae795e';
        p.fillRect(i * size, j * size, size - 1, size - 1);
        p.strokeStyle = '#dbb77949';
        p.strokeRect(i * size + 4, j * size + 4, size - 9, size - 9);
      }
    p.translate(768, 768);
    function circle(r, stroke, line, fill) {
      p.beginPath();
      p.arc(0, 0, r, 0, tau);
      p.fillStyle = fill;
      p.fill();
      p.strokeStyle = stroke;
      p.lineWidth = line;
      p.stroke();
    }
    circle(545, '#351728', 6, '#512539');
    circle(534, '#b77646', 4, '#91382c');
    circle(517, '#ffcc7670', 2, '#542134');
    circle(485, '#daa76b', 4, '#772534');
    circle(462, '#d8975e', 3, '#53172b');
    for (let j = 0; j < 120; j++) {
      p.rotate(tau / 120);
      p.fillStyle = '#e9ad65';
      p.fillRect(-1.5, 489, 3, j % 3 === 0 ? 24 : 13);
      if (j % 5 === 0) {
        p.beginPath();
        p.moveTo(0, 454);
        p.lineTo(21, 366);
        p.lineTo(0, 410);
        p.lineTo(-21, 366);
        p.fillStyle = '#bb6849';
        p.fill();
      }
    }
    circle(317, '#b78354', 4, '#652035');
    circle(299, '#b78354', 2, '#712236');
    for (let j = 0; j < 16; j++) {
      p.rotate(tau / 16);
      p.fillStyle = '#b9744d';
      p.beginPath();
      p.moveTo(0, 286);
      p.lineTo(-33, 64);
      p.lineTo(33, 64);
      p.fill();
    }
    brush(p, 0.8);
  });
}
function cornice(g, w, y, d, c, h, metal = false) {
  box(g, 0, y, d, w, h, 0.29, c, 0.011, metal ? 'METAL' : 'WOOD');
}
function wall(g, w, map) {
  box(g, 0, 3.2, -0.265, w + 0.3, 12, 0.42, ebony, 0.025, 'WOOD');
  opaque(g, 0, 4.44, 0, w + 0.09, 8.58, map);
  for (const y of [0.28, 1.47, 7.86, 8.76]) {
    cornice(g, w + 0.14, y, 0.076, ebony, 0.235);
    cornice(g, w + 0.14, y - 0.103, 0.131, copper, 0.045, true);
    cornice(g, w + 0.14, y + 0.134, 0.146, gold, 0.042, true);
  }
  for (let i = -3; i <= 3; i++) {
    const mod = anchor(g, (i * w) / 7, 8.336, 0.089);
    box(mod, 0, 0, 0, w / 7 - 0.063, 0.62, 0.12, blue, 0.026, 'CLOTH');
    star(mod, 0, 0, 0.1, i % 2 ? 0.083 : 0.148, gold, i % 2 ? 4 : 8, 0.51);
  }
  box(g, 0, 0.9, 0.048, w + 0.04, 1.27, 0.144, '#482531', 0.02, 'WOOD');
  for (const s of [-1, 1]) {
    box(g, 0.79 * s, 1, 0.164, 1.31, 0.607, 0.046, ebony, 0.07, 'WOOD');
    box(g, 1.412 * s, 4.75, 0.05, 0.02, 5.84, 0.02, copper, 0, 'METAL');
  }
}
function pier(g) {
  const pillar = '#342332';
  pin(g, 0, 3.95, 0, 0.18, 7.73, pillar, 'WOOD', 12);
  for (let i = 0; i < 10; i++) {
    const col = anchor(g);
    col.rotation.y = (i * tau) / 10;
    pin(col, 0, 4.21, 0.169, 0.022, 6.48, '#5b3330', 'WOOD', 8);
  }
  for (const [y, r, h, c] of [
    [0.36, 0.328, 0.7, pillar],
    [0.803, 0.28, 0.16, copper],
    [0.96, 0.237, 0.09, gold],
    [7.39, 0.24, 0.085, gold],
    [7.52, 0.296, 0.15, copper],
    [7.808, 0.331, 0.42, pillar],
    [8.03, 0.38, 0.076, honey],
  ]) {
    pin(g, 0, y, 0, r, h, c, c === pillar ? 'WOOD' : 'METAL', 12);
  }
  rod(g, [0, 4.44, 0.132], [0, 4.74, 0.62], 0.03, gold);
  lamp(g, 0, 5.17, 0.565, 0.8);
  glow(g, 0, 5.17, 0.25, 2.24, 3.42, '#ff8336', 0.37);
}
function panel(g, seat) {
  const portrait = anchor(g, 0, 5.03, 0.267);
  const dark = glow(portrait, 0.056, -0.162, -0.194, 6.3, 8.67, '#090317', 0.96, false);
  dark.renderOrder = 1;
  const w = 2.238,
    h = (w * 4) / 3;
  for (const [rim, z, c, type] of [
    [0.257, 0, ebony, 'WOOD'],
    [0.234, 0.083, copper, 'METAL'],
    [0.169, 0.145, honey, 'METAL'],
    [0.136, 0.163, '#6a3632', 'WOOD'],
    [0.075, 0.188, gold, 'METAL'],
    [0.035, 0.216, ivory, 'METAL'],
  ]) {
    box(portrait, 0, 0, z, w + rim * 2, h + rim * 2, 0.135, c, 0.032, type);
  }
  const map = new T.Texture(seat.portrait);
  map.colorSpace = T.SRGBColorSpace;
  map.needsUpdate = true;
  const artwork = opaque(portrait, 0, 0, 0.29, w, h, map);
  artwork.material.color.set('#ffecd5');
  for (const x of [-1, 1])
    for (const y of [-1, 1]) {
      const leaf = anchor(portrait, x * (w * 0.5 + 0.144), y * (h * 0.5 + 0.144), 0.267);
      star(leaf, 0, 0, 0, 0.151, honey, 4, 0.63);
      ball(leaf, 0, 0, 0.031, 0.054, 0.054, 0.033, '#107268');
      for (const t of [0.143, 0.261]) {
        ball(leaf, -x * t, 0, 0, 0.086, 0.031, 0.024, copper, 'METAL', 9);
        ball(leaf, 0, -y * t, 0, 0.031, 0.086, 0.024, copper, 'METAL', 9);
      }
    }
  for (const s of [-1, 1]) {
    rod(portrait, [0, 2.079, 0], [s * 0.874, 1.675, 0], 0.019, gold);
    star(portrait, s * 0.72, 1.888, 0.103, 0.061, gold);
  }
  rankSeal(portrait, 1.98, 0.246, 0.355, seat.rank);
  glow(g, 0, 7.34, 0.12, 3.98, 4.7, '#f7a354', 0.196);
}

function miniature(g, seat) {
  const { primary, secondary, id } = seat;
  const egypt = id === 'cleopatra',
    mali = id === 'mansaMusa',
    italy = id === 'lorenzoDeMedici';
  const city = anchor(g);
  city.rotation.y = 0.32;
  const roof = egypt ? '#dfac4b' : primary;
  shade(city, 0, 0, 3.24, 3.16, -0.029, 0.83);
  pin(city, 0, -0.019, 0, 1.043, 0.066, copper, 'METAL', 16, 1.016);
  pin(city, 0, 0.018, 0, 1.024, 0.085, '#56624a', 'MATTE', 16, 0.95);
  function tower(x, z, w, h, style, color) {
    const t = anchor(city, x, 0.051, z);
    box(t, 0, h / 2, 0, w, h, w, mali ? '#e69752' : '#ffdfae', 0.019);
    box(t, 0, h - 0.034, 0, w + 0.029, 0.037, w + 0.029, '#98542e', 0.006);
    for (const y of [h - 0.14, h - 0.284])
      if (y > 0.14) {
        for (const side of [-1, 1]) {
          box(t, w * 0.197 * side, y, w * 0.508, 0.052, 0.089, 0.012, blue);
          box(t, w * 0.508, y, w * 0.2 * side, 0.015, 0.092, 0.052, blue);
        }
      }
    if (style === 'round') {
      box(t, 0, h, 0, w + 0.06, 0.075, w + 0.06, gold, 0.015, 'METAL');
      ball(t, 0, h + 0.021, 0, w * 0.52, w * 0.6, w * 0.52, color, 'MATTE', 12);
      pin(t, 0, h + 0.56 * w, 0, 0.026, 0.22, honey);
      ball(t, 0, h + 0.61 * w + 0.096, 0, 0.04, 0.05, 0.04, honey);
    } else if (style === 'terrace') {
      pin(t, 0, h + 0.134, 0, w * 0.68, 0.318, '#c77b41', 'MATTE', 4, w * 0.39).rotation.y = flat / 2;
      for (const x of [-1, 0, 1]) box(t, x * w * 0.285, h + 0.264, 0, 0.041, 0.15, 0.041, honey);
    } else if (style === 'bell') {
      box(t, 0, h, 0, w * 1.229, 0.074, w * 1.229, color, 0.015);
      pin(t, 0, h + w * 0.28, 0, w * 0.832, w * 0.537, color, 'MATTE', 4, 0.12 * w).rotation.y = Math.PI / 4;
    } else {
      pin(t, 0, h + w * 0.405, 0, w * 0.85, w * 0.845, color, 'MATTE', 4, 0.013).rotation.y = Math.PI / 4;
    }
  }
  if (egypt || id === 'pachacuti') {
    const w = 1.17;
    for (let k = 0; k < 5; k++) {
      const a = w - k * 0.195;
      const b = egypt ? 0.163 : 0.212;
      box(city, 0, b * k + 0.12, -0.092, a, b, a, '#ffce80', 0.022);
      box(city, 0, b * k + 0.186, -0.092, a + 0.012, 0.042, a + 0.012, egypt ? gold : primary, 0.009);
    }
    if (egypt) pin(city, 0, 0.964, -0.092, 0.173, 0.27, gold, 'METAL', 4, 0.008).rotation.y = Math.PI / 4;
    else box(city, 0, 1.19, -0.092, 0.351, 0.237, 0.33, ivory, 0.025);
  } else {
    const center = mali ? 'terrace' : id === 'joan' ? 'bell' : 'round';
    tower(0, -0.06, 0.639, italy ? 0.672 : 0.614, center, italy ? '#bc5532' : roof);
    for (const side of [-1, 1]) {
      const shape = mali ? 'terrace' : id === 'cyrusTheGreat' ? 'round' : italy ? 'bell' : 'tower';
      tower(side * 0.49, -0.18, 0.226, 0.614 + (side < 0 ? 0.32 : 0.092), shape, mali ? secondary : primary);
    }
  }
  for (const s of [-1, 1]) {
    tower(s * 0.417, 0.433, 0.267, 0.24, s < 0 ? 'tower' : 'bell', egypt ? secondary : roof);
    const side = anchor(city, s * 0.74, 0, 0.07);
    for (const j of [0, 1]) {
      const t = 0.224 + j * 0.109;
      ball(
        side,
        -s * j * 0.132,
        t + 0.038,
        0.27 - j * 0.423,
        0.087,
        t,
        0.09,
        j ? '#2c6654' : '#58734b',
        'GROVE',
        10,
      );
    }
  }
  for (const s of [-1, 1]) {
    const wall = anchor(city, s * 0.39, 0.115, 0.61);
    wall.rotation.y = s * 0.38;
    box(wall, 0, 0, 0, 0.433, 0.11, 0.1, stone);
    box(wall, 0, 0.067, 0, 0.433, 0.039, 0.112, ivory);
    for (let i = 0; i < 3; i++) {
      ball(
        city,
        s * (0.45 + 0.075 * i),
        0.113,
        0.715 - 0.04 * i,
        0.088,
        0.066 + i * 0.026,
        0.097,
        i % 2 ? '#879449' : '#386d55',
        'GROVE',
        8,
      );
    }
  }
  box(city, 0, 0.179, 0.579, 0.425, 0.266, 0.174, '#fff1c8', 0.013);
  box(city, 0, 0.162, 0.674, 0.125, 0.213, 0.034, ebony, 0.022);
  box(city, 0, 0.296, 0.579, 0.474, 0.06, 0.22, gold, 0.012, 'METAL');
  rod(city, [-0.38, 0.49, -0.42], [-0.38, 1.412, -0.42], 0.018, honey);
  plate(
    city,
    -0.381,
    1.373,
    -0.42,
    [
      [0, 0],
      [-0.438, -0.051],
      [-0.332, -0.16],
      [-0.426, -0.238],
      [0, -0.203],
    ],
    primary,
    'CLOTH',
    0.016,
  );
  ball(city, -0.38, 1.43, -0.42, 0.038, 0.047, 0.038, honey);
}
function plinth(g, seat) {
  shade(g, 0.04, 0, 5.19, 4.13, 0.019, 1);
  shade(g, 0.12, 0.247, 4.7, 3.73, 0.022, 1);
  for (const [y, w, h, d, c, f] of [
    [0.11, 2.316, 0.22, 1.95, ebony, 'WOOD'],
    [0.24, 2.246, 0.079, 1.86, gold, 'METAL'],
    [0.364, 2.14, 0.177, 1.78, stone, 'MATTE'],
    [1.02, 1.983, 1.289, 1.619, '#f1cfa0', 'MATTE'],
    [1.622, 2.091, 0.124, 1.794, stone, 'MATTE'],
    [1.724, 2.227, 0.089, 1.879, gold, 'METAL'],
    [1.832, 2.32, 0.144, 1.983, '#deb98f', 'MATTE'],
  ]) {
    box(g, 0, y, 0, w, h, d, c, 0.033, f);
  }
  scorePlate(g, seat, 1.02, 0.867, 2.164, 1.105, true);
  if (seat.you) waxSeal(g, 0.866, 0.492, 1.045);
  miniature(anchor(g, 0, 1.944, 0), seat);
}

export function gallery(rows) {
  const scene = new T.Scene();
  scene.background = new T.Color('#211323');
  const floor = opaque(scene, 0, 0, 6, 29, 29, roomFloor());
  floor.rotation.x = -flat;
  const room = anchor(scene);
  const map = wallpaper();
  const radius = 19,
    step = 0.179;
  const bay = (t, depth = 0) => {
    const angle = t * step;
    const g = anchor(
      room,
      (radius - depth) * Math.sin(angle),
      0,
      radius - 3.95 - (radius - depth) * Math.cos(angle),
    );
    g.rotation.y = -angle;
    return g;
  };
  for (let i = -5; i < 5; i++) {
    const station = bay(i + 0.5);
    wall(station, 3.41, map);
    if (rows[i + 3]) {
      panel(station, rows[i + 3]);
      plinth(bay(i + 0.5, 2.89), rows[i + 3]);
    }
  }
  for (let i = -5; i <= 5; i++) pier(bay(i, 0.21));
  bake(room);
  sunlight(scene);
  return { scene, eye: 7.49, distance: 22.5, center: 3.885, height: 9.66, width: 18.97 };
}
