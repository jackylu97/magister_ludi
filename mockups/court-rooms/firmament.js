import {
  T,
  anchor,
  ball,
  bake,
  canvas,
  glow,
  lathe,
  pin,
  ring,
  rod,
  star,
  tau,
} from '../court-of-seven/studio';
import { brush } from '../hermes-table/paint';
import { interior } from './interior';

function sequence(seed) {
  return () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
}

// A single painted sky behind the instruments. Coordinates are in the same
// units as the models, with the origin directly behind the exhibit.
function sky(open, chart = false) {
  const random = sequence(7611);
  return canvas(3584, 1792, (p) => {
    p.scale(112, 112);
    p.translate(open ? 21 : 11, 8);
    const disk = (x, y, r, color) => {
      p.fillStyle = color;
      p.beginPath();
      p.arc(x, y, r, 0, tau);
      p.fill();
    };
    const stroke = (x, y, r, color, thickness = 0.012) => {
      p.strokeStyle = color;
      p.lineWidth = thickness;
      p.beginPath();
      p.arc(x, y, r, 0, tau);
      p.stroke();
    };
    const line = (x, y, u, v, color, w = 0.011) => {
      p.strokeStyle = color;
      p.lineWidth = w;
      p.beginPath();
      p.moveTo(x, y);
      p.lineTo(u, v);
      p.stroke();
    };
    function spark(x, y, r, color) {
      p.fillStyle = color;
      p.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = (i * tau) / 8,
          k = i % 2 ? r * 0.25 : r;
        p.lineTo(x + Math.sin(a) * k * 0.76, y + Math.cos(a) * k);
      }
      p.fill();
    }
    const night = p.createRadialGradient(0, -0.4, 0, 0, 0, 11.4);
    const colours = chart
      ? ['#5268a8', '#274882', '#1f3979', '#19295b', '#171e47', '#0a102c']
      : ['#6475ae', '#334e98', '#1a3278', '#121d4a', '#0b1233', '#0a102c'];
    colours.forEach((c, i) => night.addColorStop(i / 5, c));
    p.fillStyle = night;
    p.fillRect(-22, -8, 44, 16);
    if (chart) p.globalAlpha = 0.8;
    for (let i = 0; i < 1420; i++) {
      const x = random() * 33 - 19,
        y = random() * 15 - 7.5;
      if (open && x < -4.6 && Math.abs(y) < 3.6 && random() < 0.8) continue;
      disk(x, y, 0.003 + random() * 0.013, random() > 0.35 ? '#ffe2a8a6' : '#ede3ff60');
      if (i % 39 === 0) spark(x, y, 0.043 + random() * 0.049, '#ffdb88');
    }
    for (const [x, y, scale] of [
      [-4.87, -3.38, 0.56],
      [3.58, -3.77, 0.68],
      [-10.8, 3, 0.81],
      [4.56, 1.5, 0.8],
    ]) {
      let a = x,
        b = y;
      for (let i = 0; i < 6; i++) {
        const u = a + (0.33 + random()) * scale,
          v = b + (random() - 0.48) * scale * 1.64;
        line(a, b, u, v, '#ffdfa34a');
        spark(a, b, (i % 3 ? 0.055 : 0.13) * scale, '#ffdb88');
        a = u;
        b = v;
      }
      spark(a, b, 0.088, '#ffe6ad');
    }
    const cy = open ? -1.4 : -0.16;
    if (open) {
      const light = p.createRadialGradient(0, cy, 1.65, 0, cy, 4.05);
      light.addColorStop(0, '#ffa94885');
      light.addColorStop(0.4, '#e979463b');
      light.addColorStop(1, '#f37c3000');
      disk(0, cy, 4.05, light);
      for (let i = 0; i < 120; i++) {
        const a = (i * tau) / 120,
          d = i % 10 === 0 ? 3.36 : i % 5 === 0 ? 2.98 : i % 2 ? 2.3 : 2.61;
        const x = Math.sin(a),
          y = Math.cos(a);
        p.beginPath();
        p.moveTo(x * d, cy + y * d);
        p.lineTo(x * 1.84 - y * 0.028, cy + y * 1.84 + x * 0.028);
        p.lineTo(x * 1.84 + y * 0.028, cy + y * 1.84 - x * 0.028);
        p.fillStyle = i % 5 === 0 ? '#ffdc85de' : '#ffb45e93';
        p.fill();
      }
      const solar = p.createLinearGradient(0, cy - 1.91, 0, cy + 1.91);
      solar.addColorStop(0, '#fff4ab');
      solar.addColorStop(0.36, '#ffbf52');
      solar.addColorStop(0.76, '#ff6437');
      disk(0, cy, 1.91, solar);
      stroke(0, cy, 1.934, '#ffefb4', 0.025);
      stroke(0, cy, 2.025, '#ffdf7c');
    }
    const r = open ? 3.945 : 4.26;
    for (const radius of [r, r + 0.095, r + 0.59]) stroke(0, -0.12, radius, '#ffc96491');
    for (let i = 0; i < 180; i++) {
      const a = (i * tau) / 180,
        x = Math.sin(a),
        y = Math.cos(a),
        d = i % 5 ? 0.075 : 0.192;
      line(x * (r + 0.11), y * (r + 0.11) - 0.12, x * (r + d + 0.11), y * (r + d + 0.11) - 0.12, '#ffdc88a5');
      if (i % 15 === 0) {
        const u = x * (r + 0.59),
          v = y * (r + 0.59) - 0.12;
        disk(u, v, 0.125, '#213779');
        stroke(u, v, 0.135, '#ffcf77');
        spark(u, v, 0.103, '#ffce75');
      }
    }
    if (chart) {
      // Keep the orbits and eclipse on the painted sky, behind the live chart.
      p.globalAlpha = 1;
      p.save();
      p.translate(0, -0.12);
      p.rotate(-0.32);
      const ink = '#eac8b52b';
      for (const radius of [2.7, 5.55, 7.95, 8.06]) stroke(0, 0, radius, ink);
      for (let i = 0; i < 24; i++) {
        const a = (i * tau) / 24;
        const x = Math.sin(a),
          y = Math.cos(a);
        line(1.3 * x, 1.3 * y, 8.06 * x, 8.06 * y, ink);
      }
      p.scale(1, 0.38);
      stroke(0, 0, 7.95, '#f8c48172', 0.02);
      p.restore();
      const corona = p.createRadialGradient(0, 0, 0.35, 0, 0, 1.64);
      corona.addColorStop(0, '#ffb653b0');
      corona.addColorStop(0.35, '#fc966631');
      corona.addColorStop(1, '#fa664000');
      disk(0, 0, 1.64, corona);
      for (let i = 0; i < 72; i++) {
        const a = (i * tau) / 72;
        const x = Math.sin(a),
          y = Math.cos(a);
        const d = i % 6 === 0 ? 1.32 : i % 2 ? 0.64 : 0.86;
        line(x * 0.5, y * 0.5, x * d, y * d, '#ffd48bb0');
      }
      stroke(0, 0, 0.46, '#ffe3a3');
      disk(0, 0, 0.414, '#ffcf79');
      disk(0.047, -0.033, 0.372, '#192354');
      spark(-0.29, 0.276, 0.154, '#fff3b6');
      spark(0.13, -0.12, 0.065, '#fee299');
    }
    if (chart) {
      // Shade the chart and stars before painting the foreground clouds.
      p.fillStyle = 'rgba(5, 7, 27, 0.31)';
      p.fillRect(-11, -8, 32, 16);
    }
    // Layer cool and warm cloud banks in the corners of the night sky.
    function bank(x, y, s, direction) {
      p.save();
      p.translate(x, y);
      p.scale(direction * s, s);
      const clouds = [
        [0, 0, 1.32],
        [1.1, 0.06, 1.67],
        [2, -0.18, 1.7],
        [2.9, 0.2, 1.1],
        [3.6, 0.49, 1],
        [4.33, 0.7, 0.62],
        [4.71, 0.8, 0.41],
      ];
      for (const [a, b, k] of clouds) {
        for (let i = 0; i < 10; i++) {
          const u = a + (random() - 0.5) * k,
            v = b + random() * 0.62 * k,
            r = (0.19 + 0.37 * random()) * k;
          disk(u, v, r, '#f6a25c');
          disk(u - 0.024, v + 0.045, r, '#ba6570');
          disk(u - 0.065, v + 0.096, r, '#70537d');
          disk(u - 0.12, v + 0.139, r, '#433d71');
        }
      }
      for (let j = 0; j < 3; j++)
        for (const [a, b, k] of clouds) {
          const u = a + 0.1 * j,
            v = b + 0.45 * j + 0.39 + random() * 0.18;
          disk(u, v, k * 0.61, ['#433d71', '#292e61', '#151e44'][j]);
        }
      p.restore();
    }
    if (chart) {
      bank(-9.4, 3.48, 1.31, 1);
      bank(9.73, 3.12, 1.14, -1);
    } else {
      bank(open ? 7.35 : -7, 0.38, 1.22, open ? -1 : 1);
      bank(open ? -5.42 : 7, 2.62, 0.86, open ? 1 : -1);
    }
    const shade = p.createLinearGradient(0, chart ? 2.7 : 1, 0, 6.91);
    shade.addColorStop(0, '#090e2800');
    shade.addColorStop(1, '#090e28');
    p.fillStyle = shade;
    p.fillRect(-22, 1, 44, 8);
    brush(p, 0.76);
    // Let tall and ultra-wide windows continue seamlessly into the night sky.
    for (const [x, y, u, v] of [
      [0, -5.23, 0, -8],
      [0, 5.76, 0, 8],
      [-17, 0, -21, 0],
      [17, 0, 21, 0],
    ]) {
      const fade = p.createLinearGradient(x, y, u, v);
      fade.addColorStop(0, '#0a102c00');
      fade.addColorStop(1, '#0a102c');
      p.fillStyle = fade;
      p.fillRect(-22, -8, 44, 16);
    }
  });
}

