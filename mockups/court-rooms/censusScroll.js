// The presswork is ten units wide. The height comes from the actual type,
// so the lower spindle follows every frame of the unroll and every reflow.
import { T, anchor, bake, ball, canvas, lathe, pin, plate, ring, star, tau } from '../court-of-seven/studio';
import { brush } from '../hermes-table/paint';
import { interior } from './interior';

const gold = '#e39c38',
  lapis = '#233c89',
  wax = '#b12612';
const radius = 0.23;

function spindle() {
  const g = new T.Group();
  function band(x, r, width, c, finish) {
    pin(g, x, 0, 0, r, width, c, finish, 28).rotation.z = Math.PI / 2;
  }
  // Enamel with gilded stars inlaid around the drum. They travel around
  // its circumference with the paper as the lower spindle turns.
  band(0, radius, 10.12, lapis, 'GEM');
  for (let i = -17; i <= 17; i++) {
    for (let j = 0; j < 5; j++) {
      const a = (j * tau) / 5;
      const cell = anchor(g, i * 0.27, Math.sin(a) * (radius - 0.005), Math.cos(a) * (radius - 0.005));
      cell.rotation.x = -a;
      if (i % 2) ball(cell, 0, 0, 0, 0.023, 0.023, 0.013, gold, 'METAL', 6);
      else star(cell, 0, 0, 0, i % 4 ? 0.061 : 0.089, gold);
    }
  }
  for (const s of [-1, 1]) {
    band(s * 4.78, 0.238, 0.035, gold);
    band(s * 4.94, 0.259, 0.188, gold);
    band(s * 4.94, 0.265, 0.091, '#ad341b', 'GEM');
    const cap = anchor(g, s * 5, 0, 0);
    cap.rotation.z = (-s * Math.PI) / 2;
    lathe(
      cap,
      0,
      0,
      0,
      [
        [0.28, 0],
        [0.32, 0.03],
        [0.32, 0.09],
        [0.25, 0.125],
        [0.23, 0.19],
        [0.158, 0.23],
        [0.158, 0.37],
        [0.24, 0.405],
        [0.24, 0.45],
        [0.18, 0.486],
        [0.241, 0.59],
        [0.24, 0.65],
        [0.09, 0.817],
        [0, 0.84],
      ],
      gold,
      'METAL',
      12,
    );
    band(s * 5.3, 0.176, 0.115, '#713723', 'WOOD');
    band(s * 5.12, 0.282, 0.046, gold);
    band(s * 5.61, 0.251, 0.12, lapis, 'GEM');
  }
  interior(bake(g));
  return g;
}

function seal() {
  const group = new T.Group();
  // Two cut ends of silk disappear under the impression in the wax.
  for (const s of [-1, 1]) {
    const tail = anchor(group);
    tail.rotation.z = 0.28 * s;
    plate(
      tail,
      0,
      0,
      0,
      [
        [-0.166, 0],
        [-0.166, -0.87],
        [0, -0.715],
        [0.166, -0.87],
        [0.166, 0],
      ],
      '#ae2316',
      'MATTE',
    );
    plate(
      tail,
      0,
      0,
      0.033,
      [
        [0.12 * s, -0.1],
        [0.12 * s, -0.77],
        [0.096 * s, -0.742],
        [0.096 * s, -0.1],
      ],
      gold,
      'METAL',
    );
  }
  const edge = Array.from({ length: 52 }, (_, i) => {
    const a = (tau * i) / 52,
      r = 0.386 + 0.017 * Math.sin(9 * a) + 0.009 * Math.sin(17 * a);
    return [Math.cos(a) * r, Math.sin(a) * r];
  });
  plate(group, 0, 0, 0.042, edge, wax, 'GEM', 0.05, 0.026);
  ring(group, 0, 0, 0.094, 0.316, 0.047, '#df3622', 'GEM', 28);
  ring(group, 0, 0, 0.104, 0.268, 0.015, gold);
  star(group, 0, 0, 0.114, 0.213, gold, 8, 0.51);
  ball(group, 0, 0, 0.13, 0.089, 0.089, 0.031, '#ffbc54', 'METAL');
  interior(bake(group));
  return group;
}

