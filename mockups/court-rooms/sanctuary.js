// The sanctuary uses the court's painted materials. Each miniature's origin
// is the foot of the sculpture. The camera looks down at the table from above.
import {
  T,
  anchor,
  ball,
  box,
  canvas,
  curve,
  glow,
  lathe,
  picture,
  pin,
  plate,
  ring,
  star,
  tau,
  bake,
} from '../court-of-seven/studio';
import { interior, cast, shadowPrint } from './interior';
import { opaque } from '../hermes-table/paint';
import { pattern, scroll as spindle, wax } from './desk';
import { candle } from './cabinet';
import { shrine } from './shrine';

const gold = '#f8bd64',
  brass = '#b97435',
  dark = '#52263a',
  blue = '#153958',
  cream = '#ffdeb0';
const tilt = 0.69;
const flat = Math.PI / 2;
const pixels = 96;

function hoop(g, y, r, wire, color = gold) {
  ring(g, 0, y, 0, r, wire, color, 'METAL', 64).rotation.x = flat;
}
function base(g, r) {
  pin(g, 0, 0.04, 0, r, 0.08, dark, 'WOOD', 40);
  pin(g, 0, 0.098, 0, r, 0.042, brass, 'METAL', 40, r * 0.92);
  pin(g, 0, 0.13, 0, r * 0.92, 0.05, blue, 'MATTE', 40);
  hoop(g, 0.16, r * 0.88, 0.018);
}
function precinct(g, variant, holy) {
  const roof = holy ? gold : ['#db3820', '#f15427', '#bb321c', '#d14524'][variant % 4];
  const side = variant % 2 ? -1 : 1;
  base(g, 0.53);
  function house(x, z, w, h, tower = false) {
    const b = anchor(g, side * x, 0.153, z);
    box(b, 0, h / 2, 0, w, h, w, cream, 0.008);
    const r = tower ? 0.034 : 0.048;
    box(b, 0, r * 1.13, w / 2, 2 * r, r * 2.3, 0.015, '#582533');
    pin(b, 0, r * 2.26, w / 2, r, 0.017, '#582533', 'MATTE', 10).rotation.x = flat;
    if (tower) {
      for (const dx of [-0.064, 0.064]) box(b, dx, h - 0.105, w / 2, 0.041, 0.094, 0.015, dark);
      box(b, 0, h, 0, w + 0.026, 0.037, w + 0.026, cream);
      if (holy || variant === 2) {
        ball(b, 0, h + 0.011, 0, w * 0.54, w * 0.61, w * 0.54, roof, holy ? 'METAL' : 'MATTE');
        ball(b, 0, h + w * 0.69, 0, 0.026, 0.048, 0.026, gold);
        return;
      }
    }
    const rise = tower ? 0.24 : 0.125;
    pin(b, 0, h + rise / 2, 0, w * 0.8, rise, roof, 'MATTE', 4, 0.008).rotation.y = Math.PI / 4;
  }
  house(-0.12, -0.139, 0.281, 0.49 + 0.055 * (variant % 3), true);
  house(0.176, -0.089, 0.295, 0.21 + 0.042 * (variant % 2));
  house(0.027, 0.171, 0.286, 0.225);
  house(-0.242, 0.152, 0.202, 0.138);
  g.rotation.y = side * (0.24 + 0.079 * (variant % 3));
}

// The cup and the wick share the old bowl's foot and hover anchor.
function basin(g) {
  lathe(
    g,
    0,
    0,
    0,
    [
      [0, 0],
      [0.54, 0],
      [0.55, 0.052],
      [0.44, 0.104],
      [0.33, 0.16],
      [0.19, 0.51],
      [0.144, 0.702],
      [0.19, 0.775],
      [0.37, 0.846],
      [0.56, 0.963],
      [0.724, 1.144],
      [0.784, 1.289],
      [0.78, 1.343],
      [0.73, 1.343],
      [0.678, 1.218],
      [0.535, 1.088],
      [0.34, 0.995],
      [0, 0.96],
    ],
    gold,
    'METAL',
    40,
  );
  hoop(g, 0.084, 0.478, 0.023);
  hoop(g, 0.704, 0.173, 0.034);
  hoop(g, 1.324, 0.773, 0.022);
  pin(g, 0, 1.178, 0, 0.611, 0.026, '#f68c23', 'MATTE', 36);
  pin(g, 0, 1.356, 0, 0.13, 0.36, '#fff1cd', 'MATTE');
  pin(g, 0, 1.61, 0, 0.02, 0.17, dark, 'FLAT');
  flame(anchor(g, 0, 1.636, 0));
  glow(g, 0, 1.82, 0.23, 1.5, 1.5, '#ff871c', 0.68);
}

