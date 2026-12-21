import {
  T,
  anchor,
  bake,
  ball,
  box,
  glow,
  patch,
  pin,
  plate,
  rand,
  ring,
  rod,
  shape,
  star,
  tau,
} from '../court-of-seven/studio.js';

import { sunlight } from './paint.js';

// A miniature bay built in forced perspective. The waterline and ships share
// a world height. The far hills grow cooler and flatter in the afternoon haze.
const sea = -1.44;
const ochre = '#e38743',
  stone = '#ffd198',
  roof = '#bb4927',
  shadow = '#572e47';
const cypressGreen = '#304730',
  gold = '#fdb145';
const surfaceVertex = `
 varying vec3 point;
 void main(){
   vec4 p=modelMatrix*vec4(position,1.);
   point=p.xyz;
   gl_Position=projectionMatrix*viewMatrix*p;
 }`;
const skyColor = `
 varying vec3 point;
 void main(){
   #ifdef FRESCO
   float height=smoothstep(-2.82,3.,point.y);
   vec3 sky=mix(vec3(.668,.632,.754),vec3(.092,.252,.584),sqrt(height));
   #elif defined(AFTERNOON)
   // The sun is high and off to the left of the veranda.
   float height=smoothstep(-3.,12.,point.y+.07*point.x);
   vec3 sky=mix(vec3(.94,.696,.565),vec3(.181,.326,.596),sqrt(height));
   sky+=vec3(.108,.054,.012)*smoothstep(0.,26.,-point.x);
   #else
   float height=smoothstep(-2.63,2.296,point.y);
   vec3 sky=mix(vec3(1.,.70,.45),vec3(.093,.244,.571),height);
   float d=length(point.xy-vec2(1.45,-.26));
   sky=mix(sky,vec3(1.,.7,.36),.81*exp(-.121*d*d));
   sky+=vec3(.206,.129,.069)*exp(-.022*d*d);
   #endif
   gl_FragColor=vec4(sky,1.);
 }`;
// Long horizontal broken brushstrokes. Restrict the bright paint to the
// reflection of the sun as the eye moves around the table.
const waterColor = `
 varying vec3 point;
 uniform float time;
 uniform sampler2D reflection;
 uniform mat4 mirror;
 float hash(vec2 p){
   vec3 a=fract(p.xyx*vec3(.1031,.11369,.13787));
   a+=dot(a,a.yzx+19.19);
   return fract((a.x+a.y)*a.z);
 }
 float fleck(vec2 p){
   vec2 c=floor(p);
   vec2 u=fract(p);
   u=u*u*(3.-2.*u);
   return mix(mix(hash(c),hash(c+vec2(1,0)),u.x),mix(hash(c+vec2(0,1)),hash(c+1.),u.x),u.y);
 }
 void main(){
   vec2 p=point.xz;
   float depth=smoothstep(20.,42.2,-p.y);
   float d=abs(p.x-mix(cameraPosition.x,1.45,(22.-p.y)/72.));
   float ripple=fleck(p*vec2(1.43,7.6)+vec2(.28*time,0.));
   float stripe=fleck(p*vec2(.47,1.72)+vec2(-.06*time,0.));
   float shimmer=smoothstep(.56,.9,ripple*.8+.2*stripe);
   vec3 water=mix(vec3(.065,.315,.55),vec3(.34,.52,.76),depth);
   water=mix(water,vec3(.91,.61,.54),.75*smoothstep(.72,1.,depth));
   water+=.069*floor(stripe*4.)*vec3(.46,.63,.72);
   water+=.18*shimmer;
   float band=exp(-d*d*.37);
   #ifdef AFTERNOON
     band=.15+.28*smoothstep(0.,12.,-p.x);
   #endif
   vec3 gleam=mix(vec3(.91,.53,.24),vec3(1.,.90,.628),shimmer);
   water=mix(water,gleam,clamp((.31*depth+shimmer*1.74)*band+shimmer*.08,0.,1.));
   // Distort the island silhouettes in the same space as the painted ripples.
   vec4 uv=mirror*vec4(point,1.);
   vec2 pScreen=.5+.5*uv.xy/uv.w;
   vec2 offset=vec2((ripple-.5)*.012,(stripe-.5)*.029+(ripple-.5)*.118);
   vec4 silhouette=texture2D(reflection,pScreen+offset);
   float reflected=smoothstep(.05,.73,silhouette.a)*(1.-.85*shimmer);
   vec3 pigment=vec3(.032,.078,.232)+.59*silhouette.rgb;
   water=mix(water,pigment,.593*reflected);
   #ifdef FRESCO
     water=mix(vec3(.073,.22,.51),vec3(.358,.485,.756),depth);
     water+=.053*floor(stripe*3.)*vec3(.35,.55,.81);
     water=mix(water,vec3(.996,.72,.563),.69*smoothstep(.78,.91,ripple));
     water=mix(water,silhouette.rgb*.79+vec3(.075,.042,.079),.92*reflected);
   #endif
   gl_FragColor=vec4(water,1.);
 }`;
