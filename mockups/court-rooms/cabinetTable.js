import {
  T,
  anchor,
  bake,
  ball,
  box,
  lathe,
  pin,
  canvas,
  glow,
  picture,
  ring,
  star,
  tau,
  vec,
} from '../court-of-seven/studio';
import { interior, cast, shadowPrint } from './interior';
import { opaque } from '../hermes-table/paint';
import { bookcase } from './study';
import { pattern, writingKit } from './desk';
import { candle } from './cabinet';
import { paperRatio, stockHeight } from './cabinetCards';

const gilt = '#e0a254',
  brass = '#aa6632',
  wood = '#6d3329';

// Each point names a foot on the table, a projected height and the width
// available for its caption. A third piece comes forward between the pair.
export function setPlace(button, index, count, subject) {
  const wide = paperRatio(subject) > 1;
  const west = Math.ceil(count / 2);
  const side = index < west ? -1 : 1;
  const n = side < 0 ? west : count - west;
  const i = side < 0 ? index : index - west;
  const seats =
    count >= 5
      ? n === 3
        ? [
            [37.5, 35.9, 21, 19],
            [19.4, 35.9, 21, 16.4],
            [28, 69, 21, 30],
          ]
        : [
            [28, 35.9, 22, 32],
            [28, 69, 21, 32],
          ]
      : n === 2
        ? [
            [38, 62, 27, 18.3],
            [20.5, 45, 26.5, 16.5],
          ]
        : [[wide ? 32 : 29, 56, 33, wide ? 26 : 30]];
  const heroWidth = wide && count < 3 ? (count === 0 ? 46 : 38) : count >= 3 ? 23.5 : 29;
  const [dx, foot, h, w] = index < 0 ? [0, 62, 48, heroWidth] : seats[i];
  button.style.left = 50 + dx * side + '%';
  button.style.top = foot + '%';
  button.style.width = w + '%';
  button.style.setProperty('--card-height', h + 'cqh');
  button.style.setProperty('--i', index);
  button.dataset.rows = n;
}

function desk() {
  const g = new T.Group();
  const plane = (map, y, z, width, length) => {
    const m = opaque(g, 0, y, z, width, length, map);
    m.rotation.x = -Math.PI / 2;
    return m;
  };
  const timber = pattern(1536, 896, ['#482028', '#7d3c2b', '#562329', '#733727', '#4e2023'], true);
  plane(timber, -0.074, -2.77, 24, 16.95);
  const felt = pattern(1600, 1280, ['#20194f', '#3c358f', '#4a45a0', '#323288', '#181741']);
  const p = felt.image.getContext('2d');
  const wash = p.createLinearGradient(0, 0, 0, 1280);
  wash.addColorStop(0, '#0f081667');
  wash.addColorStop(0.52, '#15092300');
  wash.addColorStop(1, '#100d256b');
  p.fillStyle = wash;
  p.fillRect(0, 0, 1600, 1280);
  p.fillStyle = '#eec78072';
  for (let i = 0; i < 500; i++) p.fillRect((i * 97.33) % 1600, (i * i * 121.1) % 1280, 1.5, 1.5);
  plane(felt, 0, -2.55, 21, 13.14).userData.ground = 'LINEN';
  for (const side of [-1, 1]) {
    for (const dz of [0, 0.068]) {
      box(g, 0, 0.006, side * (6.5 - dz) - 2.55, 20.87 - dz * 2, 0.011, 0.019, gilt, 0, 'METAL');
      box(g, side * (10.43 - dz), 0.006, -2.55, 0.019, 0.011, 13 - dz * 2, gilt, 0, 'METAL');
    }
    box(g, side * 10.57, 0.02, -2.33, 0.14, 0.21, 13.96, wood, 0.035, 'WOOD');
    box(g, side * 10.57, 0.127, -2.33, 0.037, 0.026, 13.93, gilt, 0, 'METAL');
    box(g, side * 11.82, -0.03, -2.85, 0.43, 0.45, 16.65, wood, 0.074, 'WOOD');
  }
  for (const z of [-9.2, 4.105]) {
    box(g, 0, 0.012, z, 21.28, 0.22, 0.16, wood, 0.03, 'WOOD');
    box(g, 0, 0.125, z, 21.24, 0.026, 0.026, gilt, 0, 'METAL');
  }
  box(g, 0, -0.11, 5.87, 24, 0.34, 0.32, wood, 0.057, 'WOOD');
  box(g, 0, 0.056, 5.83, 24, 0.025, 0.029, gilt, 0, 'METAL');
  box(g, 0, -0.38, 5.6, 24, 0.61, 0.6, '#391321', 0.04, 'WOOD');
  // The reading strip occupies the front edge. Let its trim catch the light.
  for (const side of [-1, 1]) {
    const end = anchor(g, side * 6.22, -0.047, 4.97);
    end.rotation.x = -Math.PI / 2;
    for (const r of [0.29, 0.37]) ring(end, 0, 0, 0, r, 0.018, brass);
    star(end, 0, 0, 0.032, 0.48, gilt, 8, 0.36);
    for (let i = 1; i <= 5; i++) star(end, -side * (0.58 + i * 0.105), 0, 0, 0.048, gilt, 4);
    const glowPool = glow(g, side * 9.86, 0.03, -6.8, 8.8, 10, '#ff7b28', 0.39);
    glowPool.rotation.x = -Math.PI / 2;
  }
  bake(g);
  readingLight(g);
  return g;
}

