// Both game sheets share a camera and a reversible table. The controllers
// own all choices and accounting. This layer only projects their readings.
import './milestones.css';
import { T, anchor, bake, ball, box, canvas, gilt, gold, picture, ring, rod, star, vec }
  from '../../mockups/court-of-seven/studio';
import { faces } from '../../mockups/court-of-seven/lettering';
import { trackFrame, countingFrame, coralPawn } from '../../mockups/hermes-table/casework';
import { left, right, rowY, trackY, trackBed, lane, fillShape } from '../../mockups/hermes-table/trackGeometry';
import { opaque } from '../../mockups/hermes-table/paint';
import { veranda } from '../../mockups/hermes-table/veranda';
import { tableFaces } from '../ui/milestoneTable';
import { markCentres, rodBeads } from '../ui/milestoneLayout';
import { wagerMetricIsCounted } from '../sim/wagerMilestoneData';

const cream = '#ffe8bb';
const units = 208;
// The enamel palette is specified for an unlit UI. Lift it into the
// sunlit glass range before the fresco shader applies its shadow wash.
const glass = ink => new T.Color(ink).multiplyScalar(2.65).getHex();
function print(g, x, y, z, w, h, paint) {
  return picture(g, x, y, z, w, h, canvas(Math.round(w * units), Math.round(h * units), paint));
}
function text(p, word, x, y, size, font, ink, width, align = 'center') {
  p.font = (font === faces.display ? '400 ' : '500 ') + Math.round(size * units) + 'px ' + font;
  p.fillStyle = ink;
  p.textBaseline = 'middle';
  p.textAlign = align;
  p.fillText(word, x, y, width);
}
function plaque(g, y, z, name) {
  print(g, 0, y, z, 2.23, .54, (p, w, h) =>
    text(p, name, w / 2, h * .55, .354, faces.display, cream, w * .93));
}
function portrait(g, path, draw) {
  const art = print(g, -4.8, 0, .082, .92, 1.13, () => {});
  const image = new Image();
  image.onload = () => {
    if (!art.parent) return;
    const map = art.material.map;
    const { width: w, height: h } = map.image;
    const p = map.image.getContext('2d');
    p.beginPath();
    p.moveTo(4, h - 4);
    p.arc(w / 2, w / 2, w / 2 - 4, Math.PI, 2 * Math.PI);
    p.lineTo(w - 4, h - 4);
    p.closePath();
    p.save();
    p.clip();
    const scale = Math.max(w / image.width, h / image.height);
    p.drawImage(image, (w - image.width * scale) / 2, (h - image.height * scale) / 2,
      image.width * scale, image.height * scale);
    p.restore();
    p.strokeStyle = '#efb766';
    p.lineWidth = 7;
    p.stroke();
    map.needsUpdate = true;
    draw();
  };
  image.src = path;
}

