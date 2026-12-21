// The map and ledger are two objects on the same desk. Their faces use the
// chart and book's exact CSS measurements so the ink and buttons stay aligned.
import {
  T,
  anchor,
  ball,
  lathe,
  glow,
  curve,
  pin,
  ring,
  box,
  star,
  plate,
  canvas,
  picture,
  bake,
  tau,
} from '../court-of-seven/studio';
import { brush, opaque } from '../hermes-table/paint';
import { interior, cast, shadowPrint } from './interior';

const gilt = '#ffc873',
  brass = '#bd772e',
  walnut = '#78402b',
  ink = '#311927';
const unit = 1 / 92;
const hardware = (g, x, y, z, r, color) => ball(g, x, y, z, r, r, r * 0.47, color, 'METAL', 12);

export function pattern(w, h, base, grain, seed = 821) {
  return surface(w, h, base, grain, seed, false);
}

// The caravan's panel and vellum retain the stippled finish of the scroll.
function surface(w, h, base, grain, seed, stipple) {
  return canvas(w, h, (p) => {
    const sample = () => (seed = Math.imul(seed, 16807) >>> 0) / 4294967296;
    const wash = p.createLinearGradient(0, 0, w, h * 0.45);
    base.forEach((color, i) => wash.addColorStop(i / (base.length - 1), color));
    p.fillStyle = wash;
    p.fillRect(0, 0, w, h);
    if (!stipple) {
      p.globalAlpha = 0.55;
      p.fillStyle = base[Math.floor(base.length / 2)];
      p.fillRect(0, 0, w, h);
      p.globalAlpha = 1;
    }
    if (grain) {
      const lines = h * (stipple ? 1.5 : 0.42);
      const dark = stipple ? '#230b1814' : '#230b1810';
      const light = stipple ? '#ffb8660e' : '#ffb8660b';
      for (let i = 0; i < lines; i++) {
        const y = sample() * h,
          x = sample() * w - w / 2;
        p.beginPath();
        for (let k = 0; k <= 40; k++) {
          const u = x + (w * k) / 40;
          const b = 6 * Math.sin(0.008 * u + 0.01 * y) + 3 * Math.sin(0.021 * u + 0.006 * y);
          p.lineTo(u, y + b + sample() * 1.8 + k * 0.06);
        }
        p.lineWidth = sample() ** 2 * 4 + 0.5;
        p.strokeStyle = i % 3 ? dark : light;
        p.stroke();
      }
    }
    if (!stipple) return brush(p, 0.82);
    const image = p.getImageData(0, 0, w, h),
      data = image.data;
    for (let i = 0; i < data.length; i += 4) {
      const n = (sample() + sample() - 1) * 17;
      for (let j = 0; j < 3; j++) data[i + j] += n;
    }
    p.putImageData(image, 0, 0);
  });
}

function materials() {
  const panel = (w, h, colors, grain) => surface(w, h, colors, grain, 821, true);
  const timber = pattern(1280, 720, ['#68291e', '#ad5029', '#963d21', '#66292b'], true);
  const grainPen = timber.image.getContext('2d');
  for (let i = 0; i < 65; i++) {
    const y = i * 11,
      bend = 9 * Math.sin(i * 1.42);
    grainPen.fillStyle = i % 3 ? '#50192834' : '#f4a35b3a';
    grainPen.beginPath();
    grainPen.moveTo(0, y);
    grainPen.bezierCurveTo(280, y + bend, 871, y - bend, 1280, y + 17);
    grainPen.bezierCurveTo(840, y - bend + 18, 417, y + bend * 0.71, 0, y + 3);
    grainPen.fill();
  }
  const oak = panel(1280, 720, ['#382328', '#78503b', '#50302b', '#34202a'], true);
  const grain = panel(640, 1024, ['#402528', '#643729', '#4b2826', '#5f3126', '#351e24'], true);
  const shadow = canvas(512, 512, (p) => {
    p.fillStyle = '#0d071d';
    p.filter = 'blur(12px)';
    p.fillRect(32, 32, 448, 448);
  });
  const vellum = panel(512, 512, ['#e5aa62', '#ffe4a9', '#ffeab8', '#edbf7b']);
  return { timber, oak, grain, shadow, vellum };
}

