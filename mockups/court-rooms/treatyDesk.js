import { anchor, bake, ball, box, canvas, picture, glow, pin, ring, star } from '../court-of-seven/studio';
import { brush, opaque } from '../hermes-table/paint';
import { interior } from './interior';
import { pattern, scroll, wax } from './desk';

// A woven runner crosses the desk from back to front. Dye the same fabric
// blue, violet or red according to the negotiation on it.
function damask() {
  return canvas(1024, 800, (p, w, h) => {
    const light = p.createLinearGradient(0, 0, w, 0.64 * h);
    for (const [x, colour] of [
      [0, '#867799'], [0.21, '#b2abc4'], [0.215, '#f3ece9'], [0.62, '#fff2de'],
      [0.81, '#dad0e4'], [0.815, '#a498b8'], [1, '#85759b'],
    ]) light.addColorStop(x, colour);
    p.fillStyle = light;
    p.fillRect(0, 0, w, h);
    for (const x of [17, w - 17]) {
      p.fillStyle = '#fff6d3';
      for (const delta of [-10, 9]) p.fillRect(x + delta, 0, 2, h);
      for (let y = 0; y < h; y += 34) {
        p.beginPath();
        p.moveTo(x, y);
        p.lineTo(x + 6, y + 14);
        p.lineTo(x, y + 28);
        p.lineTo(x - 6, y + 14);
        p.fill();
      }
    }
    brush(p, 0.8);
  });
}

function treaty(g) {
  const vellum = pattern(1024, 512, ['#e7aa60', '#ffebb5', '#fff1c9', '#f9e1a9', '#d6914b'], false);
  const page = opaque(g, 0, 0, 0, 1, 1, vellum);
  page.userData.ground = 'LEAF';
  const shadow = canvas(512, 256, (p) => {
    p.fillStyle = '#0e0519';
    p.filter = 'blur(8px)';
    p.fillRect(16, 16, 480, 224);
  });
  const cast = picture(g, 0.09, -0.16, -0.08, 1, 1, shadow, 0.79);
  const spindles = [-1, 1].map((side) => {
    const roller = anchor(g);
    scroll(roller, 0, 4, side, 0.171);
    glow(roller, 0.12, -0.05, 0.02, 0.99, 7.5, '#612519', 0.88, false);
    interior(bake(roller));
    return roller;
  });
  const seal = anchor(g);
  wax(seal, 1);
  glow(seal, 0.08, -0.11, 0.01, 1, 1.1, '#3b0a1f', 0.87, false);
  interior(bake(seal));
  interior(g, [0.6, -0.56, 0, -0.72], 4.15, 0.73);
  return (w, h) => {
    page.scale.set(w + 0.05, h, 1);
    cast.scale.set((w + 0.42) * 512 / 480, h * 256 / 224, 1);
    for (const [i, roller] of spindles.entries()) {
      roller.position.x = (i - 0.5) * w;
      roller.scale.y = h / 4;
    }
    seal.position.set(w * 0.5 - 0.33, -h / 2 + 0.16, 0.3);
    seal.scale.setScalar(1.45);
  };
}

// Only the lining and long rails stretch. The corner fittings retain their
// proportions whether a court has two goods or a full inventory of towns.
function goodsTray(parent) {
  const g = anchor(parent, 0, 0, 0.35);
  const lining = box(g, 0, 0, 0, 1, 1, 0.1, '#3c243c', 0, 'CLOTH');
  const rails = [], fittings = [];
  for (const d of [-1, 1]) {
    for (const upright of [true, false]) {
      const piece = anchor(g);
      box(piece, 0, 0, 0, 0.16, 1, 0.21, '#91432a', 0.027, 'WOOD');
      box(piece, 0, 0, 0.112, 0.026, 1, 0.024, '#f2ae53', 0, 'METAL');
      if (!upright) piece.rotation.z = Math.PI / 2;
      rails.push({ piece, upright, d });
    }
    for (const sign of [-1, 1]) {
      const cap = anchor(g);
      box(cap, 0, 0, 0.14, 0.219, 0.219, 0.043, '#c47b32', 0.017, 'METAL').rotation.z = Math.PI / 4;
      ball(cap, 0, 0, 0.176, 0.063, 0.063, 0.037, '#ffca65', 'METAL', 8);
      fittings.push({ cap, d, sign });
    }
  }
  interior(g, [0.57, -0.74, 0, -1.6], 4.53, 0.47);
  return (shelf, width, horizon, px) => {
    const rect = shelf?.getBoundingClientRect();
    g.visible = !!rect?.height;
    if (!g.visible) return;
    const w = rect.width / px, h = rect.height / px;
    g.position.x = (rect.left + (rect.width - width) / 2) / px;
    g.position.y = (horizon - rect.top - rect.height / 2) / px;
    lining.scale.set(w, h, 1);
    for (const { piece, upright, d } of rails) {
      piece.scale.y = upright ? h : w;
      if (upright) piece.position.x = d * (w / 2 - 0.06);
      else piece.position.y = d * (h / 2 - 0.07);
    }
    for (const { cap, d, sign } of fittings)
      cap.position.set(d * (w / 2 - 0.06), sign * (h / 2 - 0.07), 0);
  };
}

