import { BufferGeometry, Color, Float32BufferAttribute } from 'three';

type Point = [number, number];
type Vertex = [number, number, number];
const at = ([x, z]: Point, y: number): Vertex => [x, y, z];
const mix = (a: Point, b: Point, t: number): Point =>
  [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];

// Two surveyed contours, in hex radii. Leave a long, sunny apron to the
// south and a steeper, rocky shoulder behind the houses. Matching vertices
// on the two contours define the banks of the watercourse and the stairs.
const foot: Point[] = [
  [.81, -.035], [.79, .235], [.755, .305], [.59, .52], [.33, .735],
  [.055, .84], [-.15, .79], [-.275, .73], [-.5, .65], [-.69, .49],
  [-.81, .23], [-.75, -.09], [-.735, -.34], [-.52, -.58], [-.26, -.73],
  [.08, -.715], [.375, -.65], [.585, -.45], [.74, -.29],
];
const crown: Point[] = [
  [.36, -.245], [.34, -.16], [.305, -.105], [.23, -.052], [.135, -.03],
  [.05, -.045], [-.012, -.065], [-.10, -.085], [-.16, -.098], [-.204, -.14],
  [-.258, -.22], [-.271, -.292], [-.235, -.39], [-.17, -.46], [-.08, -.495],
  [.04, -.52], [.155, -.508], [.265, -.435], [.324, -.33],
];
const heights = [.061, .15, .246, .338, .433];
const summit = heights[4]!;
const water = 1, stair = 6;
const heart: Point = [.04, -.28];
const lip = (p: Point) => mix(p, heart, .023);
const stone = ['#a08c74', '#c1ab8c', '#ac9986', '#998879', '#bcaa94', '#93847a'];
// Each patch has soil, the shaded flank of the rows, and a lit crest.
const crops = [
  ['#838038', '#94a338', '#c4d34f'],
  ['#b78a35', '#e3ad34', '#ffda64'],
  ['#777934', '#77973c', '#a7bf47'],
  ['#ac702c', '#d4932d', '#fbbe46'],
  ['#72873b', '#8aaa3b', '#bdd85e'],
] as const;

// Keep the hand-cut facets and their pigments independent at hard edges.
class Sculpt {
  private positions: number[] = [];
  private colors: number[] = [];
  private ink = new Color();

  tri(a: Vertex, b: Vertex, c: Vertex, pigment: string) {
    this.ink.set(pigment);
    for (const v of [a, b, c]) {
      this.positions.push(...v);
      this.colors.push(this.ink.r, this.ink.g, this.ink.b);
    }
  }

  quad(a: Vertex, b: Vertex, c: Vertex, d: Vertex, pigment: string) {
    this.tri(a, b, c, pigment);
    this.tri(a, c, d, pigment);
  }

  finish() {
    const g = new BufferGeometry();
    g.setAttribute('position', new Float32BufferAttribute(this.positions, 3));
    g.setAttribute('color', new Float32BufferAttribute(this.colors, 3));
    g.computeVertexNormals();
    g.computeBoundingBox();
    g.computeBoundingSphere();
    return g;
  }
}

function contour(level: number): Point[] {
  // The stair changes direction at each landing. Other parcels alternately
  // widen and narrow instead of following a concentric pattern.
  const t = level / 4;
  const bend = [0, -.063, .042, -.044, 0][level]!;
  return foot.map((p, i) => {
    const q = mix(p, crown[i]!, t + .042 * Math.sin(Math.PI * t) * Math.sin(i * 1.25 + level));
    if (i === stair || i === stair + 1) q[0] += bend;
    return q;
  });
}

/** Retaining faces have a slight batter, dark joints and light capstones.
 * The block faces are part of the wall itself, with no overlapping decals. */
function wall(s: Sculpt, a: Point, b: Point, c: Point, d: Point, low: number, high: number, seed: number) {
  const count = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / .125);
  const courses = high - low > .075 ? 2 : 1;
  const face = (u: number, v: number) => at(mix(mix(a, b, u), mix(d, c, u), v), low + v * (high - low));
  for (let k = 0; k < courses; k++) {
    const base = k / courses, top = (k + 1) / courses;
    const seam = base + .08 / courses;
    s.quad(face(0, base), face(0, seam), face(1, seam), face(1, base), '#716153');
    let start = 0;
    for (let n = 0; n < count + k; n++) {
      const end = Math.min(1, (n + 1 - k * .5) / count);
      const joint = start + .036 / count;
      s.quad(face(start, seam), face(start, top), face(joint, top), face(joint, seam), '#746457');
      s.quad(face(joint, seam), face(joint, top), face(end, top), face(end, seam),
        stone[(seed * 3 + k * 2 + n * 5) % stone.length]!);
      start = end;
    }
  }
}

