import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export { T };
export const tau = Math.PI * 2;
export const gold = '#d8933b',
  bronze = '#91532e',
  gilt = '#ffc675',
  wood = '#652d2b';
export const night = '#221a33',
  ink = '#110e21',
  pearl = '#ffe4ae';
export const vec = (...p) => new T.Vector3(...p);
let seed = 7144;
export function rand() {
  seed = Math.imul(seed, 16807) >>> 0;
  return seed / 4294967296;
}
export function anchor(parent, x = 0, y = 0, z = 0) {
  const g = new T.Group();
  g.position.set(x, y, z);
  parent.add(g);
  return g;
}

// Colour is authored in display space, like the illuminated plates.
// Metal has a second, sharp band that catches the warm reflection of the desk.
const paints = new Map();
function pigment(finish) {
  if (paints.has(finish)) return paints.get(finish);
  const mat = new T.ShaderMaterial({
    vertexColors: true,
    side: T.DoubleSide,
    defines: { [finish]: 1 },
    vertexShader: `
      varying vec3 N, P, C;
      void main(){
        vec4 p=modelMatrix*vec4(position,1.);
        P=p.xyz;
        N=normalize(vec3(vec4(normalMatrix*normal,0.)*viewMatrix));
        C=color;
        gl_Position=projectionMatrix*viewMatrix*p;
      }`,
    fragmentShader: `
      varying vec3 N,P,C;
      float saturate(float x){return clamp(x,0.,1.);}
      void main(){
        vec3 n=normalize(N);
        vec3 v=normalize(cameraPosition-P);
        if(dot(n,v)<0.)n=-n;
        float rim=1.-saturate(dot(n,v));
        vec3 l=normalize(vec3(-.62,.8,.56));
        vec3 r=reflect(-v,n);
        float lit=dot(n,l);
        float fire=0.;
        for(int i=0;i<2;i++){
          float s=i==0?-1.:1.;
          vec3 d=vec3(s*4.9,1.6,.95)-P;
          fire+=saturate(dot(n,normalize(d))+.22)*2.4/(.8+dot(d,d)*.71);
        }
        float key=.7*smoothstep(-.5,.78,lit)+.25*smoothstep(.39,.47,lit);
        vec3 a=C*(vec3(.32,.34,.53)+key*vec3(.77,.68,.47)+fire*vec3(.91,.55,.20));
        a+=vec3(.093,.078,.157)*rim*rim;
        float edge=smoothstep(.45,.87,dot(n,normalize(vec3(.6,.6,-.65))));
        a+=vec3(.22,.33,.47)*edge;
        #if defined(METAL)
          float f=r.y+.16*sin(r.x*4.+P.x*1.1+P.z*1.3);
          float b=.23+.55*smoothstep(-.08,.4,f)+.48*(1.-smoothstep(-.84,-.21,f));
          b+=.26*smoothstep(.58,.61,f)+.55*pow(abs(r.x),6.);
          float glint=pow(max(0.,dot(r,l)),12.)+.7*pow(max(0.,dot(r,normalize(vec3(.8,-.3,.5)))),21.);
          a=C*(b+.16*key+fire*.32)+vec3(.54,.42,.28)*glint+vec3(.63,.48,.29)*pow(rim,3.)+vec3(.02,.01,.052);
        #elif defined(GEM)
          float hot=pow(max(dot(r,l),0.),34.);
          float fill=pow(max(dot(r,normalize(vec3(.65,-.68,.48))),0.),8.);
          float b= .29+.43*key+.47*smoothstep(.2,.91,-n.y)+.32*fill+.38*rim;
          a=C*b+vec3(1.,.78,.52)*hot*1.38+vec3(.52,.75,1.)*edge*.62+vec3(.39,.28,.22)*fill;
          a+=vec3(.92,.68,.51)*pow(rim,5.);
          a+=vec3(.22,.25,.35)*pow(max(dot(r,normalize(vec3(-.78,.2,.67))),0.),50.);
        #elif defined(WOOD)
          float w=P.y*97.+P.z*57.+3.*sin(P.x*1.9+P.z*11.)+1.7*sin(P.y*32.+P.x);
          a*=1.+.065*sin(w)+.048*sin(w*2.4)+.09*sin(w*.28);
          a+=vec3(.2,.083,.037)*pow(saturate(dot(r,l)),14.);
        #elif defined(CLOTH)
          float up=smoothstep(.3,3.7,P.y);
          a*=vec3(.68,.66,.84)+vec3(.4,.42,.24)*up;
          a+=vec3(.39,.17,.065)*pow(rim,3.)*max(0.,n.y+.18);
        #elif defined(FLAT)
          a=C;
        #endif
        // Warm pools of wax light from either end of the instrument.
        vec3 local=vec3(abs(P.x),P.y,P.z);
        float shade=smoothstep(1.51,3.21,-P.z);
        float observer=smoothstep(1.02,1.91,-P.z)*(1.-smoothstep(5.5,7.,-P.z));
        float window=smoothstep(6.3,8.2,-P.z);
        float focus=1.-smoothstep(3.92,6.81,abs(P.x));
        float cLight=1.-smoothstep(.0,2.18,distance(local,vec3(4.62,1.25,.52)));
        float touch=1.-smoothstep(.0,1.1,distance(local,vec3(3.45,.71,3.37)));
        float pool=max(cLight,touch);
        float face=observer*smoothstep(2.35,3.47,P.y);
        float warmth=pow(max(0.,dot(n,normalize(vec3(-sign(P.x)*.56,-.45,.85)))),1.8);
        vec3 tint=mix(vec3(.47,.45,.66),vec3(.91,.78,.71),focus);
        tint+=vec3(.38,.34,.22)*pool;
        tint=mix(tint,vec3(.34,.32,.55)+face*vec3(.21,.13,.064)+
          vec3(.64,.43,.21)*warmth+vec3(.47,.24,.065)*max(0.,1.-distance(local,vec3(5.1,2.,-1.3))*.43),observer);
        tint=mix(tint,vec3(.49,.46,.58),window);
        #if defined(METAL)
          tint+=vec3(.032,.027,.014);
        #elif defined(GEM)
          tint+=.22*focus*vec3(.5,.55,.76);
        #elif defined(WOOD)
          tint*=vec3(.72,.66,.72);
        #elif defined(FLAT)
          tint=mix(tint,vec3(1.),.83);
        #endif
        a=a*tint+vec3(.022,.012,.056)*shade;
        a+=pow(rim,4.)*observer*vec3(.22,.29,.45)*max(0.,n.y);
        gl_FragColor=vec4(a,1.);
      }`,
  });
  paints.set(finish, mat);
  return mat;
}
export function shape(g, geo, color, x, y, z, finish = 'MATTE') {
  let paint = color;
  if (!color.isMaterial) {
    const c = new T.Color(color).convertLinearToSRGB();
    const colors = new Float32Array(geo.attributes.position.count * 3);
    for (let k = 0; k < colors.length; k += 3) c.toArray(colors, k);
    geo.setAttribute('color', new T.BufferAttribute(colors, 3));
    paint = pigment(finish);
  }
  const m = new T.Mesh(geo, paint);
  g.add(m);
  m.position.set(x, y, z);
  return m;
}
export function box(g, x, y, z, w, h, d, c, b = 0, f) {
  const geo = b ? new RoundedBoxGeometry(w, h, d, 1, b) : new T.BoxGeometry(w, h, d);
  return shape(g, geo, c, x, y, z, f);
}
export function ball(g, x, y, z, rx, ry, rz, c, f = 'GEM', n = 20) {
  const m = shape(g, new T.SphereGeometry(1, n, Math.max(6, Math.floor(n * 0.68))), c, x, y, z, f);
  m.scale.set(rx, ry, rz);
  return m;
}
export function pin(g, x, y, z, r, h, c = gold, f = 'METAL', n = 20, top = r) {
  return shape(g, new T.CylinderGeometry(top, r, h, n), c, x, y, z, f);
}
export function rod(g, a, b, r, c = gold, f = 'METAL', top = r, n = 12) {
  const d = vec(...b).sub(vec(...a)),
    m = pin(g, 0, 0, 0, r, d.length(), c, f, n, top);
  m.position.copy(vec(...a).addScaledVector(d, 0.5));
  m.quaternion.setFromUnitVectors(vec(0, 1, 0), d.normalize());
  return m;
}
export function ring(g, x, y, z, r, t, c = gold, f = 'METAL', n = 56, a = tau) {
  return shape(g, new T.TorusGeometry(r, t, 6, n, a), c, x, y, z, f);
}
export function curve(g, points, r, c = gold, f = 'METAL', closed = false, count = 0) {
  const line = new T.CatmullRomCurve3(
    points.map((p) => vec(...p)),
    closed,
  );
  return shape(g, new T.TubeGeometry(line, count || points.length * 3, r, 6, closed), c, 0, 0, 0, f);
}
export function lathe(g, x, y, z, points, c, f = 'METAL', n = 24) {
  return shape(
    g,
    new T.LatheGeometry(
      points.map((p) => new T.Vector2(...p)),
      n,
    ),
    c,
    x,
    y,
    z,
    f,
  );
}
export function patch(g, grid, c, f = 'CLOTH', flat = true) {
  const geo = new T.BufferGeometry(),
    ind = [],
    n = grid[0].length;
  geo.setAttribute('position', new T.Float32BufferAttribute(grid.flat(2), 3));
  for (let j = 1; j < grid.length; j++)
    for (let i = 1; i < n; i++) {
      const k = j * n + i;
      ind.push(k - n - 1, k - n, k, k, k - 1, k - n - 1);
    }
  geo.setIndex(ind);
  const out = flat ? geo.toNonIndexed() : geo;
  out.computeVertexNormals();
  return shape(g, out, c, 0, 0, 0, f);
}
export function plate(g, x, y, z, xy, c = gold, f = 'METAL', depth = 0.02, b = 0.008) {
  const path = new T.Shape(xy.map((a) => new T.Vector2(...a)));
  path.closePath();
  const geo = new T.ExtrudeGeometry(path, {
    depth,
    bevelThickness: b,
    bevelSize: b,
    bevelSegments: 1,
    bevelEnabled: b > 0,
  });
  return shape(g, geo, c, x, y, z, f);
}
export function star(g, x, y, z, r, c = gilt, num = 4, cut = 0.27, f = 'METAL') {
  const xy = Array.from({ length: num * 2 }, (_, i) => {
    const a = (i * Math.PI) / num,
      s = (i % 2 ? cut : 1) * r;
    return [Math.sin(a) * s, Math.cos(a) * s];
  });
  return plate(g, x, y, z, xy, c, f, 0.009, Math.min(0.005, 0.025 * r));
}
export function canvas(w, h, paint) {
  const el = document.createElement('canvas');
  el.width = w;
  el.height = h;
  paint(el.getContext('2d'), w, h);
  const map = new T.CanvasTexture(el);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}
