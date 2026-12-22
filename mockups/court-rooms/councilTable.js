// The sheet owns the card layout. Fit the mat and its objects to the real
// chair and doctrine positions, including the compressed late-game layouts.
import {
  T,
  anchor,
  ball,
  glow,
  pin,
  ring,
  box,
  star,
  plate,
  canvas,
  picture,
  bake,
  tau,
} from '../court-of-seven/studio';
import { interior } from './interior';
import { opaque } from '../hermes-table/paint';
import { pattern, wax } from './desk';
import { folio } from './folio';
import { cabinetShowcase } from './cabinetShowcase';
import { archiveStudies } from './archiveStudies';

const gilt = '#ffdb88',
  brass = '#b97932',
  copper = '#975133',
  indigo = '#172038';
const u = 1 / 92;

export function heavens() {
  return canvas(1536, 1536, (p) => {
    p.translate(768, 768);
    p.strokeStyle = '#eab668';
    p.fillStyle = '#ffdf93';
    p.lineWidth = 1.8;
    function circle(r, x = 0) {
      p.beginPath();
      p.arc(x, 0, r, 0, tau);
      p.stroke();
    }
    function diamond(x, a, b) {
      p.beginPath();
      p.moveTo(x - a, 0);
      p.lineTo(x, b);
      p.lineTo(x + a, 0);
      p.lineTo(x, -b);
      p.closePath();
      p.fill();
    }
    for (const r of [455, 467, 534, 657, 672, 704]) circle(r);
    for (let i = 0; i < 144; i++) {
      p.rotate(tau / 144);
      p.fillRect(677, -1, i % 3 ? 10 : 21, 2);
      if (i % 3) continue;
      diamond(593, i % 6 ? 6 : 11, 5);
      if (i % 12) continue;
      p.save();
      p.globalAlpha = 0.57;
      circle(250, 402);
      p.restore();
      diamond(700, 58, 11);
      diamond(700, 10, 30);
      circle(20, 700);
    }
  });
}

function tray(g, w, h, texture) {
  box(g, 0, -0.048, -0.07, w + 0.04, h + 0.04, 0.1, '#210f1e', 0.039, 'WOOD');
  box(g, 0, -0.019, -0.023, w, h, 0.086, brass, 0.036, 'METAL');
  box(g, 0, 0, 0.012, w, h, 0.086, '#834528', 0.04, 'WOOD');
  opaque(g, 0, 0, 0.056, w - 0.08, h - 0.08, texture);
  for (const s of [-1, 1]) {
    box(g, s * (w / 2 - 0.069), 0, 0.06, 0.012, h - 0.14, 0.006, gilt, 0, 'METAL');
    box(g, 0, s * (h / 2 - 0.069), 0.06, w - 0.14, 0.012, 0.006, gilt, 0, 'METAL');
    for (const d of [-1, 1]) {
      const x = s * (w / 2 - 0.077),
        y = d * (h / 2 - 0.077);
      box(g, x, y, 0.072, 0.099, 0.099, 0.023, brass, 0.009, 'METAL').rotation.z = Math.PI / 4;
      ball(g, x, y, 0.09, 0.034, 0.034, 0.02, gilt, 'METAL', 10);
    }
  }
}

