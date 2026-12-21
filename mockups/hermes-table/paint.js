import { T, picture, glow, anchor } from '../court-of-seven/studio.js';

const pigment = '/terrain-study/gouache-grain.png';
let gouache;
export { gouache as gouacheTexture };

export async function preparePaint() {
  gouache = await new T.TextureLoader().loadAsync(pigment);
  gouache.format = T.RedFormat;
  gouache.wrapS = gouache.wrapT = T.RepeatWrapping;
  document.documentElement.style.setProperty('--grain', 'url(' + pigment + ')');
  return gouache;
}

// Apply the map's dry brush before printing any lettering. The marks stay
// on the paper or cloth as the object moves.
export function brush(p, strength) {
  p.save();
  p.resetTransform();
  p.globalCompositeOperation = 'overlay';
  p.globalAlpha = strength;
  p.fillStyle = p.createPattern(gouache.image, 'repeat');
  p.fillRect(0, 0, p.canvas.width, p.canvas.height);
  p.restore();
}

// Sunlight and lapis bounce, painted directly in the palette of the age plates.
// Apply once to this scene only. The evening court uses its original materials.
export const afternoonSun = new T.Vector3(-0.79, 0.77, 0.23).normalize();
const sunshine = `
  varying vec3 N,P,C;
  uniform vec3 sunDirection;
  #ifndef ORIGINAL
    uniform sampler2D gouache;
  #endif
  float sat(float x) {return clamp(x,0.,1.);}
  float hash(vec3 a) {
    a=fract(a*.1031);
    a+=dot(a,a.yzx+33.33);
    return fract((a.x+a.y)*a.z);
  }
  float brush(vec3 p){
    vec3 i=floor(p),f=fract(p);
    f=f*f*(3.-2.*f);
    vec2 h=mix(vec2(hash(i),hash(i+vec3(0,0,1))),vec2(hash(i+vec3(1,0,0)),hash(i+vec3(1,0,1))),f.x);
    vec2 k=mix(vec2(hash(i+vec3(0,1,0)),hash(i+vec3(0,1,1))),vec2(hash(i+vec3(1,1,0)),hash(i+vec3(1))),f.x);
    vec2 b=mix(h,k,f.y);
    return mix(b.x,b.y,f.z)-.5;
  }
  void main(){
    vec3 n=normalize(N), v=normalize(cameraPosition-P);
    if(dot(n,v)<0.)n=-n;
    vec3 l=sunDirection;
    vec3 r=reflect(-v,n);
    float rim=pow(1.-sat(dot(n,v)),3.);
    float paper=brush(P*vec3(19.,29.,10.));
    #ifndef ORIGINAL
      // Warm lights and cool shadows meet along a broken, brushed edge.
      vec2 plane=P.xy+P.z*vec2(.38,-.79);
      float stroke=texture2D(gouache,plane/(3.9+.088*max(0.,-P.z))).r-.5;
      paper=.4*paper+4.*stroke;
    #endif
    float light=dot(n,l)+.04*paper;
    float high=smoothstep(-.1,.23,light);
    float key=.54*high+.46*sat(light*1.1);
    vec3 sky=vec3(.073,.105,.24);
    vec3 shaded=C*vec3(.58,.54,.68)+sky*(.47+.52*n.y);
    vec3 sun=C*vec3(1.14,.99,.84)+vec3(.096,.031,.017);
    #ifdef BRUSHED_DAY
      shaded=C*vec3(.45,.49,.64)+vec3(.102,.124,.232)*(.83+.39*n.y);
      key=.59*smoothstep(.015,.21,light)+.41*sat(light);
    #endif
    vec3 a=mix(shaded,sun,key);
    a+=pow(sat(dot(n,normalize(vec3(.6,.65,-.33)))),4.)*vec3(.11,.175,.266);
    #ifdef ORIGINAL
      a+=rim*vec3(.107,.083,.13);
    #else
      a+=rim*vec3(.052,.041,.066);
    #endif
    #if defined(METAL)
      float band=.46+.39*smoothstep(-.17,.32,r.y)+.15*smoothstep(.56,.64,r.y);
      band+=.32*(1.-smoothstep(-.76,-.12,r.y))+.11*key;
      float spec=pow(sat(dot(r,l)),9.)*.46+pow(sat(dot(r,normalize(vec3(-.43,.75,-.6)))),15.)*.29;
      a=C*vec3(1.13,.99,.78)*band+mix(vec3(.065,.0,.142),vec3(.145,.064,.026),key);
      #ifdef ORIGINAL
        a+=vec3(1.,.79,.51)*(spec+.27*rim);
      #else
        a+=vec3(1.,.79,.51)*(.46*spec+.11*rim);
      #endif
    #elif defined(GEM)
      float gleam=pow(sat(dot(r,normalize(vec3(-.49,.83,.39)))),45.);
      float edge=pow(sat(dot(r,normalize(vec3(.78,.065,.2)))),8.);
      a=C*(.39+.51*key+.22*smoothstep(-.13,.91,-n.y))+vec3(.05,.013,.1);
      #ifdef ORIGINAL
        a+=vec3(.98,.88,.71)*(gleam*1.38+.356*rim)+.28*edge*vec3(.68,.72,1.);
      #else
        a+=vec3(.98,.88,.71)*(gleam*.74+.18*rim)+.14*edge*vec3(.68,.72,1.);
      #endif
    #elif defined(WOOD)
      float g=P.z*22.+P.y*34.+3.*sin(P.x*1.65+P.z*7.1)+3.*brush(P*2.65);
      a=mix(C*vec3(.59,.55,.64)+vec3(.034,.021,.078),C*vec3(1.45,1.31,1.07)+vec3(.094,.045,.035),key*.78+.15);
      #ifdef ORIGINAL
        a*=1.+.044*sin(g)+.013*sin(g*4.)+.035*sin(g*.24);
      #else
        a*=1.+.018*sin(g)+.021*sin(g*.24);
      #endif
    #elif defined(FLAT)
      a=C;
    #endif
    float sunlit=.78+.22*smoothstep(-.86,.65,-.075*P.x+.092*P.y+1.04);
    a*=sunlit;
    a+=.036*paper+.033*brush(P*5.1);
    #if defined(VAPOUR)
      #ifdef BRUSHED_DAY
      float softness=smoothstep(-.52,.52,dot(n,l)+.18*paper);
      a=mix(vec3(.52,.543,.715),vec3(.997,.748,.568),smoothstep(.05,.65,softness));
      a=mix(a,vec3(1.,.903,.746),smoothstep(.54,.75,softness));
      #else
      float softness=smoothstep(-.61,.57,dot(n,normalize(vec3(-sign(P.x)*.825,.52,.078)))+.13*paper);
      a=mix(vec3(.36,.395,.687),mix(vec3(.987,.445,.298),vec3(1.,.81,.593),softness*softness),
            smoothstep(.0,.99,softness+.07*paper));
      a=mix(a,vec3(.53,.503,.686),.39*smoothstep(.3,3.,-P.y));
      a=mix(a,vec3(.951,.603,.461),.33*exp(-.029*P.x*P.x));
      #endif
    #elif defined(GROVE)
      #ifdef BRUSHED_DAY
      float t=dot(n,l);
      #else
      float t=dot(n,normalize(vec3(-sign(P.x)*.9,.786,-.21)));
      #endif
      float leaf=brush(P*5.3)*.31+paper*.13;
      float canopy=smoothstep(.13,.37,t+leaf);
      vec3 dark=C*.464+vec3(.014,.044,.11);
      vec3 pale=C*vec3(1.043,.964,.72)+vec3(.232,.084,.033);
      a=mix(dark,pale,canopy*(.46+.5*sat(t)));
      a+=.117*leaf+.12*pow(sat(t),5.);
      a=mix(a,vec3(.515,.496,.701),.37*smoothstep(9.1,39.,-P.z));
    #elif defined(HILLS)
      a=C+.096*(key-.5)+.022*paper;
      a=mix(a,vec3(.985,.642,.514),.42*exp(-.055*P.x*P.x));
    #else
      // Push the distant coast toward the sky without tinting the table.
      float haze=smoothstep(6.,39.,-P.z);
      #if defined(MATTE)
        // Raking sun on the far shore, cool shadowed stone at the water's edge.
        #ifdef BRUSHED_DAY
        float coastal=dot(n,l)+.17*paper;
        #else
        float coastal=dot(n,normalize(vec3(.84,.61,-.33)))+.07*paper;
        #endif
        float lit=.71*smoothstep(-.045,.25,coastal)+.29*max(coastal,0.);
        float cloud=brush(P*vec3(1.03,1.87,1.59))*.069+brush(P*4.)*.063;
        vec3 cool=C*vec3(.54,.487,.588)+vec3(.016,.056,.17);
        vec3 warm=C*vec3(1.25,.937,.56)+vec3(.14,.054,.041);
        float edge=pow(1.-sat(dot(n,v)),5.)*smoothstep(-.11,.41,coastal);
        float top=smoothstep(-1.6,-.84,P.y);
        vec3 wash=mix(cool,warm,lit)*(.678+.33*top+cloud);
        wash+=vec3(.29,.098,.045)*edge+.037*paper;
        a=mix(a,wash,smoothstep(5.9,10.,-P.z));
      #endif
      a=mix(a,vec3(.615,.549,.783),haze*.282);
      a+=vec3(.098,.052,.039)*haze;
    #endif
    #ifndef ORIGINAL
      a+=stroke*.32;
    #endif
    gl_FragColor=vec4(a,1.);
    #ifdef PAINT_TO_TEXTURE
      // Paint is authored in display colours. The map goes through a
      // linear render target before the paper is drawn to the display.
      gl_FragColor=sRGBTransferEOTF(gl_FragColor);
    #endif
  }
`;
export function sunlight(root, { linearTarget = false, afternoon = false, original = false } = {}) {
  const library = new Map();
  root.traverse((m) => {
    if (!m.material?.isShaderMaterial || !m.material.vertexColors || m.material.fragmentShader === sunshine)
      return;
    if (!library.has(m.material)) {
      const mat = m.material.clone();
      mat.uniforms.sunDirection = { value: afternoonSun };
      if (linearTarget) mat.defines.PAINT_TO_TEXTURE = 1;
      if (original) mat.defines.ORIGINAL = 1;
      if (afternoon) mat.defines.BRUSHED_DAY = 1;
      mat.uniforms.gouache = { value: gouache };
      mat.fragmentShader = sunshine;
      library.set(m.material, mat);
    }
    m.material = library.get(m.material);
  });
}

