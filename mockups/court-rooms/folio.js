// The empire register lives on the same desk as the Council. The two page
// blocks hinge at x=0. The six illuminated initials are miniature objects.
import {
  T,
  anchor,
  pin,
  ball,
  box,
  rod,
  ring,
  plate,
  star,
  lathe,
  glow,
  tau,
  bake,
} from '../court-of-seven/studio';
import { interior } from './interior';
import { opaque } from '../hermes-table/paint';
import { pattern } from './desk';
import { element } from '../../src/ui/dom';
import './folio.css';

const gilt = '#ffd688',
  gold = '#c18638',
  old = '#935128',
  wine = '#852327',
  ink = '#203353',
  ivory = '#ffdfac';
const m = 'METAL';
function crown(g) {
  box(g, 0, -0.24, 0, 0.98, 0.16, 0.64, wine, 0.076, 'CLOTH');
  box(g, 0, -0.25, 0, 0.99, 0.022, 0.65, gold, 0.015, m);
  for (const x of [-0.48, 0.48])
    for (const z of [-0.3, 0.3]) ball(g, x, -0.23, z, 0.036, 0.055, 0.036, gilt, m, 8);
  lathe(
    g,
    0,
    -0.17,
    0,
    [
      [0.01, 0],
      [0.32, 0.01],
      [0.4, 0.24],
      [0.29, 0.38],
      [0, 0.41],
    ],
    '#b23a30',
    'CLOTH',
    12,
  );
  for (let i = 0; i < 8; i++) {
    const tooth = anchor(g);
    tooth.rotation.y = (i * tau) / 8;
    plate(
      tooth,
      0,
      0,
      0.33,
      [
        [-0.145, -0.14],
        [0.145, -0.14],
        [0.16, 0.086],
        [0.093, 0.05],
        [0, 0.32],
        [-0.09, 0.05],
        [-0.16, 0.086],
      ],
      gold,
      m,
      0.028,
      0.012,
    );
    ball(tooth, 0, 0.32, 0.35, 0.043, 0.043, 0.043, gilt, m, 10);
    ball(tooth, 0, 0.055, 0.37, 0.05, 0.071, 0.033, i % 2 ? '#ec542f' : '#1a7c92', 'GEM', 8);
  }
  for (const y of [-0.15, -0.09]) ring(g, 0, y, 0, 0.362, 0.028, gilt, m, 24).rotation.x = Math.PI / 2;
}
function cards(g) {
  g.rotation.x = -0.35;
  for (const i of [-1, 1, 0]) {
    const a = anchor(g, i * 0.246, -0.035, i === 0 ? 0.12 : 0);
    a.rotation.z = -i * 0.4;
    box(a, 0, 0, 0, 0.54, 0.76, 0.084, '#edb968', 0.024, m);
    box(a, 0, 0, 0.045, 0.484, 0.702, 0.02, i < 0 ? wine : i ? '#176960' : ink, 0.012);
    ring(a, 0, 0, 0.069, 0.148, 0.011, gilt, m, 24);
    star(a, 0, 0, 0.078, 0.255, gilt, 8, 0.31);
    ball(a, 0, 0, 0.092, 0.056, 0.056, 0.04, '#e35822');
    for (const x of [-0.18, 0.18]) for (const y of [-0.29, 0.29]) star(a, x, y, 0.074, 0.04, gilt);
  }
}
function temple(g, roof = '#b93f28') {
  for (let i = 0; i < 3; i++)
    box(g, 0, -0.34 + 0.063 * i, 0, 1.1 - i * 0.08, 0.067, 0.7 - i * 0.06, i ? ivory : gold, 0.01);
  box(g, 0, -0.025, -0.09, 0.76, 0.42, 0.3, '#b8673d');
  box(g, 0, -0.025, 0.07, 0.19, 0.36, 0.02, ink);
  for (const x of [-0.37, -0.13, 0.13, 0.37]) {
    pin(g, x, 0.005, 0.23, 0.063, 0.435, ivory, 'MATTE', 10, 0.05);
    for (const y of [-0.178, 0.185]) box(g, x, y, 0.23, 0.15, 0.055, 0.15, gold, 0.008, m);
  }
  box(g, 0, 0.236, 0, 1, 0.071, 0.646, ivory);
  plate(
    g,
    0,
    0.262,
    -0.31,
    [
      [-0.565, 0],
      [0, 0.27],
      [0.565, 0],
    ],
    roof,
    'MATTE',
    0.67,
    0.01,
  );
  plate(
    g,
    0,
    0.28,
    0.37,
    [
      [-0.42, 0],
      [0, 0.185],
      [0.42, 0],
    ],
    gold,
    m,
    0.012,
  );
  star(g, 0, 0.347, 0.397, 0.073, ivory);
}
function orb(g) {
  lathe(
    g,
    0,
    -0.416,
    0,
    [
      [0, 0],
      [0.28, 0],
      [0.29, 0.084],
      [0.118, 0.132],
      [0.06, 0.31],
    ],
    gold,
    m,
    12,
  );
  star(g, 0, 0.08, -0.09, 0.502, gold, 16, 0.61);
  ring(g, 0, 0.08, 0, 0.312, 0.027, gilt, m, 32);
  ball(g, 0, 0.08, 0, 0.232, 0.232, 0.226, '#4b357b', 'GEM', 16);
  const band = ring(g, 0, 0.08, 0, 0.267, 0.018, gilt, m, 32);
  band.rotation.set(0.97, 0.6, 0);
  star(g, 0, 0.09, 0.23, 0.12, ivory, 4);
}
function quill(g) {
  lathe(
    g,
    -0.124,
    -0.36,
    0,
    [
      [0, 0],
      [0.24, 0],
      [0.279, 0.22],
      [0.145, 0.28],
      [0.145, 0.39],
      [0.11, 0.39],
    ],
    '#134664',
    'GEM',
    8,
  );
  for (const y of [-0.312, 0.005])
    ring(g, -0.124, y, 0, y < 0 ? 0.252 : 0.162, 0.021, gold, m, 16).rotation.x = Math.PI / 2;
  star(g, -0.144, -0.208, 0.27, 0.086, gilt);
  const a = anchor(g, -0.13, -0.002, 0);
  a.rotation.z = -0.71;
  plate(
    a,
    0,
    0,
    0,
    [
      [0, 0.12],
      [-0.134, 0.24],
      [-0.147, 0.43],
      [-0.087, 0.395],
      [-0.13, 0.52],
      [0, 0.85],
      [0.11, 0.6],
      [0.065, 0.5],
      [0.127, 0.54],
      [0.12, 0.32],
    ],
    ivory,
    'MATTE',
    0.047,
    0.005,
  );
  rod(a, [0, -0.08, 0.059], [0, 0.76, 0.05], 0.023, gold, m, 0.007);
  for (let i = 0; i < 4; i++)
    rod(a, [0, 0.23 + i * 0.072, 0.051], [0.09, 0.31 + i * 0.072, 0.049], 0.006, old);
}
function glass(g, cap = old, sand = '#ffb443', finish = m) {
  for (const s of [-1, 1]) {
    pin(g, 0, s * 0.39, 0, 0.321, 0.082, cap, 'WOOD', 12);
    pin(g, 0, s * 0.34, 0, 0.3, 0.032, gilt, m, 12);
    const bulb = anchor(g);
    bulb.rotation.z = s < 0 ? Math.PI : 0;
    lathe(
      bulb,
      0,
      0,
      0,
      [
        [0.02, 0],
        [0.192, 0.19],
        [0.207, 0.26],
        [0.171, 0.326],
      ],
      '#5ca5a5',
      'GEM',
      16,
    );
    plate(
      bulb,
      0,
      0,
      0.2,
      [
        [-0.02, 0],
        [-0.145, 0.17],
        [0.145, 0.17],
        [0.02, 0],
      ],
      sand,
      finish,
      0.008,
    );
  }
  for (const x of [-0.255, 0.255]) pin(g, x, 0, 0.113, 0.029, 0.731, gold, m, 10);
  pin(g, 0, 0, 0, 0.057, 0.065, gilt, m, 10);
}
const tokens = [crown, cards, temple, orb, quill, glass];
// On the cabinet's vermilion lining, pick out the roof and caps in lapis.
export const miniatures = {
  crown,
  cards,
  orb,
  quill,
  temple: (g) => temple(g, '#264497'),
  glass: (g) => glass(g, '#1a356e', '#fff0bb', 'MATTE'),
};

