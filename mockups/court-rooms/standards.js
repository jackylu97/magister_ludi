import {
  T,
  anchor,
  ball,
  box,
  canvas,
  glow,
  curve,
  pin,
  ring,
  rod,
  shade,
  shape,
  star,
  tau,
  bake,
} from '../court-of-seven/studio';
import { afternoonSun, brush, opaque, sunlight } from '../hermes-table/paint';
import { bay } from '../hermes-table/bay';
import { honey, gold, copper, flat, rankSeal, lamp, scorePlate, waxSeal } from './regalia';
import { arcadeCourt, standardPole } from './vault';
import { roomFloor } from './imperialGallery';

function embroidery(seat, fresco) {
  return canvas(640, 1648, (p, w, h) => {
    const { primary, secondary, portrait, face } = seat;
    p.fillStyle = primary;
    p.fillRect(0, 0, w, h);
    if (fresco) {
      p.strokeStyle = secondary;
      p.lineWidth = 11;
      p.beginPath();
      p.moveTo(17, 0);
      p.lineTo(17, h - 268);
      p.lineTo(w / 2, h - 21);
      p.lineTo(w - 17, h - 268);
      p.lineTo(w - 17, 0);
      p.stroke();
    } else {
      // Gilt-thread lattice and the seat's second ink, under the likeness.
      p.strokeStyle = secondary;
      p.globalAlpha = 0.16;
      for (let i = -24; i < 40; i++)
        for (const side of [-1, 1]) {
          p.beginPath();
          p.moveTo(0, 63 * i);
          p.lineTo(w, 63 * i + w * side);
          p.lineWidth = 3;
          p.stroke();
        }
      p.globalAlpha = 1;
      for (const [d, col, weight] of [
        [14, secondary, 23],
        [33, '#ffdb83', 4],
        [61, secondary, 4],
      ]) {
        p.strokeStyle = col;
        p.lineWidth = weight;
        p.beginPath();
        p.moveTo(d, 0);
        p.lineTo(d, h - 255 - d * 0.53);
        p.lineTo(w / 2, h - d * 1.15);
        p.lineTo(w - d, h - 255 - d * 0.53);
        p.lineTo(w - d, 0);
        p.stroke();
      }
      p.fillStyle = secondary;
      for (const x of [48, w - 48])
        for (let y = 53; y < h - 276; y += 34) {
          p.beginPath();
          p.moveTo(x, y - 12);
          p.lineTo(x + 5, y);
          p.lineTo(x, y + 12);
          p.lineTo(x - 5, y);
          p.fill();
        }
    }
    // The painted leader fills a lancet opening, centred on the original face.
    function arch(inset) {
      const left = 64 + inset,
        right = w - left,
        b = 888 - inset;
      p.beginPath();
      p.moveTo(left, b - 65);
      p.lineTo(left, 482);
      p.bezierCurveTo(left, 343, 170, 271 + inset, w / 2, 199 + inset);
      p.bezierCurveTo(w - 170, 271 + inset, right, 343, right, 482);
      p.lineTo(right, b - 65);
      p.quadraticCurveTo(w / 2, b + 50, left, b - 65);
      p.closePath();
    }
    for (const [inset, col] of [
      [-7, '#4a2530'],
      [1, '#fad071'],
      [12, '#935328'],
      [21, '#ffda89'],
    ]) {
      arch(inset);
      p.fillStyle = col;
      p.fill();
    }
    p.save();
    arch(28);
    p.clip();
    const ratio = 0.825;
    const iw = portrait.width * ratio,
      ih = portrait.height * ratio;
    const x = Math.min(92, Math.max(w - 92 - iw, w * 0.5 - iw * face.x));
    p.drawImage(portrait, x, Math.min(221, 461 - ih * face.y), iw, ih);
    const shadow = p.createLinearGradient(0, 220, 0, 830);
    shadow.addColorStop(0, '#48172d88');
    shadow.addColorStop(0.29, '#47132800');
    shadow.addColorStop(0.74, '#55171c00');
    shadow.addColorStop(1, '#35142f8e');
    p.fillStyle = shadow;
    p.fillRect(0, 0, w, h);
    p.restore();
    // Pearl corner pins, damascene trim and the imperial arms below the portrait.
    if (!fresco)
      for (const x of [76, w - 76]) {
        for (const y of [266, 852]) {
          p.save();
          p.translate(x, y);
          p.rotate(Math.PI / 4);
          p.fillStyle = '#613322';
          p.fillRect(-26, -26, 52, 52);
          p.fillStyle = '#ffc167';
          p.fillRect(-22, -22, 44, 44);
          p.fillStyle = '#146063';
          p.fillRect(-12, -12, 24, 24);
          p.restore();
        }
      }
    p.drawImage(seat.arms, 172, 1203, 296, 296);
    if (fresco) return;
    // Cool occlusion below the pole and plaque. Let the lit cloth show along
    // their left edge. These shadows follow the cloth when a banner is lifted.
    const shade = p.createLinearGradient(0, 0, 0, h);
    shade.addColorStop(0, '#1817328a');
    shade.addColorStop(0.12, '#201a4000');
    shade.addColorStop(0.7, '#25204700');
    shade.addColorStop(0.72, '#1915397a');
    shade.addColorStop(0.78, '#18163800');
    p.fillStyle = shade;
    p.fillRect(0, 0, w, h);
    brush(p, 0.87);
    // A subtle twill that follows the actual folds in the mesh.
    for (let i = 0; i < h; i += 4) {
      p.fillStyle = '#ffdea50d';
      p.fillRect(0, i, w, 1);
      p.fillStyle = '#17091914';
      p.fillRect(0, i + 1, w, 1);
    }
  });
}
function tapestry(g, seat, knot, fresco) {
  const w = 2.49,
    length = 6.42;
  const mesh = new T.PlaneGeometry(w, length, 36, 32);
  const pos = mesh.attributes.position,
    uv = mesh.attributes.uv;
  const offset = new Float32Array(pos.count),
    drift = new Float32Array(pos.count),
    fall = new Float32Array(pos.count);
  for (let i = 0; i < pos.count; i++) {
    const t = 1 - uv.getY(i),
      x = uv.getX(i) - 0.5;
    const drop = t * length - Math.abs(x) * 2 * Math.max(0, t * length - (length - 1.01));
    const hem = fresco ? Math.pow(t, 5) * (0.14 + 0.096 * Math.sin(x * 8 + seat.playerId)) : 0;
    pos.setY(i, -drop - (fresco ? 0.128 : 0) + hem);
    uv.setY(i, 1 - drop / length);
    offset[i] =
      (0.095 * Math.cos(x * tau * 3.21 + 0.83 * t) + 0.032 * Math.sin(x * tau * 6.5 + t)) *
      (0.78 + 0.32 * Math.cos(t * tau));
    // Hang the two long folds from the tabs. Bake their depth once and
    // animate only the additional displacement of the free end.
    if (fresco) {
      const u = uv.getX(i),
        v = -pos.getY(i) / length;
      const curl = v ** 4;
      const fold = 0.209 * Math.sin(u * 7.4 + v * 0.92 + seat.playerId) + 0.198 * Math.sin(u * 13 - v * 3.9);
      offset[i] = (0.2 + Math.abs(x * 2) ** 3) * offset[i] + (0.092 + 0.84 * curl) * fold;
      drift[i] = 0.211 * curl;
      fall[i] = 0.112 * curl * Math.sin(u * 6.5 + seat.playerId);
    }
  }
  const mat = new T.MeshBasicMaterial({
    map: embroidery(seat, fresco),
    vertexColors: true,
    side: T.DoubleSide,
  });
  if (!fresco) mesh.setAttribute('color', new T.BufferAttribute(new Float32Array(pos.count * 3), 3));
  const colors = mesh.attributes.color;
  const silk = shape(g, mesh, mat, 0, 0, 0);
  if (fresco) {
    silk.userData.ground = 'FLAG';
    silk.userData.weaveOffset = new T.Vector2(seat.playerId * 0.37, seat.playerId * 0.61);
  }
  silk.frustumCulled = false;
  const sun = new T.Vector3();
  return (time) => {
    for (let i = 0; i < pos.count; i++) {
      const t = -pos.getY(i) / length,
        u = uv.getX(i);
      const wave = time * 0.92 + seat.rank * 0.86 - 3.2 * t;
      const z =
        offset[i] + t * t * (0.275 * Math.sin(wave + u * 2.1) + 0.135 * Math.sin(wave * 1.49 + 4.2 * u));
      pos.setZ(i, fresco ? Math.max(-0.537, z) : z);
      pos.setX(i, (u - 0.5) * w + (0.064 * t * t + drift[i]) * Math.cos(wave) + fall[i]);
    }
    pos.needsUpdate = true;
    mesh.computeVertexNormals();
    if (!fresco) {
      const normal = mesh.attributes.normal;
      sun.copy(afternoonSun).applyAxisAngle(T.Object3D.DEFAULT_UP, -g.rotation.y);
      for (let i = 0; i < pos.count; i++) {
        const facing = normal.getX(i) * sun.x + normal.getY(i) * sun.y + normal.getZ(i) * sun.z;
        const lit = T.MathUtils.smoothstep(facing, -0.21, 0.62);
        const light = 0.65 + 0.42 * lit + 0.09 * Math.sin(-pos.getY(i) * 0.84);
        colors.setXYZ(i, light * (0.95 + 0.17 * lit), light, 0.36 + 0.62 * light);
      }
      colors.needsUpdate = true;
    }
    // The tassel follows the centre vertex on the last row of cloth.
    knot.position.fromBufferAttribute(pos, pos.count - 1 - mesh.parameters.widthSegments / 2);
    knot.rotation.z = 0.128 * Math.sin(time * 0.92 + seat.rank);
  };
}
function standard(parent, seat, fresco) {
  const station = anchor(parent);
  const frame = anchor(station);
  const knot = anchor(station);
  const animate = tapestry(station, seat, knot, fresco);
  if (fresco) standardPole(frame, seat.playerId, seat.primary);
  rod(frame, [-1.405, 0, 0], [1.405, 0, 0], 0.049, gold);
  for (const s of [-1, 1]) {
    for (const x of [1.33, 1.384]) pin(frame, s * x, 0, 0, 0.091, 0.049, honey).rotation.z = flat;
    ball(frame, s * 1.437, 0, 0, 0.088, 0.075, 0.075, gold, 'METAL', 10);
    if (!fresco) {
      const tie = s * 1.03;
      rod(frame, [tie, 0, -0.09], [tie, 4, -0.09], 0.021, copper);
      ring(frame, tie, 0.139, -0.03, 0.129, 0.025, honey);
      for (let i = 0; i < 4; i++) {
        const post = s * (0.18 + i * 0.326);
        pin(frame, post, 0, 0, 0.088, 0.18, seat.primary, 'CLOTH').rotation.z = flat;
      }
      curve(
        frame,
        [
          [tie, 0.11, 0.094],
          [s * 0.83, -0.18, 0.14],
          [s * 0.49, -0.33, 0.195],
          [0, -0.39, 0.2],
        ],
        0.012,
        honey,
      );
      star(frame, s * 0.68, -0.32, 0.17, 0.088, honey);
    }
    // A pair of brass links suspends the tablet just clear of the moving cloth.
    rod(frame, [s * 1.056, -3.18, 0.133], [s * 1.09, -3.52, 0.378], 0.019, honey);
    ring(frame, s * 1.072, -3.266, 0.195, 0.063, 0.015, gold);
    for (const v of [-1, 1]) {
      const join = anchor(frame, s * 1.204, -4.003 + v * 0.52, 0.508);
      star(join, 0, 0, 0, 0.11, gold, 4, 0.62);
      ball(join, 0, 0, 0.025, 0.041, 0.041, 0.022, '#16776c');
    }
  }

  const inscribe = scorePlate(frame, seat, -4.003, 0.388, 2.536, 1.146, true);
  if (seat.you) waxSeal(frame, 1.009, -4.575, 0.613);
  ball(knot, 0, -0.075, 0, 0.056, 0.123, 0.058, honey);
  pin(knot, 0, -0.25, 0, 0.071, 0.236, gold, 'METAL', 9, 0.038);
  bake(frame);
  const shine = glow(station, 0, -2, fresco ? -0.83 : -0.48, 5.3, 8.2, '#ffbc49');
  const light = glow(station, 0, -3.443, 0.482, 3.7, 0.72, '#ffc969');
  return {
    station,
    target: new T.Vector3(),
    shine,
    light,
    inscribe,
    animate,
    rank: seat.rank,
    place: seat.rank,
    lift: 0,
    focus: 0,
  };
}