// All three marks pay one bead each. The change of colour applies to
// the entire track, including when the player presses one of its numbers.
const axis = pct => left + (right - left) * pct / 100;
function markLabel(g, x, mark, ink) {
  const notch = axis(mark.at);
  box(g, notch, trackY, .14, .034, .475, .02, '#ffd077', 0, 'FLAT');
  rod(g, [notch, .066, .139], [x, .217, .139], .012, gilt);
  const base = anchor(g, x, .459, .10);
  box(base, 0, 0, 0, 1.545, .49, .105, '#140f21', .025, 'FLAT');
  const facesOfKey = [false, true].map(active => print(base, 0, 0, .06, 1.55, .49, (p, w, h) => {
    p.fillStyle = active ? '#fff1c9' : '#202747';
    p.strokeStyle = active ? '#ffcf77' : '#898ea8';
    p.lineWidth = 5;
    p.beginPath();
    p.roundRect(3, 3, w - 6, h - 6, 7);
    p.fill();
    p.stroke();
    text(p, mark.text, w * .41, h * .52, .24, faces.num, active ? '#25182e' : cream, w * .68);
  }));
  ring(base, .536, 0, .078, .092, .011, gold, 'METAL', 16);
  if (!mark.off) ball(base, .536, 0, .081, .089, .089, .086, glass(ink), 'GEM', 16);
  return selected => {
    facesOfKey[0].visible = !selected;
    facesOfKey[1].visible = selected;
  };
}
function raceRow(group, panel, y, draw) {
  const g = anchor(group, 0, y, 0);
  const fixed = anchor(g);
  lane(fixed);
  portrait(g, panel.picture, draw);
  box(fixed, -2.15, 0, .054, .014, 1.22, .014, gold, 0, 'METAL');
  for (const s of [-1, 1]) star(fixed, -2.15, s * .606, .06, .05, gold);
  print(g, -3.23, 0, .08, 2.08, 1.32, (p, w, h) => {
    const words = panel.name.split(' ');
    const split = words.length >= 2 && panel.name.length > 14;
    const at = Math.ceil(words.length / 2);
    const lines = split ? [words.slice(0, at).join(' '), words.slice(at).join(' ')] : [panel.name];
    lines.forEach((line, i) => text(p, line, 12, h * (split ? .105 + i * .198 : .213), .236,
      faces.name, cream, w - 26, 'left'));
    text(p, panel.nowText, 12, h * .587, .326, faces.num, '#ffd486', w - 26, 'left');
    const desc = panel.dress === 'closed' ? 'Closed' : wagerMetricIsCounted(panel.metric) ? 'This age' : 'Current';
    text(p, desc, 12, h * .87, .175, faces.ui, '#dddced', w - 26, 'left');
  });
  const positions = markCentres(panel.milestones.map(m => axis(m.at)), left + 1.54, right - .68, 1.69);
  const labels = panel.milestones.map((m, j) => markLabel(fixed, positions[j], m, panel.beadInk));
  if (panel.floorText) {
    const space = positions[0] - left - .79;
    print(g, left + space / 2, .37, .08, space, .28, (p, w, h) =>
      text(p, panel.floorText, 0, h / 2, .153, faces.ui, '#dedfef', w - 8, 'left'));
  }
  // Keep the pin at each rival's reading. Print names separately, so leaders
  // tied at the same point don't print over each other.
  const rivals = panel.markers.filter(m => !m.you);
  const spread = markCentres(rivals.map(m => axis(m.at)), left, right, .18);
  rivals.forEach((m, i) => {
    rod(fixed, [axis(m.at), -.392, .125], [spread[i], -.485, .125], .009, gilt);
    ball(fixed, spread[i], -.495, .137, .079, .079, .077, m.ink);
    ring(fixed, spread[i], -.495, .14, .083, .012, gilt, 'METAL', 16);
  });
  if (rivals.length) {
    const entries = rivals.length > 3 ? [...rivals.slice(0, 2), { name: '+' + (rivals.length - 2) + ' more' }] : rivals;
    const span = (right - left) / entries.length;
    entries.forEach((m, i) => {
      print(g, left + span * (i + .5), -.697, .074, span, .287, (p, w, h) => {
        const label = m.figure ? m.name + ' → ' + m.figure : m.name;
        text(p, label, w / 2, h * .54, .185, faces.name, cream, w * .89);
      });
    });
  }
  bake(fixed);
  const wash = fillShape();
  const fill = opaque(g, left - .081, trackY, .123, 1, .417, wash);
  fill.userData.ground = 'INLAY';
  fill.geometry.translate(.5, 0, 0);
  const pawn = anchor(g, left, trackY - .168, .154);
  pawn.rotation.x = 1.254;
  pawn.scale.set(1.062, .795, 1.062);
  coralPawn(pawn);
  bake(pawn);
  const tint = print(g, 0, 0, .035, 10.74, 1.68, (p, w, h) => {
    p.fillStyle = '#ffb43c22';
    p.fillRect(0, 0, w, h);
    p.strokeStyle = '#ffdb85';
    p.lineWidth = 6;
    p.strokeRect(3, 3, w - 6, h - 6);
  });
  return {
    g, halfWidth: 5.37, halfHeight: .849,
    paint(chosen, hover, progress) {
      tint.visible = chosen || hover;
      tint.material.opacity = chosen ? 1 : .55;
      for (const set of labels) set(chosen);
      const end = axis(panel.fill || 0);
      pawn.position.x = T.MathUtils.lerp(left, end, progress);
      const length = pawn.position.x - left + .081;
      fill.scale.x = length;
      wash.repeat.x = length / (right - left + .162);
      fill.visible = !!panel.fill && panel.dress !== 'closed';
      pawn.visible = panel.fill !== null && panel.dress !== 'closed';
    },
  };
}

