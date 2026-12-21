import { panel } from './print';
import { GROUND_LAND, mixInk, ownershipAsSeen } from '../../src/ui/caravanChart';
import { seatInks } from '../../src/art/seatInks';
import { playerById } from '../../src/sim/state';

// Reuse the outlines the chart already traced. Like chartShape, count only
// explored land owners and visit them in seat order, including empty outlines.
function territories(state, seat, ground, planes) {
  const ids = new Set();
  ownershipAsSeen(state, seat).forEach((owner, i) => {
    if (owner >= 0 && ground[i] === GROUND_LAND) ids.add(owner);
  });
  return Array.from(ids)
    .sort((a, b) => a - b)
    .map((id, i) => {
      const { primary } = seatInks(playerById(state, id));
      const path = new Path2D(planes[i].getAttribute('d'));
      return { path, primary, tint: planes[i].style.fill, own: id === seat };
    });
}

function paintTerritory(p, { path, primary, tint, own }) {
  p.save();
  p.clip(path, 'evenodd');
  // Keep the terrain wash visible. Pigment pools on the inside of each
  // frontier so two empires sharing an edge both keep their own stripe.
  p.fillStyle = tint;
  p.globalAlpha = 0.42;
  p.fill(path, 'evenodd');
  p.fillStyle = primary;
  p.globalAlpha = own ? 0.25 : 0.2;
  p.fill(path, 'evenodd');
  for (const [width, colour, alpha] of [
    [0.59, primary, 0.14],
    [0.32, primary, 0.21],
    [0.21, mixInk(primary, '#3a2027', 0.29), 0.93],
    [0.05, '#ffedbc', 0.9],
  ]) {
    p.lineWidth = width;
    p.strokeStyle = colour;
    p.globalAlpha = alpha;
    p.stroke(path);
  }
  p.restore();
}

// Print the same explored coastline and borders used for hit testing.
// The ink is baked once per recorded world. Panning moves the whole sheet.
export function atlas(g, land, map, ground, point, ownership, { state, seat }) {
  const w = map.width + 2,
    h = map.height + 2;
  let seed = 913;
  const rand = () => (seed = Math.imul(seed, 16807) >>> 0) / 4294967296;
  panel(
    g,
    w / 2 - 1,
    1 - h / 2,
    0,
    w,
    h,
    Math.min(38, Math.floor(3072 / w)),
  )((p, a, b) => {
    p.scale(a / w, b / h);
    p.translate(1, 1);
    p.lineJoin = p.lineCap = 'round';
    const ocean = p.createLinearGradient(0, 0, w * 0.36, h);
    ocean.addColorStop(0, '#486eae');
    ocean.addColorStop(0.46, '#416eab');
    ocean.addColorStop(1, '#224d88');
    p.fillStyle = ocean;
    p.fillRect(-1, -1, w, h);
    for (let i = 0; i < w * h * 2; i++) {
      const x = rand() * w,
        y = rand() * h;
      p.strokeStyle = i % 3 ? '#e4eedd60' : '#293b8144';
      p.lineWidth = 0.024;
      p.beginPath();
      for (let j = 0; j < 3; j++) {
        const u = x + j * 0.14;
        p.moveTo(u, y);
        p.quadraticCurveTo(u + 0.07, y + 0.075, u + 0.14, y);
      }
      p.stroke();
    }
    for (const [width, color] of [
      [1.48, '#c8deae46'],
      [1.04, '#d9e4bc50'],
      [0.65, '#f1ebb36a'],
      [0.31, '#ffebb4'],
      [0.14, '#624733'],
    ]) {
      p.lineWidth = width;
      p.strokeStyle = color;
      p.stroke(land);
    }
    p.save();
    p.clip(land, 'evenodd');
    p.fillStyle = '#f4d695';
    p.fillRect(-1, -1, w, h);
    for (const [i, tile] of map.tiles.entries()) {
      if (ground[i] !== GROUND_LAND) continue;
      const { x, y } = point(tile);
      const ink =
        {
          grassland: '#78a550',
          plains: '#deb647',
          mountain: '#bc7346',
          snow: '#fff9df',
          desert: '#eea955',
          tundra: '#c2b7a2',
        }[tile.terrain] || '#e9bc77';
      const wash = p.createRadialGradient(x, y, 0, x, y, 1.17);
      wash.addColorStop(0, ink + 'ac');
      wash.addColorStop(1, ink + '00');
      p.fillStyle = wash;
      p.fillRect(x - 1.2, y - 1.2, 2.4, 2.4);
    }
    for (const territory of territories(state, seat, ground, ownership)) paintTerritory(p, territory);
    for (const [i, tile] of map.tiles.entries()) {
      if (ground[i] !== GROUND_LAND || tile.road !== undefined) continue;
      const { x, y } = point(tile);
      const peaks = tile.terrain === 'mountain';
      if (!peaks && tile.feature !== 'forest' && tile.feature !== 'jungle') continue;
      for (let j = 0; j < (peaks ? 2 : 4); j++) {
        p.save();
        const s = peaks ? 0.55 + rand() * 0.42 : 0.29 + rand() * 0.28;
        p.translate(x + ((j % 2) - 0.5) * 0.43 + rand() * 0.1, y + (j < 2 ? -0.07 : 0.32) + rand() * 0.075);
        p.scale(s, s);
        if (peaks) {
          p.fillStyle = '#f19f52';
          p.fill(new Path2D('M-.53 .25L-.22 -.16 0 -.56 .19 -.31 .47 .22Z'));
          p.fillStyle = '#684351';
          p.fill(new Path2D('M.47 .22L.04 -.53 .03 -.08 -.11 .08 .14 .01 .09 .11Z'));
          p.fillStyle = '#ffedc2';
          p.fill(new Path2D('M-.19 -.17L0 -.56 .22 -.22 .05 -.31 0 -.22 -.07 -.3Z'));
          p.strokeStyle = '#6c482d';
          p.lineWidth = 0.04;
          p.stroke(new Path2D('M-.53 .25L-.22 -.16 0 -.56 .19 -.31 .47 .22'));
        } else {
          p.fillStyle = '#664c28';
          p.fillRect(-0.047, -0.1, 0.094, 0.38);
          const pine = j === 0 || (tile.feature === 'forest' && j === 3);
          p.fillStyle = j % 2 ? '#245744' : '#467944';
          p.beginPath();
          p.ellipse(0, -0.19, pine ? 0.179 : 0.34, pine ? 0.61 : 0.352, 0, 0, Math.PI * 2);
          p.fill();
          p.fillStyle = '#87a84b';
          p.beginPath();
          p.ellipse(-0.081, -0.293, pine ? 0.074 : 0.181, pine ? 0.421 : 0.194, 0.17, 0, Math.PI * 2);
          p.fill();
        }
        p.restore();
      }
    }
    p.strokeStyle = '#60402b';
    p.lineWidth = 0.085;
    p.stroke(land);
    p.restore();
  });
}
