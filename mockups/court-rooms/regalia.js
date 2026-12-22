import {
  anchor,
  ball,
  box,
  canvas,
  curve,
  glow,
  picture,
  pin,
  plate,
  ring,
  star,
  tau,
} from '../court-of-seven/studio';
import { brush } from '../hermes-table/paint';
import { faces } from '../court-of-seven/lettering';
import { eraNumeralWord } from '../../src/ui/figures';

export const honey = '#f8c972',
  copper = '#ac5f2d',
  ebony = '#321728',
  gold = '#de943e',
  ivory = '#ffe7a2';
export const flat = Math.PI / 2;

// Match the ivory controls on both suspended labels. Only the leader's
// medal is struck in gold.
const enamel = '#fffaf0', ink = '#231f26', lapis = '#244990', brass = '#aa7236';

function roundel(parent, r, y, z, map) {
  const m = picture(parent, 0, y, z, 2 * r, 2 * r, map);
  m.material.alphaTest = 0.01;
  return m;
}
function wreath(g, r) {
  for (const sign of [-1, 1]) {
    const b = anchor(g);
    b.scale.x = sign;
    const points = [];
    for (let i = 0; i <= 11; i++) {
      const a = 0.11 + i * 0.172;
      const x = r * Math.sin(a),
        y = -r * Math.cos(a);
      points.push([x, y, 0]);
      for (const flank of [-1, 1]) {
        const leaf = anchor(b, x, y, 0);
        leaf.rotation.z = a - Math.PI / 2 + flank * 0.58;
        const l = ball(
          leaf,
          0,
          r * 0.126,
          0,
          r * 0.053,
          r * 0.152,
          0.027,
          i % 2 === 0 ? honey : gold,
          'METAL',
          8,
        );
        l.rotation.y = flank * 0.46;
      }
    }
    curve(b, points, 0.018, honey);
  }
}
export function rankSeal(parent, y, z, r, rank) {
  const g = anchor(parent, 0, y, z);
  g.scale.setScalar(r);
  if (!rank) wreath(g, 1.31);
  pin(g, 0, 0, 0, 1.06, 0.22, gold, 'METAL', 48).rotation.x = flat;
  ring(g, 0, 0, 0.117, 1, 0.054, honey);
  ring(g, 0, 0, 0.144, 0.89, 0.015, copper);
  const medallion = canvas(256, 256, (p) => {
    p.fillStyle = enamel;
    if (!rank) {
      const fill = p.createLinearGradient(0, 0, 0, 256);
      fill.addColorStop(0, '#fff0a7');
      fill.addColorStop(1, '#d77a2b');
      p.fillStyle = fill;
    }
    p.beginPath();
    p.arc(128, 128, 126, 0, tau);
    p.fill();
    p.fillStyle = rank ? ink : '#472338';
    p.font = 'bold 117px ' + faces.name;
    p.textAlign = 'center';
    p.fillText(eraNumeralWord(rank + 1), 128, 168);
  });
  roundel(g, 0.94, 0, 0.132, medallion);
  return g;
}

export function scorePlate(g, seat, y, z, width, h) {
  const plaque = anchor(g, 0, y, z);
  box(plaque, 0, 0, 0, width, h, 0.129, ebony, 0.036, 'WOOD');
  box(plaque, 0, 0, 0.059, width - 0.042, h - 0.048, 0.06, seat.rank ? gold : honey, 0.024, 'METAL');
  function paint(p, w, height, total) {
    p.fillStyle = enamel;
    p.fillRect(0, 0, w, height);
    brush(p, 0.15);
    p.strokeStyle = '#c4ae8c';
    p.lineWidth = 3;
    p.strokeRect(11, 11, w - 22, height - 22);
    p.textAlign = 'center';
    p.fillStyle = ink;
    p.font = '600 ' + height * 0.225 + 'px ' + faces.name;
    p.fillText(seat.name, w / 2, height * 0.36, w * 0.885);
    p.fillStyle = lapis;
    p.font = '600 ' + height * 0.409 + 'px ' + faces.num;
    p.fillText(String(total), w / 2, height * 0.846, w * 0.626);
    for (const sign of [-1, 1]) {
      p.save();
      p.translate(w / 2 + sign * w * 0.354, height * 0.699);
      p.fillStyle = brass;
      p.fillRect(0, -1.5, sign * w * 0.068, 3);
      p.rotate(Math.PI / 4);
      p.fillRect(-7, -7, 14, 14);
      p.restore();
    }
  }
  const label = canvas(768, Math.round((768 * (h - 0.096)) / (width - 0.108)), (p, w, h) =>
    paint(p, w, h, seat.score),
  );
  picture(plaque, 0, 0, 0.094, width - 0.108, h - 0.096, label);
  for (const s of [-1, 1])
    for (const t of [-1, 1])
      ball(
        plaque,
        s * (width * 0.5 - 0.086),
        t * (h * 0.5 - 0.091),
        0.103,
        0.022,
        0.022,
        0.014,
        honey,
        'METAL',
        8,
      );
  return (score) => {
    const c = label.image;
    paint(c.getContext('2d'), c.width, c.height, score);
    label.needsUpdate = true;
  };
}
export function waxSeal(parent, x, y, z) {
  const g = anchor(parent, x, y, z);
  for (const sign of [-1, 1]) {
    const end = anchor(g, 0, 0, -0.073);
    end.rotation.z = sign * 0.35;
    plate(
      end,
      0,
      0,
      0,
      [
        [-0.107, 0],
        [0.107, 0],
        [0.11, -0.544],
        [0, -0.444],
        [-0.11, -0.544],
      ],
      '#aa2026',
      'CLOTH',
      0.042,
    );
  }
  pin(g, 0, 0, 0, 0.3, 0.098, '#941f26', 'MATTE', 14).rotation.x = flat;
  ring(g, 0, 0, 0.052, 0.251, 0.034, '#ed4027', 'MATTE');
  const wax = canvas(170, 170, (p) => {
    p.fillStyle = '#b32922';
    p.beginPath();
    p.arc(85, 85, 84, 0, tau);
    p.fill();
    p.font = 'bold 57px ' + faces.name;
    p.textAlign = 'center';
    p.fillStyle = '#ffe69e';
    p.fillText('You', 85, 104, 155);
  });
  roundel(g, 0.226, 0, 0.074, wax);
}
export function lamp(g, x, y, z, s = 1) {
  const h = anchor(g, x, y, z);
  h.scale.setScalar(s);
  pin(h, 0, 0, 0, 0.168, 0.57, '#ffb34d', 'FLAT', 8, 0.21);
  for (const d of [-1, 1]) {
    pin(h, 0, d * 0.294, 0, 0.267, 0.07, gold, 'METAL', 8);
    pin(h, 0, d * 0.399, 0, d > 0 ? 0.26 : 0.075, 0.179, copper, 'METAL', 8, d > 0 ? 0.075 : 0.26);
    ball(h, 0, d * 0.513, 0, 0.055, 0.08, 0.055, honey);
  }
  for (const u of [-1, 1]) pin(h, 0.143 * u, 0, 0.114, 0.016, 0.55, copper);
  star(h, 0, 0, 0.218, 0.14, ivory, 4, 0.42, 'FLAT');
  glow(h, 0, 0, 0.245, 1.65, 1.77, '#ff8d25', 0.85);
  glow(h, 0, 0, 0.21, 3.94, 3.95, '#ff6b26', 0.29);
}