export function picture(g, x, y, z, w, h, map, opacity = 1, blend = T.NormalBlending) {
  return shape(
    g,
    new T.PlaneGeometry(w, h),
    new T.MeshBasicMaterial({
      map,
      transparent: true,
      depthWrite: false,
      opacity,
      blending: blend,
      side: T.DoubleSide,
      forceSinglePass: true,
    }),
    x,
    y,
    z,
  );
}
const mist = canvas(128, 128, (ctx) => {
  const grad = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  for (const [r, a] of [
    [0, 1],
    [0.11, 0.77],
    [0.31, 0.33],
    [0.53, 0.1],
    [1, 0],
  ])
    grad.addColorStop(r, 'rgba(255,255,255,' + a + ')');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
});
export function glow(g, x, y, z, w, h, c, power = 1, add = true) {
  const q = picture(g, x, y, z, w, h, mist, power, add ? T.AdditiveBlending : T.NormalBlending);
  q.material.color.set(c);
  return q;
}
export function shade(g, x, z, w, d, y = 0.015, alpha = 0.9) {
  const q = glow(g, x, y, z, w, d, '#0d0514', alpha, false);
  q.rotation.x = -Math.PI / 2;
  return q;
}
// Keep independent moving objects separate. Batch the rest per finish.
export function bake(g) {
  const batches = new Map(),
    inv = g.matrixWorld.clone();
  g.updateWorldMatrix(true, true);
  inv.copy(g.matrixWorld).invert();
  g.traverse((m) => {
    if (!m.isMesh || !m.material.isShaderMaterial || m.userData.mobile) return;
    if (!batches.has(m.material)) batches.set(m.material, []);
    batches.get(m.material).push(m);
  });
  for (const [material, ms] of batches) {
    if (ms.length < 2) continue;
    const parts = ms.map((m) => {
      const geo = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry;
      geo.deleteAttribute('uv');
      geo.applyMatrix4(new T.Matrix4().multiplyMatrices(inv, m.matrixWorld));
      m.removeFromParent();
      return geo;
    });
    g.add(new T.Mesh(mergeGeometries(parts), material));
  }
  return g;
}
