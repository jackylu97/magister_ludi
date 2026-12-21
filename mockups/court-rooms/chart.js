import {
  T,
  anchor,
  box,
  pin,
  ball,
  rod,
  plate,
  rand,
  bake,
  tau,
  gilt,
  bronze,
  wood,
  night,
  pearl,
} from '../court-of-seven/studio';
import { sunlight } from '../hermes-table/paint';
import { seatInks } from '../../src/art/seatInks';
import { playerById } from '../../src/sim/state';
import {
  createCaravanChart,
  chartPoint,
  chartGround,
  chartSeam,
  seenColumnsOf,
  GROUND_LAND,
} from '../../src/ui/caravanChart';
import { atlas } from './atlas';
import { panel } from './print';

// The chart writes only M/L chains for roads and routes. Round them
// together so the road, its ink and a dashed paving overlay follow the
// same bends, even where two caravans share the road in opposite directions.
function penRoutes(roads, network, lines, towns) {
  const nodes = new Map();
  function node(key) {
    if (!nodes.has(key)) {
      const [x, y] = key.split(' ').map(Number);
      nodes.set(key, { x, y, links: new Set() });
    }
    return nodes.get(key);
  }
  function read(d) {
    return d
      .split('M')
      .filter(Boolean)
      .map((part) => {
        const points = part.split('L').map(node);
        for (let i = 1; i < points.length; i++) {
          points[i - 1].links.add(points[i]);
          points[i].links.add(points[i - 1]);
        }
        // Prefer the travelled road through a fork over the small spurs
        // between adjacent road tiles in the background network.
        for (let i = 1; i + 1 < points.length; i++) {
          const pt = points[i];
          pt.through ??= [points[i - 1], points[i + 1]];
        }
        return points;
      });
  }
  const paths = [[roads, read(network)]];
  for (const line of lines.querySelectorAll('.cc-line:not(.is-spoke)'))
    paths.push([line, read(line.getAttribute('d'))]);

  // Pin towns and dead ends. On open stretches, vary the pen by
  // less than a tenth of a hex and pull tight corners towards the inside.
  const round = (n) => Math.round(n * 100) / 100;
  for (const { x, y } of towns) node(round(x) + ' ' + round(y)).fixed = true;
  for (const pt of nodes.values()) {
    const { x, y, links } = pt;
    if (links.size === 2) pt.through = [...links];
    if (pt.fixed || !pt.through) {
      pt.pos = [x, y];
      continue;
    }
    const [a, b] = pt.through;
    pt.pos = [
      x + 0.25 * (a.x + b.x - 2 * x) + 0.065 * Math.sin(y * 1.77 + x * 0.84),
      y + 0.25 * (a.y + b.y - 2 * y) + 0.065 * Math.cos(x * 1.65 - y * 0.92),
    ];
  }
  function handle(a, b) {
    const other = !a.fixed && a.through?.includes(b) && a.through.find((p) => p !== b);
    return a.pos.map((v, i) => round(v + (other ? (b.pos[i] - other.pos[i]) / 6 : (b.pos[i] - v) / 3)));
  }
  for (const [path, chains] of paths) {
    let d = '';
    for (const chain of chains) {
      d += 'M' + chain[0].pos.map(round);
      for (let i = 1; i < chain.length; i++) {
        const a = chain[i - 1],
          b = chain[i];
        d += 'C' + handle(a, b) + ' ' + handle(b, a) + ' ' + b.pos.map(round);
      }
    }
    path.setAttribute('d', d);
  }
}