export function horizon(g, land, renderer, { afternoon, fresco }) {
  const time = { value: 0 };
  // Static coast only. Bake a small mirror from below the water once on load.
  const camera = new T.PerspectiveCamera(23, 2.67, 0.1, 76);
  camera.position.set(0, sea * 2 - 9.55, 22);
  camera.lookAt(0, sea, -29);
  camera.updateMatrixWorld();
  const mirror = { value: camera.projectionMatrix.clone().multiply(camera.matrixWorldInverse) };
  const target = new T.WebGLRenderTarget(1024, 384);
  const previous = renderer.getRenderTarget();
  const clear = renderer.getClearColor(new T.Color()),
    alpha = renderer.getClearAlpha();
  renderer.setClearColor(0, 0);
  renderer.setRenderTarget(target);
  renderer.render(land, camera);
  renderer.setRenderTarget(previous);
  renderer.setClearColor(clear, alpha);
  const reflection = { value: target.texture };
  const surface = (w, h, z, y, fragmentShader) =>
    shape(
      g,
      new T.PlaneGeometry(w, h),
      new T.ShaderMaterial({
        defines: fresco ? { FRESCO: 1 } : afternoon ? { AFTERNOON: 1 } : {},
        vertexShader: surfaceVertex,
        fragmentShader,
        uniforms: { time, mirror, reflection },
      }),
      0,
      y,
      z,
    );
  surface(99, 51, -50, 0, skyColor);
  surface(78, 36, -24.2, sea, waterColor).rotation.x = -Math.PI / 2;
  if (afternoon || fresco) return time;
  const sun = anchor(g, 1.45, -0.26, -49.85);
  ball(sun, 0, 0, 0, 0.983, 0.983, 0.983, '#fff6c6', 'FLAT', 44);
  ring(sun, 0, 0, 0.03, 1.239, 0.014, '#ffdf9a', 'FLAT', 72);
  glow(sun, 0, 0, 1.07, 7, 7, '#ffb355', 0.382);
  return time;
}
// Cluster the cloud into one rising mass. The small lobes mostly break the
// silhouette on the sunward edge, leaving the middle broad enough to paint.
export function cumulus(g, x, y, z, r) {
  const cloud = anchor(g, x, y, z);
  cloud.scale.setScalar(r);
  const puff = (x, y, z, s, h) =>
    ball(cloud, x, y, z, s, h, s * 0.82, '#ffdfb3', 'VAPOUR', s > 0.3 ? 20 : 11);
  for (const [x, y, z, s, h] of [
    [-0.8, 0.14, 0.09, 0.71, 0.35],
    [0.2, 0.14, 0.18, 1.14, 0.46],
    [1.13, 0.18, -0.06, 0.64, 0.32],
    [0.81, 0.49, 0, 0.47, 0.48],
    [-0.34, 0.62, 0.12, 0.75, 0.64],
    [0.22, 0.93, 0.14, 0.61, 0.6],
    [0.11, 1.43, -0.1, 0.485, 0.472],
    [-0.227, 1.19, 0.08, 0.47, 0.486],
    [-0.61, 0.93, 0.4, 0.311, 0.315],
    [-0.925, 0.52, 0.34, 0.373, 0.347],
    [0.24, 0.64, 0.51, 0.42, 0.38],
    [0.56, 0.46, 0.57, 0.285, 0.26],
    [-0.29, 0.365, 0.69, 0.48, 0.37],
    [-1.35, 0.185, 0.21, 0.29, 0.21],
    [1.33, 0.39, -0.23, 0.27, 0.27],
  ]) {
    puff(x, y, z, s, h);
    for (let j = 0; j < 5; j++) {
      const a = rand() * 3.9 - 0.24,
        l = (0.123 + rand() * 0.22) * s;
      puff(x + Math.cos(a) * s * 0.77, y + Math.sin(a) * h * 0.76, z + rand() * 0.3 * s, l, l * 0.98);
    }
  }
}