function wagerFace(group, panels, draw) {
  const fixed = anchor(group);
  const single = panels.length === 1;
  trackBed(fixed);
  const title = trackFrame(fixed, !single);
  plaque(fixed, title, .25, 'The Wager');
  bake(fixed);
  if (single) {
    // Age I has one shared race. The score automatically earns each bead.
    print(group, 0, 1.58, .08, 8, .66, (p, w, h) =>
      text(p, 'The first age', w / 2, h / 2, .37, faces.display, cream, w));
    print(group, 0, -1.61, .08, 9, .5, (p, w, h) =>
      text(p, 'Each mark you reach earns a bead.', w / 2, h / 2, .26, faces.name, cream, w));
    for (const y of [-.96, .96]) box(fixed, 0, y, .046, 10.76, .014, .012, gold, 0, 'METAL');
  }
  return panels.map((panel, i) => raceRow(group, panel, single ? 0 : rowY(i), draw));
}

// The rail expands vertically for larger courts. The total and name are set
// into the silk at either end, in the same coordinate system as the beads.
function countingFace(group, rods, home, gain, play) {
  const frame = anchor(group, 0, -1.865, 0);
  const fixed = anchor(frame);
  countingFrame(fixed);
  plaque(fixed, 3.34, .44, 'The Abacus');
  const spacing = 2.41 / Math.max(rods.length, 4);
  const silk = canvas(1600, 550, (p, w, h) => {
    p.fillStyle = '#171d3a';
    p.fillRect(0, 0, w, h);
    p.fillStyle = '#e9bb770d';
    for (let i = 0; i < w; i += 88)
      for (let j = 0; j < h; j += 81) p.fillRect(i, j, 5, 5);
  });
  opaque(fixed, 0, 1.834, -.092, 8, 2.75, silk).userData.ground = 'SILK';
  for (const x of [-1.75, 3.01]) box(fixed, x, 1.82, -.015, .039, 2.64, .082, gold, .012, 'METAL');
  const rows = rods.map((row, i) => {
    const y = 1.798 + ((rods.length - 1) / 2 - i) * spacing;
    const g = anchor(frame, 0, y, 0);
    const height = Math.min(spacing, .47);
    const size = Math.min(.208, height * .67);
    const badge = Math.min(.139, height * .32);
    ring(fixed, -3.54, y, .079, badge, .022, gold, 'METAL', 20);
    ball(fixed, -3.54, y, .071, badge, badge, badge * .8, glass(row.ink));
    print(g, -2.57, 0, .076, 1.54, height, (p, w, h) =>
      text(p, row.name, 4, h * .54, size, faces.name, cream, w - 14, 'left'));
    print(g, 3.365, 0, .076, .61, height, (p, w, h) =>
      text(p, String(row.beads.length), w / 2, h * .52, size * 1.16, faces.num, '#ffda84', w * .94));
    rod(fixed, [-1.69, y, .127], [2.922, y, .127], .038, gilt);
    for (const x of [-1.69, 2.922]) ball(fixed, x, y, .127, .05, .105, .105, gold, 'METAL');
    // Only newly awarded beads move. Loading an existing count or
    // changing the inspected seat never replays an award.
    const sliding = [];
    for (const [j, bead] of rodBeads(row.beads.length, spacing).entries()) {
      const ink = row.beads[j];
      const moving = ink && i === home && j >= row.beads.length - gain;
      const mesh = ball(moving ? frame : fixed, bead.x, y, .127, bead.rx, bead.ry, bead.ry,
        ink ? glass(ink) : '#e4c9a3', 'GEM', 18);
      if (moving) sliding.push({ mesh, bead, landed: false });
    }
    const light = print(g, 0, 0, -.065, 7.59, spacing, (p, w, h) => {
      p.fillStyle = '#ffb64637';
      p.fillRect(0, 0, w, h);
      p.fillStyle = '#eabb72a6';
      p.fillRect(0, 0, w, 2);
      p.fillRect(0, h - 2, w, 2);
    });
    return {
      g, halfWidth: 3.79, halfHeight: spacing / 2,
      paint(chosen, hover, progress, reduced) {
        sliding.forEach((item, j) => {
          const t = T.MathUtils.smoothstep(progress, j * .15, .69 + j * .15);
          item.mesh.position.x = T.MathUtils.lerp(item.bead.start, item.bead.x, t);
          if (t === 1 && !item.landed) {
            item.landed = true;
            if (!reduced) play();
          }
        });
        light.visible = chosen || hover;
        light.material.opacity = chosen ? 1 : .55;
      },
    };
  });
  bake(fixed);
  return rows;
}