// A slightly raked cup gives the candle height even from the tabletop camera.
export function votive(g, x, y, scale) {
  const a = anchor(g, x, y, 0.18);
  a.scale.setScalar(scale);
  glow(a, 0.14, -0.14, -0.07, 2.55, 2.2, '#0b0517', 0.95, false);
  const cup = anchor(a);
  cup.rotation.x = -0.65;
  const lathe = anchor(cup);
  lathe.rotation.x = Math.PI / 2;
  pin(lathe, 0, 0, 0, 0.47, 0.1, copper, 'METAL', 12, 0.52);
  pin(lathe, 0, 0.073, 0, 0.51, 0.071, brass, 'METAL', 12, 0.54);
  pin(lathe, 0, 0.115, 0, 0.48, 0.012, '#793024', 'MATTE', 12);
  ring(cup, 0, 0, 0.122, 0.515, 0.023, gilt, 'METAL', 12);
  ring(cup, 0, 0, 0.131, 0.354, 0.024, brass);
  pin(lathe, 0, 0.39, 0, 0.305, 0.54, '#ffcc7b', 'MATTE', 24, 0.28);
  for (let i = 0; i < 11; i++) {
    const t = (i * tau) / 11;
    ball(
      cup,
      Math.cos(t) * 0.253,
      Math.sin(t) * 0.253,
      0.608,
      0.043,
      0.043,
      0.052 + 0.092 * Math.sin(i) ** 2,
      '#ffda96',
      'MATTE',
      8,
    );
  }
  ring(cup, 0, 0, 0.67, 0.223, 0.058, '#ffe5a8', 'MATTE');
  ball(cup, 0, 0, 0.69, 0.212, 0.212, 0.036, '#ffad37', 'FLAT');
  pin(cup, 0, 0.035, 0.736, 0.016, 0.09, '#4c1925', 'MATTE');
  ball(cup, 0.01, 0.072, 0.9, 0.071, 0.085, 0.2, '#fff6c3', 'FLAT').rotation.y = 0.19;
  glow(a, 0, 0.59, 1.09, 1.8, 1.8, '#ff8728', 0.66);
  glow(a, 0, 0.6, 1.1, 0.55, 0.62, '#fff1a7', 0.96);
  glow(a, 0, 0.31, 1.1, 4.9, 4.9, '#ff8c33', 0.23);
}

export function compass(g, x, y, scale) {
  const a = anchor(g, x, y, 0.16);
  a.scale.setScalar(scale);
  a.rotation.z = 0.28;
  glow(a, 0.055, -0.1, -0.07, 1.85, 1.85, '#0b0419', 0.93, false);
  const disc = anchor(a);
  disc.rotation.x = Math.PI / 2;
  pin(disc, 0, 0.04, 0, 0.55, 0.12, copper, 'METAL', 48);
  pin(disc, 0, 0.117, 0, 0.5, 0.04, indigo, 'MATTE', 48);
  ring(a, 0, 0, 0.132, 0.505, 0.044, gilt);
  ring(a, 0, 0, 0.15, 0.365, 0.011, brass);
  ring(a, 0, 0.608, 0.08, 0.091, 0.022, brass);
  star(a, 0, 0, 0.154, 0.35, brass, 8, 0.32);
  star(a, 0, 0, 0.17, 0.42, gilt, 4, 0.21);
  for (let i = 0; i < 36; i++) {
    const tick = anchor(a);
    tick.rotation.z = (i * tau) / 36;
    box(tick, 0, 0.425, 0.147, 0.011, i % 3 ? 0.036 : 0.075, 0.012, gilt);
  }
  const pointer = anchor(g, x, y, 0.37);
  pointer.scale.setScalar(scale);
  plate(
    pointer,
    0,
    0,
    0,
    [
      [-0.32, 0],
      [0, 0.058],
      [0.465, 0],
      [0, -0.058],
    ],
    gilt,
    'METAL',
    0.026,
    0.005,
  );
  plate(
    pointer,
    0,
    0,
    0.03,
    [
      [0, 0.047],
      [0.435, 0],
      [0, -0.047],
    ],
    '#f3371a',
    'MATTE',
    0.01,
    0.003,
  );
  ball(pointer, 0, 0, 0.048, 0.072, 0.072, 0.042, '#b92721');
  pointer.children.forEach((m) => (m.userData.mobile = true));
  return pointer;
}

// The stack lives on the desk. Its paper edges step away from the
// upper-left light and the top card carries a gilt sun like the binder.
export function draftBack() {
  return canvas(304, 376, (p, w, h) => {
    p.fillStyle = '#382459';
    p.fillRect(0, 0, w, h);
    p.strokeStyle = p.fillStyle = '#f5c26c';
    p.lineWidth = 7;
    p.strokeRect(6, 6, w - 12, h - 12);
    p.lineWidth = 2;
    p.strokeRect(18, 18, w - 36, h - 36);
    p.translate(w / 2, h / 2);
    for (let x = -112; x <= 112; x += 28)
      for (let y = -140; y <= 140; y += 28) {
        if (x * x + y * y < 112 * 112) continue;
        p.fillRect(x - 4, y - 4, 8, 8);
      }
    for (let i = 0; i < 16; i++) {
      p.beginPath();
      p.moveTo(-8, -54);
      p.lineTo(0, i % 2 ? -78 : -105);
      p.lineTo(8, -54);
      p.fill();
      p.rotate(tau / 16);
    }
    p.beginPath();
    p.arc(0, 0, 45, 0, tau);
    p.lineWidth = 9;
    p.stroke();
    p.beginPath();
    p.arc(0, 0, 26, 0, tau);
    p.fill();
  });
}

