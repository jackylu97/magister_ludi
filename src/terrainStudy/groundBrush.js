import * as T from 'three';
// Low vegetation is painted directly into the tile batch, so it adds no
// per-flower objects or draw calls. Points are in world coordinates.
export function groundBrush() {
  const pos = [],
    pig = [],
    wind = [],
    shrubs = [];
  // Preserve tip weights when a brush stroke needs its winding reversed.
  function tri(A, B, C, color, a = 0, b = 0, c = 0) {
    if ((B[2] - A[2]) * (C[0] - A[0]) < (B[0] - A[0]) * (C[2] - A[2])) {
      [B, C] = [C, B];
      [b, c] = [c, b];
    }
    wind.push(a, b, c);
    pos.push(...A, ...B, ...C);
    const value = typeof color === 'string' ? new T.Color(color) : color;
    for (let k = 0; k < 3; k++) pig.push(value.r, value.g, value.b);
  }
  function tuft(X, Y, Z, rx, h, rz, color, angle, steps = 6) {
    const first = pos.length;
    let point = (k) => [
      X + rx * Math.cos(angle + (k * Math.PI * 2) / steps),
      Y + h * (0.36 + 0.087 * Math.sin(k * 6 + angle)),
      Z + rz * Math.sin(angle + (k * Math.PI * 2) / steps),
    ];
    const top = [X + rx * 0.12, Y + h, Z - rz * 0.1],
      foot = [X, Y - 0.024, Z],
      tone = new T.Color(color);
    for (let k = 0; k < steps; k++) {
      const A = point(k),
        B = point((k + 1) % steps);
      const inset = (pt) => [
        X + (pt[0] - X) * 0.7,
        Y + h * (0.81 + 0.091 * Math.sin(angle + pt[0] * 7)),
        Z + (pt[2] - Z) * 0.7,
      ];
      const U = inset(A),
        V = inset(B);
      const lit = tone.clone().multiplyScalar(0.91 + 0.09 * Math.cos(angle + k));
      tri(A, B, U, lit);
      tri(U, B, V, lit);
      tri(U, V, top, tone.clone().multiplyScalar(1.04));
      tri(B, A, foot, tone.clone().multiplyScalar(0.72));
    }
    shrubs.push({ first, end: pos.length, X, Y, Z, rx, h, rz });
  }
  function emit() {
    if (!pos.length) return;
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new T.Float32BufferAttribute(pig, 3));
    if (wind.some(Boolean)) g.setAttribute('grassWind', new T.Uint8BufferAttribute(wind, 1));
    g.computeVertexNormals();
    const normal = new T.Vector3();
    for (const { first, end, X, Y, Z, rx, h, rz } of shrubs) {
      for (let i = first; i < end; i += 3) {
        normal.set((pos[i] - X) / rx, (pos[i + 1] - Y) / h - 0.16, (pos[i + 2] - Z) / rz).normalize();
        g.attributes.normal.setXYZ(i / 3, normal.x, normal.y, normal.z);
      }
    }
    g.userData.pigmentBaked = true;
    return g;
  }

  // Shapes that share the painted detail batch. Y is local ground height.
  const ta = Math.PI * 2,
    cs = Math.cos,
    sn = Math.sin;
  const tone = (s, v) => new T.Color(s).multiplyScalar(v);
  function plane(x, y, z, rx, rz, angle, col, rise = 0, flex = 0) {
    const ax = rx * cs(angle),
      az = rx * sn(angle),
      bx = -rz * sn(angle),
      bz = rz * cs(angle);
    const a = [x - ax, y - rise, z - az],
      b = [x + ax, y + rise, z + az];
    tri(a, b, [x + bx, y, z + bz], col, flex, flex, flex);
    tri(a, b, [x - bx, y, z - bz], col, flex, flex, flex);
  }
  function rock(x, y, z, rx, h, rz, a, color, step = 6, flat = 0.73) {
    const point = (i, k) => [
      x + cs(a + (i * ta) / step) * rx * k,
      y + (k === 1 ? -0.03 : h * (1 + 0.1 * sn(i * 3.1 + a))),
      z + sn(a + (i * ta) / step) * rz * k,
    ];
    for (let i = 0; i < step; i++) {
      const A = point(i, 1),
        B = point((i + 1) % step, 1),
        C = point(i, flat),
        D = point((i + 1) % step, flat),
        hue = tone(color, 0.69 + 0.18 * sn(i * 2 + a));
      tri(A, B, C, hue);
      tri(B, D, C, hue);
      tri(C, D, [x, y + h * 1.15, z], color);
    }
  }
  function rosette(x, y, z, h, a, n, palette, drop = 0.2) {
    for (let i = 0; i < n; i++) {
      const r = a + (ta * i) / n,
        L = h * (0.68 + 0.18 * cs(i * 13 + a) + 0.15 * sn(i * 3 + a));
      const ax = cs(r) * L,
        az = sn(r) * L,
        w = L * (0.208 + 0.036 * sn(i));
      const dy = h * (0.61 + 0.19 * cs(i * 2.5));
      const A = [x, y, z],
        B = [x + ax * 0.55 - sn(r) * w, y + dy, z + az * 0.55 + cs(r) * w],
        C = [x + ax * 0.55 + sn(r) * w, y + dy, z + az * 0.55 - cs(r) * w],
        E = [x + ax, y + dy - h * drop, z + az];
      const col = palette[i % palette.length];
      tri(A, B, C, col);
      tri(B, C, E, tone(col, 1.12));
    }
  }
  return { tri, tuft, plane, rock, rosette, emit };
}
