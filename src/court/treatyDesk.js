// Match the reading desk in the Cabinet. This view looks down more steeply
// so the strings, feet and labels can share the chart's screen coordinates.
import {
  T,
  anchor,
  bake,
  ball,
  box,
  canvas,
  glow,
  picture,
  ring,
  shape,
  star,
  tau,
} from '../../mockups/court-of-seven/studio';
import { interior } from '../../mockups/court-rooms/interior';
import { shelf } from '../../mockups/court-rooms/study';
import { seal } from '../../mockups/court-rooms/archiveScenes';
import { miniatures } from '../../mockups/court-rooms/folio';

const gilt = '#e7ad58';
const bronze = '#925029';
const oak = '#713122';
const sides = [-1, 1];

// One continuous cloth, lit at the far corners.
// Keep the middle clear so every coloured stroke means a real relationship.
function baize(parent) {
  const g = anchor(parent);
  const texture = canvas(1280, 1024, (p, w, h) => {
    p.fillStyle = '#192239';
    p.fillRect(0, 0, w, h);
    function wash(x, y, r, c) {
      const grad = p.createRadialGradient(x, y, 0, x, y, r);
      grad.addColorStop(0, c);
      grad.addColorStop(1, c.slice(0, 7) + '00');
      p.fillStyle = grad;
      p.fillRect(0, 0, w, h);
    }
    wash(495, 410, 750, '#33605bea');
    wash(1040, 680, 710, '#27385bc0');
    wash(125, 135, 490, '#c487493c');
    wash(167, 998, 500, '#0e0b215f');
    for (let i = 0; i < 45; i++) {
      const x = (Math.sin(i * 31) + 1) * w * 0.5,
        y = (Math.sin(i * 52) + 1) * h * 0.5;
      wash(x, y, 105 + i * 3, i % 2 ? '#2e608429' : '#11243233');
    }

    for (const x of [24, w - 24]) wash(x, 44, 380, '#e592554a');
    // Brass thread along the selvedge. The few stars inside the field
    // have no connecting lines and sit well below the strings in value.
    p.fillStyle = '#f8d39b70';
    for (let i = 1; i <= 190; i++) {
      const x = (i * 717.7) % w,
        y = (i * i * 19.9) % h;
      const r = i % 5 === 0 ? 1.45 : 0.83;
      p.fillRect(x, y, r * 1.45, r);
    }
    p.strokeStyle = '#efbd73c7';
    p.lineWidth = 2.5;
    p.strokeRect(13, 13, w - 26, h - 26);
    p.lineWidth = 1.3;
    p.strokeStyle = '#e5b565a3';
    p.strokeRect(21, 21, w - 42, h - 42);
    for (const sx of sides)
      for (const sy of sides) {
        p.save();
        p.translate(sx > 0 ? 0 : w, sy > 0 ? 0 : h);
        p.scale(sx, sy);
        for (const r of [80, 86]) {
          p.beginPath();
          p.arc(21, 21, r, 0, Math.PI / 2);
          p.stroke();
        }
        p.translate(54, 54);
        for (let i = 0; i < 8; i++) {
          p.rotate(tau / 8);
          p.beginPath();
          p.moveTo(-5, 0);
          p.lineTo(0, i % 2 === 0 ? 17 : 28);
          p.lineTo(5, 0);
          p.fillStyle = '#ffd689cb';
          p.fill();
        }
        p.restore();
      }
    // A pair of gold sprigs grows from the centre of each long edge.
    for (const sx of sides) {
      p.save();
      p.translate(sx > 0 ? 0 : w, h / 2);
      p.scale(sx, 1);
      p.fillStyle = '#f6c27eab';
      for (const sy of sides) {
        p.save();
        p.scale(1, sy);
        p.beginPath();
        p.moveTo(21, 0);
        p.lineTo(39, 13);
        p.lineTo(49, 0);
        p.fill();
        p.beginPath();
        p.moveTo(39, 17);
        p.lineTo(39, 127);
        p.stroke();
        for (let i = 0; i < 5; i++)
          for (const d of sides) {
            p.beginPath();
            p.ellipse(39 + d * 6, 32 + i * 19, 3.5, 11, -d * 0.62, 0, tau);
            p.fill();
          }
        p.beginPath();
        p.ellipse(39, 130, 3.8, 14, 0, 0, tau);
        p.fill();
        p.restore();
      }
      p.restore();
    }
  });
  const geo = new T.PlaneGeometry(1, 1, 1, 32);
  const v = geo.attributes.position;
  // The near edge is wider than the back rail.
  for (let i = 0; i < v.count; i++) v.setX(i, v.getX(i) * (1 - (0.5 + v.getY(i)) * 0.14));
  const cloth = shape(g, geo, new T.MeshBasicMaterial({ map: texture }), 0, 0, 0);
  cloth.userData.ground = 'CHART';
  interior(g, [0, 0, 0, 1], 0.5, 0.32);
  return g;
}