// The quill and ink sit in the free space above the paper.
export function writingKit(g, x, y, size) {
  const q = anchor(g, x, y, 0.2);
  q.scale.setScalar(size);
  glow(q, 0.07, -0.06, 0, 1.03, 0.89, '#100b1c', 0.84, false);
  const pot = anchor(q);
  pot.rotation.x = Math.PI / 2;
  pin(pot, 0, 0.05, 0, 0.285, 0.09, brass, 'METAL', 8);
  pin(pot, 0, 0.14, 0, 0.272, 0.15, '#223954', 'GEM', 8, 0.214);
  pin(pot, 0, 0.235, 0, 0.182, 0.045, gilt, 'METAL', 12);
  pin(pot, 0, 0.262, 0, 0.149, 0.02, '#141029', 'FLAT', 24);
  ring(q, 0, 0, 0.28, 0.147, 0.016, brass);
  const feather = anchor(q, 0.31, -0.17, 0.13);
  feather.rotation.z = 0.135;
  glow(feather, 1.17, -0.055, -0.06, 3.37, 0.62, '#13091b', 0.85, false);
  for (const side of [-1, 1]) {
    const edge = [[0.41, 0]];
    for (let i = 0; i < 30; i++) {
      const t = i / 30;
      const vane = 0.19 * Math.pow(Math.sin(t * Math.PI), 0.8) * (i % 7 === 3 ? 0.64 : 1);
      edge.push([0.48 + 1.62 * t, side * vane + 0.1 * t * t]);
    }
    edge.push([2.1, 0.1], [1.47, 0.037], [0.88, 0.009]);
    plate(feather, 0, 0, 0, edge, side > 0 ? '#ffedc5' : '#c09b77', 'MATTE', 0.019, 0.002);
  }
  curve(
    feather,
    [
      [0.04, 0, 0.035],
      [0.9, 0.009, 0.035],
      [1.47, 0.037, 0.035],
      [2.1, 0.1, 0.035],
    ],
    0.013,
    gilt,
  );
  plate(
    feather,
    0,
    0,
    0.04,
    [
      [0, 0],
      [0.14, 0.054],
      [0.25, 0.024],
      [0.25, -0.024],
      [0.14, -0.054],
    ],
    brass,
  );
}

export function scroll(g, w, h, side, radius) {
  const x = side * (w / 2 + 0.07);
  const r = radius;
  // The sheet turns back on itself around the two spindles.
  pin(g, x, 0, 0.07, r, h + 0.02, '#ffdc99', 'MATTE', 36);
  for (const sign of [-1, 1]) {
    const end = anchor(g, x, (sign * h) / 2, 0.07);
    end.rotation.z = sign === 1 ? 0 : Math.PI;
    for (const [y, width, height, color, finish] of [
      [0, 0.89, 0.33, '#622c1c', 'WOOD'],
      [0.18, 1.06, 0.22, brass],
      [0.34, 0.99, 0.12, gilt],
      [0.61, 0.75, 0.45, '#7d341c', 'WOOD'],
      [0.86, 0.87, 0.18, gilt],
      [1.04, 0.55, 0.25, brass],
      [-0.31, 1.012, 0.055, '#b35831', 'MATTE'],
      [-0.48, 1.014, 0.052, '#b35831', 'MATTE'],
      [-0.77, 1.015, 0.2, '#983928', 'MATTE'],
      [-0.89, 1.02, 0.035, gilt],
    ])
      pin(end, 0, y * r, 0, width * r, height * r, color, finish, 24);
    ball(end, 0, 1.21 * r, 0, r * 0.47, 0.38 * r, 0.47 * r, gilt, 'METAL', 12);
  }
}

