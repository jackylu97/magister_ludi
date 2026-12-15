import { anchor, box, gilt, night } from '../court-of-seven/studio';
import { panel, text, rhombus, brass, paper, ink, serif, mono } from './print';
import { greatPersonPaintingUrl } from '../../src/ui/greatPersonPaintings';

const suits = {
  scholar: '#173565',
  artist: '#772640',
  engineer: '#784220',
  merchant: '#165448',
  general: '#712319',
};
const tau = Math.PI * 2;
function seal(p, x, y, r, ink) {
  p.save();
  p.translate(x, y);
  p.fillStyle = ink;
  p.beginPath();
  for (let i = 0; i < 16; i++) {
    const length = i % 2 ? r * 0.28 : i % 4 ? r * 0.67 : r;
    p.lineTo(length * Math.cos((tau * i) / 16), length * Math.sin((tau * i) / 16));
  }
  p.fill();
  p.restore();
}
function initials(p, card, x, y, size) {
  const name =
    card.name
      .split(' ')
      .filter((s) => s.length > 2)
      .map((s) => s[0])
      .slice(0, 2)
      .join('') || card.name[0];
  p.save();
  p.translate(x, y);
  p.strokeStyle = brass;
  p.lineWidth = 2;
  for (let i = 0; i < 12; i++) {
    p.rotate(Math.PI / 12);
    p.beginPath();
    p.ellipse(0, 0, size * 1.32, size * 0.92, 0, 0, tau);
    p.stroke();
    rhombus(p, 0, 1.43 * size, size * 0.04, brass);
  }
  text(p, name, 0, 0, size, paper);
  p.restore();
}
function face(p, w, h, card, image) {
  const hue = suits[card.family];
  p.scale(w / 600, h / 900);
  p.fillStyle = hue;
  p.fillRect(0, 0, 600, 900);
  p.strokeStyle = brass;
  p.lineWidth = 5;
  p.strokeRect(10, 10, 580, 880);
  p.lineWidth = 2;
  p.strokeRect(20, 20, 560, 860);
  // A gilded arch leaves the lower part of the painting free of lettering.
  const arch = new Path2D('M35 692V229C35 63 209 91 300 38C391 91 565 63 565 229V692Z');
  p.save();
  p.clip(arch);
  if (image) p.drawImage(image, 26, 34, 548, 658);
  else initials(p, card, 300, 368, 155);
  p.restore();
  p.strokeStyle = brass;
  p.lineWidth = 6;
  p.stroke(arch);
  for (const s of [-1, 1]) {
    seal(p, 300 + s * 225, 78, 38, brass);
    seal(p, 300 + s * 157, 59, 12, paper);
    rhombus(p, 300 + s * 261, 38, 7, brass);
    rhombus(p, 300 + s * 261, 861, 7, brass);
  }
  p.fillStyle = paper;
  p.fillRect(35, 698, 530, 97);
  text(p, card.name, 300, 750, 59, ink, serif, 'center', 503);
  text(p, card.eyebrow.toUpperCase(), 300, 835, 31, paper, mono, 'center', 402);
  for (const x of [62, 538]) seal(p, x, 832, 21, brass);
}
function thumbnail(p, w, h, card, image) {
  p.scale(w / 560, h / 190);
  const hue = suits[card.family];
  p.fillStyle = hue;
  p.fillRect(0, 0, 560, 190);
  if (image) {
    p.drawImage(image, -12, -6, 232, 278);
    const wash = p.createLinearGradient(132, 0, 220, 0);
    wash.addColorStop(0, hue + '00');
    wash.addColorStop(1, hue);
    p.fillStyle = wash;
    p.fillRect(132, 0, 89, 190);
  } else initials(p, card, 95, 95, 56);
  text(p, card.name, 365, 83, 46, paper, serif, 'center', 330);
  text(
    p,
    card.tierMark + '  ' + card.eyebrow.split('·').pop().trim().toUpperCase(),
    365,
    137,
    30,
    brass,
    mono,
    'center',
    314,
  );
  p.lineWidth = 4;
  p.strokeStyle = brass;
  p.strokeRect(4, 4, 552, 182);
  for (const y of [13, 177]) rhombus(p, 546, y, 7, brass);
}

function surface(print, paint, draw) {
  let current;
  // Only the visible card and the three adjacent small portraits need loading.
  return (card) => {
    current = card;
    const url = greatPersonPaintingUrl(card.id);
    print((...args) => paint(...args, card));
    if (!url) return;
    const image = new Image();
    image.onload = () => {
      if (current !== card) return;
      print((...args) => paint(...args, card, image));
      draw();
    };
    image.src = url;
  };
}