export async function gallery(painting) {
  const files = {
    ...(painting ? { hermes: 'wagers/hermes', sky: 'ages/form3' } : {}),
    town: 'beliefs/congregation',
    learning: 'beliefs/starReaders',
    score: 'beliefs/cathedralsOfTheSky',
  };
  const data = {};
  await Promise.all(
    Object.entries(files).map(async ([name, path]) => {
      const img = new Image();
      img.src = '/art/splash/' + path + '.jpg';
      await img.decode();
      data[name] = img;
    }),
  );
  return data;
}
export function opaque(g, x, y, z, w, h, map) {
  const mesh = picture(g, x, y, z, w, h, map);
  mesh.material.transparent = false;
  mesh.material.depthWrite = true;
  return mesh;
}

export function paintedSky(g, art) {
  const painting = (img) => {
    const map = new T.Texture(img);
    map.colorSpace = T.SRGBColorSpace;
    map.needsUpdate = true;
    return map;
  };
  // The two side bays open onto the Age III landscape.
  opaque(g, 0, 1, -17.8, 36, 20.26, painting(art.sky));
  const hermes = anchor(g, 0, 0, -5.9);
  const wide = 11.68,
    height = wide * 0.5;
  const top = 6.383;
  opaque(hermes, 0, top - height / 2, 0, wide, height, painting(art.hermes));
  const orb = anchor(hermes, (437 / 1536 - 0.5) * wide, top - (66 / 768) * height, 0.07);
  const halo = glow(orb, 0, 0, 0, 1.25, 1.25, '#ffd28b', 0.4);
  const blink = glow(orb, -0.1, 0.094, 0.02, 0.448, 0.431, '#ffeeb1', 0.7);
  return (t) => {
    halo.material.opacity = 0.26 + 0.13 * Math.cos(1.81 * t);
    blink.material.opacity = 0.42 + 0.38 * Math.cos(1.81 * t);
  };
}
