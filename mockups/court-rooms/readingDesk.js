import { anchor, bake, box, canvas, glow, picture, rand, tau } from '../court-of-seven/studio';
import { brush, opaque } from '../hermes-table/paint';
import { folio, quill } from '../hermes-table/loggia';
import { shelf } from './study';
import { candle } from './cabinet';
import { flame } from './sanctuary';
import { compass, heavens } from './councilTable';
import { interior } from './interior';
import { pattern } from './desk';
import { writingDesk } from './scholarship';
import { lectern } from './lectern';

// A view of the town from the window seat. Paint the distant lights and
// moon together, behind the shelves and the objects on the desk.
function windowSeat() {
  return canvas(640, 820, (p, w, h) => {
    function arch(x, y, color) {
      p.fillStyle = color;
      p.beginPath();
      p.moveTo(x, h);
      p.arc(320, y + 320 - x, 320 - x, Math.PI, tau);
      p.lineTo(w - x, h);
      p.fill();
    }
    function circle(x, y, r, color) {
      p.fillStyle = color;
      p.beginPath();
      p.arc(x, y, r, 0, tau);
      p.fill();
    }
    function shape(color, ...points) {
      p.beginPath();
      for (const [x, y] of points) p.lineTo(x, y);
      p.fillStyle = color;
      p.fill();
    }
    const sky = p.createLinearGradient(0, 0, 0, 680);
    sky.addColorStop(0, '#101037');
    sky.addColorStop(0.42, '#203e89');
    sky.addColorStop(0.82, '#4668b5');
    sky.addColorStop(1, '#df877f');
    arch(0, 0, '#1a1024');
    arch(22, 22, '#744333');
    arch(28, 28, '#3b2332');
    arch(47, 47, '#130e20');
    arch(77, 77, sky);
    p.save();
    p.clip();
    for (let i = 0; i < 96; i++) {
      const x = rand() * w,
        y = rand() * 500;
      circle(x, y, rand() * 2.6, '#fef0bcbb');
      if (i % 9 === 0) {
        shape(
          '#fff6c8',
          [x - 7, y],
          [x - 1, y - 2],
          [x, y - 10],
          [x + 2, y - 2],
          [x + 7, y],
          [x + 2, y + 2],
          [x, y + 10],
          [x - 2, y + 2],
        );
      }
    }
    const halo = p.createRadialGradient(353, 231, 46, 353, 231, 189);
    halo.addColorStop(0, '#ffe8bd57');
    halo.addColorStop(1, '#637bc500');
    circle(353, 231, 189, halo);
    circle(353, 231, 52, '#fff2b9');
    circle(369, 213, 46, '#3a518d');
    shape(
      '#7186c366',
      [60, 320],
      [146, 314],
      [169, 294],
      [204, 298],
      [233, 313],
      [285, 318],
      [286, 324],
      [67, 337],
    );
    shape('#7489c980', [302, 396], [413, 376], [441, 359], [507, 364], [558, 343], [581, 390]);
    shape(
      '#334b88',
      [0, 475],
      [104, 427],
      [198, 482],
      [270, 512],
      [393, 456],
      [464, 489],
      [578, 419],
      [640, 480],
      [640, 820],
      [0, 820],
    );
    function tower(x, y, width, peak, wall, roof) {
      p.fillStyle = wall;
      p.fillRect(x, y, width, h - y);
      p.fillStyle = '#1214378c';
      p.fillRect(x + width * 0.62, y, width * 0.38, h - y);
      shape(roof, [x - 6, y], [x + width * 0.45, y - peak], [x + width + 6, y]);
      shape('#14153588', [x + width * 0.45, y - peak], [x + width * 0.62, y], [x + width + 6, y]);
      for (let i = x + 10; i < x + width - 8; i += 19)
        for (let j = y + 16; j < y + 78; j += 34) {
          p.fillStyle = rand() < 0.25 ? '#ffbe6c' : '#11143196';
          p.fillRect(i, j, 7, 14);
        }
    }
    for (let x = 0; x < w; x += 46) tower(x, 530 + rand() * 68, 56, 33, '#434578', '#34386b');
    tower(171, 432, 78, 113, '#3c3964', '#242554');
    tower(248, 530, 112, 64, '#303362', '#282450');
    tower(415, 500, 59, 58, '#272957', '#1c1d48');
    for (let x = 0; x < w; x += 75) tower(x, 622 + rand() * 55, 86, 51, '#1b1f43', '#151738');
    for (const [x, y, r] of [
      [89, 386, 40],
      [128, 507, 30],
      [490, 570, 30],
      [528, 420, 36],
      [565, 352, 32],
    ]) {
      p.fillStyle = '#101736';
      p.beginPath();
      p.moveTo(x, y);
      p.bezierCurveTo(x - r, y + 90, x - r * 2, h, x, h);
      p.bezierCurveTo(x + r * 2, h, x + r, y + 70, x, y);
      p.fill();
    }
    p.restore();
    for (const [y, color] of [
      [727, '#8a6a77'],
      [737, '#342032'],
      [761, '#62302b'],
      [783, '#281428'],
    ]) {
      p.fillStyle = color;
      p.fillRect(0, y, w, h - y);
    }
    brush(p, 0.85);
  });
}

