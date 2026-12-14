import { DataTexture, LinearFilter, LinearMipmapLinearFilter, RepeatWrapping, RGBAFormat } from 'three';

// One seamless stamp for the entire board. Paint small groups of leaves facing
// the same way, with a slightly lighter leading edge and a broken silhouette.
// Store the mass of each spray, the individual strokes and their scored tips
// separately. The sun can then pick out the tips without bleaching the shade.
export function leafPrint() {
  const size = 256,
    mask = size - 1,
    data = new Uint8Array(size * size * 4);
  let state = 18207;
  const rand = () => (state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296;
  data.fill(112);
  function dab(x, y, a, rx, ry, channel, value) {
    const c = Math.cos(a),
      s = Math.sin(a);
    const w = Math.ceil(Math.abs(rx * c) + Math.abs(ry * s));
    const h = Math.ceil(Math.abs(ry * c) + Math.abs(rx * s));
    for (let j = Math.floor(y - h); j <= y + h; j++)
      for (let i = Math.floor(x - w); i <= x + w; i++) {
        const u = ((i - x) * c + (j - y) * s) / rx,
          v = ((j - y) * c - (i - x) * s) / ry;
        const edge = 1 - u * u - v * v * (1 + u * 0.36);
        if (edge <= 0) continue;
        const index = ((j & mask) * size + (i & mask)) * 4 + channel;
        const opacity = Math.min(1, edge * (channel === 0 ? 1.8 : 6));
        const light = channel === 1 ? 34 * u - 18 * v : 0;
        data[index] = Math.max(0, Math.min(255, data[index] + (value + light - data[index]) * opacity));
        if (channel === 1) data[index + 1] = Math.max(0, Math.min(255, (u - 0.12) * 290 + v * 36));
      }
  }
  for (let i = 0; i < 120; i++) {
    const x = rand() * size,
      y = rand() * size,
      a = rand() * 6.28;
    const r = 10 + rand() * 20;
    const shade = 24 + rand() * 210;
    dab(x, y, a, r * 1.18, r * 0.83, 0, shade);
    for (let j = 0; j < 9; j++) {
      const b = j * 2.4,
        d = Math.sqrt(rand()) * r;
      dab(
        x + d * Math.cos(b),
        y + d * Math.sin(b),
        a + rand() * 1.6 - 0.8,
        4 + rand() * 7,
        2.3 + rand() * 3.6,
        1,
        shade * 0.3 + rand() * 167,
      );
    }
  }
  const print = new DataTexture(data, size, size, RGBAFormat);
  print.wrapS = print.wrapT = RepeatWrapping;
  print.generateMipmaps = true;
  print.magFilter = LinearFilter;
  print.minFilter = LinearMipmapLinearFilter;
  print.needsUpdate = true;
  return print;
}

// Position relative to the tree's own centre of foliage. Keep the print on
// the unbent sculpt as it sways. World-wrap copies get the same brush marks.
export function installLeafPaint(shader, print) {
  const varyings = 'varying vec4 crown; varying vec2 leafUV;\n';
  shader.uniforms.leafPrint = { value: print };
  shader.vertexShader =
    varyings +
    'attribute vec2 crownShape;\n' +
    shader.vertexShader.replace(
      '#include <project_vertex>',
      `#include <project_vertex>
   vec3 local=vec3(position.x,position.y-crownShape.x,position.z);
   vec3 brushPoint=local;
   #ifdef USE_INSTANCING
    local=mat3(instanceMatrix)*local;
    brushPoint=local/max(.001,length(instanceMatrix[0].xyz));
   #endif
   crown=vec4(mat3(modelViewMatrix)*local,crownShape.y);
   leafUV=vec2(brushPoint.x+.14*brushPoint.y,brushPoint.z-.82*brushPoint.y)*.438;
   #ifdef USE_INSTANCING
     leafUV+=instanceMatrix[0].xz*3.1;
   #endif`,
    );
  shader.fragmentShader = varyings + 'uniform sampler2D leafPrint;\n' + shader.fragmentShader;
}

export const leafLight = `
 // Two scales of form. The crown supplies a common shadow across the
 // branches, and the individual leaf clumps interrupt its boundary.
 vec3 stamp=texture2D(leafPrint,leafUV).rgb;
 float spray=stamp.r-.46;
 float stroke=stamp.g-.46;
 float body=dot(normalize(crown.xyz+vec3(.00001)),directionalLights[0].direction);
 float sunSide=.48*body+.52*facing+.37*spray+.48*stroke;
 float lit=.73*smoothstep(.167,.491,sunSide)+.27*smoothstep(-.28,.88,sunSide);
 vec3 dark=pigment*paintShadow*vec3(.85,.94,.79)+vec3(.012,.014,.011);
 vec3 warm=pigment*paintSun*vec3(.895,.932,.948)+vec3(.014,.012,.003);
 vec3 wash=mix(dark,warm,lit);
 wash*=.84+.29*smoothstep(-.65,.94,facing)+.18*spray+.53*stroke;
 float contour=nonPerturbedNormal.z-.22*spray-.34*stroke;
 // Keep the broken leaf edge on large crowns only. Tiny trees use
 // their solid outline so single leaves cannot flicker at map scale.
 float reach=1.-smoothstep(.03,.11,max(fwidth(leafUV.x),fwidth(leafUV.y)));
 if(crown.w>.95 && reach>.0 && contour<.236*reach)discard;
 float edge=1.-smoothstep(.24,.43,contour);
 wash=mix(wash,wash*vec3(1.27,1.18,1.0)+vec3(.016,.021,.003),edge*.65);
 wash+=vec3(.233,.176,.045)*smoothstep(.24,.69,stamp.b)*(.24+.76*lit)*smoothstep(.21,.65,stamp.g);
 facePaint=mix(facePaint,wash,crown.w);
 castPaint=mix(castPaint,dark*(.86+.65*lit+.32*stroke),crown.w);`;