/** The walking surface is also sampled for roads, units and picking. */
export function terraceFarmGeometry(): BufferGeometry {
  const s = new Sculpt();
  const contours = heights.map((_, i) => contour(i));
  for (const [level, top] of heights.entries()) {
    const outer = contours[level]!, inner = contours[level + 1];
    const low = level ? heights[level - 1]! : -.012;
    for (let i = 0; i < outer.length; i++) {
      const j = (i + 1) % outer.length;
      const a = outer[i]!, b = outer[j]!;
      const l = lip(a), r = lip(b);
      if (i === water) {
        // A narrow spill over each lip joins the blue-green troughs.
        const seam = low + (top - low) * .14;
        const p = at(mix(a, l, .14), seam), q = at(mix(b, r, .14), seam);
        s.quad(at(a, low), p, q, at(b, low), '#b2e2cf');
        s.quad(p, at(l, top), at(r, top), q, '#4a989a');
      } else if (i !== stair || !level) {
        wall(s, a, b, r, l, low, top, i + level);
      }
      if (!inner) {
        const p = mix(l, heart, .085), q = mix(r, heart, .085);
        s.quad(at(l, top), at(p, top), at(q, top), at(r, top), '#d0b083');
        s.tri(at(p, top), at(heart, top), at(q, top), i < 9 ? '#d3a666' : '#a89d50');
        continue;
      }
      const d = inner[i]!, c = inner[j]!;
      const point = (u: number, v: number) => mix(mix(l, r, u), mix(d, c, u), v);
      const belt = (from: number, to: number, h: number, k: number, color: string) =>
        s.quad(at(point(0, from), top + h), at(point(0, to), top + k),
          at(point(1, to), top + k), at(point(1, from), top + h), color);

      if (i === stair) {
        const rise = heights[level + 1]! - top;
        for (let step = 0; step < 4; step++) {
          const u = step / 4, v = (step + 1) / 4, y = top + rise * v;
          belt(u, u, rise * u, rise * v, '#806753');
          belt(u, v, rise * v, rise * v, step % 2 ? '#d9bf8c' : '#c8aa80');
          // Close both exposed sides of each step.
          for (const side of [0, 1]) {
            const p = point(side, u), q = point(side, v);
            const left = side ? q : p, right = side ? p : q;
            s.quad(at(left, top), at(right, top), at(right, y), at(left, y), '#a08970');
          }
        }
        const high = top + rise;
        s.quad(at(d, high), at(lip(d), high), at(lip(c), high), at(c, high), '#ddc593');
        s.tri(at(d, top), at(lip(d), high), at(d, high), '#a08970');
        s.tri(at(c, top), at(c, high), at(lip(c), high), '#a08970');
        continue;
      }
      if (i === water) {
        for (const [u, v, color] of [
          [0, .16, '#d5be94'], [.16, .28, '#98ddcd'], [.28, .84, '#429393'], [.84, 1, '#c7a17a'],
        ] as const) {
          s.quad(at(point(u, 0), top), at(point(u, 1), top), at(point(v, 1), top), at(point(v, 0), top), color);
        }
        continue;
      }
      const far = i >= 12 && i <= 17;
      const field = (Math.floor((i + level % 2) / 3) + level * 2) % crops.length;
      const [soil, shade, light] = crops[field]!;
      belt(0, .11, 0, 0, i % 3 === 1 ? '#d5bf94' : '#c1ae8f');
      belt(.11, .19, 0, 0, soil);
      // Low folded rows throw real shadows without a forest of tiny stalks.
      const rows = far ? 2 : 3;
      for (let row = 0; row < rows; row++) {
        const start = .19 + row * .75 / rows, width = .75 / rows;
        const h = far ? .007 : .01;
        belt(start, start + width * .26, 0, h, shade);
        belt(start + width * .26, start + width * .82, h, h * .82, light);
        belt(start + width * .82, start + width, h * .82, 0, shade);
      }
      belt(.94, 1, 0, 0, soil);
    }
  }
  return s.finish();
}

/** One non-walkable detail batch. Keep the buildings, trees and boulders
 * out of the terrain sampler so a passing unit never climbs a roof. */