function readingLight(g) {
  interior(g, [1, 1.68, -0.61, -0.85], 5.34, 0.17);
}

// Leave the rear ledge for tall cards. The instruments stand at the front corners.
function treasures(g) {
  for (const s of [-1, 1]) {
    const shade = glow(g, s * 7, 0.019, 2.14, 2.6, 2.1, '#0a0824', 0.94, false);
    shade.rotation.x = -Math.PI / 2;
  }
  const globe = anchor(g);
  globe.scale.setScalar(0.86);
  lathe(
    globe,
    0,
    0,
    0,
    [
      [0, 0],
      [0.52, 0],
      [0.49, 0.1],
      [0.21, 0.23],
      [0.082, 0.37],
      [0.05, 0.66],
      [0, 0.66],
    ],
    gilt,
  );
  const frame = anchor(globe, 0, 1.38, 0);
  frame.rotation.z = -0.42;
  pin(frame, 0, 0, 0, 0.034, 1.93, gilt);
  ring(frame, 0, 0, 0, 0.82, 0.067, brass);
  ring(frame, 0, 0, 0, 0.777, 0.047, gilt).rotation.x = 1.46;
  ring(frame, 0, 0, 0, 0.734, 0.037, gilt).rotation.y = 1.15;
  ball(frame, 0, 0, 0, 0.311, 0.311, 0.311, '#2643a0');
  const goblet = anchor(g);
  goblet.scale.setScalar(0.86);
  lathe(
    goblet,
    0,
    0,
    0,
    [
      [0, 0],
      [0.51, 0],
      [0.51, 0.085],
      [0.21, 0.19],
      [0.113, 0.4],
      [0.075, 0.76],
      [0.192, 0.89],
      [0.104, 1.024],
      [0.31, 1.18],
      [0.48, 1.34],
      [0.554, 1.6],
      [0.58, 2],
      [0.52, 2],
      [0.43, 1.56],
      [0, 1.31],
    ],
    gilt,
  );
  for (let i = 0; i < 9; i++) {
    const a = (i * tau) / 9;
    ball(
      goblet,
      Math.sin(a) * 0.547,
      1.74,
      Math.cos(a) * 0.547,
      0.093,
      0.125,
      0.093,
      i % 2 ? '#c92517' : '#244199',
    );
  }
  for (const [side, item] of [
    [-1, globe],
    [1, goblet],
  ]) {
    const map = shadowPrint(item, Math.PI / 2);
    item.position.set(side * 7, 0, 2.14);
    const ground = anchor(g, side * 7, 0.016, 2.14);
    ground.rotation.x = -Math.PI / 2;
    cast(ground, 0, 0, 0, 0.82, map, 0.4);
  }
}
function lights() {
  const g = new T.Group();
  for (const s of [-1, 1]) {
    // Behind even the back row of a full six-card spread.
    const cluster = anchor(g, s * 11.45, 0, -9.61);
    cluster.scale.setScalar(1.45);
    candle(cluster, 0, 0, s < 0 ? 1.98 : 1.54);
    candle(cluster, s * 0.27, 0.86, 0.53);
    glow(cluster, 0, 2.1, 0.2, 5.1, 5.8, '#ff7626', 0.47);
    candle(cluster, -s * 0.41, 0.09, s > 0 ? 0.79 : 1.01);
  }
  bake(g);
  readingLight(g);
  return g;
}

// Both impressions use the same geometry and illuminated ink on the felt.
function makeRings(parent) {
  const map = canvas(768, 192, (p) => {
    p.translate(384, 96);
    p.strokeStyle = '#91ffeb';
    p.shadowColor = '#22f6cc';
    p.shadowBlur = 12;
    p.lineWidth = 6;
    p.beginPath();
    p.ellipse(0, 0, 352, 80, 0, 0, tau);
    p.stroke();
    p.lineWidth = 3;
    for (const a of [0, Math.PI]) {
      p.beginPath();
      p.ellipse(0, 0, 371, 91, 0, a - 0.84, a + 0.84);
      p.stroke();
    }
  });
  const partner = picture(parent, 0, 0.048, 0, 1, 1, map);
  partner.rotation.x = -Math.PI / 2;
  partner.renderOrder = 3;
  const center = partner.clone();
  parent.add(center);
  return { center, partner };
}

