import {
  T,
  anchor,
  bake,
  ball,
  box,
  curve,
  lathe,
  pin,
  plate,
  ring,
  rod,
  shape,
  tau,
} from '../court-of-seven/studio';
import { cumulus } from '../hermes-table/bay';
import { honey, gold, copper } from './regalia';

const plaster = '#ffdda5',
  sandstone = '#e89661',
  pale = '#ffefce',
  vermilion = '#db4324';

function pier(g, x, z) {
  const col = anchor(g, x, 0, z);
  box(col, 0, 4.36, 0, 1.775, 10.38, 1.78, plaster);
  for (const [w, y, h, c] of [
    [2.53, 0.24, 0.51, sandstone],
    [2.23, 0.868, 0.829, plaster],
    [2.41, 1.338, 0.18, pale],
    [1.94, 1.542, 0.21, sandstone],
    [2.06, 7.038, 0.51, sandstone],
    [2.35, 7.44, 0.32, plaster],
    [2.437, 7.74, 0.226, pale],
  ])
    box(col, 0, y, 0, w, h, w, c);
  for (const s of [-1, 1]) {
    const x = s * 0.781;
    pin(col, x, 4.23, 0.87, 0.37, 5.35, pale, 'MATTE', 20);
    pin(col, x, 1.64, 0.87, 0.46, 0.199, sandstone, 'MATTE');
    pin(col, x, 1.797, 0.87, 0.404, 0.116, plaster, 'MATTE');
    pin(col, x, 6.875, 0.87, 0.435, 0.183, sandstone, 'MATTE');
    pin(col, x, 7.156, 0.87, 0.531, 0.417, plaster, 'MATTE');
  }
}

function vault(g, z, w, h) {
  const arch = anchor(g, 0, h, z);
  const r = w / 2;
  // A thick arch with two narrow painted reveals on its intrados.
  for (const [d, radius, t, c] of [
    [0, r, 0.96, plaster],
    [0.93, r - 0.726, 0.128, sandstone],
    [0.91, r - 0.433, 0.17, pale],
    [1, r + 0.317, 0.164, sandstone],
  ]) {
    const rib = ring(arch, 0, 0, d, radius, t, c, 'MATTE', 64, Math.PI);
    rib.scale.z = d ? 1 : 1.32;
  }
  for (const s of [-1, 1]) {
    box(arch, s * r, -h / 2, 0, 1.95, h, 2.08, plaster);
    box(arch, s * r, 0, 0, 2.335, 0.36, 2.42, pale);
    box(arch, s * (r - 0.49), -h / 2, 1.015, 0.267, h, 0.151, sandstone);
  }
}

export function arcadeCourt(scene, paint, bases) {
  const sky = anchor(scene);
  const mat = new T.ShaderMaterial({
    vertexShader: `varying vec3 world;
    void main(){vec4 p=modelMatrix*vec4(position,1.); world=p.xyz; gl_Position=projectionMatrix*viewMatrix*p;}`,
    fragmentShader: `varying vec3 world;
     void main(){
       vec3 color=mix(vec3(.552,.599,.8),vec3(.072,.255,.592),smoothstep(-1.,13.4,world.y));
       gl_FragColor=vec4(color,1.);
     }`,
  });
  shape(scene, new T.PlaneGeometry(142, 75), mat, 0, 4, -59);
  cumulus(sky, 1.55, 0.17, -46.68, 7.377);
  cumulus(sky, -13.01, 0.1, -49.64, 4.244);
  cumulus(sky, 14.217, 0.4, -48.361, 3.52);
  bake(sky);
  paint.coat(sky, 'SKY');
  const space = anchor(scene);
  for (const sign of [-1, 1]) {
    for (let k = 0; k < 6; k++) {
      const z = -2.92 - 4.98 * k;
      pier(space, sign * 10.13, z);
      const a = anchor(space, sign * 10.13, 7.641, z - 2.49);
      a.rotation.y = Math.PI / 2;
      ring(a, 0, 0, 0, 2.49, 0.814, plaster, 'MATTE', 32, Math.PI);
      ring(a, 0, 0, -sign * 0.832, 2.487, 0.167, sandstone, 'MATTE', 32, Math.PI);
      box(space, sign * 10.13, 0.61, z - 2.49, 1.13, 1.22, 5.05, sandstone);
      box(space, sign * 10.13, 1.239, z - 2.49, 1.55, 0.21, 5.05, plaster);
    }
    box(space, sign * 12, 14, -15, 5.02, 9, 34, plaster);
    box(space, sign * 11, 1.4, -29, 10, 2.8, 1.76, sandstone);
    box(space, sign * 11, 2.9, -29, 10, 0.27, 2.02, pale);
  }
  vault(space, -21, 18.94, 7.36);
  vault(space, -26.38, 16.71, 6.1);
  // The carpet lies on each tread. The window light continues across its edges.
  box(space, 0, -0.316, -9.4, 44, 0.62, 41, plaster);
  for (let j = 0; j < 9; j++) {
    const y = 0.19 * j,
      z = j ? -9.46 - j * 0.743 : 0;
    if (j) box(space, 0, y - 0.136, z, 17.9, 0.27, 0.758, plaster);
    const depth = j ? 0.748 : 20.445;
    box(space, 0, y + 0.006, z, 5.52, 0.036, depth, vermilion, 0, 'RUG');
    for (const d of [-1, 1]) box(space, d * 2.58, y + 0.026, z, 0.053, 0.017, depth, '#ffac50', 0, 'RUG');
    if (j) box(space, 0, y - 0.095, z + 0.377, 5.52, 0.193, 0.021, '#a62d21', 0, 'RUG');
  }
  box(space, 0, 0.739, -24, 23, 1.56, 16.54, plaster);
  for (const x of [-4.13, -3.19, 3.19, 4.13]) {
    box(space, x, 3.848, -23.62, 0.598, 4.856, 0.865, plaster);
    box(space, x, 6.262, -23.62, 0.798, 0.26, 1.083, pale);
  }
  box(space, 0, 1.937, -22.41, 5.8, 1.14, 3.45, plaster);
  pin(space, 0, 2.86, -22.31, 1.012, 0.93, gold);
  const globe = anchor(space, 0, 4.46, -22.31);
  for (let i = 0; i < 4; i++) {
    const arm = ring(globe, 0, 0, 0, 1.43 + i * 0.035, 0.068, gold);
    arm.rotation.set(0.548 * i, 0.397 * i, 0.345);
  }
  ball(globe, 0, 0, 0, 0.58, 0.58, 0.58, honey, 'METAL');
  bake(space);
  paint.coat(space, 'PAVING', { bases: { value: bases } });
  return (t) => {
    sky.position.x = 0.66 * Math.sin(0.034 * t);
  };
}