// A shallow shelf seen over the far edge. Darken it behind the filter bar.
function library(parent) {
  const back = anchor(parent);
  box(back, 0, 0.78, -0.5, 16, 1.7, 0.3, '#1a1022');
  for (let i = 0; i < 4; i++) {
    const bay = anchor(back, 4 * i - 6);
    shelf(bay, 0, i % 2 === 0);
    box(bay, -1.94, 0.8, 0.51, 0.17, 1.7, 0.8, oak, 0.02, 'WOOD');
    box(bay, -1.94, 0.8, 0.93, 0.025, 1.7, 0.03, bronze);
  }
  const shade = canvas(4, 256, (p, w, h) => {
    const wash = p.createLinearGradient(0, 0, 0, h);
    wash.addColorStop(0, '#0d081edf');
    wash.addColorStop(0.61, '#180e244f');
    wash.addColorStop(1, '#150813b8');
    p.fillStyle = wash;
    p.fillRect(0, 0, w, h);
  });
  picture(back, 0, 0.72, 1, 16, 1.63, shade).renderOrder = -8;
  interior(bake(back), [0, 0, 0, -1], 0.4, 0.12);
  return back;
}

function rail(parent) {
  const bar = anchor(parent);
  box(bar, 0, -0.35, -0.4, 1, 1.8, 0.42, '#3b1920', 0, 'WOOD');
  box(bar, 0, 0, 0, 1, 1, 0.54, oak, 0, 'WOOD');
  box(bar, 0, 0.29, 0.316, 1, 0.18, 0.14, gilt, 0, 'METAL');
  box(bar, 0, -0.35, 0.3, 1, 0.13, 0.15, bronze, 0, 'METAL');
  interior(bake(bar));
  return bar;
}

function fastener(parent) {
  const g = anchor(parent);
  box(g, 0, 0, 0, 1.58, 1.58, 0.21, bronze, 0.055, 'METAL').rotation.z = Math.PI / 4;
  box(g, 0, 0, 0.12, 1.24, 1.24, 0.14, gilt, 0.033, 'METAL').rotation.z = Math.PI / 4;
  ball(g, 0, 0, 0.22, 0.51, 0.51, 0.31, '#962e21', 'GEM', 10);
  interior(bake(g));
  return g;
}

function finial(parent) {
  const g = anchor(parent);
  for (const r of [0.72, 0.87]) ring(g, 0, 0, 0, r, 0.037, bronze);
  star(g, 0, 0, 0.05, 1.2, gilt, 8, 0.33);
  for (let i = 0; i < 3; i++) star(g, 1.51 + i * 0.38, 0, 0.044, 0.138 - i * 0.026, gilt);
  interior(bake(g));
  return g;
}

// A gold sun stamped into the felt under the centre piece.
function sunPrint(parent) {
  const map = canvas(512, 512, (p, w, h) => {
    p.translate(w / 2, h / 2);
    p.strokeStyle = '#edbc74';
    p.fillStyle = p.strokeStyle;
    for (const r of [125, 144, 188, 199]) {
      p.lineWidth = r === 144 ? 4 : 2;
      p.beginPath();
      p.arc(0, 0, r, 0, tau);
      p.stroke();
    }
    for (let i = 0; i < 48; i++) {
      p.rotate(tau / 48);
      p.beginPath();
      const b = i % 6 === 0 ? 14 : 6;
      p.moveTo(-b, 145);
      p.lineTo(0, i % 6 === 0 ? 246 : i % 3 === 0 ? 192 : 169);
      p.lineTo(b, 145);
      p.fill();
      if (i % 3) p.fillRect(-2, 206, 4, 6);
    }
  });
  const print = picture(parent, 0, 0, -455, 1, 1, map, 0.38);
  print.renderOrder = -6;
  return print;
}