// One sheet of milled paper. Mirror the gutter wash and the column rules
// on the facing page. Keep the underlying surface still when the list scrolls.
function paper() {
  const tex = pattern(1024, 1216, ['#ad724d', '#efcf9c', '#f5dfb4', '#ecd2a4', '#f3deb6', '#ddae79']);
  const p = tex.image.getContext('2d');
  const wash = p.createLinearGradient(0, 0, 1024, 0);
  for (const [k, col] of [
    [0, '#452334e0'],
    [0.022, '#7941256b'],
    [0.056, '#fff5c742'],
    [0.3, '#fff0c544'],
    [0.9, '#ffebc54d'],
    [1, '#77421c5a'],
  ])
    wash.addColorStop(k, col);
  p.fillStyle = wash;
  p.fillRect(0, 0, 1024, 1216);
  p.strokeStyle = '#813b2485';
  for (const d of [13, 18]) p.strokeRect(d + 11, d, 1024 - 2 * d - 11, 1216 - 2 * d);
  for (const x of [365, 673]) {
    p.strokeStyle = '#9d603751';
    p.beginPath();
    p.moveTo(x, 174);
    p.lineTo(x, 1157);
    p.stroke();
    for (const y of [168, 1163]) {
      p.save();
      p.translate(x, y);
      p.rotate(0.785);
      p.fillStyle = '#9843318c';
      p.fillRect(-3, -3, 6, 6);
      p.restore();
    }
  }
  return tex;
}