export function tarot(root, book, button, draw, step) {
  const deck = anchor(root, 0, 3.07, 0.85);
  deck.rotation.x = -0.21;
  const width = 2.59,
    height = 3.89;
  function leaf(x, y, z, tilt) {
    const obj = anchor(deck, x, y, z);
    obj.rotation.z = tilt;
    box(obj, 0, 0, 0, width, height, 0.054, gilt, 0.025, 'METAL');
    box(obj, 0, 0, 0.027, width - 0.052, height - 0.052, 0.021, night, 0.01);
    return obj;
  }
  // The stack stays put as the next portrait slips over the top of it.
  for (const i of [-2, 2, -1, 1]) {
    const back = leaf(i * 0.098, -0.08 * Math.abs(i), -0.17 * Math.abs(i) - (i > 0 ? 0.07 : 0), -0.091 * i);
    panel(
      back,
      0,
      0,
      0.042,
      width - 0.07,
      height - 0.07,
      79,
    )((p, w, h) => {
      p.fillStyle = '#18244d';
      p.fillRect(0, 0, w, h);
      p.strokeStyle = brass;
      p.lineWidth = 1.1;
      p.strokeRect(5, 5, w - 10, h - 10);
      for (const x of [16, w - 16]) {
        for (let y = 17; y < h - 5; y += 27) seal(p, x, y, 7, brass);
      }
    });
  }
  const faces = [0, 1].map(() => {
    const obj = leaf(0, 0, 0, 0);
    const print = panel(obj, 0, 0, 0.043, width - 0.06, height - 0.06, 266);
    return { obj, paint: surface(print, face, draw) };
  });
  let front = 0,
    phase = 1,
    direction = 1,
    first = true;
  book.portrait((p, w, h) => {
    p.scale(w / 600, h / 820);
    p.fillStyle = '#19213e';
    p.fillRect(0, 0, 600, 820);
    p.strokeStyle = brass;
    p.lineWidth = 3;
    p.strokeRect(12, 12, 576, 796);
    text(p, 'The Magister’s', 300, 69, 42, brass);
    text(p, 'Tarot', 300, 139, 77, paper);
    for (const x of [95, 505]) seal(p, x, 133, 31, brass);
  });
  const upcoming = [0, 1, 2].map((i) => {
    const y = 2.8 - i * 0.94;
    const panelRoot = anchor(book.wings[0], -1.705, y, 0.267);
    box(panelRoot, 0, 0, 0, 2.61, 0.883, 0.06, gilt, 0.017, 'METAL');
    const print = panel(panelRoot, 0, 0, 0.035, 2.596, 0.87);
    const hit = button(panelRoot, 0, 0, 0.036, 2.59, 0.87, '', () => step(i + 1));
    return { paint: surface(print, thumbnail, draw), hit };
  });
  let startX,
    swiped = false;
  const hit = button(deck, 0, 0, 0.065, width, height, 'Draw the next card', () => {
    if (!swiped) step(1);
    swiped = false;
  });
  hit.className = 'deck';
  hit.onpointerdown = (e) => {
    hit.setPointerCapture(e.pointerId);
    startX = e.clientX;
    swiped = false;
  };
  hit.onpointerup = (e) => {
    if (startX == null) return;
    const dx = e.clientX - startX;
    startX = null;
    if (Math.abs(dx) > 30) {
      swiped = true;
      step(dx < 0 ? 1 : -1);
    }
  };
  hit.onpointercancel = () => {
    startX = null;
    swiped = false;
  };
  return {
    deal(card, next, dir) {
      direction = Math.sign(dir);
      phase = first ? 1 : 0;
      first = false;
      front = 1 - front;
      faces[front].paint(card);
      upcoming.forEach(({ hit, paint }, i) => {
        hit.ariaLabel = 'Draw ' + next[i].name;
        paint(next[i]);
      });
    },
    move(t, dt) {
      phase = Math.min(1, phase + dt * 2.25);
      const top = faces[front].obj,
        old = faces[1 - front].obj;
      const left = (1 - phase) ** 3;
      deck.position.y = 3.07 + 0.038 * Math.sin(t * 1.4);
      deck.rotation.y = 0.038 * Math.sin(t * 0.85);
      top.visible = true;
      top.scale.setScalar(1);
      top.position.set(direction * 0.38 * left, -0.18 * left, 0);
      top.rotation.z = -direction * 0.185 * left;
      old.visible = phase < 1;
      if (!old.visible) return;
      const arc = Math.sin(phase * Math.PI);
      old.position.set(-direction * arc * 2.64, 0.29 * arc, phase < 0.5 ? 0.18 : -0.085);
      old.rotation.z = direction * arc * 0.19;
      old.scale.setScalar(1 - 0.11 * arc);
    },
  };
}