export function ledger(g, w, h, grain) {
  const a = w / 2,
    b = h / 2;
  box(g, 0.024, -0.094, -0.13, w, h, 0.23, ink, 0.074, 'WOOD');
  box(g, 0, -0.033, -0.012, w, h, 0.1, '#d28543', 0.045, 'WOOD');
  box(g, 0, 0, 0.023, w, h, 0.114, walnut, 0.047, 'WOOD');
  opaque(g, 0, 0, 0.081, w - 0.08, h - 0.08, grain);
  for (const d of [-1, 1]) {
    for (const [inset, thickness, paint] of [
      [0.05, 0.026, '#482120'],
      [0.082, 0.013, gilt],
      [0.135, 0.023, '#502222'],
    ]) {
      box(g, d * (a - inset), 0, 0.086, thickness, h - 2 * inset, 0.012, paint, 0.002, 'METAL');
      box(g, 0, d * (b - inset), 0.086, w - 2 * inset, thickness, 0.012, paint, 0.002, 'METAL');
    }
    for (const s of [-1, 1]) {
      const q = anchor(g, d * a, s * b, 0.097);
      q.scale.set(-d, -s, 1);
      plate(
        q,
        0,
        0,
        0,
        [
          [0.01, 0.01],
          [0.43, 0.01],
          [0.37, 0.074],
          [0.19, 0.106],
          [0.106, 0.19],
          [0.074, 0.37],
          [0.01, 0.43],
        ],
        brass,
        'METAL',
        0.03,
        0.008,
      );
      hardware(q, 0.092, 0.092, 0.045, 0.048, gilt);
      for (const t of [0.24, 0.315]) {
        hardware(q, t, 0.04, 0.044, 0.016, gilt);
        hardware(q, 0.04, t, 0.044, 0.016, gilt);
      }
    }
    for (let j = -1; j <= 1; j++) {
      star(g, d * (a - 0.08), 0.21 * j, 0.103, j ? 0.034 : 0.069, gilt, 4, 0.42);
    }
  }
}

export function wax(g, size) {
  g.scale.setScalar(size);
  for (const turn of [-0.21, 0.42]) {
    const ribbon = anchor(g);
    ribbon.rotation.z = turn;
    plate(
      ribbon,
      0,
      0,
      0,
      [
        [-0.095, 0],
        [0.095, 0],
        [0.095, -0.54],
        [0, -0.46],
        [-0.095, -0.54],
      ],
      '#92221a',
      'MATTE',
      0.018,
      0.005,
    );
    box(ribbon, -0.07, -0.267, 0.025, 0.012, 0.446, 0.008, gilt, 0, 'METAL');
  }
  const shell = Array.from({ length: 32 }, (_, i) => {
    const a = (i * tau) / 32,
      r = 0.25 + 0.009 * Math.sin(7 * a) + 0.012 * Math.cos(5 * a);
    return [r * Math.sin(a), r * Math.cos(a)];
  });
  plate(g, 0, 0, 0.036, shell, '#b22f1f', 'MATTE', 0.04, 0.013);
  ring(g, 0, 0, 0.096, 0.174, 0.024, '#ef5831', 'MATTE');
  ring(g, 0, 0, 0.098, 0.142, 0.008, '#821621', 'MATTE');
  star(g, 0, 0, 0.099, 0.139, gilt, 8, 0.38);
  hardware(g, 0, 0, 0.122, 0.031, '#f9873d');
}

function paperweight() {
  const g = new T.Group();
  lathe(
    g,
    0,
    0,
    0,
    [
      [0, 0],
      [0.47, 0],
      [0.5, 0.064],
      [0.42, 0.131],
      [0.32, 0.154],
      [0.183, 0.327],
      [0.126, 0.5],
      [0.184, 0.559],
      [0, 0.59],
    ],
    brass,
    'METAL',
    12,
  );
  ring(g, 0, 0.142, 0, 0.34, 0.024, gilt).rotation.x = Math.PI / 2;
  ball(g, 0, 0.762, 0, 0.269, 0.282, 0.269, gilt, 'METAL');
  bake(g);
  const tilt = 0.7;
  const shade = shadowPrint(g, tilt);
  g.rotation.x = tilt;
  return { pawn: g, shade };
}