export function treatyDesk(graph, lamp, quill) {
  const back = library(graph),
    cloth = baize(graph);
  const trim = Array.from({ length: 4 }, () => rail(graph));
  const ornaments = sides.map(() => finial(graph));
  const pins = sides.map(() => [fastener(graph), fastener(graph)]);
  const shades = sides.map(() => glow(graph, 0, 0, -436, 1, 1, '#180b24', 0.88, false));
  const twin = lamp.clone();
  graph.add(twin);
  const lamps = [lamp, twin];
  const pools = sides.map(() => glow(graph, 0, 0, -437, 1, 1, '#ff8034', 0.38));
  for (const light of pools) light.renderOrder = -5;
  const sun = sunPrint(graph);
  const timepiece = anchor(graph);
  glow(timepiece, 0.14, -0.35, -0.54, 1.54, 0.78, '#14091d', 0.97, false);
  const glass = anchor(timepiece);
  miniatures.glass(glass);
  glass.rotation.set(0.42, -0.32, 0);
  interior(bake(timepiece));
  const letter = anchor(graph);
  glow(letter, 0.07, -0.09, -0.23, 1.66, 1.24, '#12091e', 0.93, false);
  const scroll = anchor(letter);
  seal(scroll);
  scroll.rotation.x = -0.89;
  scroll.rotation.z = 0.25;
  interior(bake(letter));

  // All coordinates here are in projected pixels, as for the leader pieces.
  // The back rail follows the keys and the front rail follows the inscription.
  function layout(width, top, key, note, look) {
    const x = (width - innerWidth) / 2;
    const far = key.y - key.h / 2 + 5,
      near = note.y + note.h / 2 + 13;
    const w = width * 0.94,
      h = far - near;
    const unit = Math.min(width / 795, innerHeight / 720);
    const shelfHeight = top - key.y;
    back.position.set(x + look.x * 4, key.y - 3, -677);
    back.scale.set((width + 20) / 16, shelfHeight * 1.14, 19);
    cloth.position.set(x, (far + near) / 2, -548);
    cloth.scale.set(w, h, 1);
    const [rear, front, left, right] = trim;
    rear.position.set(x, far + 2, -502);
    rear.scale.set(width, 8 * unit, 12);
    front.position.set(x, near, -502);
    front.scale.set(w + 8 * unit, 9 * unit, 15);
    const skew = w * 0.07;
    const room = (width - note.w) / 2;
    for (const [i, s] of sides.entries()) {
      const beam = s < 0 ? left : right;
      beam.scale.set(Math.hypot(skew, h), 8 * unit, 9);
      beam.rotation.z = Math.PI / 2 + s * Math.atan2(skew, h);
      beam.position.set(x + (s * (w - skew)) / 2, (far + near) / 2, -512);
      const [farPin, nearPin] = pins[i];
      farPin.position.set(x + s * (w / 2 - skew), far, -456);
      nearPin.position.set(x + (s * w) / 2, near, -456);
      farPin.scale.setScalar(8 * unit);
      nearPin.scale.setScalar(10 * unit);
      const edge = x + s * width * 0.447;
      const light = lamps[i];
      light.position.set(edge, far - 32 * unit, -286);
      light.rotation.set(0.57, s * 0.23, 0);
      const size = (s < 0 ? 55 : 46) * unit;
      light.scale.set(-s * size, size, size);
      shades[i].position.set(edge - s * 5 * unit, far - 36 * unit, -436);
      shades[i].scale.set(109 * unit, 72 * unit, 1);
      shades[i].renderOrder = -7;
      pools[i].position.set(edge, far - 30 * unit, -437);
      pools[i].scale.set(286 * unit, 213 * unit, 1);
      const end = ornaments[i];
      end.visible = room > 199 * unit;
      end.position.set(x + s * (note.w / 2 + 18 * unit), note.y, -424);
      end.scale.set(s * 11 * unit, 10 * unit, 9 * unit);
    }
    quill.rotation.z = 0.24;
    quill.position.set(x - width * 0.453, note.y + 4 * unit, -221);
    quill.scale.setScalar(Math.min(50 * unit, room * 0.26));
    letter.visible = room > 164 * unit;
    letter.position.set(x + width * 0.358, note.y + 10 * unit, -313);
    letter.scale.setScalar(79 * unit);
    timepiece.position.set(x + width * 0.449, note.y + 30 * unit, -189);
    timepiece.scale.setScalar(76 * unit);
  }
  function mark(point) {
    sun.visible = !!point;
    if (point) {
      sun.position.set(point.x, point.y, -455);
      sun.scale.set(point.r * 5.2, point.r * 2.58, 1);
    }
  }
  return { layout, mark };
}
