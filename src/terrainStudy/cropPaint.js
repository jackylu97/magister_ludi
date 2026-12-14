import { BufferAttribute } from 'three';

// Cut corners inside the reserved polygon. Subdividing the long sides
// first preserves their reach at the middle. Every sample stays in the
// convex plot, including along the extra cuts at a river junction.
export function fieldOutline(polygon, roundness) {
  const mix = ([x, z], [u, v], t) => [x + t * (u - x), z + t * (v - z)];
  const step = (points, pct) => {
    const result = [];
    for (let i = 0; i < points.length; i++) {
      const a = points[i],
        b = points[(i + 1) % points.length];
      result.push(mix(a, b, pct), mix(a, b, 1 - pct));
    }
    return result;
  };
  // Give broad corners a longer arc than the little bankside segments.
  const ring = [];
  for (let i = 0; i < polygon.length; i++) {
    const p = polygon[i],
      q = polygon[(i + 1) % polygon.length];
    const t = Math.min(0.365, roundness / Math.max(0.001, Math.hypot(q[0] - p[0], q[1] - p[1])));
    ring.push(mix(p, q, t), mix(p, q, 1 - t));
  }
  return step(ring, 0.205);
}

// Local paint coordinates follow each parcel across wrap copies. A zero
// third component keeps ordinary work surfaces in the same draw batch.
export function setCropCoordinates(g, origin, crop) {
  const p = g.getAttribute('position');
  const coordinates = new Float32Array(p.count * 3);
  // Each signed edge distance is linear across a triangle. Take their
  // minimum in the fragment shader for a painted margin of constant width
  // even on a sparse flat plate. The geometric outline still clips every
  // edge. Only the eight longest sides need a separate brush treatment.
  const edges = new Uint8Array(p.count * 8).fill(255);
  if (crop) {
    const planes = crop.field
      .map(([x, z], i) => {
        const [u, v] = crop.field[(i + 1) % crop.field.length];
        const dx = u - x,
          dz = v - z,
          len = Math.hypot(dx, dz);
        return { x, z, len, nx: -dz / len, nz: dx / len };
      })
      .filter((edge) => edge.len > 0.00001)
      .sort((a, b) => b.len - a.len)
      .slice(0, 8);
    const ca = Math.cos(crop.angle),
      sa = Math.sin(crop.angle);
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i) - origin.x,
        z = p.getZ(i) - origin.z;
      coordinates[i * 3] = x * ca + z * sa;
      coordinates[i * 3 + 1] = z * ca - x * sa;
      coordinates[i * 3 + 2] = crop.seed + 1;
      for (let k = 0; k < planes.length; k++) {
        const e = planes[k];
        const d = Math.abs((x - e.x) * e.nx + (z - e.z) * e.nz);
        edges[i * 4 + (k % 4) + (k >= 4 ? p.count * 4 : 0)] = Math.min(255, Math.round(127.5 * d));
      }
    }
  }
  g.setAttribute('cropCoord', new BufferAttribute(coordinates, 3));
  g.setAttribute('cropEdgeA', new BufferAttribute(edges.subarray(0, p.count * 4), 4, true));
  g.setAttribute('cropEdgeB', new BufferAttribute(edges.subarray(p.count * 4), 4, true));
}

// Soft, broken rows, bending together like strokes from one brush.
// Derivatives fade the finer strokes before their spacing reaches a pixel.
export function installCropPaint(material) {
  const prior = material.onBeforeCompile,
    key = material.customProgramCacheKey.bind(material);
  material.onBeforeCompile = function (shader, renderer) {
    prior.call(this, shader, renderer);
    if (!shader.uniforms.paintGrain) return;
    const varyings = 'varying vec3 vCrop; varying vec4 vCropA; varying vec4 vCropB;';
    shader.vertexShader =
      varyings +
      'attribute vec3 cropCoord; attribute vec4 cropEdgeA; attribute vec4 cropEdgeB;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\n vCrop=cropCoord;vCropA=cropEdgeA;vCropB=cropEdgeB;',
      );
    shader.fragmentShader =
      varyings +
      '\n' +
      shader.fragmentShader.replace(
        '#include <color_fragment>',
        `#include <color_fragment>
    if(vCrop.z>0.){
      float seed=vCrop.z-1.;
      float u=vCrop.x, v=vCrop.y;
      float curve=v+.042*sin(u*4.3+seed*13.)+.06*u*u*(seed-.5);
      float row=curve*(8.+seed*4.8)+seed*7.;
      float ink=texture2D(paintGrain,vec2(u*.089,curve*.31)+seed).r;
      float brush=clamp((ink-.543)*16.,-.8,.8);
      vec4 edges=min(vCropA,vCropB);
      float d=2.*min(min(edges.x,edges.y),min(edges.z,edges.w));
      float grain=texture2D(paintGrain,vec2(u,curve)*.21).r-.543;
      float margin=d+brush*.014+grain*.43;
      float soft=smoothstep(.007,.062,margin);
      float spatter=smoothstep(-.014,.016,grain+brush*.023);
      float line=abs(fract(row+.09*brush)-.5);
      float soften=clamp(fwidth(row)*.48,.025,.29);
      float furrow=smoothstep(.31-soften,.45+soften,line);
      float highlight=1.-smoothstep(.04,.22+soften,line);
      float resolve=1.-smoothstep(.18,.61,soften*2.);
      float colour=.98+.22*brush+resolve*(.126*highlight-.211*furrow)*soft;
      diffuseColor.rgb *= colour*mix(.75,1.,soft)+.06*spatter;
      if(margin<.002)discard;
    }`,
      );
  };
  material.customProgramCacheKey = () => key() + ':crop-paint-1';
}