function arcade(g) {
  const cream = '#edbc87',
    stone = '#b87552';
  // Columns lie behind the silk. The spacing opens views onto the water.
  for (let i = -2; i <= 2; i++) {
    const x = i * 6.74;
    pin(g, x, 2.87, -3.34, 0.32, 8.23, cream, 'MATTE', 12, 0.274);
    for (const y of [-0.49, 0.06, 5.28, 5.45, 5.62]) {
      pin(g, x, y, -3.34, 0.467, 0.127, stone, 'MATTE', 12);
      pin(g, x, y + 0.052, -3.34, 0.48, 0.047, gold, 'METAL', 16);
    }
    box(g, x, 5.85, -3.34, 0.993, 0.41, 1.02, cream, 0.034);
    if (i < 2) {
      const arch = anchor(g, x + 3.37, 5.87, -3.34);
      for (const [r, d, z, col, f] of [
        [3.38, 0.39, 0, cream, 'MATTE'],
        [3.02, 0.064, 0.126, stone, 'MATTE'],
        [3.07, 0.034, 0.197, honey, 'METAL'],
      ])
        ring(arch, 0, 0, z, r, d, col, f, 56, Math.PI);
    }
  }
  for (const [y, h, col] of [
    [9.74, 1.78, '#6f3640'],
    [8.95, 0.18, gold],
    [8.83, 0.066, cream],
    [8.68, 0.19, stone],
  ])
    box(g, 0, y, -1.27, 31, h, 0.81, col, 0.022, 'WOOD');
  for (let i = -29; i <= 29; i++) {
    const post = anchor(g, i * 0.453, 0, -3.12);
    pin(post, 0, -0.51, 0, 0.093, 1.24, cream, 'MATTE', 8);
    ball(post, 0, -0.46, 0, 0.135, 0.32, 0.135, cream, 'MATTE', 10);
  }
  for (const [y, h, c] of [
    [0.225, 0.18, cream],
    [0.093, 0.117, stone],
    [-1.19, 0.24, stone],
  ])
    box(g, 0, y, -3.08, 31, h, 0.62, c, 0.031);
  for (const y of [-1.28, -1.48, -1.68]) {
    const depth = 3.54 + (-1.28 - y) * 4;
    box(g, 0, y, -2.34, 31, 0.231, depth, stone, 0.026);
    box(g, 0, y + 0.072, -2.338, 31, 0.063, depth + 0.041, cream);
  }
}