// The ink chart owns all hit-testing, labels and navigation. This relief is
// projected into its exact viewport, with one world unit per hex column.
export function reliefChart(options, draw, paper = false) {
  const chart = createCaravanChart(options);
  const { root, setWorld, setScene, dispose } = chart;
  // Leave a little clear water around the miniature. The route itself is
  // still the screen's own path, including gaps for an unfinished road.
  root.querySelector('.cc-world defs').insertAdjacentHTML(
    'beforeend',
    `
    <clipPath id="court-wake"><path clip-rule="evenodd"/></clipPath>
    <pattern id="court-mist" width="5" height="5" patternUnits="userSpaceOnUse">
      <rect width="5" height="5" fill="#343656"/>
      <path d="M2.5 0V5 M0 2.5H5 M0 0L5 5 M0 5L5 0" stroke="#e4ceaa" stroke-opacity=".12" stroke-width=".025"/>
      <path d="M2.5 2.32L2.54 2.46L2.68 2.5L2.54 2.54L2.5 2.68L2.46 2.54L2.32 2.5L2.46 2.46Z" fill="#d6ae76"/>
    </pattern>`,
  );
  if (paper) {
    const mist = root.querySelector('#court-mist');
    mist.innerHTML = `<rect width="5" height="5" fill="#efd59f"/>
      <path d="M0 2.5H5M2.5 0V5" stroke="#b78853" stroke-opacity=".33" stroke-width=".024"/>
      <path d="M2.5 2.34L2.54 2.46L2.66 2.5L2.54 2.54L2.5 2.66L2.46 2.54L2.34 2.5L2.46 2.46Z" fill="#b78350"/>`;
  }
  const wake = root.querySelector('#court-wake path'),
    lines = root.querySelector('.cc-lines');
  const scene = new T.Scene(),
    camera = new T.OrthographicCamera();
  scene.background = new T.Color(paper ? '#efd59f' : '#174374');
  camera.position.z = 50;
  let towns = [],
    ship,
    camel,
    landLine,
    seaLine,
    time = 0,
    board;
  const changes = new MutationObserver(draw);
  changes.observe(root.querySelector('.cc-stage'), {
    attributes: true,
    subtree: true,
    attributeFilter: ['transform', 'style'],
  });

  function clear() {
    const materials = new Set();
    scene.traverse((m) => {
      if (m.isMesh) {
        m.geometry.dispose();
        materials.add(m.material);
      }
    });
    for (const mat of materials) {
      mat.map?.dispose();
      mat.dispose();
    }
    scene.clear();
    towns = [];
    landLine = seaLine = null;
  }
  const roads = root.querySelector('.cc-road');
  let network = '',
    junctions = [];
  chart.setWorld = (input) => {
    setWorld(input);
    clear();
    const { state, seat } = input,
      { map } = state;
    const ground = chartGround(state, seat);
    const seam = chartSeam(
      map.width,
      seenColumnsOf(map, ground),
      chart.towns.filter((t) => t.mine).map((t) => t.col),
    );
    const point = (tile) => chartPoint(map.width, seam, tile.col, tile.row);
    if (paper) {
      network = roads.getAttribute('d') ?? '';
      junctions = chart.towns.map(point);
    }
    const path = root.querySelector('.cc-land').getAttribute('d');
    // Centre the chart in the same pool of sunlight as the figures on the desk.
    board = anchor(scene, -map.width * 0.5, map.height * 0.43, 0);
    (paper ? atlas : terrain)(
      board,
      new Path2D(path),
      map,
      ground,
      point,
      root.querySelectorAll('.cc-plane'),
      input,
    );
    if (!paper) {
      const occupied = new Set(chart.towns.map((t) => t.row * map.width + t.col));
      const landscape = anchor(board);
      for (const [i, tile] of map.tiles.entries()) {
        if (ground[i] !== GROUND_LAND || occupied.has(i) || tile.road !== undefined) continue;
        const { x, y } = point(tile);
        if (tile.terrain === 'mountain') range(landscape, x - 0.13, -y, 2);
        else if ((tile.feature === 'forest' || tile.feature === 'jungle') && i % 3 !== 0)
          grove(landscape, x, -y, 3);
      }
      bake(landscape);
    }
    for (const t of chart.towns) {
      const { x, y } = point(t);
      const group = anchor(board, x, -y, 1.25);
      const ink = paper ? seatInks(playerById(state, t.ownerId)).primary : undefined;
      town(group, 0, 0, t.mine ? 0 : 1 + (t.ownerId % 2), ink);
      towns.push({ group, id: t.id });
    }
    ship = vessel(board);
    if (paper) camel = packAnimal(board);
    sunlight(scene, { linearTarget: paper, original: true });
    draw();
  };
  chart.setScene = (next) => {
    setScene(next);
    for (const entry of towns) {
      const mark = next.towns.get(entry.id);
      entry.active = mark?.origin || mark?.dest || mark?.lit || (next.posts && mark?.post);
      entry.dimmed = mark?.dim || (next.posts && !mark?.post);
    }
    if (paper) root.querySelector('.post-focus')?.classList.remove('post-focus');
    if (paper && next.posts) {
      lines.replaceChildren();
      const names = new Map(chart.towns.map((t) => [t.id, t.name]));
      for (const town of root.querySelectorAll('.cc-town')) {
        town.tabIndex = town.querySelector('.cc-post') ? 0 : -1;
        town.title = town.ariaLabel =
          names.get(Number(town.dataset.town)) +
          (town.tabIndex === 0 ? ' · Show trading post' : ' · No post');
      }
    }
    if (paper) penRoutes(roads, network, lines, junctions);
    const path = root.querySelector('.cc-lines .is-pick-sea, .cc-lines .is-sea.is-lit');
    seaLine = path && { path, length: path.getTotalLength() };
    const road = paper && !path && lines.querySelector('.is-pick');
    landLine = road && { path: road, length: road.getTotalLength() };
    draw();
  };
  chart.advance = (t) => {
    time = t;
  };
  chart.hasMovingShip = () => Boolean(ship?.visible);
  chart.paint = (renderer, texture) => {
    if (!ship) return;
    const r = texture ? { width: root.clientWidth, height: root.clientHeight } : root.getBoundingClientRect(),
      { k, tx, ty } = chart.view;
    if (!r.width || !r.height || !k) return;
    camera.left = board.position.x - tx / k;
    camera.top = board.position.y + ty / k;
    camera.right = camera.left + r.width / k;
    camera.bottom = camera.top - r.height / k;
    camera.updateProjectionMatrix();
    for (const { group, active, dimmed } of towns) {
      const size = T.MathUtils.clamp(1.43 * k, 20, 57) * (active ? 1.42 : dimmed ? 0.76 : 1);
      group.scale.setScalar((size / k) * (paper ? 0.88 : 1));
    }
    ship.visible = !!seaLine && seaLine.length * k > 90;
    if (ship.visible) {
      const pos = seaLine.path.getPointAtLength(
        seaLine.length * (0.5 + (paper ? 0.17 : 0.28) * Math.sin(time * 0.47)),
      );
      const size = (paper ? Math.min(68, seaLine.length * k * 0.29) : 66) / k;
      ship.position.set(pos.x, -pos.y - 0.11 * size, 5);
      ship.scale.setScalar(size);
      ship.rotation.z = 0.056 * Math.sin(2 * time);
      const { x, y } = pos,
        radius = 0.36 * size;
      wake.setAttribute(
        'd',
        `M-10 -10H500V500H-10Z M${x - radius} ${y}a${radius} ${radius} 0 1 0 ${2 * radius} 0a${radius} ${radius} 0 1 0 ${-2 * radius} 0Z`,
      );
      lines.setAttribute('clip-path', 'url(#court-wake)');
    } else lines.removeAttribute('clip-path');
    if (camel) {
      // A fixed playing piece on long land routes. Never cover a city
      // or break the lines that indicate a stretch of unfinished road.
      camel.visible = false;
      if (landLine && landLine.length * k > 136) {
        const size = Math.min(48, landLine.length * k * 0.21) / k;
        for (const t of [0.5, 0.66, 0.34, 0.78, 0.22]) {
          const pos = landLine.path.getPointAtLength(landLine.length * t);
          const y = -pos.y + 0.18 * size;
          const blocked = towns.some(
            ({ group }) =>
              Math.hypot(group.position.x - pos.x, group.position.y - y - size * 0.32) < size * 1.26,
          );
          if (blocked) continue;
          camel.position.set(pos.x, y, 5);
          camel.scale.setScalar(size);
          camel.visible = true;
          break;
        }
      }
    }
    if (texture) {
      const dpr = Math.min(1.5, renderer.getPixelRatio());
      texture.setSize(Math.round(r.width * dpr), Math.round(r.height * dpr));
      renderer.setRenderTarget(texture);
      renderer.render(scene, camera);
      renderer.setRenderTarget(null);
      return;
    }
    const top = Math.max(r.top, root.closest('#trade').getBoundingClientRect().top);
    if (top >= r.bottom) return;
    renderer.autoClear = false;
    renderer.setViewport(r.left, innerHeight - r.bottom, r.width, r.height);
    renderer.setScissor(r.left, innerHeight - r.bottom, r.width, r.bottom - top);
    renderer.setScissorTest(true);
    renderer.clearDepth();
    renderer.render(scene, camera);
    renderer.setScissorTest(false);
    renderer.setViewport(0, 0, innerWidth, innerHeight);
    renderer.autoClear = true;
  };
  chart.dispose = () => {
    changes.disconnect();
    clear();
    dispose();
  };
  return chart;
}