export function terraceFarmsteadGeometry(): BufferGeometry {
  const s = new Sculpt();
  const ring = (x: number, z: number, rx: number, rz: number, sides: number): Point[] =>
    Array.from({ length: sides }, (_, i) => {
      const angle = i * Math.PI * 2 / sides;
      return [x + rx * Math.cos(angle), z + rz * Math.sin(angle)];
    });
  const band = (base: Point[], rim: Point[], low: number, high: number, ink: string) => {
    for (let i = 0; i < base.length; i++) {
      const j = (i + 1) % base.length;
      s.quad(at(base[i]!, low), at(rim[i]!, high), at(rim[j]!, high), at(base[j]!, low), ink);
    }
  };
  const peak = (base: Point[], tip: Vertex, y: number, ink: string) => {
    for (let i = 0; i < base.length; i++) s.tri(at(base[i]!, y), tip, at(base[(i + 1) % base.length]!, y), ink);
  };

  // Trapezoid doorway, thick eaves and a tied ridge. The door faces the last step.
  const house = (x: number, z: number, h: number): Vertex =>
    [-.028 + x * .99 + z * .14, summit + h, -.296 + z * .99 - x * .14];
  const corners = (w: number, d: number, h: number) =>
    [house(w, -d, h), house(w, d, h), house(-w, d, h), house(-w, -d, h)];
  const wrap = (lo: Vertex[], hi: Vertex[], color: string) => {
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4;
      s.quad(lo[i]!, hi[i]!, hi[j]!, lo[j]!, color);
    }
  };
  wrap(corners(.134, .095, 0), corners(.128, .091, .034), '#987359');
  wrap(corners(.128, .091, .034), corners(.121, .086, .136), '#ffe1a8');
  s.quad(house(.032, .098, 0), house(.023, .091, .102), house(-.036, .091, .102), house(-.046, .098, 0), '#422b31');
  s.quad(house(.13, .025, .057), house(.126, .025, .102), house(.126, -.021, .102), house(.13, -.021, .057), '#513430');
  const edge = corners(.15, .115, .135);
  wrap(corners(.151, .116, .116), edge, '#904025');
  const ridgeL = house(-.115, 0, .253), ridgeR = house(.115, 0, .253);
  s.tri(edge[0]!, ridgeR, edge[1]!, '#d56725');
  s.tri(edge[2]!, ridgeL, edge[3]!, '#c55426');
  for (const [a, b, u, v] of [[edge[1]!, edge[2]!, ridgeR, ridgeL], [edge[3]!, edge[0]!, ridgeL, ridgeR]] as const) {
    const along = (p: Vertex, q: Vertex, t: number): Vertex =>
      [p[0] + (q[0] - p[0]) * t, p[1], p[2] + (q[2] - p[2]) * t];
    const straw = ['#db6126', '#eb7625', '#e77327', '#ea802b'];
    for (let i = 0; i < 11; i++) {
      s.quad(along(a, b, i / 11), along(u, v, i / 11), along(u, v, (i + 1) / 11),
        along(a, b, (i + 1) / 11), straw[i % straw.length]!);
    }
  }
  const ridge = corners(.125, .011, .25);
  wrap(corners(.125, .011, .24), ridge, '#8e4929');
  s.quad(ridge[0]!, ridge[3]!, ridge[2]!, ridge[1]!, '#fca743');

  // A round storehouse, with the spring collected in a stone-lined basin below.
  const silo = ring(.196, -.303, .072, .072, 9);
  band(silo, silo, summit, summit + .102, '#efc48a');
  const roof = ring(.196, -.303, .09, .09, 9);
  band(roof, roof, summit + .084, summit + .106, '#914326');
  peak(roof, [.196, summit + .195, -.303], summit + .106, '#f6932f');
  const pool = ring(.239, -.154, .072, .053, 9);
  band(pool, pool, summit, summit + .018, '#917867');
  band(pool, ring(.239, -.154, .055, .038, 9), summit + .018, summit + .019, '#e7ca8e');
  peak(ring(.239, -.154, .055, .038, 9), [.239, summit + .019, -.154], summit + .019, '#46a29b');

  const mouth = crown[water]!, bank = crown[water + 1]!;
  const spoutL = at([.302, -.153], summit + .021), spoutR = at([.285, -.119], summit + .021);
  s.quad(spoutL, at([.267, -.164], summit + .021), at([.255, -.13], summit + .021), spoutR, '#5dbab1');
  s.quad(at(lip(mouth), summit), spoutL, spoutR, at(lip(bank), summit), '#56a5a4');

  function tree(x: number, z: number, base: number, h: number, w: number) {
    const trunk = ring(x, z, .011, .011, 5);
    band(trunk, trunk, base, base + h * .36, '#73472c');
    const bottom = ring(x, z, w * .55, w * .52, 6);
    const middle = ring(x + .006, z, w, w * .9, 6);
    const tip = ring(x - .003, z, w * .72, w * .7, 6);
    band(bottom, middle, base + h * .22, base + h * .45, '#28523a');
    band(middle, tip, base + h * .45, base + h * .76, '#447345');
    peak(tip, [x + w * .12, base + h, z], base + h * .76, '#79923c');
  }
  tree(-.183, -.30, summit, .32, .058);
  tree(-.18, -.198, summit, .211, .047);
  tree(.105, -.442, summit, .206, .04);

  // Little clumps along the unplanted shoulders soften the edge of the model.
  for (const [i, level] of [[9, 0], [11, 1], [12, 2], [16, 1], [17, 2], [0, 0], [8, 2]] as const) {
    const base = heights[level]!, outer = contour(level), inner = contour(level + 1);
    for (let n = 0; n < 3; n++) {
      const t = .18 + n * .25;
      const [x, z] = mix(mix(outer[i]!, outer[i + 1]!, t), mix(inner[i]!, inner[i + 1]!, t), n === 1 ? .57 : .36);
      const width = n === 1 ? .05 : .031;
      const roots = ring(x, z, width, width * .88, 5);
      const rim = ring(x + .005, z, width * .77, width * .75, 5);
      band(roots, rim, base, base + width * .99, '#486234');
      peak(rim, [x, base + width * 1.56, z], base + width * .99, n === 1 ? '#749133' : '#91a539');
    }
  }
  return s.finish();
}