// The globe is an abstract instrument. Only these decorative constellations
// use the seed. No terrain generator, starting locations or rival draft here.
export function globe(scene, settings) {
  const assembly = anchor(scene),
    solid = anchor(assembly);
  const gold = '#ffbe54',
    copper = '#b4512c',
    midnight = '#192253';
  const body = anchor(solid, 0, 0, 0);
  body.rotation.z = -0.29;
  ball(body, 0, 0, 0, 2.72, 2.72, 2.72, '#23448f', 'MATTE', 76);
  for (let j = -3; j <= 3; j++) {
    const a = j * 0.376;
    ring(body, 0, 2.727 * Math.sin(a), 0, 2.727 * Math.cos(a), 0.012, '#ba9059', 'METAL', 88).rotation.x =
      Math.PI / 2;
  }
  for (let i = 0; i < 8; i++)
    ring(body, 0, 0, 0, 2.729, 0.01, '#c49756', 'METAL', 100).rotation.y = (i * Math.PI) / 8;
  ring(body, 0, 0, 0, 3, 0.096, gold, 'METAL', 128);
  ring(body, 0, 0, 0, 3.187, 0.028, gold, 'METAL', 128);
  for (let j = 0; j < 120; j++) {
    const a = (j * tau) / 120;
    rod(
      body,
      [3 * Math.sin(a), 3 * Math.cos(a), 0],
      [3.16 * Math.sin(a), 3.16 * Math.cos(a), 0],
      j % 5 === 0 ? 0.034 : 0.012,
      gold,
    );
  }
  for (const i of [-1, 1]) {
    pin(body, 0, 2.91 * i, 0, 0.096, 0.58, copper);
    ball(body, 0, 3.246 * i, 0, 0.17, 0.17, 0.17, gold);
  }
  for (const [r, w] of [
    [3.8, 0.038],
    [3.64, 0.111],
    [3.43, 0.025],
  ])
    ring(solid, 0, 0, 0, r, w, gold, 'METAL', 128).rotation.x = Math.PI / 2;
  for (let i = 0; i < 4; i++) {
    const brace = anchor(solid);
    brace.rotation.y = (tau * (i + 0.5)) / 4;
    rod(brace, [0, -0.04, 3.62], [0, -0.13, 3.19], 0.079, gold);
    rod(brace, [0, -0.13, 3.19], [0, -2.38, 2], 0.07, gold);
    rod(brace, [0, -2.38, 2], [0, -3.1, 0], 0.07, gold);
  }
  lathe(
    solid,
    0,
    -4.19,
    0,
    [
      [0, 0],
      [1.92, 0],
      [1.98, 0.15],
      [1.84, 0.21],
      [1.61, 0.32],
      [1.55, 0.47],
      [0.69, 0.52],
      [0.39, 0.68],
      [0.82, 0.85],
      [0.9, 1.12],
      [0.6, 1.27],
      [0, 1.36],
    ],
    gold,
    'METAL',
    64,
  );
  pin(solid, 0, -3.893, 0, 1.77, 0.13, midnight, 'MATTE', 60);
  bake(solid);
  interior(solid);
  const lights = anchor(assembly);
  const random = sequence(7611);
  for (let i = 0; i < 248; i++) {
    const point = anchor(lights);
    point.rotation.order = 'YXZ';
    point.rotation.y = tau * random();
    point.rotation.x = Math.acos(2 * random() - 1) - Math.PI / 2;
    star(point, 0, 0, 2.749, 0.038 + random() ** 4 * 0.16, '#ffde86');
  }
  bake(lights);
  interior(lights);
  const sleeve = anchor(assembly);
  let prev = '';
  return (time, look, angle) => {
    const key = [settings.seats, settings.tier].join('/');
    if (key !== prev) {
      prev = key;
      sleeve.traverse((o) => {
        o.geometry?.dispose();
        o.material?.dispose();
      });
      sleeve.clear();
      for (let i = 0; i < settings.seats; i++) {
        const seat = anchor(sleeve);
        seat.rotation.y = (i * tau) / settings.seats;
        pin(seat, 0, 0.097, 3.62, 0.265, 0.19, gold);
        ball(seat, 0, 0.24, 3.62, 0.194, 0.213, 0.194, i ? '#71ece1' : '#ff4d23');
      }
      // Keep the entire row of stars on the front of the pedestal.
      const spacing = Math.min(0.265, 2.5 / Math.max(1, settings.tier - 1));
      for (let i = 0; i < settings.tier; i++) {
        const mark = anchor(sleeve);
        mark.rotation.y = (i - (settings.tier - 1) / 2) * spacing;
        star(mark, 0, -3.875, 1.785, 0.137, gold);
      }
      bake(sleeve);
      interior(sleeve);
    }
    assembly.rotation.y = angle + look.x * 0.19;
    // Rotate the fixed pattern to a different part of the sky on every seed.
    const spin = sequence(settings.seed);
    lights.rotation.set(spin() * tau, spin() * tau + 0.043 * time, spin() * tau, 'YXZ');
    sleeve.rotation.y = Math.sin(time * 0.23) * 0.18;
  };
}