export function flame(fire) {
  fire.rotation.z = -0.11;
  lathe(
    fire,
    0,
    0,
    0,
    [
      [0, 0],
      [0.098, 0.048],
      [0.14, 0.14],
      [0.132, 0.218],
      [0.03, 0.455],
      [0, 0.555],
    ],
    '#ff5518',
    'FLAT',
  );
  ball(fire, 0, 0.144, 0.106, 0.065, 0.138, 0.063, '#ffed82', 'FLAT');
}

// An engraved dial printed directly on the cloth. The outer ring is the
// same ellipse the game uses to place its town controls.
function celestial() {
  return canvas(1536, 1536, (p) => {
    p.translate(768, 768);
    p.strokeStyle = '#ffcd74';
    p.fillStyle = '#ffd885';
    function edge(r, width, opacity) {
      p.globalAlpha = opacity;
      p.lineWidth = width;
      p.beginPath();
      p.arc(0, 0, r, 0, tau);
      p.stroke();
    }
    for (const a of [
      [730, 1, 0.29],
      [709, 4, 0.61],
      [701, 1.5, 0.56],
      [623, 1.7, 0.27],
      [609, 1, 0.36],
      [526, 2, 0.13],
      [342, 2, 0.26],
      [321, 2, 0.22],
      [272, 2, 0.29],
    ])
      edge(...a);
    // The gold cord crosses over itself between the towns and the dial.
    p.globalAlpha = 0.82;
    p.lineWidth = 3;
    for (const sign of [-1, 1]) {
      p.beginPath();
      for (let j = 0; j <= 768; j++) {
        const a = (tau * j) / 768,
          r = 597 + sign * 16 * Math.sin(24 * a);
        p.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      p.stroke();
    }
    for (let k = 0; k < 128; k++) {
      p.rotate(tau / 128);
      p.globalAlpha = k % 4 ? 0.39 : 0.86;
      p.globalAlpha = k % 2 ? 0.49 : 0.76;
      p.fillRect(-1.6, 274, 3.2, k % 4 ? 188 + (k % 2) * 70 : 283);
      p.fillRect(-1, 705, 2, k % 4 ? 9 : 22);
      if (!(k % 2)) {
        p.beginPath();
        p.arc(0, 639, 2, 0, tau);
        p.fill();
      }
      if (k % 4) continue;
      p.globalAlpha = k % 8 ? 0.38 : 0.75;
      p.beginPath();
      p.moveTo(0, 689);
      p.lineTo(7, 671);
      p.lineTo(0, 654);
      p.lineTo(-7, 671);
      p.closePath();
      p.fill();
      p.globalAlpha = 0.22;
      p.lineWidth = 1.35;
      p.beginPath();
      p.moveTo(-31, 321);
      p.lineTo(0, k % 8 ? 445 : 595);
      p.lineTo(31, 321);
      p.stroke();
      if (k % 8) continue;
      p.beginPath();
      p.arc(0, 326, 247, 0, tau);
      p.stroke();
    }
  });
}

function sprig(root, side) {
  for (let j = 0; j < 3; j++) {
    const stem = anchor(root, 0, 0, 0.012 * j);
    stem.rotation.z = side * (j - 0.8) * 0.5;
    const length = [1.24, 1.63, 1.14][j];
    curve(
      stem,
      [
        [0, 0, 0],
        [0.095, length * 0.35, 0],
        [0.04, length * 0.79, 0],
        [0, length, 0],
      ],
      0.012,
      '#db9a53',
    );
    for (let i = 0; i < 9; i++) {
      const sign = i % 2 ? 1 : -1;
      const leaf = anchor(stem, 0.07, length * (0.18 + 0.087 * i), 0.022 + i * 0.003);
      leaf.rotation.z = sign * (1.21 - i * 0.07);
      leaf.scale.setScalar((1 - i * 0.045) * 0.9);
      plate(
        leaf,
        0,
        0,
        0,
        [
          [0, 0],
          [0.078, 0.14],
          [0.058, 0.29],
          [0, 0.43],
          [-0.083, 0.22],
          [-0.071, 0.106],
        ],
        ['#2c7068', '#488971', '#a4b469', '#3a8179'][(i + j) % 4],
        'MATTE',
        0.012,
        0,
      ).rotation.y = sign * 0.46;
    }
    for (let i = 0; i < 3; i++)
      ball(
        stem,
        i * 0.082 - 0.09,
        length * 0.42 + i * 0.077,
        0.15,
        0.06,
        0.065,
        0.061,
        i % 2 ? '#ff9055' : '#ce533b',
        'MATTE',
        10,
      );
  }
}

function cornerCandles(g, side) {
  const candlesticks = anchor(g);
  candlesticks.rotation.x = tilt;
  for (const [x, z, h] of [
    [0, 0, 0.88],
    [-side * 0.56, 0.56, 0.41],
  ]) {
    candle(candlesticks, x, z, h);
    const fire = anchor(candlesticks, x, 0.67 + h, z);
    flame(fire);
    fire.scale.setScalar(0.8);
    glow(g, x + 0.09, -z * Math.sin(tilt) - 0.04, -0.57, 1.4, 0.76, '#100828', 0.94, false);
  }
  // Light caught on the velvet behind the brass, below the two wicks.
  glow(g, -side * 0.27, -0.12, -0.65, 3.55, 2.18, '#ff923b', 0.56);
  glow(g, 0, 1.25, 1.15, 1.62, 1.72, '#ff9c44', 0.51);
  glow(g, -side * 0.56, 0.53, 1.33, 1.36, 1.43, '#ff9c44', 0.47);
}

function inset(g, x, y, w, h, wood, z = -0.53) {
  box(g, x, y, z, w, h, 0.114, dark, 0.048, 'WOOD');
  box(g, x, y, z + 0.049, w - 0.049, h - 0.053, 0.065, brass, 0.022, 'METAL');
  const surface = opaque(g, x, y, z + 0.086, w - 0.093, h - 0.097, wood);
  for (const i of [-1, 1])
    for (const j of [-1, 1]) {
      const a = anchor(g, x + i * (w / 2 - 0.101), y + j * (h / 2 - 0.101), z + 0.09);
      box(a, 0, 0, 0, 0.11, 0.11, 0.015, brass, 0.009, 'METAL').rotation.z = 0.785;
      ball(a, 0, 0, 0.025, 0.032, 0.032, 0.023, gold);
    }
  return surface;
}
function halo(g, x, y, z, w, h, power) {
  return glow(g, x, y, z, w, h, '#ffb95e', power);
}

function stampArt() {
  return canvas(208, 376, (p) => {
    const veil = p.createLinearGradient(0, 0, 0, 376);
    veil.addColorStop(0, '#feffda00');
    veil.addColorStop(0.55, '#ffebc29c');
    veil.addColorStop(1, '#fff1b600');
    p.strokeStyle = veil;
    p.lineCap = 'round';
    for (let k = 0; k < 9; k++) {
      p.lineWidth = 14 - k;
      p.globalAlpha = 0.24;
      p.beginPath();
      p.moveTo(91 + k * 3, 375);
      p.bezierCurveTo(208, 231, 4 + k * 4, 212, 85 + k * 4, 141);
      p.bezierCurveTo(164 + k * 6, 69, 166, 85, 46, 0);
      p.stroke();
    }
  });
}

function furniture() {
  const wood = pattern(1024, 512, ['#391f2c', '#6b3527', '#4a2530', '#733d2b', '#381d28'], true);
  const cloth = pattern(1024, 640, ['#12174c', '#273ea0', '#404e9d', '#293895', '#121644'], false);
  const dial = celestial();
  const smoke = stampArt();
  const book = pattern(512, 768, ['#250f26', '#472037', '#2d1934', '#35172b'], false);
  const vellum = pattern(768, 512, ['#b9744c', '#fad295', '#fbe5ac', '#f4cb87', '#b07546'], false);
  return { wood, cloth, dial, smoke, book, vellum };
}

// The endpoints of the paper and its interactive layer use the same
// perspective projection. The two spindles stay outside the inked region.
function pressureScroll(parent, b, materials, texture) {
  const paper = anchor(parent, b.x, b.y, 0.1);
  const w = b.w + 0.32,
    h = b.h + 0.35;
  const r = Math.min(0.183, b.w * 0.023);
  const cast = box(paper, 0.066, -0.12, -0.27, w + 0.13, h + 0.06, 0.12, '#090d1e', 0.04, 'FLAT');
  cast.rotation.z = 0.003;
  box(paper, 0, -0.042, -0.11, w, h, 0.125, '#a2633b', 0.047, 'WOOD');
  opaque(paper, 0, 0, -0.01, w, h, materials.vellum);
  opaque(paper, 0, 0, 0, b.w, b.h, texture).userData.ground = 'CHART';
  for (const sign of [-1, 1]) {
    spindle(paper, w, h, sign, r);
    for (const y of [0.036, 0.117])
      box(paper, 0, sign * (h * 0.5 - y), 0.012, w, 0.011, 0.008, '#935023', 0, 'FLAT');
    for (let i = 0; i < Math.floor(w * 5) - 2; i++) {
      box(
        paper,
        0.2 * i - w * 0.5 + 0.25,
        sign * (h * 0.5 - 0.08),
        0.009,
        0.012,
        i % 5 ? 0.027 : 0.065,
        0.008,
        '#a56835',
        0,
        'FLAT',
      );
    }
  }
  const seal = anchor(paper, -w * 0.5 - 0.015, -h * 0.5 + 0.35, 0.245);
  wax(seal, Math.min(1, b.w / 9));
  bake(paper);
  interior(paper, [0.53, 1, 0, -b.y - 0.53 * b.x], b.h * 0.58, 0.38);
  paper.matrixAutoUpdate = false;
  return paper;
}
function placeScroll(paper, stage, entry) {
  const pitch = 0.176 + (1 - entry) * 0.34,
    twist = 0.014,
    distance = 2900;
  const projection = new T.Matrix4();
  projection.elements[11] = -pixels / distance;
  paper.matrix
    .makeTranslation(paper.position.x, paper.position.y - 0.34 * (1 - entry), paper.position.z)
    .multiply(projection)
    .multiply(new T.Matrix4().makeRotationX(-pitch))
    .multiply(new T.Matrix4().makeRotationZ(twist));
  paper.matrixWorldNeedsUpdate = true;
  stage.style.transform =
    'translateY(' +
    0.34 * pixels * (1 - entry) +
    'px) perspective(' +
    distance +
    'px) rotateX(' +
    pitch +
    'rad) rotateZ(' +
    -twist +
    'rad)';
}
export function sanctuary(root, draw, relief) {
  const scene = new T.Scene();
  const camera = new T.OrthographicCamera(0, 1, 1, 0, 0.1, 64);
  camera.position.z = 25;
  const materials = furniture();
  const room = anchor(scene);
  const content = anchor(scene);
  function model(build) {
    const group = new T.Group();
    build(group);
    bake(group);
    interior(group);
    return group;
  }
  const towns = Array.from({ length: 6 }, (_, i) => model((g) => precinct(g, i, i === 5)));
  const bowl = model(basin);
  const vesselShadow = shadowPrint(bowl, tilt);
  const townShadows = towns.map((t) => shadowPrint(t, tilt));
  const corners = [-1, 1].map((side) => model((g) => cornerCandles(g, side)));
  const flare = glow(new T.Group(), 0, 0, 1.21, 0.26, 0.26, '#ffbd42', 0.99);
  star(flare, 0, 0, 0.01, 0.26, '#fff5b4', 4, 0.37, 'FLAT').rotation.z = 0.12;
  interior(flare);
  let lastPaint = 0;
  let shrineTable;
  let look = 0;
  root.addEventListener('pointermove', (e) => {
    if (shrineTable && e.pointerType === 'mouse' && !reduce.matches) {
      look = (2 * e.clientX) / innerWidth - 1;
    }
  });
  let scroll, stage;
  let stale = true,
    layout = '',
    phase = 0,
    mode = '',
    stamp = 0;
  let pieces = [],
    smoke = [],
    light,
    altar,
    altarPlate;
  const reduce = matchMedia('(prefers-reduced-motion:reduce)');
  function invalidate() {
    stale = true;
    draw();
  }
  const observer = new ResizeObserver(invalidate);
  observer.observe(root);
  // The game positions its tokens in a separate ResizeObserver, which may
  // run after the canvas resize. Follow the finished layout, too.
  const positioned = new MutationObserver(invalidate);
  document.fonts.addEventListener('loadingdone', invalidate);
  function clearRoom() {
    // Smoke on the shrine is disposed with its table. The bowl is a shared model.
    for (const mesh of [
      light,
      ...(shrineTable ? [] : smoke),
      ...pieces.flatMap((p) => [p.target, p.flame]),
    ]) {
      if (!mesh) continue;
      mesh.geometry.dispose();
      mesh.material.dispose();
    }
    shrineTable?.dispose();
    shrineTable = null;
    if (scroll) room.add(scroll);
    scroll = null;
    content.clear(); // the bowl, foliage and town models share their geometry
    room.traverse((o) => {
      if (!o.isMesh) return;
      o.geometry.dispose();
      o.material.dispose();
    });
    room.clear();
    pieces = [];
    smoke = [];
    light = null;
  }
  function layoutScene() {
    const tab = root.dataset.faithTab;
    const panel = root.querySelector('.faith-panel');
    if (!panel || !tab || !panel.clientWidth) return;
    const w = innerWidth / pixels,
      h = innerHeight / pixels;
    const rect = (el) => {
      const b = (typeof el === 'string' ? root.querySelector(el) : el).getBoundingClientRect();
      return {
        x: (b.x + b.width * 0.5) / pixels,
        y: h - (b.y + b.height * 0.5) / pixels,
        w: b.width / pixels,
        h: b.height / pixels,
      };
    };
    // Read the final bounds, even during a resize halfway through opening.
    const head = h - panel.getBoundingClientRect().top / pixels;
    const nodes = Array.from(root.querySelectorAll('.rt-town'));
    const nextAltar = root.querySelector('.rt-altar');
    if (nextAltar !== altar) {
      positioned.disconnect();
      altar = nextAltar;
      if (altar) positioned.observe(altar, { attributeFilter: ['style'] });
    }
    const field = root.querySelector('.rt-field');
    stage = root.querySelector('.sp-stage');
    if (stage) stage.style.transform = 'none';
    const page = rect(panel);
    const key = [
      tab,
      w,
      h,
      head,
      nodes.map((n) => [n.dataset.city, n.style.left, n.style.top].join(',')).join(':'),
      altar?.style.cssText,
      field?.clientHeight,
      field?.clientWidth,
      ...Array.from(root.querySelectorAll('.bo-block,.bo-stats,.sp-stage'), (e) => JSON.stringify(rect(e))),
      ...Array.from(root.querySelectorAll('.bo-tablet,.bo-ghost'), (t) =>
        [t.className, t.offsetLeft, t.offsetTop, t.offsetWidth, t.offsetHeight].join(','),
      ),
    ].join('/');
    if (layout !== key) {
      if (mode !== tab) reset();
      mode = tab;
      layout = key;
      clearRoom();
      Object.assign(camera, { right: w, top: h });
      camera.updateProjectionMatrix();
      const { wood, cloth, dial } = materials;
      opaque(room, w / 2, h / 2, -1.38, w, h, wood);
      if (tab === 'bonuses') inset(room, page.x, page.y, page.w - 0.13, page.h - 0.07, wood, -1.23);
      else if (tab === 'rites')
        inset(room, page.x, page.y, page.w - 0.13, page.h - 0.07, cloth, -1.23).userData.ground = 'LINEN';
      else inset(room, page.x, page.y, page.w - 0.32, page.h - 0.28, cloth, -1.25).userData.ground = 'LINEN';
      inset(room, w / 2, (h + head) / 2, w - 0.08, h - head, wood, -0.64);
      if (tab !== 'bonuses') glow(room, w / 2, page.y, -1.1, w * 1.27, h * 1.12, '#555fd3', 0.08);
      if (tab === 'rites') {
        const f = rect(field);
        const a = rect(altar);
        // The game measures the available width for the cost and preview wings.
        const orbit = root.querySelector('.rt-orbit');
        const o = orbit?.offsetWidth ? rect(orbit) : { x: f.x, y: f.y, w: f.w * 0.86, h: f.h * 0.74 };
        const cap = rect('.rt-cap');
        inset(room, w / 2, cap.y / 2, w - 0.11, cap.y + 0.025, wood, -0.75);
        inset(room, w / 2, cap.y, w - 0.23, cap.h + 0.032, materials.book, -0.49);
        const design = picture(room, o.x, o.y, -1.04, (o.w * 768) / 709, (o.h * 768) / 709, dial, 0.86);
        design.renderOrder = 1;
        const scale = Math.min(a.h * 0.437, a.w * 0.177, f.h * 0.176, 1.27);
        const by = a.y - (f.h < 4.3 ? 0.22 : 0.123) * scale;
        cast(room, a.x, by, -0.96, scale, vesselShadow);
        shadow(room, a.x + 0.09, by - 0.09, scale * 2.4, scale * 1.43);
        const foot = anchor(content, a.x, by, 0.2);
        altarPlate = foot;
        foot.scale.setScalar(scale);
        const vessel = bowl.clone();
        vessel.rotation.x = tilt;
        foot.add(vessel);
        light = halo(foot, 0, 1.33, 1.22, 2.67, 2.37, 0.24);
        mist(foot, 1.42, 0.81);
        for (const [i, node] of nodes.entries()) {
          // Inline coordinates ignore transient hover and stamp transforms.
          const x = f.x - f.w / 2 + parseFloat(node.style.left) / pixels;
          const y = f.y + f.h / 2 - parseFloat(node.style.top) / pixels;
          // In a crowded ring the next town can sit directly under this one.
          // Put captions in the outside margin where the next miniature cannot cover them.
          const label =
            nodes.length <= 20
              ? 'below'
              : Math.abs(y - o.y) < o.h * 0.26
                ? x < o.x
                  ? 'left'
                  : 'right'
                : y > o.y
                  ? 'above'
                  : 'below';
          const d = node.querySelector('.rt-disc').offsetWidth / pixels;
          const s = Math.min(d * (nodes.length > 20 ? 0.83 : 1.24), f.h * 0.167);
          const holy = node.classList.contains('is-holy');
          const place = anchor(content, x, y - 0.154 * s, 0);
          place.scale.setScalar(s);
          const town = towns[holy ? 5 : i % 5].clone();
          const cradle = anchor(place);
          cradle.rotation.x = tilt;
          cradle.add(town);
          cast(room, x, y - 0.154 * s, -0.96, s, townShadows[holy ? 5 : i % 5]);
          shadow(room, x + 0.06, y - 0.19 * s, s * 2.42, s * 1.13);
          const target = glow(place, 0, 0.05, -0.44, 2.96, 2.49, '#ffce6a', 0.33);
          const flame = glow(place, 0, 0.36, 0.83, 2.33, 2.38, '#ff9d33', 0);
          const spark = flare.clone();
          content.add(spark);
          spark.visible = false;
          pieces.push({ place, cradle, target, flame, holy, spark, label });
        }
        const sideSpace = (w - f.w) * 0.5;
        const sc = Math.min(1.05, (sideSpace + 0.25) * 0.55, f.h * 0.19);
        for (const [i, side] of [-1, 1].entries()) {
          const corner = corners[i].clone();
          corner.scale.setScalar(sc);
          const y = side < 0 ? head - 2.05 * sc : cap.y + cap.h * 0.5 + 0.96 * sc;
          corner.position.set(w * 0.5 + side * (w * 0.5 - 0.92 * sc), y, 0.4);
          content.add(corner);
        }
      } else if (tab === 'spread') {
        const map = rect('.sp-stage'),
          side = rect('.sp-side');
        scroll = pressureScroll(content, map, materials, relief.texture);
        inset(room, side.x, side.y, side.w + 0.19, side.h + 0.15, wood, -0.89);
        inset(room, side.x, side.y, side.w + 0.036, side.h - 0.02, materials.book, -0.65);
      } else {
        const stats = rect('.bo-stats');
        inset(room, stats.x, stats.y, stats.w + 0.09, stats.h + 0.12, materials.book);
        const cap = rect('.bo-cap');
        inset(room, w / 2, cap.y, w - 0.14, cap.h + 0.025, wood);
        shrineTable = shrine(root, materials, sprig, mist);
      }
      bake(room);
      interior(room, [0.6, 1, 0.28, -0.6 * page.x - page.y - 0.84], Math.min(w * 0.24, h * 0.377));
    }
    pieces.forEach((p, i) => {
      p.node = nodes[i];
      p.node.dataset.label = p.label;
    });
    shrineTable?.bind(root.querySelectorAll('.bo-tablet,.bo-ghost'));
  }
  function shadow(g, x, y, w, h) {
    const m = glow(g, x, y, -0.91, w * 1.28, h * 1.3, '#090213', 0.98, false);
    const contact = glow(g, x - 0.06, y - 0.016, -0.86, w * 0.74, h * 0.66, '#100414', 0.99, false);
    contact.renderOrder = 3;
    m.renderOrder = 2;
  }
  function mist(g, y, scale) {
    for (let i = 0; i < 2; i++) {
      const m = picture(g, 0, y, 1.1, 0.55 * scale, 1.3 * scale, materials.smoke, 0.56, T.AdditiveBlending);
      m.renderOrder = 4;
      smoke.push(m);
    }
  }
  function reset() {
    phase = 0;
    stamp = 0;
    for (const piece of pieces) piece.lit = false;
    invalidate();
  }
  function perform(ids) {
    if (stamp <= 0) for (const p of pieces) p.lit = false;
    stamp = reduce.matches ? 0 : 1;
    for (const p of pieces) p.lit = (stamp > 0 && p.lit) || ids.includes(Number(p.node.dataset.city));
    draw();
  }
  function update(time, dt) {
    if (stale) {
      stale = false;
      layoutScene();
    }
    const still = reduce.matches;
    phase = still ? 1 : Math.min(1, phase + dt * 1.95);
    stamp = still ? 0 : Math.max(0, stamp - dt * 0.64);
    const entry = openAmount();
    if (scroll && stage) placeScroll(scroll, stage, entry);
    shrineTable?.update(dt, entry, look, still);
    if (mode === 'bonuses')
      smoke.forEach((m, i) => {
        const f = (time * 0.215 + (i % 2) * 0.5 + Math.floor(i / 2) * 0.27) % 1;
        m.position.set(0.074 * Math.sin(f * tau + i), 1.92 + f * 0.73, 0.04);
        m.rotation.z = 0.2 * Math.sin(f * tau + i);
        m.material.opacity = 0.45 * Math.sin(f * Math.PI);
      });
    if (mode !== 'rites') return;
    const lifted = altar?.matches('[data-offer="buy"], :hover, .is-over');
    const pulse = Math.sin(stamp * Math.PI);
    if (light) {
      light.material.opacity = (lifted ? 0.38 : 0.12) + pulse * 0.42;
      altarPlate.position.z = 0.2 + (lifted ? 0.08 : 0);
      altarPlate.rotation.z = 0.11 * (entry - 1);
      altarPlate.scale.y = altarPlate.scale.x * (0.36 + 0.64 * entry);
      smoke.forEach((m, i) => {
        const t = (time * 0.42 + i * 0.5) % 1;
        m.position.y = 1.32 + t * 0.53;
        m.position.x = 0.08 * Math.sin(t * 6.28 + i);
        m.rotation.z = 0.19 * Math.cos(t * 6.28 + i);
        m.material.opacity = Math.sin(t * Math.PI) * (lifted ? 0.77 : 0.44);
      });
    }
    for (const p of pieces) {
      const on = p.node.matches(':hover, :focus-visible, .is-over, .is-best');
      const free = lifted && !!p.node.dataset.riteAction;
      p.cradle.position.y = (on ? 0.085 : 0) - 0.16 * (1 - entry);
      p.target.material.opacity = on ? 0.87 : free ? 0.48 : p.holy ? 0.39 : 0.08;
      const t = Math.min(1, (1 - stamp) * 2.45);
      p.spark.visible = !!p.lit && t < 1;
      if (p.spark.visible) {
        p.spark.position.lerpVectors(altarPlate.position, p.place.position, t);
        p.spark.position.y += 0.5 * (1 - t) + 0.36 * Math.sin(Math.PI * t);
        p.spark.position.z = 1.44;
        p.spark.rotation.z = t * 3;
      }
      p.flame.material.opacity = p.lit && t === 1 ? Math.sin(stamp * 5.31) * 0.98 : 0;
      p.flame.position.y = 0.42 + 0.43 * (1 - stamp);
    }
  }
  const openAmount = () => 1 - (1 - phase) ** 3;
  return {
    invalidate,
    perform,
    update,
    openAmount,
    reset,
    isStill: () =>
      phase === 1 &&
      stamp === 0 &&
      !shrineTable?.moving(look) &&
      (mode === 'spread' || performance.now() - lastPaint < (mode === 'rites' ? 65 : 90)),
    render(renderer) {
      lastPaint = performance.now();
      renderer.render(scene, camera);
      shrineTable?.render(renderer);
    },
  };
}
