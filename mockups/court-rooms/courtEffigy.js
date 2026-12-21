import { T, anchor, bake, ball, box, glow, pin, plate, ring, shape, star, tau } from '../court-of-seven/studio';
import { leaderPortraitUrl } from '../../src/ui/leaderPortraits';
import { leaderDef } from '../../src/sim/leaderData';
import { interior } from './interior';

// Outlines on the original 720 × 960 paintings. The lower edges taper into
// the gilded socket. Each painted face and its cut brass backing use one die.
const dies = {
  cyrusTheGreat: [
    [105, 669], [0, 535], [0, 325], [38, 315], [97, 320], [173, 350], [139, 322],
    [135, 294], [143, 285], [126, 265], [131, 237], [146, 223], [180, 219],
    [178, 187], [196, 169], [218, 171], [232, 142], [226, 63], [240, 81], [245, 63],
    [247, 99], [267, 101], [271, 62], [296, 88], [316, 83], [300, 52], [321, 21],
    [346, 50], [337, 76], [374, 72], [370, 57], [390, 35], [405, 58], [400, 73],
    [434, 85], [428, 40], [453, 29], [466, 59], [449, 93], [465, 121], [483, 84],
    [478, 147], [505, 105], [482, 168], [502, 193], [486, 216], [494, 255], [481, 277],
    [461, 276], [448, 300], [447, 339], [430, 354], [432, 402], [418, 427], [390, 430],
    [378, 469], [400, 479], [432, 515], [440, 550], [462, 563], [471, 554], [535, 619],
    [551, 622], [558, 646], [545, 669],
  ],
  joan: [
    [117, 735], [0, 665], [0, 408], [45, 404], [112, 432], [156, 460], [189, 505],
    [227, 470], [196, 435], [154, 436], [114, 419], [122, 377], [87, 362],
    [66, 333], [64, 298], [83, 263], [120, 235], [172, 214], [207, 169],
    [272, 117], [366, 83], [386, 67], [411, 75], [427, 104], [451, 102],
    [470, 123], [493, 179], [501, 204], [480, 258], [487, 296], [532, 337],
    [555, 353], [561, 394], [541, 425], [476, 462], [402, 475], [406, 514],
    [500, 568], [586, 525], [577, 591], [617, 607], [655, 640], [674, 685], [643, 735],
  ],
  lorenzoDeMedici: [
    [118, 715], [0, 583], [0, 343], [61, 330], [126, 340], [195, 368], [249, 404],
    [271, 335], [239, 318], [233, 294], [207, 283], [162, 248], [151, 225], [167, 195],
    [185, 187], [179, 161], [201, 138], [260, 115], [282, 89], [333, 83], [365, 56],
    [399, 58], [418, 88], [439, 86], [456, 106], [449, 121], [481, 135], [488, 161],
    [469, 179], [489, 198], [483, 230], [506, 245], [475, 282], [452, 286],
    [437, 331], [416, 353], [408, 363], [399, 413], [410, 419], [411, 465], [478, 499],
    [521, 528], [569, 528], [607, 561], [624, 574], [679, 608], [652, 681], [604, 715],
  ],
  pachacuti: [
    [165, 768], [231, 721], [304, 664], [285, 653], [296, 629], [344, 604],
    [334, 520], [308, 510], [257, 501], [245, 480], [263, 433], [260, 424],
    [270, 411], [264, 403], [284, 380], [264, 368], [267, 358], [317, 317],
    [334, 283], [321, 276], [351, 239], [390, 222], [429, 214], [483, 125],
    [554, 49], [595, 23], [621, 29], [649, 87], [705, 73], [720, 78], [720, 320],
    [688, 336], [630, 374], [655, 441], [720, 458], [720, 662], [636, 768],
  ],
  mansaMusa: [
    [107, 776], [0, 675], [86, 604], [167, 544], [234, 510], [210, 491], [207, 453],
    [224, 430], [252, 424], [273, 397], [307, 403], [309, 375], [262, 380],
    [243, 369], [249, 315], [243, 280], [241, 252], [225, 226], [228, 211], [242, 197],
    [260, 158], [259, 141], [277, 138], [302, 123], [329, 119], [393, 124], [449, 139],
    [445, 159], [456, 192], [476, 218], [511, 223], [525, 254], [576, 252], [598, 266],
    [594, 297], [609, 326], [594, 347], [601, 363], [720, 379], [720, 635], [609, 776],
  ],
};

const gilt = '#ffc466', gold = '#d8822c', bronze = '#90411e';