// A few gilded gulls circle behind the towers. Each wing pivots at its root.
function gulls(sky) {
  const wing = new T.Shape();
  wing.moveTo(0, -0.13);
  wing.quadraticCurveTo(0.37, 0.51, 1, 0.15);
  wing.quadraticCurveTo(0.43, 0.32, 0, -0.31);
  const geometry = new T.ShapeGeometry(wing, 6);
  const material = new T.MeshBasicMaterial({ color: '#ffdfa3', side: T.DoubleSide });
  const birds = [0, 1, 2, 3, 4].map((i) => {
    const bird = anchor(sky, 0, 0, -6);
    bird.scale.setScalar(i % 2 ? 0.102 : 0.16);
    for (const sign of [-1, 1]) {
      const mesh = new T.Mesh(geometry, material);
      mesh.scale.x = sign;
      bird.add(mesh);
    }
    return bird;
  });
  return (t) =>
    birds.forEach((bird, i) => {
      const side = i < 3 ? -1 : 1,
        a = t * 0.27 + i * 0.48;
      bird.position.x = side * (2.8 + 0.52 * Math.cos(a) + 0.38 * (i % 3));
      bird.position.y = 2.12 + 0.26 * Math.sin(2 * a) - 0.36 * (i % 3);
      bird.rotation.z = side * 0.22 * Math.sin(2 * a);
      for (const wing of bird.children)
        wing.rotation.z = wing.scale.x * (0.17 + 0.24 * Math.sin(4 * t + 2 * i));
    });
}