function urn(g, x, z) {
  const vase = anchor(g, x, -1.73, z);
  shade(vase, 0, 0, 3.1, 2.47);
  pin(vase, 0, 0.16, 0, 0.52, 0.31, copper, 'METAL', 16, 0.41);
  ball(vase, 0, 0.66, 0, 0.605, 0.587, 0.604, '#264362', 'CLOTH', 14);
  pin(vase, 0, 1.07, 0, 0.516, 0.197, gold);
  pin(vase, 0, 1.143, 0, 0.54, 0.045, honey);
  ring(vase, 0, 0.64, 0, 0.599, 0.023, gold).rotation.x = flat;
  for (let i = 0; i < 19; i++) {
    const leaf = anchor(vase);
    leaf.rotation.y = i * 2.4;
    const a = 0.36 + (i % 5) * 0.243;
    const length = 0.745 - 0.043 * (i % 5);
    const b = ball(
      leaf,
      0,
      1.12 + length * Math.cos(a),
      0.1 + length * Math.sin(a),
      0.148,
      length + 0.075,
      0.107,
      ['#258573', '#9da93f', '#488244'][i % 3],
      'GROVE',
      9,
    );
    b.rotation.x = a;
    if (i % 2 === 0) {
      const y = 1.44 + 0.17 * (i % 4),
        z = 0.714 - 0.072 * (i % 4);
      rod(leaf, [0, 1.14, 0], [0, y, z], 0.028, '#537646', 'GROVE');
      for (let j = 0; j < 5; j++) {
        const a = (j * tau) / 5;
        ball(
          leaf,
          0.092 * Math.sin(a),
          y + 0.086 * Math.cos(a),
          z,
          0.084,
          0.08,
          0.073,
          i % 4 ? '#ed5830' : '#ffad34',
          'MATTE',
          8,
        );
      }
      ball(leaf, 0, y, z + 0.066, 0.073, 0.071, 0.047, '#fcce64', 'MATTE', 8);
    }
  }
}
// Alternate the lamp chains with the coloured standards. The frieze and the
// carpet borrow the Gallery's lapis and gold without closing off the bay.
function veranda(scene) {
  const g = anchor(scene);
  arcade(g);
  const floor = opaque(g, 0, -1.75, 5.25, 31, 31, roomFloor());
  floor.rotation.x = -flat;
  for (const side of [-1, 1]) urn(g, side * 8.26, 1.63);
  for (const [y, h, col] of [
    [8.67, 0.58, '#112c44'],
    [8.37, 0.09, gold],
    [8.96, 0.064, honey],
  ]) {
    box(g, 0, y, -0.72, 30, h, 0.19, col, 0.015, col.startsWith('#11') ? 'CLOTH' : 'METAL');
  }
  for (let i = -24; i <= 24; i++) {
    star(g, i * 0.54, 8.68, -0.59, i % 2 ? 0.085 : 0.158, gold, i % 2 ? 4 : 8, 0.46);
    box(g, (i + 0.5) * 0.54, 8.68, -0.61, 0.012, 0.49, 0.018, copper);
  }
  for (let i = -3; i <= 3; i++) {
    const x = i * (3.164 + 0.011 * i * i);
    const y = 5.76 + 0.28 * Math.abs(i % 2);
    rod(g, [x, 8.37, -1.1], [x, y + 0.3, -1.1], 0.013, copper);
    const strut = anchor(g, x, y, -1.1);
    lamp(strut, 0, 0, 0, 0.72);
    for (let j = 0; j < 3; j++) ball(strut, 0, 0.447 + j * 0.159, 0, 0.038, 0.042, 0.038, gold, 'METAL', 9);
  }
  bake(g);
}