// Release only the face's own resources. The paint and shadow uniforms
// shared by the veranda and both faces belong to the court.
function discard(group) {
  group.removeFromParent();
  const materials = new Set();
  group.traverse(mesh => {
    if (!mesh.isMesh) return;
    mesh.geometry.dispose();
    materials.add(mesh.material);
  });
  for (const material of materials) {
    material.uniforms?.printMap?.value.dispose();
    material.map?.dispose();
    material.dispose();
  }
  group.clear();
}

function align(button, row, lens) {
  const { g, halfWidth: w, halfHeight: h } = row;
  const a = g.localToWorld(vec(-w, h, .12)).project(lens);
  const b = g.localToWorld(vec(w, -h, .12)).project(lens);
  const bounds = [1 + a.x, 1 - a.y, b.x - a.x, a.y - b.y].map(n => Math.round(n * 5000) / 100 + '%');
  const key = bounds.join(' ');
  if (button.dataset.bounds === key) return;
  button.dataset.bounds = key;
  [button.style.left, button.style.top, button.style.width, button.style.height] = bounds;
}

// Selection and inspection repaint the existing keys. Only a change to
// a printed reading, public rival or fulfilled mark needs fresh geometry.
function faceKey(face) {
  if (!face?.tracks) return JSON.stringify(face?.rods);
  return JSON.stringify(face.tracks.map(p => [
    p.metric, p.name, p.nowText, p.dress === 'closed', p.floorText, p.fill, p.picture, p.beadInk,
    p.milestones.map(m => [m.text, m.at, m.off]),
    p.markers.filter(m => !m.you).map(m => [m.name, m.ink, m.figure, m.at]),
  ]));
}