function effigy(root, id, draw) {
  const g = anchor(root);
  const outline = dies[id];
  const base = outline[0][1];
  const center = (outline[0][0] + outline.at(-1)[0]) / 2;
  const step = 5.17 / (base - Math.min(...outline.map(p => p[1])));
  const dx = ['joan', 'lorenzoDeMedici', 'cyrusTheGreat'].includes(id) ? -step : step;
  const edge = outline.map(([x, y]) => [(x - center) * dx, (base - y) * step]);
  const mount = anchor(g, 0, 0.47, 0);
  plate(mount, 0, 0, -0.24, edge, gold, 'METAL', 0.19, 0.05);
  // Lay the original painting on the face of the carving. Do not stretch
  // different portraits into the same rectangular window.
  const face = new T.ShapeGeometry(new T.Shape(edge.map(([x, y]) => new T.Vector2(x, y))));
  const { position, uv } = face.attributes;
  for (let i = 0; i < position.count; i++)
    uv.setXY(i, (center + position.getX(i) / dx) / 720, 1 - (base - position.getY(i) / step) / 960);
  const map = new T.TextureLoader().load(leaderPortraitUrl(id), draw);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  const panel = shape(mount, face, new T.MeshBasicMaterial({ map }), 0, 0, 0.006);
  panel.userData.ground = 'CHART';
  const color = leaderDef(id).colors.primary;
  pin(g, 0, 3.15, -0.66, 2.46, 0.11, color, 'MATTE', 64).rotation.x = Math.PI / 2;
  interior(bake(g), [0.37, -0.81, 0, 1.25], 5.1, 0.65);
  return g;
}

// The portrait, halo and base are at different depths. The same small
// sculpture can stand in the side niche or come forward into the light.
export function courtEffigy(scene, draw) {
  const root = anchor(scene);
  const stand = anchor(root);
  const medallion = anchor(stand, 0, 3.15, -0.53);
  for (const [r, t, c] of [[2.49, 0.095, bronze], [2.46, 0.055, gilt], [2.28, 0.025, gilt], [1.91, 0.04, gold]])
    ring(medallion, 0, 0, 0, r, t, c, 'METAL', 80);
  for (let i = 0; i < 64; i++) {
    const a = i * tau / 64;
    const ray = anchor(medallion);
    ray.rotation.z = a;
    plate(ray, 0, 0, 0, [[-0.045, 1.86], [0, i % 2 ? 2.07 : 2.24], [0.045, 1.86]], gilt);
    if (i % 4 === 0) star(ray, 0, 2.37, 0, 0.079, gilt);
  }
  const foot = anchor(stand, 0, 0.35, 0.1);
  foot.rotation.x = 0.2;
  for (const [w, y, d, h, c] of [
    [4.94, -0.23, 1.62, 0.21, '#742922'], [4.92, -0.12, 1.58, 0.07, gilt],
    [4.58, 0.06, 1.32, 0.32, bronze], [4.85, 0.25, 1.44, 0.09, gilt],
  ]) box(foot, 0, y, 0, w, h, d, c, 0.028, 'WOOD');
  for (const d of [-1, 1]) {
    for (let i = 1; i <= 5; i++) star(foot, d * i * 0.41, 0.04, 0.68, 0.075, gilt);
    box(foot, d * 1.89, 0.3, 0.29, 0.132, 0.48, 0.16, gold, 0.028, 'METAL');
    ball(foot, d * 1.89, 0.53, 0.29, 0.082, 0.082, 0.082, gilt);
  }
  pin(foot, 0, 0.05, 0.68, 0.26, 0.12, gold).rotation.x = Math.PI / 2;
  star(foot, 0, 0.05, 0.755, 0.19, '#ffde83');
  glow(stand, 0.31, 0.02, 0.99, 8.6, 1.05, '#210c1c', 0.96, false);
  interior(bake(stand));
  const step = anchor(root);
  box(step, 0, -0.27, 0, 5.36, 0.46, 1.71, '#68282b', 0.04, 'WOOD');
  box(step, 0, -0.06, 0, 5.44, 0.068, 1.77, '#df9654', 0.032, 'METAL');
  interior(bake(step));
  const figures = new Map();
  let current;
  return (id, x, raised, size, dx) => {
    root.visible = !!dies[id];
    if (!root.visible) return;
    if (!figures.has(id)) figures.set(id, effigy(root, id, draw));
    if (current) current.visible = false;
    current = figures.get(id);
    current.visible = true;
    root.scale.setScalar(size);
    root.rotation.y = -0.25 + dx * 0.08;
    step.visible = raised;
    root.position.set(x + dx * 0.1, 0.52 + (raised ? 0.46 * size : 0), 2.58);
  };
}
