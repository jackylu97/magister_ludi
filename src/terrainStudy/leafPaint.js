import { DataTexture, LinearFilter, LinearMipmapLinearFilter, RepeatWrapping, RedFormat } from 'three';

// A handful of overlapping soft brush marks perturb the shadow boundary.
// The field tiles at both edges. Mipmaps average it out as trees recede.
export function leafPrint() {
  const size = 128,
    mask = size - 1,
    data = new Uint8Array(size * size).fill(127);
  let state = 18207;
  const rand = () => (state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296;
  for (let i = 0; i < 78; i++) {
    const x = rand() * size,
      y = rand() * size;
    const r = 6 + rand() * 10,
      value = rand() * 223 + 16;
    for (let j = Math.floor(y - r); j <= y + r; j++) {
      for (let k = Math.floor(x - r); k <= x + r; k++) {
        const d = ((j - y) ** 2 + (k - x) ** 2) / (r * r);
        if (d >= 1) continue;
        const index = (j & mask) * size + (k & mask);
        data[index] += (value - data[index]) * Math.min(1, (1 - d) * 3);
      }
    }
  }
  const print = new DataTexture(data, size, size, RedFormat);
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
   leafUV=vec2(brushPoint.x+.14*brushPoint.y,brushPoint.z-.82*brushPoint.y)*.483;
   #ifdef USE_INSTANCING
     leafUV+=instanceMatrix[0].xz*3.1;
   #endif`,
    );
  shader.fragmentShader = varyings + 'uniform sampler2D leafPrint;\n' + shader.fragmentShader;
}

export const leafLight = `
 // A single shadow travels across the whole crown. The surface normal
 // lifts its individual shoulders into the sunlight.
 float mark=texture2D(leafPrint,leafUV).r-.5;
 float body=dot(normalize(crown.xyz+vec3(.00001)),directionalLights[0].direction);
 float side=.42*body+.58*facing+.445*mark;
 float band=smoothstep(.127,.467,side);
 float lit=.62*band+.38*smoothstep(-.28,.93,side);
 // Let turquoise show through at the light boundary and cool it to
 // deep teal below. On autumn crowns the same wash shifts to plum.
 vec3 dark=pigment*paintShadow*vec3(.37,.68,.93)+vec3(.004,.012,.03);
 float russet=max(pigment.r-pigment.g,0.);
 float depth=1.-smoothstep(-.44,.36,side+.084*mark);
 vec3 pool=vec3(.004,.064,.097)*(.57+2.5*value);
 vec3 glaze=vec3(.008,.184,.117)*(.56+2.4*value);
 vec3 cool=mix(glaze,pool,depth);
 cool=mix(cool,vec3(.108,.04,.102)*(.52+2.34*value),smoothstep(.018,.32,russet));
 // 80% of the turquoise study, blended in linear light.
 dark=mix(dark,cool,.632);
 dark.r+=.128*russet;
 vec3 warm=pigment*paintSun*vec3(.945,.965,.944)+vec3(.015,.01,.002);
 vec3 wash=mix(dark,warm,lit);
 wash*=.857+.231*smoothstep(-.35,.94,facing)+.075*mark;
 // Roll the silhouette back from the polygon corners.
 float contour=nonPerturbedNormal.z+.07*mark;
 float closeUp=1.-smoothstep(.047,.11,max(fwidth(leafUV.x),fwidth(leafUV.y)));
 if(crown.w>.95 && closeUp>.0 && contour<.28*closeUp)discard;
 float rim=1.-smoothstep(.27,.53,contour);
 wash+=rim*mix(vec3(.0036,.0216,.0282),vec3(.126,.103,.024),lit);
 // Use the same pigments for the sky fill. This keeps the cool side
 // of the crown turquoise where the broad light wraps around it.
 middlePaint=mix(middlePaint,mix(dark,warm,.33),crown.w);
 facePaint=mix(facePaint,wash,crown.w);
 castPaint=mix(castPaint,dark*(.93+.71*lit),crown.w);`;
