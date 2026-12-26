// The leader pieces and strings are measured in the same units as the
// register next to the table. +z points towards the viewer.
import { T, anchor, bake, ball, canvas, glow, lathe, pin, ring, shape } from '../../mockups/court-of-seven/studio';
import { cast, interior, shadowPrint } from '../../mockups/court-rooms/interior';
import { portraitCarving } from '../../mockups/court-rooms/courtEffigy';
import { DIPLOMACY_PORTRAITS } from '../ui/diplomacyPortraits';

const honey = '#f6b858',
  gold = '#ffc867',
  walnut = '#743524';
const tilt = 0.45;

// One continuous cloth with a little light from the candles at the left.
// Keep the middle clear so every coloured stroke means a real relationship.
export function baize(parent) {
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
    const edge = p.createLinearGradient(w - 110, 0, w, 0);
    edge.addColorStop(0, '#100f1e00');
    edge.addColorStop(0.72, '#090c2044');
    edge.addColorStop(1, '#07091899');
    p.fillStyle = edge;
    p.fillRect(w - 110, 0, 110, h);
    p.strokeStyle = '#bc98616e';
    p.lineWidth = 2;
    p.setLineDash([6, 6]);
    p.beginPath();
    p.moveTo(w - 12, 0);
    p.lineTo(w - 12, h);
    p.stroke();
  });
  const cloth = shape(g, new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({ map: texture }), 0, 0, 0);
  cloth.userData.ground = 'CHART';
  interior(g, [0, 0, 0, 1], 0.5, 0.32);
  return g;
}

function hoop(g, y, r, t, color) {
  ring(g, 0, y, 0, r, t, color, 'METAL', 44).rotation.x = Math.PI / 2;
}

// Painted profile on a turned foot in the civilization's colours. The brass
// outline and painting share the trade room's die cut, without the halo.
export function leaderPiece(parent, player, draw) {
  const root = anchor(parent),
    figure = anchor(root),
    foot = anchor(figure);
  const hasPortrait = Object.hasOwn(DIPLOMACY_PORTRAITS, player.leader);
  lathe(
    foot,
    0,
    0,
    0,
    [
      [0, 0],
      [0.675, 0],
      [0.72, 0.044],
      [0.72, 0.12],
      [0.66, 0.16],
      [0.64, 0.226],
      [0.574, 0.254],
      [0.51, 0.29],
      [0.444, 0.35],
      [0.414, 0.432],
      [0.45, 0.46],
      [0, 0.46],
    ],
    walnut,
    'WOOD',
    40,
  );
  pin(foot, 0, 0.194, 0, 0.686, 0.122, player.color, 'MATTE', 48, 0.641);
  hoop(foot, 0.09, 0.712, 0.024, honey);
  hoop(foot, 0.25, 0.644, 0.018, honey);
  pin(foot, 0, 0.458, 0, 0.505, 0.082, honey, 'METAL', 40);
  pin(foot, 0, 0.515, 0, 0.472, 0.065, player.color, 'MATTE', 40);
  // A small brass fastening on the front of each stand.
  ball(foot, 0, 0.194, 0.675, 0.085, 0.084, 0.04, honey, 'METAL');
  ball(foot, 0, 0.194, 0.705, 0.051, 0.05, 0.027, player.secondary || gold);
  interior(bake(foot), [0.55, 0.38, 0, 1], 4.5, 0.68);
  const bust = anchor(figure, 0, 0.52, 0);
  if (hasPortrait) {
    const carving = anchor(bust);
    portraitCarving(carving, player.leader, draw);
    carving.scale.set(0.262, 0.262, 0.91);
    interior(bake(bust), [0.53, 0.39, 0, 0.1], 4.5, 0.92);
  }
  // The shadow stays on the cloth even when the figure turns towards you.
  const shadow = cast(root, 0, 0, -0.96, 1, shadowPrint(figure, tilt), 0.48);
  shadow.scale.x = 0.77;
  shadow.position.x = 0.77;
  shadow.renderOrder = -4;
  glow(root, 0.035, -0.05, -0.92, 2.4, 1.28, '#100d1e', 0.98, false).renderOrder = -3;
  const trim = anchor(figure);
  hoop(trim, 0.047, 0.782, 0.03, '#ffd378');
  hoop(trim, 0.058, 0.748, 0.049, honey);
  interior(bake(trim));
  return { root, figure, bust, trim, hasPortrait };
}