// A coffer seen looking down past its upright lid. The three-dimensional
// mounting projects to exactly the same plane as the scrolling inventory.
function tradeCase(parent, hand) {
  const root = anchor(parent);
  const tray = anchor(root);
  const pitch = -0.43, yaw = hand * 0.12;
  const gilt = '#ffd482', brass = '#d28234', oak = '#7d3221';
  const chassis = box(tray, 0, 0, -0.512, 1, 1, 0.96, oak, 0, 'WOOD');
  const velvet = box(tray, 0, 0, -0.04, 1, 1, 0.08, '#282953', 0, 'FLAT');
  const rails = [], hinges = [], corners = [];
  for (const d of [-1, 1]) {
    for (const vertical of [true, false]) {
      const rail = anchor(tray);
      box(rail, 0, 0, 0.02, 0.21, 1, 0.2, '#a6532d', 0.03, 'WOOD');
      box(rail, 0, 0, 0.13, 0.057, 1, 0.021, gilt, 0, 'METAL');
      // The front edge of the case extends below the felt.
      if (!vertical && d < 0) {
        box(rail, 0.09, 0, -0.45, 0.022, 1, 0.73, '#97422a', 0, 'WOOD');
        box(rail, 0.11, 0, -0.84, 0.053, 1, 0.059, brass, 0, 'METAL');
      }
      if (!vertical) rail.rotation.z = -Math.PI / 2;
      rails.push({ rail, d, vertical });
    }
    const hinge = anchor(tray);
    box(hinge, 0, 0.01, 0.09, 0.36, 0.46, 0.07, brass, 0.02, 'METAL');
    for (let j = -1; j <= 1; j++)
      pin(hinge, 0.169 * j, 0.15, 0.18, 0.085, 0.16, j ? gilt : brass).rotation.z = Math.PI / 2;
    hinges.push({ hinge: bake(hinge), d });
    for (const v of [-1, 1]) {
      const cap = anchor(tray);
      box(cap, 0, 0, -0.43, 0.35, 0.36, 1.16, brass, 0.034, 'METAL');
      box(cap, -d * 0.17, 0, 0.126, 0.56, 0.15, 0.05, gilt, 0.02, 'METAL');
      box(cap, 0, -v * 0.17, 0.126, 0.15, 0.56, 0.05, gilt, 0.02, 'METAL');
      ball(cap, 0, 0, 0.18, 0.082, 0.082, 0.057, '#78311d');
      for (const z of [-0.25, -0.7])
        ball(cap, 0, v * 0.19, z, 0.06, 0.03, 0.06, gilt);
      corners.push({ cap: bake(cap), d, v });
    }
  }
  const grip = anchor(tray);
  grip.rotation.x = Math.PI / 2;
  box(grip, 0, 0, 0, 1.07, 0.59, 0.075, '#522031', 0.035, 'WOOD');
  for (const d of [-1, 1]) {
    star(grip, 0.75 * d, 0, 0.06, 0.124, gilt);
    pin(grip, 0.395 * d, 0.045, 0.082, 0.118, 0.15, brass).rotation.x = Math.PI / 2;
  }
  ring(grip, 0, 0.045, 0.17, 0.394, 0.049, gilt, 'METAL', 26, Math.PI).rotation.x = Math.PI - 0.29;
  bake(grip);
  interior(root, [0.43, -0.61, 0.04, -1.55], 4.7, 0.63);

  const lid = anchor(root);
  const panel = box(lid, 0, 0, 0, 1, 1, 0.23, '#5b2426', 0.04, 'WOOD');
  const inset = box(lid, 0, 0, 0.115, 1, 1, 0.025, '#381c2e', 0, 'FLAT');
  const trim = [-1, 1].map((d) => {
    const line = box(lid, 0, 0, 0.14, 1, 0.038, 0.03, gilt, 0, 'METAL');
    const strap = box(lid, 0, 0, 0.13, 0.124, 1, 0.05, brass, 0.015, 'METAL');
    return { line, strap, d };
  });
  interior(lid);
  // CSS has a downward y axis. Drop the depth coordinate from Three's
  // orthographic projection so every visible token remains a real button.
  const skew = -Math.sin(yaw) * Math.sin(pitch);
  const matrix = `matrix(${Math.cos(yaw)},0,${skew},${Math.cos(pitch)},0,0)`;
  return {
    align(shelf) {
      shelf.style.setProperty('--coffer', matrix);
    },
    place(shelf, name, width, horizon, px) {
      const rect = shelf?.getBoundingClientRect();
      root.visible = !!rect?.height;
      if (!root.visible) return;
      const small = innerWidth <= 900;
      const w = shelf.offsetWidth / px, h = shelf.offsetHeight / px;
      tray.rotation.set(small ? 0 : pitch, small ? 0 : yaw, 0, 'YXZ');
      tray.position.set((rect.left + (rect.width - width) / 2) / px,
        (horizon - rect.top - rect.height / 2) / px, small ? 1.2 : 1.54 + h * 0.21);
      chassis.scale.set(w, h, 1);
      velvet.scale.set(w - 0.17, h - 0.17, 1);
      for (const { rail, vertical, d } of rails) {
        rail.scale.y = vertical ? h : w;
        if (vertical) rail.position.x = d * (w / 2 - 0.09);
        else rail.position.y = d * (h / 2 - 0.09);
      }
      for (const { cap, d, v } of corners)
        cap.position.set(d * (w / 2 - 0.105), v * (h / 2 - 0.106), 0);
      for (const { hinge, d } of hinges) hinge.position.set(d * w * 0.29, h / 2 - 0.04, 0);
      grip.position.set(0, -h / 2 - 0.032, -0.407);
      lid.visible = !small;
      if (small) return;
      const top = name.getBoundingClientRect();
      const height = (rect.top - top.top) / px + 0.26;
      const span = top.width / px;
      lid.position.set((top.left + (top.width - width) / 2) / px,
        (horizon - top.top) / px - height / 2 + 0.08, 0.61);
      panel.scale.set(span, height, 1);
      inset.scale.set(span - 0.3, height - 0.22, 1);
      for (const { line, strap, d } of trim) {
        line.position.y = d * (height / 2 - 0.079);
        line.scale.x = span - 0.16;
        strap.position.x = d * (span / 2 - 0.1);
        strap.scale.y = height - 0.08;
      }
    },
  };
}