function shelves(scene) {
  const wall = anchor(scene);
  box(wall, 0, 2, -0.24, 17, 6, 0.4, '#241528', 0, 'WOOD');
  for (let i = 0; i < 4; i++) {
    const bay = anchor(wall, -6 + i * 4);
    for (let j = 0; j < 3; j++) shelf(bay, j * 1.42, (i + j) % 3 === 0);
    for (const side of [-1, 1]) {
      box(bay, side * 1.9, 2, 0.4, 0.2, 5, 0.92, '#5e3025', 0.03, 'WOOD');
      box(bay, side * 1.9, 2, 0.87, 0.021, 5, 0.02, '#bc7540');
    }
  }
  interior(bake(wall), [0, 0, 0, 2], 1, 0.14);
  return wall;
}

export function readingDesk(book) {
  const desk = writingDesk();
  const placeBook = lectern(desk.scene);
  const wall = shelves(desk.scene);
  const casement = picture(desk.scene, 0, 0, -420, 1, 1, windowSeat());
  const chart = anchor(desk.scene);
  const blue = pattern(768, 768, ['#19265e', '#284796', '#20264f'], false);
  opaque(chart, 0, 0, 0, 1, 1, blue);
  picture(chart, 0, 0, 1, 1, 1, heavens(), 0.72);
  chart.rotation.z = 0.28;
  const dial = desk.prop((g) => {
    compass(g, 0, 0, 1).rotation.z = 1.02;
  }, -0.38);
  const ink = desk.prop((g) => quill(g, 0, 0, -0.33), 0.53);
  const books = desk.prop((g) => folio(g, 0, 0), 0.48);
  const lights = desk.prop((g) => {
    for (const [x, z, h] of [
      [0, 0, 1.35],
      [-0.54, 0.56, 0.56],
    ]) {
      candle(g, x, z, h);
      const fire = anchor(g, x, h + 0.67, z);
      flame(fire);
      fire.scale.setScalar(0.76);
      glow(fire, 0, 0.21, 0.19, 0.76, 0.85, '#ffec77', 0.82);
      glow(fire, 0, 0.21, 0.16, 3.3, 3.5, '#ff873c', 0.64);
    }
    glow(g, -0.2, 0, -0.1, 5, 2.2, '#ff8d38', 0.61);
  }, 0.36);

  return (renderer) => {
    const w = innerWidth,
      h = innerHeight,
      edge = h * 0.578;
    const bounds = book.getBoundingClientRect();
    const { left: margin, top } = bounds;
    const narrow = w <= 760;
    placeBook(bounds, narrow);
    const side = (margin - bounds.width * 0.036) / 2;
    const k = narrow ? 0 : Math.min(side * 1.22, h * 0.116);
    const scale = Math.max(w / 16, edge / 4);
    wall.position.set(0.5 * w, -edge, -760);
    wall.scale.set(scale, scale, 64);
    // Keep the moon circular. On a phone, frame the sky above the tome.
    const height = narrow ? top * 2.2 : edge * 1.08;
    casement.position.set(narrow ? w * 0.65 : w - side, narrow ? -top * 0.89 : -edge * 0.46, -420);
    casement.scale.set(height * (640 / 820), height, 1);
    chart.visible = !narrow;
    const compassY = h * 0.905;
    chart.position.set(margin * 0.78, -compassY - 1.3 * k, -325);
    chart.scale.set(6 * k, 6 * k, 1);
    dial(side * 0.88, compassY, 1.18 * k);
    lights(side * 1.24, h * 0.665, k);
    books(w - side * 0.72, h * 0.657, 0.91 * k, 0.1);
    ink(w - side * 1.25, h * 0.936, 1.08 * k, 0.08);
    desk.render(renderer, edge);
  };
}