function cloud(g, x, y, z, r) {
  const q = anchor(g, x, y, z);
  // Sculpt the cumulus in overlapping lobes with a broad, cool underside.
  for (let j = 0; j < 15; j++) {
    const u = j / 15,
      a = tau * u;
    const s = r * (0.356 + rand() * 0.32);
    const dx = r * Math.cos(a),
      dy = r * Math.sin(a) * 0.634;
    ball(q, dx, dy, rand() * 0.62, s, s * 0.92, s, '#ffb67e', 'VAPOUR', 16);
  }
  ball(q, 0, 0, 0.25, r * 1.17, r * 0.91, r * 0.72, '#ffd99f', 'VAPOUR', 20);
}
export function ridge(g, x, z, w, h, color) {
  const q = anchor(g, x, sea - 0.03, z);
  const grid = [];
  const steps = 34;
  for (let j = 0; j < steps; j++) {
    const u = j / (steps - 1),
      a = u * Math.PI;
    const top =
      h * Math.sin(a) * (0.72 + 0.092 * Math.cos(7 * a) + 0.063 * Math.sin(17 * a) + 0.112 * rand());
    const dx = (u - 0.5) * w;
    grid.push([
      [dx, -0.36, w * 0.13],
      [dx + 0.22, top * 0.46, w * 0.065 * rand() + 0.12],
      [dx, top, -0.37 * rand()],
      [dx, 0, -1],
    ]);
  }
  patch(q, grid, color, 'HILLS');
}
export function cypress(g, x, z, h) {
  const t = anchor(g, x, 0, z);
  pin(t, 0, h * 0.14, 0, h * 0.02, h * 0.29, '#512834', 'MATTE', 7);
  const s = h * 0.108;
  const color = rand() > 0.38 ? cypressGreen : '#566334';
  for (let i = 0; i < 5; i++) {
    const k = i / 5,
      r = s * (1 - 0.88 * k * k);
    ball(t, (rand() - 0.5) * 0.45 * s, h * (0.38 + 0.675 * k), 0, r, r * 2.22, r, color, 'GROVE', 9);
  }
}
function pine(g, x, z, h) {
  const q = anchor(g, x, 0, z);
  rod(q, [0, 0, 0], [0, h * 0.91, 0], h * 0.051, '#643931', 'MATTE', h * 0.03, 7);
  for (let i = 0; i < 4; i++) {
    const a = (tau * i) / 4,
      r = h * (rand() * 0.22 + 0.28);
    const v = [r * Math.sin(a), h * (0.67 + rand() * 0.21), r * Math.cos(a)];
    rod(q, [0, h * 0.3, 0], v, 0.034 * h, '#61372b', 'MATTE', h * 0.024, 6);
    ball(q, ...v, h * 0.364, h * (0.186 + rand() * 0.097), h * 0.335, '#496230', 'GROVE', 11);
  }
}
function villa(g, x, z, w, h) {
  const q = anchor(g, x, 0, z);
  q.rotation.y = (rand() - 0.55) * 1.55;
  box(q, 0, h * 0.5, 0, w, h, w * 0.815, stone);
  const e = w * 0.575;
  plate(
    q,
    0,
    h,
    -w * 0.485,
    [
      [-e, 0],
      [0, w * 0.3],
      [e, 0],
    ],
    roof,
    'MATTE',
    w * 0.97,
    0,
  );
  for (let i = -1; i <= 1; i += 2)
    box(q, i * w * 0.213, h * 0.58, w * 0.409, w * 0.106, h * 0.268, 0.024, shadow);
}
// Tapering galleries and paired arcades echo the lighthouse in the third age painting.
function beacon(g) {
  const drum = anchor(g);
  drum.scale.set(0.876, 0.832, 0.876);
  for (const [y, r, h, count] of [
    [0, 0.894, 0.94, 17],
    [0.94, 0.724, 0.873, 14],
    [1.813, 0.545, 0.768, 12],
  ]) {
    pin(drum, 0, y + h * 0.5, 0, r, h, stone, 'MATTE', count * 2);
    pin(drum, 0, y + h, 0, r + 0.053, 0.091, stone, 'MATTE', count * 2);
    pin(drum, 0, y + h - 0.084, 0, r + 0.03, 0.06, ochre, 'MATTE', count * 2);
    for (let i = -4; i <= 4; i++) {
      const q = anchor(drum, 0, y, 0);
      q.rotation.y = (i * tau) / count + 0.075;
      const w = ((r * Math.PI) / count) * 0.62;
      box(q, 0, h * 0.402, r, w * 2, h * 0.61, 0.026, '#a14532');
      ball(q, 0, 0.701 * h, r, w, w, 0.02, '#a14532', 'MATTE', 10);
    }
  }
  pin(drum, 0, 2.778, 0, 0.444, 0.37, stone, 'MATTE', 12, 0.385);
  pin(drum, 0, 2.993, 0, 0.476, 0.084, ochre, 'MATTE', 12);
  pin(drum, 0, 3.095, 0, 0.328, 0.156, gold, 'METAL', 12, 0.178);
  // An armillary light, a nod to the fourth-age painting.
  const orb = anchor(drum, 0, 3.616, 0);
  ring(orb, 0, 0, 0, 0.506, 0.055, gold, 'METAL', 32);
  ring(orb, 0, 0, 0, 0.463, 0.044, '#fac252', 'METAL', 32).rotation.set(0.21, 1.14, -0.18);
  ring(orb, 0, 0, 0, 0.558, 0.048, '#ffce76', 'METAL', 32).rotation.set(1.27, 0.12, 0.46, 'ZXY');
  ball(orb, 0, 0, 0, 0.211, 0.211, 0.211, '#fff8ba', 'FLAT');
  glow(orb, 0, 0, 0.54, 2.4, 2.4, '#ffb22f', 0.99);
  star(orb, 0, 0.011, 0.567, 0.214, '#fffad1', 4, 0.35, 'FLAT');
  for (const i of [-1, 1]) {
    box(drum, 0.813 * i, 0.653, -0.34, 0.51, 1.306, 0.84, ochre);
    box(drum, 0.813 * i, 1.31, -0.34, 0.593, 0.07, 0.91, stone);
  }
}
// Colonnades, gardens and broken cliffs descend to a white line of surf.
export function rock(g, x, y, z, r, h, c) {
  const stone = anchor(g, x, y, z);
  stone.rotation.z = (rand() - 0.5) * 0.46;
  pin(stone, 0, h * 0.34, 0, r, h * 0.83, c, 'MATTE', 7, r * 0.865);
  pin(stone, 0, h * 0.826, 0, 0.865 * r, h * 0.14, c, 'MATTE', 7, r * 0.59);
}
export function shrub(g, x, y, z, r) {
  const q = anchor(g, x, y, z);
  for (let j = 0; j < 4; j++) {
    const k = j / 2,
      radius = r * (0.52 + rand() * 0.47);
    ball(
      q,
      r * (k - 0.82),
      0.12 * rand(),
      rand() * 0.1,
      radius,
      radius * 0.72,
      radius,
      j % 2 ? '#4e631e' : '#6a7522',
      'GROVE',
      8,
    );
  }
}
function island(g, x, z, r, h, withTower) {
  const root = anchor(g, x, sea, z);
  const count = 24;
  for (let i = 0; i < count; i++) {
    const a = (i * tau) / count,
      s = (0.11 + rand() * 0.133) * r;
    const dx = Math.cos(a) * r * 0.734,
      dz = Math.sin(a) * r * 0.46;
    const height = (rand() * 0.45 + 0.36) * h;
    const inlet = withTower && dz > 0 && Math.abs(dx) < 1.22;
    const cliff = anchor(root, inlet ? Math.sign(dx || 1) * 1.34 : dx, -0.032, dz);
    if (inlet) cliff.scale.x = 0.76;
    cliff.scale.z = 0.853;
    rock(cliff, 0, 0, 0, s, height, i % 3 ? '#bf673a' : '#ebb062');
    if (i % 4 !== 1) shrub(cliff, 0, height * 0.82, 0, s * 0.593);
    rock(cliff, dx * 0.185, 0, dz * 0.3, s * 0.57, height * 0.46, '#a85a33');
    ball(cliff, dx * 0.18, 0.023, dz * 0.33, s * 0.98, 0.016, s * 0.84, '#b7cbc4', 'FLAT', 9);
  }
  ball(
    root,
    0,
    -0.08,
    withTower ? -0.244 : 0,
    r * 0.88,
    h,
    withTower ? r * 0.478 : r * 0.587,
    '#838237',
    'MATTE',
    22,
  );
  const top = anchor(root, 0, h - 0.061, 0);
  if (withTower) {
    beacon(top);
    // The landing follows the stairs down to the water.
    for (let i = 0; i < 18; i++) {
      const drop = 0.061 * i;
      box(top, 0.044, -drop - 0.162, 0.763 + 0.101 * i, 0.56 + 0.019 * i, 0.335, 0.108, stone);
    }
    for (const s of [-1, 1]) {
      box(top, 0.044 + s * 0.479, -0.642, 1.8, 0.108, 0.286, 1.887, ochre).rotation.x = 0.531;
      box(top, 0.044 + s * 0.481, -0.881, 2.57, 0.133, 0.405, 0.141, stone);
    }
    box(top, 0.044, -1.123, 2.776, 1.72, 0.181, 0.592, stone);
    for (const i of [-1, 1]) {
      cypress(top, i * 1.014, 0.09, 1.39 + (i + 1) * 0.291);
      cypress(top, i * 1.336, -0.17, 1.39);
      villa(anchor(top, i * 1.71, -0.128, 0.355), 0, 0, 0.678, 0.649);
      villa(anchor(top, i * 2.285, -0.276, 0.148), 0, 0, 0.557, 0.477);
      pine(top, i * 2.31, 0.83, 0.538);
    }
  }
  if (withTower) return;
  for (let i = 0; i < 17; i++) {
    const dx = (rand() - 0.5) * 1.66 * r;
    const y = -h * ((dx * dx) / (r * r)) * 0.77;
    const q = anchor(top, dx, y, (rand() - 0.5) * 1.22);
    if (i % 3 === 2) pine(q, 0, 0, 0.43 + rand() * 0.48);
    else cypress(q, 0, 0, 0.48 + rand() * 1.29);
    if (i % 2 === 0) villa(q, 0, 0.36, 0.465 + rand() * 0.622, rand() * 0.62 + 0.38);
  }
}
function viaduct(g) {
  const q = anchor(g, 4.952, sea, -33.5);
  q.rotation.y = -0.239;
  q.scale.set(0.924, 0.805, 0.84);
  for (let k = 0; k < 9; k++) {
    box(q, k * 1.29, 0.594, 0, 0.259, 1.2, 0.47, ochre);
    box(q, k * 1.29, 0.191, 0, 0.355, 0.405, 0.55, ochre);
    box(q, k * 1.29, 1.19, 0, 0.362, 0.12, 0.539, stone);
    const arch = anchor(q, k * 1.29 + 0.645, 1.14, 0);
    arch.scale.z = 2.62;
    ring(arch, 0, 0, 0, 0.645, 0.132, stone, 'MATTE', 18, Math.PI);
    for (const d of [-1, 1]) {
      const corner = anchor(q, k * 1.29, 1.16, 0);
      corner.rotation.y = d > 0 ? 0 : Math.PI;
      plate(
        corner,
        0,
        0,
        -0.217,
        [
          [0, 0],
          [0.066, 0],
          [0.155, 0.261],
          [0.317, 0.449],
          [0.664, 0.626],
          [0.664, 0.781],
          [0, 0.781],
        ],
        ochre,
        'MATTE',
        0.432,
        0,
      );
    }
  }
  box(q, 5.16, 1.954, 0, 13.11, 0.291, 0.55, stone);
  box(q, 5.16, 2.135, 0, 13.2, 0.087, 0.61, ochre);
  rock(q, 0, 0, 0, 1.15, 0.698, '#ac5937');
  rock(q, -0.767, 0, -0.094, 0.832, 1.329, '#b56545');
  box(q, -0.689, 1.46, 0, 1.254, 1.34, 0.986, stone);
  villa(anchor(q, -0.737, 1.833, 0.144), 0, 0, 1.04, 0.98);
  cypress(q, 0.277, 0.201, 2.84);
  cypress(q, -1.186, -0.575, 3.136);
  shrub(q, -0.364, 0.893, 0.553, 0.751);
  shrub(q, -1.107, 0.419, 0.797, 0.446);
}
export function boat(g, x, z, scale, sign) {
  const q = anchor(g, x, sea, z);
  q.scale.setScalar(scale);
  q.rotation.y = 0.22 * sign;
  const sail = anchor(q);
  sail.rotation.y = sign > 0 ? 0 : Math.PI;
  plate(
    sail,
    0,
    0,
    -0.135,
    [
      [-0.57, 0.16],
      [-0.439, 0],
      [0.38, 0],
      [0.625, 0.173],
    ],
    '#724137',
    'MATTE',
    0.27,
    0.012,
  );
  rod(sail, [0.062, 0, 0], [0.062, 1.207, 0], 0.023, shadow, 'MATTE');
  // Broad, billowing ochre canvas with a distinct small jib.
  patch(
    sail,
    [
      [
        [-0.504, 0.206, 0],
        [-0.256, 0.197, 0.113],
        [0.035, 0.318, 0],
      ],
      [
        [-0.197, 0.592, 0.016],
        [-0.147, 0.608, 0.112],
        [0.038, 0.631, 0],
      ],
      [
        [0.014, 1.103, 0],
        [0.027, 1.12, 0.016],
        [0.047, 1.12, 0],
      ],
    ],
    '#fff0bf',
    'FLAT',
  );
  patch(
    sail,
    [
      [
        [0.095, 0.293, 0],
        [0.311, 0.21, 0.072],
        [0.536, 0.294, 0],
      ],
      [
        [0.094, 0.602, 0],
        [0.248, 0.597, 0.061],
        [0.33, 0.587, 0],
      ],
      [
        [0.095, 0.977, 0],
        [0.096, 0.97, 0.016],
        [0.099, 0.959, 0],
      ],
    ],
    '#f6b166',
    'FLAT',
  );
  rod(sail, [0.062, 1.115, 0], [0.584, 0.163, 0], 0.008, shadow, 'MATTE');
  plate(
    sail,
    0.065,
    1.097,
    0,
    [
      [0, 0],
      [-0.331, 0.077],
      [0, 0.145],
    ],
    '#dc5a2b',
    'FLAT',
  );
  ball(sail, 0, 0.015, 0, 0.76, 0.009, 0.123, '#c0d5db', 'FLAT', 12);
  // Short glints and broken streaks rather than a second sail under the surface.
  for (let j = 0; j < 10; j++) {
    const u = j / 10;
    ball(
      sail,
      0.106 * Math.sin(j * 2.37),
      0.017,
      u * 2.14 + 0.17,
      0.447 - 0.337 * u,
      0.007,
      0.04 + 0.026 * (j % 4),
      j < 2 ? '#243354' : j % 3 ? '#7596bc' : '#d6b993',
      'FLAT',
      7,
    );
  }
  bake(q);
  return (t) => {
    q.position.x = x + 0.619 * sign * Math.sin(0.116 * t);
    q.rotation.z = 0.021 * Math.cos(0.85 * t + x);
  };
}

