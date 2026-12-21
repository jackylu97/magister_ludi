// The same cloth and instruments stay put between hands. The cards are live
// offer buttons above this surface so every rule remains selectable by key.
import { anchor, ball, canvas, glow, picture } from '../court-of-seven/studio';
import { brush, opaque } from '../hermes-table/paint';
import { writingDesk } from './scholarship';
import { compass, draftBack, draftPile, heavens, votive } from './councilTable';

function cloth() {
  return canvas(1800, 1100, (p, w, h) => {
    const dye = p.createLinearGradient(0, 0, w, h);
    dye.addColorStop(0, '#313164');
    dye.addColorStop(0.22, '#26367b');
    dye.addColorStop(0.5, '#243586');
    dye.addColorStop(0.8, '#181952');
    dye.addColorStop(1, '#111331');
    p.fillStyle = dye;
    p.fillRect(0, 0, w, h);
    // Light falls through the high casement on the left.
    for (const [a, b] of [
      [-170, 75],
      [104, 540],
      [578, 820],
    ]) {
      p.beginPath();
      p.moveTo(a, 0);
      p.lineTo(b, 0);
      p.lineTo(b + 1300, h);
      p.lineTo(a + 1300, h);
      p.fillStyle = '#7883ff25';
      p.fill();
    }
    p.fillStyle = '#08082755';
    p.fillRect(0, 0, w, 21);
    p.fillRect(0, h - 20, w, 20);
    for (const r of [5, 11, 30, 36]) {
      p.strokeStyle = r === 11 || r === 30 ? '#e9ab5e' : '#de864a';
      p.lineWidth = r === 11 ? 6 : 2;
      p.strokeRect(r, r, w - 2 * r, h - 2 * r);
    }
    for (let i = 0; i < 4; i++) {
      p.save();
      p.translate(i % 2 ? w : 0, i > 1 ? h : 0);
      p.scale(i % 2 ? -1 : 1, i > 1 ? -1 : 1);
      p.strokeStyle = '#cd8342';
      p.lineWidth = 2;
      p.beginPath();
      p.arc(36, 36, 65, 0, Math.PI / 2);
      p.stroke();
      p.translate(36, 36);
      p.fillStyle = '#efae51';
      for (let j = 0; j < 4; j++) {
        p.beginPath();
        p.moveTo(-9, 0);
        p.lineTo(0, 24);
        p.lineTo(9, 0);
        p.fill();
        p.rotate(Math.PI / 2);
      }
      p.restore();
    }
    brush(p, 0.76);
  });
}

export function draftTable() {
  const desk = writingDesk();
  const felt = opaque(desk.scene, 0, 0, -300, 1, 1, cloth());
  const sky = picture(desk.scene, 0, 0, -291, 1, 1, heavens(), 0.42);
  const lights = desk.prop((g) => {
    votive(g, 0, 0, 1.02);
    votive(g, 0.39, -0.92, 0.61);
    for (const [x, y, c] of [
      [-0.26, -1.26, '#be2b19'],
      [0.12, -1.56, '#d7881b'],
      [-0.27, -1.66, '#15829a'],
    ]) {
      glow(g, x + 0.075, y - 0.08, 0, 0.58, 0.38, '#050523', 1, false);
      ball(g, x, y, 0.16, 0.147, 0.147, 0.15, c);
      ball(g, x - 0.04, y + 0.055, 0.29, 0.033, 0.033, 0.02, '#fffbc1', 'FLAT');
    }
  }, 0);
  const pile = desk.prop((g) => {
    const cards = anchor(g);
    cards.rotation.z = -0.19;
    draftPile(cards, draftBack(), 0, 0, 1.1, 1.49);
  }, 0.16);
  const dial = desk.prop((g) => compass(g, 0, 0, 1), 0.12);
  return (renderer) => {
    const w = innerWidth,
      h = innerHeight;
    const size = Math.min(w * 0.069, h * 0.108);
    felt.position.set(w / 2, -h * 0.448, -300);
    felt.scale.set(w * 0.968, h * 0.853, 1);
    const diameter = Math.min(w * 0.87, h * 0.84);
    sky.position.set(w / 2, -h * 0.498, -291);
    sky.scale.set(diameter, diameter * 0.88, 1);
    const k = w > 760 ? size : 0;
    lights(w * 0.057, h * 0.269, k);
    pile(w * 0.94, h * 0.683, k);
    dial(w * 0.05, h * 0.875, k * 0.96);
    desk.render(renderer);
  };
}