function parchment() {
  const map = canvas(1280, 1100, (p, w, h) => {
    const light = p.createLinearGradient(0, 0, w, h * 0.22);
    for (const [pos, c] of [
      [0, '#bb713d'],
      [0.046, '#ebbf81'],
      [0.16, '#ffebbd'],
      [0.52, '#fff1ce'],
      [0.84, '#f6d8a1'],
      [1, '#e2ae66'],
    ])
      light.addColorStop(pos, c);
    p.fillStyle = light;
    p.fillRect(0, 0, w, h);
    for (const x of [0, w - 30]) {
      p.fillStyle = '#994523';
      p.fillRect(x, 0, 30, h);
      p.fillStyle = '#ffc667';
      p.fillRect(x + 3, 0, 24, h);
      p.fillStyle = '#6c2823';
      p.fillRect(x + 7, 0, 16, h);
      p.fillStyle = '#eba448';
      for (let y = 0; y < h; y += 36) {
        p.beginPath();
        p.moveTo(x + 15, y);
        p.lineTo(x + 20, y + 8);
        p.lineTo(x + 15, y + 17);
        p.lineTo(x + 10, y + 8);
        p.fill();
      }
    }
    const fold = p.createLinearGradient(0, 0, 0, h);
    for (const [pos, c] of [
      [0, '#391331d9'],
      [0.1, '#45182900'],
      [0.86, '#67342800'],
      [0.945, '#c1844545'],
      [0.965, '#ffe2a6'],
      [1, '#7f4028'],
    ])
      fold.addColorStop(pos, c);
    p.fillStyle = fold;
    p.fillRect(0, 0, w, h);
    brush(p, 0.42);
  });
  const mesh = new T.PlaneGeometry(10, 1, 20, 48);
  const pos = mesh.getAttribute('position');
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i),
      y = pos.getY(i);
    pos.setZ(i, 0.2 * Math.pow(y * 2, 10) + 0.028 * Math.sin(x * 1.7 + y * 2));
    pos.setX(i, x + 0.006 * x * Math.cos(y * 10 + x));
  }
  mesh.computeVertexNormals();
  return new T.Mesh(mesh, new T.MeshBasicMaterial({ map }));
}

export function censusScroll(scroll) {
  const scene = new T.Scene();
  const camera = new T.OrthographicCamera(0, 1, 0, -1, 1, 500);
  camera.position.z = 250;
  const roll = anchor(scene);
  const sheet = parchment(),
    top = spindle(),
    bottom = top.clone(),
    stamp = seal();
  roll.add(sheet, top, bottom, stamp);
  stamp.rotation.z = -0.14;
  stamp.rotation.x = 0.12;
  const rod = scroll.querySelector('.census-rod');
  const paper = scroll.querySelector('.census-paper');
  const wrap = scroll.querySelector('.census-wrap');
  return (renderer) => {
    const { left, top: y, width, height } = scroll.getBoundingClientRect();
    if (!width) return;
    const scale = width / 10;
    const length = (height - rod.offsetHeight) / scale;
    roll.position.set(left + width / 2, -y - height / 2, 0);
    roll.scale.setScalar(scale);
    sheet.scale.y = length;
    top.position.set(0, length / 2, 0.27);
    bottom.position.set(0, -length / 2, 0.27);
    // Finish with the stars facing the reader, irrespective of page length.
    const remaining =
      Math.min(paper.offsetHeight, parseFloat(getComputedStyle(wrap).maxHeight)) - wrap.offsetHeight;
    bottom.rotation.x = -remaining / (scale * radius);
    stamp.position.set(-3.97, -length / 2 - 0.083, 0.56);
    camera.right = innerWidth;
    camera.bottom = -innerHeight;
    camera.updateProjectionMatrix();
    const alpha = renderer.getClearAlpha();
    renderer.setClearAlpha(0);
    renderer.render(scene, camera);
    renderer.setClearAlpha(alpha);
  };
}