function leaf(g, width, height, side, texture) {
  const w = width - 0.14,
    h = height - 0.29;
  for (let j = 0; j < 5; j++) {
    const sw = w + 0.1 - j * 0.024,
      sh = h + 0.012 + j * 0.032;
    box(
      g,
      (side * sw) / 2,
      0.015 * j - 0.061,
      0.035 * j,
      sw,
      sh,
      0.044,
      ['#a36935', '#edd28a', '#bf8944', '#ffebb4', '#bf9256'][j],
      0.017,
    );
  }
  // Bend the sheet up out of the binding, then turn it down at the fore-edge.
  const surface = opaque(g, (side * w) / 2, 0.05, 0.22, w, h + 0.15, texture);
  surface.userData.ground = 'LEAF';
  surface.geometry.dispose();
  const geo = (surface.geometry = new T.PlaneGeometry(w, h + 0.15, 48, 1));
  const v = geo.attributes.position;
  for (let i = 0; i < v.count; i++) {
    const t = (side * v.getX(i)) / w + 0.5;
    const rise = Math.sin(t * Math.PI) * 0.057 + 0.067 * (1 - Math.exp(-t * 22));
    v.setY(i, v.getY(i) + rise);
    v.setZ(i, rise * 0.94);
    geo.attributes.uv.setX(i, t);
  }
  for (const s of [-1, 1]) {
    const a = anchor(g, side * (w - 0.012), s * (h / 2 + 0.067) + 0.121, 0.315);
    a.scale.set(-side, -s, 1);
    plate(
      a,
      0,
      0,
      0,
      [
        [0, 0],
        [0.36, 0],
        [0.248, 0.065],
        [0.126, 0.128],
        [0.066, 0.25],
        [0, 0.36],
      ],
      gold,
      m,
      0.036,
      0.01,
    );
    ball(a, 0.064, 0.063, 0.048, 0.035, 0.035, 0.019, gilt, m, 10);
  }
}
function bookmark(g, h) {
  const a = anchor(g, 0, -h / 2 + 0.12, 0.41);
  a.rotation.z = -0.082;
  plate(
    a,
    0,
    0,
    0,
    [
      [-0.083, 0.86],
      [0.084, 0.86],
      [0.084, -0.24],
      [0, -0.173],
      [-0.083, -0.24],
    ],
    wine,
    'CLOTH',
    0.022,
  );
  for (const x of [-0.061, 0.061]) box(a, x, 0.34, 0.035, 0.007, 1.01, 0.005, gilt, 0, m);
  ring(a, 0, 0.087, 0.055, 0.11, 0.021, gold, m, 16);
  star(a, 0, 0.087, 0.093, 0.1, gilt, 8, 0.35);
}
// Keep the ends of long columns on the page. The game's tray always
// contains the complete stack, including the pieces tucked out of sight.
function fitPage(cloth) {
  for (const el of cloth.querySelectorAll('[data-folded]')) el.removeAttribute('data-folded');
  for (const el of cloth.querySelectorAll('.folio-more')) el.remove();
  const columns = [...cloth.querySelectorAll('.ip-stacks > .ip-stack')];
  const bottom = cloth.getBoundingClientRect().top + cloth.clientHeight + cloth.scrollTop - 10;
  const overflows = (el) => el.getBoundingClientRect().bottom > bottom;
  for (const stack of columns.filter(overflows)) {
    stack.querySelector('.is-under .ip-pile')?.setAttribute('data-folded', '');
  }
  for (const stack of columns.filter(overflows)) {
    const pile = stack.querySelector('.ip-pile');
    const reserved = stack.getBoundingClientRect().bottom - pile.getBoundingClientRect().bottom;
    const cutoff = bottom - reserved - 36;
    const tucked = [...pile.children]
      .slice(1)
      .filter((row) => row.getBoundingClientRect().bottom > cutoff || row.matches('.ip-more'));
    if (!tucked.length) continue;
    for (const row of tucked) row.setAttribute('data-folded', '');
    const legend = stack.querySelector('.ip-legend');
    const more = element(
      'button',
      'folio-more',
      stack.classList.contains('is-open')
        ? 'Close ↑'
        : 'View all ' + legend.querySelector('.ip-legend-count').textContent + ' →',
    );
    more.type = 'button';
    more.onclick = () => legend.click();
    pile.append(more);
  }
  trayClose(cloth);
}
export function trayClose(cloth) {
  const tray = cloth.parentElement.querySelector('.ip-tray-head');
  if (tray && !tray.querySelector('button')) {
    const close = element('button', 'folio-close', '×');
    close.type = 'button';
    close.setAttribute('aria-label', 'Close stack');
    close.onclick = () => cloth.querySelector('.ip-legend[aria-expanded=true]')?.click();
    tray.append(close);
  }
}