export function arrangePiece(piece, rect, center, selected, hot, look) {
  const { root, figure, bust, trim } = piece;
  const { x, y, h } = rect;
  const scale = h / 2.13;
  const baseY = y - h * 0.342;
  root.position.set(x, baseY, 0);
  root.scale.setScalar(scale);
  figure.rotation.x = tilt;
  trim.visible = selected;
  // Both sides face into the table. Only the portrait pivots on hover,
  // leaving the strings and the clickable area anchored to its foot.
  const side = x < center - 3 ? 1 : -1;
  bust.scale.x = -side;
  bust.rotation.y = side * (0.21 - 0.14 * hot) + look.x * 0.08;
  bust.rotation.x = -0.34 + look.y * 0.041;
  bust.position.y = 0.515 + 0.053 * hot;
  return { x, y: baseY + h * 0.033, r: scale * (selected ? 0.82 : 0.732) };
}

const threads = { alliance: '#ffd371', friends: '#67ebca', war: '#ff6a54', truce: '#d9b2fb' };
function yarn(kind) {
  const texture = canvas(128, 64, (p, w, h) => {
    p.fillStyle = threads[kind];
    p.fillRect(0, 0, w, h);
    p.strokeStyle = '#3014204c';
    p.lineWidth = 5;
    for (let x = -64; x < 192; x += 32) {
      p.beginPath();
      p.moveTo(x, 0);
      p.lineTo(x + 54, 64);
      p.stroke();
    }
    if (kind === 'truce' || kind === 'war') {
      p.fillStyle = kind === 'truce' ? '#57455f' : '#a92925';
      p.fillRect(0, 0, kind === 'truce' ? 46 : 17, h);
    }
  });
  texture.wrapS = T.RepeatWrapping;
  return texture;
}

// Each string is a tube with a shallow bend and two brass pins. Bake the
// bend only when the endpoints move, including on a resize or a new deal.
export function cord(parent, kind) {
  const root = anchor(parent);
  const texture = yarn(kind);
  const thread = new T.MeshBasicMaterial({ map: texture, transparent: true });
  const dark = new T.MeshBasicMaterial({ color: '#0a0815', transparent: true, opacity: 0.68 });
  const shine = new T.MeshBasicMaterial({ color: '#ffffde', transparent: true, opacity: 0.46 });
  const rope = anchor(root);
  const pins = [0, 1].map(() => {
    const g = anchor(root);
    ball(g, 0, 0, 0, 1, 0.88, 1, '#bd732c', 'METAL', 12);
    ball(g, -0.17, 0.2, 0.31, 0.74, 0.66, 0.81, gold, 'METAL', 12);
    interior(bake(g));
    return g;
  });
  let signature;
  function place(a, b, emphasis, dim) {
    const dx = b.x - a.x,
      dy = b.y - a.y;
    const distance = Math.hypot(dx, dy);
    const radius = Math.max(1.7, Math.min(a.r, b.r) * 0.067);
    const key = [a.x, a.y, a.r, b.x, b.y, b.r].join('/');
    thread.opacity = dim ? 0.29 : 1;
    dark.opacity = dim ? 0.25 : 0.66;
    shine.opacity = dim ? 0.1 : 0.43;
    root.position.z = emphasis ? -104 : -128;
    if (key === signature) return;
    signature = key;
    const direction = dx < 0 ? -1 : 1;
    const sag = Math.min(32, distance * 0.094);
    // Use separate knots on the side of the base facing the other court.
    const point = (piece, end) => {
      const sign = end ? -1 : 1;
      const x = piece.x + (sign * piece.r * 1.02 * dx) / distance;
      const y = piece.y + (sign * piece.r * 0.49 * dy) / distance;
      pins[end].position.set(x, y, 5);
      pins[end].scale.setScalar(radius * 1.92);
      return new T.Vector3(x, y, 0);
    };
    const start = point(a, 0),
      end = point(b, 1);
    const mid = start.clone().lerp(end, 0.5);
    mid.y -= sag;
    mid.x += ((sag * dy) / distance) * direction;
    mid.z = -9;
    const path = new T.QuadraticBezierCurve3(start, mid, end);
    texture.repeat.x = path.getLength() / (radius * 6);
    for (const part of rope.children) part.geometry.dispose();
    rope.clear();
    const stroke = (width, material, x, y, z, order) => {
      const mesh = shape(rope, new T.TubeGeometry(path, 36, width, 8, false), material, x, y, z);
      mesh.renderOrder = order;
    };
    stroke(radius * 1.23, dark, 1, -2.4, -3, -2);
    stroke(radius, thread, 0, 0, 0, -1);
    stroke(radius * 0.23, shine, -0.41, 0.44, radius * 0.94, 0);
  }
  return { root, kind, place };
}