export function treatyDesk(scene, wood) {
  const root = anchor(scene, 0, 0, 3.6);
  const timber = opaque(root, 0, 0, 0, 1, 1, wood);
  timber.userData.ground = 'PANEL';
  interior(root, [0.9, 0.62, 0, 2], 4.58, 0.31);
  const runner = opaque(root, 0, 0, 0.045, 1, 1, damask());
  const cloth = { war: '#a42432', proposal: '#24489a', offer: '#783f95' };
  const treatyRoll = anchor(root, 0, 0, 0.24);
  const sizeRoll = treaty(treatyRoll);
  const trays = [goodsTray(root), goodsTray(root)];
  const cases = [-1, 1].map(hand => tradeCase(root, hand));
  let room, table, paper, shelves, labels;
  return {
    sync(body) {
      room = body.querySelector('.dp-room');
      // Before first contact the note rests on the same desk as a treaty.
      // The timber still needs to meet the sill even with no goods to show.
      table = room?.querySelector('.dp-table, .dp-empty');
      paper = table?.querySelector('.dp-paper, .dp-note');
      shelves = room?.querySelectorAll('.dp-shelf');
      labels = room?.querySelectorAll('.dp-who');
      shelves?.forEach((shelf, i) => cases[i].align(shelf));
    },
    place(unit, width, horizon, dressed, deep) {
      root.visible = dressed && !!paper;
      if (!root.visible) return;
      // Measure the controls, including a wrapped row of actions or a longer
      // counter-offer. The scroll moves with the text when the room scrolls.
      const mat = table.getBoundingClientRect();
      const sheet = paper.getBoundingClientRect();
      const floor = room.getBoundingClientRect().bottom;
      const size = Math.min(1.4, Math.max(0.64, width / 1230));
      const px = size * 56;
      root.scale.setScalar(px / unit);
      timber.position.y = (horizon - floor) / (2 * px);
      timber.scale.set(width / px, (floor - horizon + 2) / px, 1);
      runner.material.color.set(cloth[table.dataset.ground] ?? cloth.proposal);
      runner.position.y = (horizon - (mat.top + mat.bottom) * 0.5) / px;
      runner.scale.set(mat.width / px, mat.height / px, 1);
      treatyRoll.position.y = (horizon - (sheet.top + sheet.bottom) * 0.5) / px;
      treatyRoll.rotation.z = innerWidth > 900 ? 0.009 : 0;
      sizeRoll(paper.offsetWidth / px, paper.offsetHeight / px);
      trays.forEach((place, i) => place(deep ? null : shelves[i], width, horizon, px));
      cases.forEach((box, i) => box.place(deep ? shelves[i] : null, labels[i], width, horizon, px));
    },
  };
}