function terrain(g, land, map, ground, point, ownership) {
  const w = map.width + 2,
    h = map.height + 2;
  panel(
    g,
    w / 2 - 1,
    1 - h / 2,
    0,
    w,
    h,
    32,
  )((p, a, b) => {
    p.scale(a / w, b / h);
    p.translate(1, 1);
    const water = p.createLinearGradient(0, 0, w * 0.48, h);
    water.addColorStop(0, '#27889f');
    water.addColorStop(0.61, '#174d87');
    water.addColorStop(1, '#173965');
    p.fillStyle = water;
    p.fillRect(-1, -1, w, h);
    for (let i = 0; i < w * h * 2; i++) {
      const x = rand() * w,
        y = rand() * h;
      p.beginPath();
      p.moveTo(x, y);
      p.quadraticCurveTo(x + 0.17, y - 0.085, x + 0.39, y);
      p.strokeStyle = i % 4 ? '#7acce746' : '#9fe6fd76';
      p.lineWidth = 0.037;
      p.stroke();
    }
    p.lineJoin = 'round';
    for (const [offset, width, ink] of [
      [0.16, 0.5, '#09396599'],
      [0.09, 0.35, '#59beba'],
      [0.12, 0.21, '#b66834'],
      [0, 0.22, '#ffe595'],
    ]) {
      p.save();
      p.translate(0, offset);
      p.lineWidth = width;
      p.strokeStyle = ink;
      p.stroke(land);
      p.restore();
    }
    p.clip(land, 'evenodd');
    p.fillStyle = '#b6b866';
    p.fillRect(-1, -1, w, h);
    for (const [i, tile] of map.tiles.entries()) {
      if (ground[i] !== GROUND_LAND) continue;
      const { x, y } = point(tile);
      const ink =
        {
          desert: '#e3ab59',
          grassland: '#8cae51',
          plains: '#cdaf59',
          tundra: '#abae8e',
          snow: '#f8ebcb',
          mountain: '#a6784c',
        }[tile.terrain] || '#cfb75f';
      const grad = p.createRadialGradient(x, y, 0, x, y, 1.41);
      grad.addColorStop(0, ink);
      grad.addColorStop(1, ink + '00');
      p.fillStyle = grad;
      p.fillRect(x - 1.45, y - 1.45, 2.9, 2.9);
      for (let j = 0; j < 13; j++) {
        p.fillStyle = j % 3 ? '#fff3a628' : '#6d502524';
        p.beginPath();
        p.ellipse(x + rand() - 0.5, y + rand() - 0.5, rand() * 0.18, 0.05, rand() - 0.5, 0, tau);
        p.fill();
      }
    }
    // Pigment belongs on the paper, underneath the painted rooftops.
    p.globalAlpha = 0.4;
    for (const plane of ownership) {
      p.fillStyle = plane.style.fill;
      p.fill(new Path2D(plane.getAttribute('d')), 'evenodd');
    }
  });
}