export function milestoneRooms() {
  let scene, lens, fresco, axle, timber, turn, active, beforeWager;
  const sides = [];
  function setup(renderer) {
    scene = new T.Scene();
    scene.background = new T.Color('#172e69');
    lens = new T.PerspectiveCamera(24, 1.6, .5, 90);
    const table = new T.Scene();
    scene.add(table);
    axle = anchor(table);
    timber = box(axle, 0, 0, 0, 10.2, 4.7, .414, '#653226', .061, 'WOOD');
    fresco = veranda(scene, table, renderer);
    fresco.show(true);
  }
  return (root, { draw, play }) => {
    const side = root.id === 'abacus' ? 1 : 0;
    const body = root.querySelector('#' + root.id + '-body');
    let current;
    root.addEventListener('click', e => {
      if (e.target.closest('.mt-row,.mt-action,.mt-link')) play();
    }, true);
    new MutationObserver(draw).observe(body, { childList: true });
    return {
      show() {
        if (active === undefined) {
          turn = side;
          beforeWager = undefined;
        }
        if (!side) beforeWager = tableFaces.get(body)?.beads;
        active = side;
        current = undefined;
      },
      hide() {
        // Going straight to the reverse keeps the pivot. Coming from a
        // different room opens on the requested side without a stray flip.
        if (!document.querySelector('#abacus-overlay:not([hidden]),#wager-overlay:not([hidden])'))
          active = undefined;
      },
      render(renderer, time, look, dt) {
        if (!scene) setup(renderer);
        const face = tableFaces.get(body);
        if (current !== face || !face) {
          const old = sides[side];
          const data = face?.tracks ?? face?.rods;
          const key = faceKey(face);
          if (old && old.key !== key) {
            discard(old.group);
            sides[side] = undefined;
          }
          if (data && !sides[side]) {
            const group = anchor(axle, 0, 0, side ? -.299 : .227);
            if (side) group.rotation.x = Math.PI;
            const gain = Math.max(0, face.beads - (beforeWager ?? face.beads));
            const rows = side ? countingFace(group, data, face.home, gain, play) : wagerFace(group, data, draw);
            fresco.dress(group);
            const delay = turn !== side ? .54 : 0;
            sides[side] = { group, rows, key, started: time + delay };
          }
          if (side) beforeWager = undefined;
          current = face;
        }
        const reduced = dt === 1;
        turn = reduced || !face ? side : T.MathUtils.clamp(turn + (side ? 1 : -1) * dt * 1.65, 0, 1);
        const k = T.MathUtils.smootherstep(turn, 0, 1);
        const lift = Math.sin(k * Math.PI);
        axle.position.set(0, 1.954 + .077 * k + lift * 1.12, .267 - .054 * k);
        axle.rotation.x = -.765 - (Math.PI - .765) * k;
        const cosine = Math.cos(axle.rotation.x + .332);
        const moving = turn !== side;
        timber.visible = lift > .73;
        if (sides[0]) {
          sides[0].group.visible = !!face && cosine > -.18;
          sides[0].group.scale.set(.96, .96 - lift * .1, .961);
        }
        if (sides[1]) {
          const tall = Math.min(1.32, 1 + Math.max(0, sides[1].rows.length - 4) * .077);
          sides[1].group.visible = !!face && cosine < .18;
          sides[1].group.scale.set(1.086 + lift * .142, (1.086 + lift * .13) * tall, 1.086);
          sides[1].group.position.y = -1.81 * (tall - 1);
        }
        lens.aspect = innerWidth / innerHeight;
        const narrow = lens.aspect <= 1.08;
        lens.fov = 2 * Math.atan(.203 * Math.max(1, (narrow ? 1.358 : 1.558) / lens.aspect)) * 180 / Math.PI;
        if (narrow) {
          const offset = T.MathUtils.clamp(lens.aspect * .27 - .1, .04, .145);
          lens.setViewOffset(innerWidth, innerHeight, 0, innerHeight * offset, innerWidth, innerHeight);
        } else if (lens.view?.enabled) lens.clearViewOffset();
        lens.updateProjectionMatrix();
        lens.position.set(look.x * .815, 9.55 + look.y * .183, 22);
        lens.lookAt(0, 2.386, 0);
        lens.updateMatrixWorld();
        const model = sides[side];
        const progress = model && !reduced ? T.MathUtils.smootherstep(time - model.started, .03, .65) : 1;
        if (face && model) {
          model.rows.forEach((row, i) => {
            row.paint(i === face.selected, i === face.hover, progress, reduced);
            const b = face.buttons[i];
            b.hidden = moving;
            if (!moving) align(b, row, lens);
          });
        }
        fresco.move(time, 1 - k);
        fresco.expose(turn, moving || progress < 1);
        renderer.render(scene, lens);
      },
    };
  };
}
