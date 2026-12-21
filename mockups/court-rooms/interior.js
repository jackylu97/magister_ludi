import { T, canvas, picture } from '../court-of-seven/studio';
import { frescoPaint } from '../hermes-table/fresco';

let pigments;
// The last two parameters are the half-width of the beam and the skylight
// outside it. A zero normal gives full light, useful for small moving pieces.
export function interior(root, plane = [0, 0, 0, 0], width = 1, fill = 0.12) {
  pigments ??= frescoPaint();
  pigments.coat(root, 'INTERIOR', {
    windowPlane: { value: new T.Vector4(...plane) },
    opening: { value: new T.Vector2(width, fill) },
  });
}

// Project a baked miniature once onto its own transparent sheet. The camera
// sees the tabletop at an angle, so its depth is compressed by sin(tilt).
export function shadowPrint(model, tilt) {
  const depth = Math.sin(tilt);
  return silhouette(model, (p, v) => p.lineTo(v.x + v.y, (v.z + 0.4 * v.y) * depth));
}

export function backShadow(model) {
  return silhouette(model, (p, v) => p.lineTo(v.x + 0.34 + 0.46 * v.z, -v.y + 0.19 + 0.39 * v.z));
}

function silhouette(model, project) {
  model.updateWorldMatrix(true, true);
  const view = new T.Matrix4();
  if (model.parent) view.copy(model.parent.matrixWorld).invert();
  const local = new T.Matrix4();
  const point = new T.Vector3();
  return canvas(384, 192, (p, w, h) => {
    p.translate(w * 0.25, h * 0.375);
    p.scale(w / 4, w / 4);
    p.fillStyle = '#080c3b';
    model.traverse((m) => {
      if (!m.isMesh || !m.material.vertexColors) return;
      local.multiplyMatrices(view, m.matrixWorld);
      const {
        index,
        attributes: { position },
      } = m.geometry;
      const count = index?.count ?? position.count;
      for (let i = 0; i < count; i += 3) {
        p.beginPath();
        for (let j = i; j < i + 3; j++) {
          point.fromBufferAttribute(position, index ? index.getX(j) : j).applyMatrix4(local);
          project(p, point);
        }
        p.fill();
      }
    });
  });
}

export function cast(parent, x, y, z, scale, map, opacity = 0.59) {
  const m = picture(parent, x + scale, y - 0.25 * scale, z, 4 * scale, 2 * scale, map, opacity);
  m.renderOrder = 2;
  return m;
}