function grove(g, x, y, n) {
  for (let i = 0; i < n; i++) {
    const at = anchor(g, x + (rand() - 0.5) * 0.49, y + (rand() - 0.5) * 0.41, 0.23);
    at.rotation.x = 0.65;
    const h = 0.18 + rand() * 0.28;
    pin(at, 0, 0.082, 0, 0.023, 0.164, bronze, 'WOOD', 6);
    ball(at, 0, h * 0.5 + 0.11, 0, 0.081, h * 0.62, 0.087, rand() > 0.48 ? '#287257' : '#568243', 'MATTE', 8);
  }
}
function range(g, x, y, n) {
  for (let i = 0; i < n; i++) {
    const at = anchor(g, x + i * 0.255, y + (rand() - 0.5) * 0.46, 0.237);
    at.rotation.x = 0.65;
    const h = 0.29 + rand() * 0.59;
    pin(at, 0, 0.5 * h, 0, h * 0.57, h, i % 2 ? '#ce884e' : '#a95f3e', 'MATTE', 5, 0.009);
    pin(at, 0, 0.85 * h, 0, h * 0.208, h * 0.335, pearl, 'MATTE', 5, 0.008);
  }
}
function town(g, x, y, style, ink) {
  panel(
    g,
    x + 0.077,
    y - 0.035,
    0.231,
    1.3,
    0.86,
    98,
  )((p, w, h) => {
    p.scale(w, h);
    const grad = p.createRadialGradient(0.5, 0.5, 0, 0.5, 0.5, 0.5);
    grad.addColorStop(0, '#451b1ebf');
    grad.addColorStop(0.6, '#4c233690');
    grad.addColorStop(1, '#47182400');
    p.fillStyle = grad;
    p.fillRect(0, 0, 1, 1);
  });
  const city = anchor(g, x, y, 0.254);
  city.rotation.x = 0.58;
  const roof = ink || ['#d0411f', '#237daf', '#a7334f'][style];
  pin(city, 0, 0.014, 0, 0.395, 0.052, bronze, 'WOOD', 16);
  pin(city, 0, 0.045, 0, 0.373, 0.052, '#ffca78', 'MATTE', 16);
  for (const [a, b, h, w] of [
    [-0.266, 0.027, 0.284, 0.174],
    [0.262, 0.05, 0.338, 0.161],
    [-0.11, -0.111, 0.494, 0.238],
    [0.095, 0.02, 0.621, 0.217],
    [0.019, 0.19, 0.215, 0.284],
  ]) {
    const c = anchor(city, a, 0.065, b);
    c.rotation.y = a > 0 ? -0.37 : 0.38;
    box(c, 0, h * 0.5, 0, w, h, w, '#ffdc99', 0.012);
    if (style === 1) ball(c, 0, h, 0, w * 0.68, w * 0.7, w * 0.68, roof, 'MATTE', 12);
    else pin(c, 0, h + 0.065, 0, w * 0.92, 0.166, roof, 'MATTE', 4, 0.013).rotation.y = Math.PI / 4;
    box(c, 0, h * 0.67, w * 0.51, w * 0.23, 0.075, 0.015, night);
    box(c, 0, 0.052, w * 0.51, 0.066, 0.112, 0.019, '#683127');
  }
  rod(city, [0.094, 0.85, 0], [0.094, 1.108, 0], 0.012, gilt);
  plate(
    city,
    0.1,
    1.105,
    0,
    [
      [0, 0],
      [0.25, -0.055],
      [0, -0.142],
    ],
    roof,
    'MATTE',
    0.02,
    0.003,
  );
  bake(city);
  return city;
}
function packAnimal(parent) {
  const token = anchor(parent);
  const shape = anchor(token);
  shape.rotation.set(0.21, -0.27, 0);
  plate(
    shape,
    0,
    0,
    0,
    [
      [-0.39, 0.02],
      [-0.33, 0.268],
      [-0.237, 0.326],
      [-0.11, 0.519],
      [0.002, 0.517],
      [0.149, 0.344],
      [0.224, 0.383],
      [0.28, 0.594],
      [0.345, 0.732],
      [0.432, 0.77],
      [0.546, 0.68],
      [0.552, 0.623],
      [0.416, 0.609],
      [0.31, 0.201],
      [0.208, 0.132],
      [0.222, 0.01],
      [0.099, 0.01],
      [0.07, 0.186],
      [-0.193, 0.169],
      [-0.258, 0.01],
    ],
    '#da8834',
    'MATTE',
    0.163,
    0.018,
  );
  plate(
    shape,
    0,
    0,
    0.178,
    [
      [-0.235, 0.321],
      [0.099, 0.33],
      [0.067, 0.195],
      [-0.185, 0.205],
    ],
    '#b82516',
    'MATTE',
    0.023,
    0.007,
  );
  rod(shape, [-0.177, 0.229, 0.212], [0.044, 0.226, 0.212], 0.015, gilt);
  ball(shape, 0.412, 0.703, 0.183, 0.024, 0.024, 0.016, night);
  bake(shape);
  return token;
}
function vessel(parent) {
  const ship = anchor(parent);
  plate(
    ship,
    0,
    0,
    0,
    [
      [-0.35, 0.01],
      [-0.2, -0.139],
      [0.208, -0.139],
      [0.365, 0.031],
      [0.129, -0.019],
      [-0.145, -0.022],
    ],
    wood,
    'WOOD',
    0.113,
    0.013,
  );
  rod(ship, [-0.306, 0, 0.115], [0.34, 0.009, 0.115], 0.023, gilt);
  rod(ship, [0, -0.06, 0], [0, 0.465, 0], 0.017, bronze);
  plate(
    ship,
    0,
    0,
    0.034,
    [
      [0.025, 0.394],
      [0.088, 0.334],
      [0.255, 0.108],
      [0.022, 0.047],
    ],
    pearl,
    'MATTE',
    0.028,
    0.008,
  );
  plate(
    ship,
    0,
    0,
    0.034,
    [
      [-0.028, 0.331],
      [-0.216, 0.077],
      [-0.029, 0.062],
    ],
    '#e57537',
    'MATTE',
    0.027,
    0.008,
  );
  plate(
    ship,
    0,
    0.45,
    0,
    [
      [0, 0],
      [-0.157, -0.031],
      [0, -0.069],
    ],
    gilt,
    'METAL',
    0.017,
    0.005,
  );
  return bake(ship);
}