export function folio(root, scene, draw) {
  const left = anchor(scene),
    right = anchor(scene),
    binding = anchor(scene);
  const still = matchMedia('(prefers-reduced-motion:reduce)');
  const page = paper();
  let start,
    key,
    spread,
    shown = false;
  return (open, w, h, u) => {
    left.visible = right.visible = binding.visible = open;
    if (!open) {
      shown = false;
      spread = null;
      return;
    }
    const size = [w, h].join('/');
    const cloth = root.querySelector('.ip-cloth');
    if (!cloth) return;
    if (spread !== cloth || key !== size) {
      spread = cloth;
      fitPage(cloth);
    }
    if (key !== size) {
      key = size;
      const width = w / 2 - 0.16,
        height = h - 0.39;
      const tops = [...root.querySelectorAll('.ip-left,.ip-stacks > .ip-stack')];
      if (tops.length !== 6) {
        key = null;
        return;
      }
      const area = parseFloat(getComputedStyle(root.querySelector('#inplay-body')).marginTop);
      const centers = tops.map((el) => {
        const rect = el.getBoundingClientRect();
        return (rect.left + root.scrollLeft + rect.width / 2) * u - w / 2;
      });
      for (const g of [left, right, binding]) {
        g.traverse((o) => {
          if (o.isMesh) {
            o.geometry.dispose();
            o.material.dispose();
          }
        });
        g.clear();
        g.position.set(w / 2, h / 2 - 0.03, 0);
        g.rotation.y = 0;
      }
      box(binding, 0, 0, -0.235, width * 2, height, 0.22, '#41232b', 0.097, 'WOOD');
      box(binding, 0, 0, -0.088, width * 2 - 0.131, height - 0.076, 0.089, gold, 0.036, m);
      box(binding, 0, 0, -0.05, 0.18, height, 0.14, '#71352a', 0.04, 'WOOD');
      bookmark(binding, height);
      leaf(left, width, height, -1, page);
      leaf(right, width, height, 1, page);
      for (const [i, token] of tokens.entries()) {
        const block = i < 3 ? left : right;
        const space = area - 30;
        const sc = Math.min(0.99, space / 100);
        const miniature = anchor(block, centers[i], h / 2 - (28 + space * 0.49) * u, 0.44);
        miniature.scale.setScalar(sc);
        glow(miniature, 0.067, -0.295, -0.017, 1.48, 0.55, '#451529', 0.8, false);
        const item = anchor(miniature, 0, 0, 0.32);
        item.rotation.set(0.28, i % 2 ? -0.23 : 0.22, 0);
        token(item);
      }
      for (const g of [left, right, binding]) {
        bake(g);
        interior(g, [0.5, 1, 0.4, -w * 0.25 - h * 0.5], h * 0.625, 0.45);
      }
    }
    if (!shown) {
      start = performance.now();
      shown = true;
    }
    const t = still.matches ? 1 : Math.min(1, (performance.now() - start) / 420);
    left.rotation.y = 0.64 * (1 - t) ** 3;
    right.rotation.y = -left.rotation.y;
    if (t < 1) draw();
  };
}