export function hall(rows, renderer, paint) {
  const scene = new T.Scene();
  const terrace = new T.Scene();
  const fresco = Boolean(paint);
  const bases = rows.map(() => new T.Vector3());
  const light = (root) => sunlight(root, { afternoon: true });
  const coast = fresco
    ? arcadeCourt(terrace, paint, bases)
    : bay(terrace, renderer, { light, afternoon: true });
  if (!fresco) {
    veranda(terrace);
    light(terrace);
  }
  // Tint the whole terrace after its lights and reflections, before drawing
  // the standards. A veil in world space would cut through the steps and pots.
  const shade = new T.Mesh(
    new T.PlaneGeometry(90, 55),
    new T.MeshBasicMaterial({
      color: '#120c26',
      transparent: true,
      depthTest: false,
      depthWrite: false,
    }),
  );
  shade.position.y = 4;
  shade.renderOrder = 2;
  terrace.add(shade);
  const seats = new Map(rows.map((row) => [row.playerId, standard(scene, row, fresco)]));
  // The laurel and numerals belong to places. Exchange them when changing
  // recordings, keeping each empire's original fabric and portrait.
  const seals = rows.map((row) => {
    const medal = rankSeal(seats.get(row.playerId).station, -0.421, 0.182, 0.354, row.rank);
    return bake(medal);
  });
  if (fresco) paint.coat(scene, 'HALL');
  else light(scene);
  const mix = T.MathUtils.lerp;
  let reading = null;
  return {
    scene,
    render(camera) {
      renderer.render(terrace, camera);
      const clear = renderer.autoClear;
      renderer.autoClear = false;
      try {
        renderer.render(scene, camera);
      } finally {
        renderer.autoClear = clear;
      }
    },
    eye: 6.09,
    center: 3.76,
    distance: 23,
    height: 10.93,
    width: Math.max(19.86, rows.length * 3.31),
    change(next) {
      for (const row of next) {
        const seat = seats.get(row.playerId);
        seat.inscribe(row.score);
        seat.rank = row.rank;
        seat.station.add(seals[row.rank]);
      }
    },
    move({ time, dt, still, over, chosen, open, hero }) {
      coast(time);
      shade.visible = open > 0;
      shade.material.opacity = 0.48 * open;
      const rate = still ? 1 : 1 - Math.exp(-dt * 11);
      // Keep the chosen standard on stage until it has travelled back to its
      // place. The rest roll up before the next standard descends on the left.
      if (open === 0) reading = null;
      const entering = reading === null && chosen !== null;
      if (chosen !== null) reading = chosen;
      let index = 0;
      for (const [id, s] of seats) {
        const lift = (s.lift = mix(s.lift, Number(over === id && chosen === null), rate));
        if (entering || still) s.focus = Number(reading === id);
        else s.focus = T.MathUtils.clamp(s.focus + (reading === id ? 1 : -1) * dt * 3.6, 0, 1);
        const focus = T.MathUtils.smootherstep(s.focus, 0.46, 1);
        const place = (s.place = mix(s.place, s.rank, still ? 1 : 1 - Math.exp(-dt * 7)));
        const x = (place - (rows.length - 1) / 2) * 3.025,
          edge = (x / 7.6) ** 2;
        // Hover moves the fabric towards the eye. Leave its picking area
        // anchored to the resting plane so a pointer on the edge stays put.
        s.target.set(x, 7.247 - 0.191 * edge, 0.33 * edge);
        const changing = Math.min(1, Math.abs(place - s.rank) * 2);
        const crossing = changing * (place > s.rank ? 1 : -1);
        const front = open * focus,
          away = open - front;
        const z = 0.33 * edge + 0.48 * lift + 0.68 * crossing;
        const offset = mix(x, hero, mix(T.MathUtils.smoothstep(open, 0.72, 1), open, focus));
        const out = away * 11.8;
        s.station.position.set(
          offset * (1 - 0.066 * front),
          7.247 - (fresco ? 0.115 : 0.191) * edge + 0.18 * lift + 0.142 * front + out,
          mix(z, 1.275, front) - 1.25 * away,
        );
        s.station.scale.setScalar(1 + (fresco ? 0.034 : 0.134) * front);
        s.station.rotation.y = mix(-x * 0.012, 0.105, front);
        s.light.material.opacity = 0.7 * lift + 0.23 * front;
        s.shine.material.opacity = 1.25 * lift + 0.44 * front;
        s.station.visible = away < 0.86;
        if (fresco) {
          const pos = s.station.position;
          const recess = 0.68 * s.station.scale.x;
          bases[index++].set(
            pos.x - recess * Math.sin(s.station.rotation.y),
            pos.z - recess * Math.cos(s.station.rotation.y),
            1 - away,
          );
        }
        if (s.station.visible) s.animate(time);
      }
    },
    markers(rows) {
      return rows.map((r) => seats.get(r.playerId).target);
    },
  };
}