const fov = 28;
const length = 5 / Math.tan((fov * Math.PI) / 360);
const pitch = 0.41;
const table = new T.Plane(vec(0, 1, 0), 0);
export function cardRoom(scene) {
  const camera = new T.PerspectiveCamera(fov, 1, 0.25, 88);
  const target = vec(0, 1.36, 0);
  camera.position.set(0, target.y + length * Math.sin(pitch), length * Math.cos(pitch));
  camera.lookAt(target);
  camera.updateMatrixWorld();
  const background = new T.Group();
  const shelf = bookcase(background);
  shelf.position.set(0, -1, -13.8);
  shelf.scale.setScalar(1.74);
  readingLight(shelf);
  const gauze = canvas(128, 320, (p, w, h) => {
    const v = p.createLinearGradient(0, 0, 0, h);
    v.addColorStop(0, '#10081caa');
    v.addColorStop(0.68, '#180f2357');
    v.addColorStop(1, '#150c206e');
    p.fillStyle = v;
    p.fillRect(0, 0, w, h);
  });
  picture(background, 0, 5, -10.55, 85, 15, gauze);
  const top = desk(),
    lamps = lights(),
    rings = makeRings(background);
  const ornaments = anchor(background);
  treasures(ornaments);
  bake(ornaments);
  readingLight(ornaments);
  const quill = anchor(background);
  writingKit(quill, 0, 0, 1.73);
  bake(quill);
  readingLight(quill);
  quill.rotation.order = 'YXZ';
  quill.rotation.x = -Math.PI / 2;
  quill.rotation.y = 0.78;
  background.add(top, lamps);
  const ray = new T.Raycaster();
  let inspected;
  function arrange(area, count, active) {
    rings.center.visible = rings.partner.visible = false;
    inspected = active;
    if (!background.parent) scene.add(background);
    const aspect = area.width / area.height;
    camera.aspect = aspect;
    camera.updateProjectionMatrix();
    // Preserve the depth of the desk and the camera tilt at any window size.
    top.scale.x = lamps.scale.x = aspect / 1.73;
    ornaments.visible = count <= 4;
    // When companions use the outside seats, bring the small instruments
    // forward into the space below the inside pair of captions.
    const scale = count > 2 ? 0.43 : 1;
    ornaments.scale.set(top.scale.x * scale, scale, scale);
    ornaments.position.z = count > 2 ? 2.17 : 0;
    shelf.scale.x = 1.74 * top.scale.x;
    quill.visible = count < 2;
    quill.position.set((count ? 2.66 : 3) * aspect, -0.187, -1.71);
  }
  function locate(x, y) {
    ray.setFromCamera(new T.Vector2(2 * x - 1, 1 - 2 * y), camera);
    return ray.ray.intersectPlane(table, new T.Vector3());
  }
  function seat(o, rect, area, ease, origin) {
    const { frame, hero, piece, k } = o;
    const x = (rect.left + rect.width / 2 - area.left) / area.width;
    const y = (rect.bottom - area.top) / area.height;
    const base = locate(x, y);
    const distance = -base.clone().applyMatrix4(camera.matrixWorldInverse).z;
    const unit = (10 * distance) / (length * area.height);
    const ratio = paperRatio(o.button.dataset.form);
    const fit = ratio >= 1 ? (hero ? 0.95 : 0.87) / ratio : hero ? 1.055 : 1.03;
    const size =
      Math.min((rect.height * 0.885) / stockHeight(o.button.dataset.form), rect.width * fit) * unit;
    const side = Math.sign(0.5 - x);
    frame.position.copy(base);
    frame.scale.setScalar(size);
    frame.rotation.y = hero
      ? ratio > 1
        ? -0.045
        : -0.082
      : side * ((ratio > 1 ? 0.055 : 0.15) + Math.abs(x - 0.5) * 0.83);
    if (!hero) frame.position.x -= side * ease * 0.39 * size;
    if (inspected && (hero || inspected === o.button)) {
      const rim = hero ? rings.center : rings.partner;
      const radius = size * o.plinth.scale.x * 0.59;
      rim.position.set(frame.position.x, 0.048, frame.position.z);
      rim.scale.set((radius * 768) / 352, size * 0.74, 1);
      rim.visible = true;
    }
    piece.position.set(0, 0.112 + k * 0.048, 0.016 * k + 0.061 * ease);
    piece.rotation.set(-0.183 - 0.026 * k, (hero ? 0.065 : side * -0.094) * k, 0);
    if (ease > 0) {
      const start = hero && origin;
      if (start) {
        // Travel in the composited image plane from the chosen shelf or stand.
        const sx = (start.left + 0.5 * start.width - area.left) / area.width;
        const sy = (start.bottom - area.top) / area.height;
        // A card picked up near the front rail has to clear the felt.
        const depth = locate(sx, Math.max(0.63, sy)).project(camera).z;
        const from = vec(2 * sx - 1, 1 - 2 * sy, depth).unproject(camera);
        piece.position.lerp(frame.worldToLocal(from), ease);
        piece.scale.setScalar(1 - ease * (1 - Math.min(1, (start.height * unit) / size)));
      } else {
        piece.position.y += 0.075 * ease;
      }
      piece.position.y += 0.42 * ease * (1 - ease);
      piece.rotation.x -= 0.73 * ease;
      piece.rotation.y += 0.47 * ease * (side || -1);
    } else piece.scale.setScalar(1);
  }
  return { arrange, seat, camera };
}