let nightSky;
export function starChart() {
  return sky(false, true);
}
export function instrument(stage, build, open = false) {
  const scene = new T.Scene();
  scene.background = new T.Color('#0a102c');
  const camera = new T.OrthographicCamera(-5, 5, 5, -5, 0.1, 80);
  const target = open ? 1.08 : -0.51;
  camera.position.set(0, target + (open ? 9 : 6), 25);
  camera.lookAt(0, target, 0);
  const backdrop = anchor(scene, 0, target, 0);
  backdrop.quaternion.copy(camera.quaternion);
  const map = open ? sky(true) : (nightSky ??= sky(false));
  const field = new T.Mesh(new T.PlaneGeometry(32, 16), new T.MeshBasicMaterial({ map }));
  field.position.set(open ? -5 : 5, 0, -13);
  backdrop.add(field);
  const sparks = [];
  for (let i = 0; i < 11; i++) {
    const a = (tau * i) / 11,
      r = 3.65 + 0.76 * Math.sin(17 * i);
    const flame = glow(backdrop, Math.sin(a) * r, Math.cos(a) * r, -4, 0.46, 0.46, '#ffc652', 0.75);
    sparks.push(flame);
  }
  const fly = open ? gulls(backdrop) : null;
  const update = build(scene, backdrop);
  return (renderer, t, look, angle) => {
    const rect = stage.getBoundingClientRect();
    const scale = 10 / rect.width;
    camera.left = -(rect.x + rect.width * 0.5) * scale;
    camera.top = (rect.y + rect.height * 0.5) * scale;
    camera.right = camera.left + innerWidth * scale;
    camera.bottom = camera.top - innerHeight * scale;
    camera.updateProjectionMatrix();
    sparks.forEach((m, i) => (m.material.opacity = 0.73 + 0.37 * Math.sin(i * 3 + t * 1.4)));
    fly?.(t);
    update(t, look, angle, renderer, rect);
    renderer.render(scene, camera);
  };
}

export function turntable(stage, draw) {
  let angle = 0,
    down;
  stage.onpointerdown = (e) => {
    if (e.button !== 0 || !e.isPrimary) return;
    down = { x: e.clientX, angle, id: e.pointerId };
    stage.setPointerCapture(e.pointerId);
  };
  stage.onpointermove = (e) => {
    if (e.pointerId !== down?.id) return;
    angle = down.angle + ((e.clientX - down.x) * 6) / stage.clientWidth;
    draw();
  };
  stage.onpointerup = stage.onpointermove;
  stage.onlostpointercapture = (e) => {
    if (e.pointerId === down?.id) down = null;
  };
  stage.onkeydown = (e) => {
    if (!['ArrowLeft', 'ArrowRight'].includes(e.key)) return;
    e.preventDefault();
    angle += e.key === 'ArrowLeft' ? -0.36 : 0.36;
    draw();
  };
  return () => angle;
}