export function flock(g) {
  const q = anchor(g, 0, 0, -18);
  const birds = [];
  for (const [x, y, r] of [
    [0, 0, 1],
    [-0.68, 0.283, 0.78],
    [-1.29, 0.52, 0.64],
    [-0.52, -0.349, 0.72],
  ]) {
    const b = anchor(q, x, y, 0);
    b.scale.setScalar(r);
    const wings = [-1, 1].map((sign) => {
      const wing = anchor(b);
      patch(
        wing,
        [
          [
            [0, 0, 0],
            [0, 0, -0.07],
          ],
          [
            [0.108 * sign, 0.068, 0],
            [0.108 * sign, 0.014, -0.085],
          ],
          [
            [0.225 * sign, 0.047, -0.068],
            [0.228 * sign, 0.064, -0.043],
          ],
        ],
        '#303450',
        'FLAT',
      );
      return wing;
    });
    birds.push(wings);
  }
  return (t) => {
    const a = (t * 0.031 + 0.457) % 1;
    q.position.set((a - 0.5) * 36, 3.461 + 0.212 * Math.sin(a * 21), -18);
    for (let i = 0; i < birds.length; i++) {
      const flap = 0.38 * Math.sin(5.44 * t + i) * Math.max(0.18, Math.cos(t * 0.98 + i));
      birds[i][0].rotation.z = -flap;
      birds[i][1].rotation.z = flap;
    }
  };
}
export function bay(scene, renderer, { light = sunlight, afternoon = false } = {}) {
  const land = anchor(scene),
    sky = anchor(scene);

  for (const [x, y, r] of [
    [-20, 0.51, 4.27],
    [-13.9, -0.31, 3.52],
    [-10.24, -0.887, 2.2],
    [-7.722, -2.15, 1.583],
    [-5.029, -2.36, 1.117],
    [-2.658, -2.666, 1.019],
    [7.35, -1.04, 2.784],
    [12.9, -0.4, 3.95],
    [19, 1.34, 5.29],
  ]) {
    cloud(sky, x, y, -45 + rand(), r);
  }
  for (let i = -2; i <= 2; i++) ridge(land, i * 13.6, -39 + rand(), 17, 0.855 + rand() * 1.134, '#777ab1');
  ridge(land, 13, -34.6, 19, 2.64, '#494e84');
  ridge(land, -12.09, -34.2, 17.4, 2.18, '#4a5893');
  viaduct(land);
  island(land, -4.945, -27.89, 3.564, 1.225, true);
  island(land, 10.73, -25.49, 4.832, 1.43, false);
  island(land, 13.55, -18.19, 5.501, 1.59, false);
  island(land, -14.33, -17.19, 6.54, 1.72, false);
  for (const side of [-1, 1]) {
    const bank = anchor(land, side * 8.333, sea, -11.84);
    ball(bank, 0, 0, 0, 4.375, 2.69, 2.57, '#74742a', 'MATTE', 16);
    for (let i = 0; i < 12; i++) {
      const k = -1.74 + rand() * 3.98;
      const tree = anchor(bank, k * side, 2.121, rand() - 0.49);
      if (i % 3 === 1) pine(tree, 0, 0, 1.01 + rand());
      else cypress(tree, 0, 0, 1.19 + rand() * 3.837);
    }
    for (let i = 0; i < 15; i++) {
      const k = rand() * 4.55 - 2.46;
      shrub(bank, k * side, 1.906 + 0.446 * rand(), 0.738 + 0.889 * rand(), 0.172 + rand() * 0.368);
    }
    // Cypress spires and overhanging pines frame the outer openings.
    const pinewood = anchor(land, side * 11.585, 0.26, -7.811);
    pine(pinewood, 1.22 * side, 0, 4.44);
    cypress(pinewood, -1.214 * side, 0.24, 5.924);
    cypress(pinewood, -1.972 * side, 0.36, 4.316);
    pine(pinewood, -2.19 * side, 1.05, 2.151);
  }
  bake(land);
  light(land);
  bake(sky);
  const time = horizon(scene, land, renderer, { afternoon });
  const ships = [boat(scene, -0.569, -30.621, 0.536, 1), boat(scene, 1.982, -29.154, 0.924, -1)];
  const birds = flock(scene);
  return (t) => {
    time.value = t;
    sky.position.x = 0.53 * Math.sin(0.079 * t);
    birds(t);
    ships.forEach((s) => s(t));
  };
}