// Each court keeps its own silhouette when the standings reorder.
function finial(g, id) {
  const top = anchor(g, 0, 0.245, -0.048);
  pin(top, 0, -0.032, 0, 0.152, 0.119, copper, 'METAL', 20, 0.086);
  switch (id % 6) {
    case 0:
      ring(top, 0, 0.265, 0, 0.243, 0.043, gold);
      ball(top, 0, 0.523, 0, 0.137, 0.14, 0.137, honey, 'METAL');
      break;
    case 1:
      plate(
        top,
        0,
        0,
        -0.061,
        [
          [-0.096, 0],
          [-0.106, 0.166],
          [-0.23, 0.113],
          [0, 0.68],
          [0.23, 0.113],
          [0.106, 0.166],
          [0.096, 0],
        ],
        gold,
        'METAL',
        0.123,
        0.026,
      );
      rod(top, [0, 0.069, 0.084], [0, 0.598, 0.084], 0.028, honey, 'METAL', 0.009);
      break;
    case 2: {
      const moon = [];
      for (let j = 0; j <= 28; j++) {
        const a = -2.28 + (4.56 * j) / 28;
        moon.push([Math.sin(a) * 0.302, 0.343 - Math.cos(a) * 0.302]);
      }
      for (let j = 0; j <= 24; j++) {
        const a = 1.95 - (3.9 * j) / 24;
        moon.push([Math.sin(a) * 0.232, 0.443 - Math.cos(a) * 0.232]);
      }
      plate(top, 0, 0, -0.041, moon, gold, 'METAL', 0.082, 0.013);
      break;
    }
    case 3:
      for (const d of [-1, 0, 1]) {
        const bud = anchor(top, d * 0.16, 0.108, 0);
        bud.rotation.z = -d * 0.371;
        lathe(
          bud,
          0,
          0,
          0,
          [
            [0.043, 0],
            [0.133, 0.116],
            [0.108, 0.249],
            [0.005, d ? 0.411 : 0.608],
          ],
          gold,
        );
      }
      break;
    case 4:
      ball(top, 0, 0.197, 0, 0.173, 0.213, 0.125, gold, 'METAL');
      curve(
        top,
        [
          [0.084, 0.199, 0],
          [0.146, 0.456, 0],
          [0.249, 0.488, 0],
        ],
        0.062,
        gold,
      );
      rod(top, [0.257, 0.493, 0], [0.355, 0.466, 0], 0.05, gold, 'METAL', 0.006);
      for (const d of [-1, 1])
        plate(
          top,
          0,
          0,
          -0.046,
          [
            [0.034, 0.143],
            [0.273, 0.27],
            [0.412, 0.602],
            [0.173, 0.497],
            [0.041, 0.301],
          ].map(([x, y]) => [x * d, y]),
          gold,
          'METAL',
          0.083,
          0.017,
        );
      break;
    default:
      pin(top, 0, 0.183, 0, 0.049, 0.314, gold, 'METAL', 6, 0.236);
      pin(top, 0, 0.496, 0, 0.236, 0.314, honey, 'METAL', 6, 0.008);
  }
}

export function standardPole(g, id, color) {
  const pole = anchor(g, 0, 0, -0.68);
  rod(g, [0, 0.011, -0.71], [0, 0.011, 0], 0.087, gold);
  pin(pole, 0, -3.52, 0, 0.068, 7.49, gold);
  pin(pole, 0, -6.738, 0, 0.108, 0.36, gold);
  const foot = anchor(pole, 0, -7.124, 0);
  lathe(
    foot,
    0,
    0,
    0,
    [
      [0, 0],
      [0.766, 0],
      [0.766, 0.162],
      [0.723, 0.213],
      [0.565, 0.215],
      [0.517, 0.264],
      [0.517, 0.317],
      [0.45, 0.375],
      [0, 0.375],
    ],
    plaster,
    'MATTE',
    32,
  );
  pin(foot, 0, 0.372, 0, 0.386, 0.074, honey);
  lathe(
    foot,
    0,
    0,
    0,
    [
      [0.344, 0.402],
      [0.259, 0.47],
      [0.173, 0.567],
      [0.145, 0.763],
      [0.181, 0.823],
      [0, 0.906],
    ],
    gold,
    'METAL',
  );
  finial(g, id);
  for (const side of [-1, 1]) {
    for (const x of [0.349, 1.048]) {
      const tab = anchor(g, x * side, 0, 0);
      box(tab, 0, -0.093, 0.014, 0.286, 0.226, 0.122, color, 0.029, 'CLOTH');
      pin(tab, 0, 0, 0, 0.086, 0.286, color, 'CLOTH').rotation.z = Math.PI / 2;
    }
  }
}