export function draftPile(g, map, x, y, w, h) {
  const deck = anchor(g, x, y, 0.12);
  deck.rotation.z = 0.062;
  box(deck, 0.095, -0.078, -0.09, w, h, 0.03, '#190f25', 0.013, 'FLAT');
  glow(deck, 0.072, -0.082, -0.13, w * 2.36, h * 2.23, '#0d051d', 0.91, false);
  for (let i = 0; i < 5; i++) {
    const leaf = anchor(deck, (2 - i) * 0.009, (i - 2) * 0.024, i * 0.03);
    leaf.rotation.z = ((i % 3) - 1) * 0.045;
    box(leaf, 0, 0, 0, w, h, 0.028, '#f9cf89', 0.01, 'MATTE');
    box(leaf, 0, 0, 0.014, w - 0.018, h - 0.02, 0.008, '#371d4d', 0, 'MATTE');
    if (i === 4) opaque(leaf, 0, 0, 0.02, w, h, map).userData.ground = 'CARDSTOCK';
  }
}

export function councilTable(root, draw, getState) {
  const scene = new T.Scene(),
    camera = new T.OrthographicCamera();
  camera.position.z = 16;
  const desk = anchor(scene);
  const book = folio(root, scene, draw);
  const showcase = cabinetShowcase(root, draw);
  const studies = archiveStudies(root, scene, draw, getState);
  const oak = pattern(1280, 720, ['#402127', '#7a4630', '#5b3128', '#41202a'], true);
  const rail = pattern(960, 180, ['#3a2123', '#573028', '#442528', '#321d27'], true);
  const cloth = pattern(1536, 896, ['#211752', '#1c3392', '#283d9a', '#27327c']);
  const p = cloth.image.getContext('2d');
  // Loose, uneven flecks of leaf in the weave, between the compass lines.
  for (let i = 0; i < 1080; i++) {
    const x = (Math.sin(i * 23) + 1) * 768,
      y = (Math.sin(i * 29 + 0.41) + 1) * 448;
    p.fillStyle = i % 12 ? '#ffdfa343' : '#ffd084aa';
    p.fillRect(x, y, i % 12 ? 1.3 : 2.2, i % 12 ? 1.3 : 2.2);
    if (i % 31 === 0) {
      p.fillRect(x - 3, y, 7, 1.4);
      p.fillRect(x, y - 4, 1.4, 9);
    }
  }
  // Press a dark crease under the raised wood. The unlit centre stays
  // open so the shadows from each print read against the cloth.
  const seam = p.createLinearGradient(0, 0, 0, 896);
  seam.addColorStop(0, '#11154b70');
  seam.addColorStop(0.11, '#0b021500');
  seam.addColorStop(0.87, '#0b021500');
  seam.addColorStop(1, '#0d154783');
  p.fillStyle = seam;
  p.fillRect(0, 0, 1536, 896);
  const dial = heavens();
  const back = draftBack();
  // Lay the shadow over the desk, below the compass, seal and candlelight.
  const vignette = canvas(256, 256, (p) => {
    const shade = p.createRadialGradient(128, 110, 0, 128, 110, 184);
    shade.addColorStop(0, '#090b1900');
    shade.addColorStop(1, '#0a071b41');
    p.fillStyle = shade;
    p.fillRect(0, 0, 256, 256);
  });
  const still = matchMedia('(prefers-reduced-motion:reduce)');
  let layout, needle;
  function arrange(w, h, head, foot, gov, end, left, right, pile) {
    const key = [w, h, head, foot, gov, end, left, right, ...pile].join('/');
    if (key === layout) return;
    layout = key;
    desk.traverse((o) => {
      if (!o.isMesh) return;
      o.geometry.dispose();
      o.material.dispose();
    });
    desk.clear();
    needle = null;
    Object.assign(camera, { left: 0, right: w, top: h, bottom: 0 });
    camera.updateProjectionMatrix();
    opaque(desk, w / 2, h / 2, -1, w, h, oak);
    const top = h - head;
    const bottom = foot ? h - foot : -0.14;
    const mid = (top + bottom) / 2;
    // In Council the cloth continues behind the floating title. Keep the
    // compass, candle and dial centred on the chairs below the header.
    const floating = root.hasAttribute('data-live') && !!foot;
    // Keep the gilt stitch above the title and its focus rings.
    const clothTop = floating ? h + 0.02 : top;
    const clothMid = (clothTop + bottom) / 2;
    const mat = anchor(desk, w / 2, clothMid, -0.77);
    const width = w - 0.21,
      height = clothTop - bottom + 0.28;
    box(mat, 0, 0, -0.08, width + 0.08, height + 0.1, 0.1, '#2c1420', 0.04, 'WOOD');
    opaque(mat, 0, 0, 0, width, height, cloth).userData.ground = 'LINEN';
    const span = w - gov;
    const wheel = Math.min(span * 1.14, (top - bottom) * 2.3);
    picture(mat, gov / 2, mid - clothMid, 0.02, wheel, wheel, dial, gov ? 0.085 : 0.05);
    if (!floating) {
      opaque(desk, w / 2, (h + top) / 2, -0.56, w, h - top, oak);
      const titleH = head - root.offsetTop * u;
      tray(anchor(desk, w / 2, top + titleH / 2, -0.28), w - 0.16, titleH, rail);
    }
    for (const side of [-1, 1]) {
      box(mat, 0, side * (height / 2 - 0.265), 0.01, width - 0.45, 0.023, 0.008, gilt, 0, 'METAL');
      box(mat, side * (width / 2 - 0.225), 0, 0.01, 0.023, height - 0.53, 0.008, gilt, 0, 'METAL');
      for (const d of [0.044, 0.086]) {
        box(mat, side * (width / 2 - d), 0, 0.01, 0.01, height, 0.008, brass, 0, 'FLAT');
      }
      for (const dy of [-0.23, 0, 0.23])
        star(mat, side * (width / 2 - 0.065), dy, 0.025, dy ? 0.033 : 0.07, gilt, 4, 0.36);
    }
    if (gov) {
      picture(desk, w / 2, h / 2, -0.08, w, h, vignette);
      const lecternTop = top - 0.13,
        lecternBottom = Math.max(bottom + 0.06, h - end - 0.15);
      tray(
        anchor(desk, gov / 2 + 0.04, (lecternTop + lecternBottom) / 2, -0.42),
        gov + 0.033,
        lecternTop - lecternBottom,
        oak,
      );
      if (lecternBottom - bottom > 0.93) {
        const seal = anchor(desk, gov * 0.72, lecternBottom - 0.03, 0.12);
        seal.rotation.z = -0.18;
        wax(seal, 0.86);
      }
      const space = Math.min(w - right, left - gov);
      if (space > 0.76) {
        const scale = Math.min(1.26, space * 0.63, (top - bottom) * 0.21);
        const x = w - space * 0.6;
        glow(desk, x, top - scale, -0.06, 7.6 * scale, 6.2 * scale, '#ffa945', 0.34);
        votive(desk, x, top - 1.35 * scale, scale);
        if (space > 2.22) votive(desk, w - space * 0.79, top - 2.18 * scale, scale * 0.59);
        const gems = anchor(desk, x, mid - 0.23 * scale, -0.61);
        gems.scale.setScalar(scale);
        for (const [dx, dy, r, col] of [
          [-0.26, 0.21, 0.206, '#d92f19'],
          [0.17, 0.04, 0.182, '#f69712'],
          [-0.151, -0.25, 0.19, '#153ec1'],
        ]) {
          ball(
            gems,
            dx + r * 0.77,
            dy - r * 0.43,
            0,
            r * 1.63,
            r * 0.86,
            0.012,
            '#111848',
            'FLAT',
          ).rotation.z = -0.5;
          ball(gems, dx, dy, r, r, r, r, col);
        }
        // A turned-back corner of the lining, clear of the last card.
        const fold = anchor(desk, w - 0.11, bottom + 0.022, -0.58);
        fold.scale.setScalar(Math.min(scale, space * 0.54));
        plate(
          fold,
          0,
          0,
          0,
          [
            [0, 0],
            [-2.2, 0],
            [-1.45, 0.29],
            [-0.98, 0.35],
            [-0.42, 0.73],
            [0, 1.18],
          ],
          '#cb361a',
          'MATTE',
          0.012,
          0,
        );
        plate(
          fold,
          0,
          0,
          0.018,
          [
            [0, 0.14],
            [-1.56, 0],
            [-0.91, 0.31],
            [-0.47, 0.44],
          ],
          '#fe5c25',
          'MATTE',
          0.01,
          0,
        );
        plate(
          fold,
          0,
          0,
          0.018,
          [
            [0, 1.18],
            [0, 0.42],
            [-0.8, 0.38],
          ],
          '#8f1612',
          'MATTE',
          0.01,
          0,
        );
        needle = compass(desk, (left + gov) / 2, mid - 0.06, scale);
        needle.rotation.z = 1.04;
      }
    }
    if (foot) {
      opaque(desk, w / 2, bottom / 2, -0.58, w, bottom, oak);
      if (floating) {
        // A recessed strip in the desk. The upper edge catches shade and
        // the lower lip catches the light. The pile sits above both.
        const width = w - 0.32;
        const height = 0.47;
        opaque(desk, w / 2, bottom - 0.31, -0.55, width, height, rail);
        box(desk, w / 2, bottom - 0.31 + height / 2, -0.53, width, 0.025, 0.01, '#281420', 0, 'WOOD');
        box(desk, w / 2, bottom - 0.31 - height / 2, -0.53, width, 0.014, 0.01, brass, 0, 'METAL');
      } else {
        tray(anchor(desk, w / 2, bottom - 0.31, -0.25), w - 0.16, 0.535, rail);
      }
    }
    if (pile.length) draftPile(desk, back, ...pile);
    bake(desk);
    interior(desk, [0.55, 1, 0.32, -mid - 0.55 * w * 0.5], height * 0.47);
  }
  return (renderer) => {
    const boxOf = (selector) =>
      root.querySelector('.statecraft-overlay:not([hidden]) ' + selector)?.getBoundingClientRect();
    const header = boxOf('.statecraft-head');
    if (!header) {
      renderer.setClearColor('#271b25');
      renderer.clear();
      return;
    }
    const inPlay = !!root.querySelector('#inplay-overlay:not([hidden])');
    const column = root.querySelector('#statecraft-overlay:not([hidden]) .council-gov');
    const gov = column?.getBoundingClientRect();
    const band = boxOf('.council-band');
    const w = Math.max(innerWidth, root.scrollWidth) * u;
    const h = Math.max(innerHeight, root.scrollHeight + root.offsetTop) * u;
    const x = (px) => (px + root.scrollLeft) * u,
      y = (px) => (px + root.scrollTop) * u;
    const last =
      boxOf('.council-tuck:last-child') || boxOf('.orders-nodoctrine') || boxOf('.council-gov-card');
    let left = w,
      right = 0;
    if (gov)
      for (const chair of root.querySelectorAll('.orders-chair')) {
        const rect = chair.getBoundingClientRect();
        left = Math.min(left, x(rect.left));
        right = Math.max(right, x(rect.right));
      }
    const end = gov && last ? y(Math.min(last.bottom + column.scrollTop, gov.bottom)) : 0;
    const card = root.hasAttribute('data-tarot') && boxOf('.council-pile .order-back');
    const pile = card?.width
      ? [x(card.left + card.width / 2), h - y(card.top + card.height / 2), card.width * u, card.height * u]
      : [];
    arrange(w, h, y(header.bottom), band ? y(band.top) : 0, gov ? x(gov.right) : 0, end, left, right, pile);
    const study = studies(inPlay, w, h - y(header.bottom));
    book(inPlay && !study, w, h - y(header.bottom), u);
    if (needle) {
      // Read the same target the Council validates. Never price a move here.
      const target = boxOf('.orders-chair.is-over');
      const angle = target
        ? Math.atan2(
            h - y(target.top + target.height / 2) - needle.position.y,
            x(target.left + target.width / 2) - needle.position.x,
          )
        : 1.04;
      const travel = angle - needle.rotation.z;
      if (still.matches || Math.abs(travel) < 0.005) needle.rotation.z = angle;
      else {
        needle.rotation.z += travel * 0.22;
        draw();
      }
    }
    camera.setViewOffset(w / u, h / u, root.scrollLeft, root.scrollTop, innerWidth, innerHeight);
    renderer.render(scene, camera);
    showcase(renderer, study);
  };
}