function coins(g, x, y, scale) {
  const pile = anchor(g, x, y, 0.24);
  pile.scale.setScalar(scale);
  for (const [dx, dy, n] of [
    [-0.12, 0.4, 2],
    [0.12, 0.24, 1],
    [-0.05, 0, 4],
    [0.14, -0.17, 1],
    [-0.067, -0.321, 2],
  ]) {
    const coin = anchor(pile, dx, dy);
    coin.rotation.x = 1.12;
    for (let i = 0; i < n; i++) pin(coin, 0.006 * i, i * 0.044, 0, 0.143, 0.041, gilt, 'METAL', 16);
    ring(coin, 0, n * 0.044 - 0.022, 0, 0.105, 0.009, brass).rotation.x = Math.PI / 2;
  }
}
export function caravanDesk() {
  const scene = new T.Scene(),
    camera = new T.OrthographicCamera();
  camera.position.z = 16;
  const surfaces = materials();
  const { pawn, shade } = paperweight();
  const texture = new T.WebGLRenderTarget(1, 1, { samples: 2 });
  const tabletop = anchor(scene);
  const pitch = 0.135,
    twist = 0.018,
    distance = 2390;
  let bounds = '';
  function arrange(map, book, strip, width, height) {
    const stamp = [
      width,
      height,
      map.top,
      map.left,
      map.width,
      map.height,
      book.left,
      book.top - map.top,
      book.width,
      book.height,
      strip.height,
    ].join('/');
    if (stamp === bounds) return;
    bounds = stamp;
    // Only the meshes depend on viewport size. Keep the paper and wood textures.
    tabletop.traverse((o) => {
      if (!o.isMesh) return;
      o.geometry.dispose();
      o.material.dispose();
    });
    tabletop.clear();
    const u = unit,
      W = width * u,
      H = height * u;
    Object.assign(camera, { left: 0, right: W, top: H, bottom: 0 });
    camera.updateProjectionMatrix();
    const desk = anchor(tabletop, W / 2, H, -3.5);
    const scale = Math.min(1, width / 1200);
    // The inset writing surface continues below the viewport on narrow screens.
    const depth = width <= 850 ? Math.max(H, (book.top + book.height + 90) * u) : H;
    const inset = Math.min(20, width * 0.014) * u;
    const top = width <= 850 ? 0 : Math.max(62, map.top - 60) * u;
    const surfaceWidth = W - 2 * inset,
      surfaceHeight = depth - top - inset;
    opaque(desk, 0, -depth / 2, 0, W, depth, surfaces.oak);
    const mat = anchor(desk, 0, -top - surfaceHeight / 2, 0.035);
    box(mat, 0, 0, 0, surfaceWidth + 0.058, surfaceHeight + 0.058, 0.05, '#211822', 0.018, 'WOOD');
    opaque(mat, 0, 0, 0.032, surfaceWidth, surfaceHeight, surfaces.timber).userData.ground = 'PANEL';
    for (const side of [-1, 1]) {
      for (const [border, line] of [
        [0.055, 0.012],
        [0.091, 0.006],
      ]) {
        const x = surfaceWidth / 2 - border,
          y = surfaceHeight / 2 - border;
        box(mat, side * x, 0, 0.045, line, 2 * y, 0.006, '#a2784c', 0, 'FLAT');
        box(mat, 0, side * y, 0.045, 2 * x, line, 0.006, '#a2784c', 0, 'FLAT');
      }
      for (const corner of [-1, 1]) {
        star(
          mat,
          side * (surfaceWidth / 2 - 0.146),
          corner * (surfaceHeight / 2 - 0.146),
          0.046,
          0.085,
          brass,
          4,
          0.34,
        );
      }
    }
    if (width >= 1080 && top > 0.57) writingKit(desk, -W * 0.237, -top * 0.5, Math.min(1.05, top * 1.19));
    function surface(x, y, w, h, depth) {
      const o = anchor(tabletop, x * u, H - y * u, depth);
      const shadow = picture(
        o,
        0.1,
        -0.14,
        -0.32,
        ((w * u + 0.17) * 8) / 7,
        ((h * u + 0.19) * 8) / 7,
        surfaces.shadow,
        0.85,
      );
      shadow.renderOrder = -2;
      return o;
    }
    const sw = map.width * u + 0.38,
      sh = (strip.bottom - map.top) * u + 0.37;
    const paper = surface(map.left + map.width / 2, (map.top + strip.bottom) / 2, sw / u, sh / u, 0);
    opaque(paper, 0, 0, -0.01, sw, sh, surfaces.vellum).userData.ground = 'LEAF';
    opaque(
      paper,
      0,
      (strip.height * u) / 2,
      0,
      map.width * u,
      map.height * u,
      texture.texture,
    ).userData.ground = 'CHART';
    // The plane and its accessible HTML controls use the same projection.
    // Keep the layout box flat to measure it independently of the tilt.
    if (width > 850) {
      const tilt = new T.Matrix4();
      tilt.elements[11] = -1 / (distance * u);
      paper.matrixAutoUpdate = false;
      paper.matrix
        .makeTranslation(paper.position.x, paper.position.y, 0)
        .multiply(tilt)
        .multiply(new T.Matrix4().makeRotationX(-pitch))
        .multiply(new T.Matrix4().makeRotationZ(twist));
      paper.matrixWorldNeedsUpdate = true;
    }
    for (const s of [-1, 1]) {
      for (const corner of [-1, 1]) {
        const x = s * (sw * 0.5 - 0.063),
          y = corner * (sh * 0.5 - 0.108);
        const size = 0.462 * scale;
        const weight = pawn.clone();
        weight.position.set(x, y, 0.22);
        weight.scale.setScalar(size);
        paper.add(weight);
        cast(paper, x, y, 0.024, size, shade);
      }
      for (const dy of [0.057, 0.096])
        box(paper, 0, s * (sh / 2 - dy), 0.007, sw, 0.009, 0.009, '#945633', 0, 'FLAT');
      for (let i = 0; i < sw * 5 - 2; i++) {
        box(
          paper,
          i * 0.2 - sw / 2 + 0.25,
          s * (sh / 2 - 0.128),
          0.013,
          0.012,
          i % 5 ? 0.032 : 0.065,
          0.015,
          '#995234',
          0,
          'FLAT',
        );
      }
    }
    const stampSeal = anchor(paper, -sw * 0.5 - 0.122, -sh * 0.255, 0.235);
    const gap = (book.left - map.left - map.width) * u - 0.38;
    if (width > 850 && gap > 0.31)
      coins(
        desk,
        book.left * u - W / 2 - gap * 0.54,
        -(map.top + 0.333 * map.height) * u,
        Math.min(1, gap * 1.29),
      );
    wax(stampSeal, Math.min(1, width / 1100));
    const pad = surface(book.left + book.width / 2, book.top + book.height / 2, book.width, book.height, 0.1);
    ledger(pad, book.width * u, book.height * u, surfaces.grain);
    // Keep the folio's projection separate from the metalwork batches.
    bake(desk);
    bake(pad);
    interior(tabletop, [0.52, 1, 0.14, -paper.position.y - 0.52 * paper.position.x], sh * 0.539, 0.16);
  }
  return (renderer, chart) => {
    renderer.setClearColor('#211c27');
    if (!chart) {
      renderer.clear();
      return;
    }
    const { root } = chart,
      sheet = root.parentElement;
    const mapBox = sheet.parentElement.getBoundingClientRect();
    const strip = sheet.querySelector('.cv-roads');
    const book = sheet.closest('.cv-room').querySelector('.cv-book').getBoundingClientRect();
    const scrollTop = sheet.closest('#trade').scrollTop;
    const map = {
      left: mapBox.left,
      top: mapBox.top + scrollTop,
      width: root.clientWidth,
      height: root.clientHeight,
    };
    const transform =
      innerWidth > 850 ? `perspective(${distance}px) rotateX(${pitch}rad) rotateZ(${-twist}rad)` : '';
    if (sheet.style.transform !== transform) sheet.style.transform = transform;
    const footer = { bottom: map.top + map.height + strip.offsetHeight, height: strip.offsetHeight };
    arrange(
      map,
      { left: book.left, top: book.top + scrollTop, width: book.width, height: book.height },
      footer,
      innerWidth,
      innerHeight,
    );
    tabletop.position.y = scrollTop * unit;
    chart.paint(renderer, texture);
    renderer.autoClear = false;
    renderer.clear();
    if (innerWidth <= 850) {
      renderer.setScissor(0, 0, innerWidth, innerHeight - 65);
      renderer.setScissorTest(true);
    }
    renderer.render(scene, camera);
    renderer.setScissorTest(false);
    renderer.autoClear = true;
  };
}
