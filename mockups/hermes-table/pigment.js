import { T, canvas } from '../court-of-seven/studio.js';

// A seamless sheet of overlapping brush loads. Keep the value changes broad
// enough to read on a bead, with smaller dry streaks at the end of each mark.
function brushwork() {
  let seed = 812;
  const roll = () => (seed = Math.imul(seed, 16807) >>> 0) / 4294967296;
  const map = canvas(768, 768, (p, w, h) => {
    p.fillStyle = '#808080';
    p.fillRect(0, 0, w, h);
    for (let i = 0; i < 1550; i++) {
      const x = w * roll(),
        y = h * roll();
      const a = -0.48 + 0.54 * Math.sin((6.283 * (x + y)) / w) + (roll() - 0.5) * 0.86;
      const size = 0.46 + 0.7 * roll();
      const value = roll() > 0.5 ? '#fff' : '#000';
      const marks = new Path2D();
      for (let j = 0; j < 17; j++) {
        const d = (j - 8) * 1.65,
          l = 42 + roll() * 23 - d * d * 0.09;
        marks.moveTo(-l + roll() * 8, d);
        marks.quadraticCurveTo(8, d - 8, l - roll() * 15, d + 4);
      }
      p.strokeStyle = value;
      p.lineWidth = 1.3 + roll() * 1.9;
      p.globalAlpha = 0.12 + roll() * 0.36;
      for (const dx of [x, x < w / 2 ? x + w : x - w]) {
        for (const dy of [y, y < h / 2 ? y + h : y - h]) {
          if (dx < -85 || dx > w + 85 || dy < -85 || dy > h + 85) continue;
          p.setTransform(1, 0, 0, 1, dx, dy);
          p.rotate(a);
          p.scale(size, size);
          p.stroke(marks);
        }
      }
    }
  });
  map.format = T.RedFormat;
  map.colorSpace = T.NoColorSpace;
  map.wrapS = map.wrapT = T.RepeatWrapping;
  return map;
}

// Pigment stays fixed on the moving part. Only the direction of the light
// changes when the instrument turns or a bead slides along a rod.
const vertexShader = `
varying vec3 point, normalWorld, tint;
varying vec2 coord;
void main(){
  point = position;
  normalWorld = vec3(vec4(normalMatrix * normal,0.) * viewMatrix);
  #ifdef USE_COLOR
    tint = color;
  #else
    tint = vec3(1.);
  #endif
  coord = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);
}`;

const fragmentShader = `
uniform float bold;
uniform sampler2D marks, paper;
varying vec3 point, normalWorld, tint;
varying vec2 coord;
#ifdef PRINT
  uniform sampler2D printMap;
  uniform vec2 repeatUV;
#endif

// The same two planes of warm sunlight run across the linen and the frame.
float sunPatch(vec2 p, float dry) {
  float x = p.x + .64*p.y + dry*.19 + .05*sin(2.2*p.y);
  float penumbra = mix(.29,.12,bold);
  float left = 1.-smoothstep(1.48,1.48+penumbra,abs(x+2.37));
  float right = smoothstep(2.41,2.41+penumbra,x);
  return max(.79*right,left);
}

void main(){
  vec2 p = point.xy + point.z * vec2(.46,-.84);
  #ifdef INLAY
    p = vec2(coord.x * repeatUV.x * 7.4,coord.y*.41);
  #endif
  float load = texture2D(marks, p*.168).r - .5;
  float small = texture2D(marks, mat2(.83,.56,-.56,.83)*p*.54).r - .5;
  float scuff = texture2D(paper, p*.24).r-.5;
  float dry = load*.91 + small*.59 + scuff*2.2;
  float stroke = mix(.069,.16,bold)*load + mix(.046,.092,bold)*small + scuff*.4;
  float beam = clamp(sunPatch(p,dry),0.,1.);
  vec3 result;

  #ifdef PRINT
    // The cloth and the enamel fill are the only printed layers receiving
    // light. All names, offer thresholds and painted miniatures stay clear.
    vec3 ink = sRGBTransferOETF(texture2D(printMap,coord*repeatUV)).rgb;
    #ifdef INLAY
      float crest = smoothstep(.32,.55,coord.y + .26*dry);
      result = mix(vec3(.925,.477,.156),vec3(1.,.766,.31),.26+.74*crest);
      result += vec3(.08,.16,.27)*smoothstep(.65,.71,ink.b);
      result += vec3(.05,.085,.115)*smoothstep(.36,.64,ink.b) + .68*stroke;
    #else
      #ifdef LINEN
        vec3 dark = mix(vec3(.122,.154,.35),vec3(.16,.079,.293),bold);
        vec3 light = mix(vec3(.187,.325,.625),vec3(.171,.39,.63),bold);
        result = mix(dark,light,.24+.62*beam);
        result += (ink - vec3(.16,.24,.52))*.74;
      #else
        // Violet and blue-green pools in the dark dyed cloth. Sweep the
        // colour across all lanes, leaving enough contrast for the lettering.
        float v = coord.y - .34*coord.x + .066*dry;
        float cool = smoothstep(.04,.81,v);
        vec3 lake = mix(vec3(.111,.112,.218),vec3(.071,.172,.253),cool);
        vec3 mulberry = mix(vec3(.207,.075,.212),vec3(.082,.137,.298),cool);
        vec3 dark = mix(lake,mulberry,bold);
        vec3 wash = mix(vec3(.072,.242,.32),vec3(.106,.306,.389),bold);
        float cut = smoothstep(.13,.75,beam+.19*dry);
        result = mix(dark,wash,(.25+.60*coord.y)*cut);
        result += (ink-vec3(.09,.105,.215))*.40;
        #ifdef SILK
          result += vec3(.022,.011,.041);
        #endif
      #endif
      result += stroke * vec3(.39,.51,.69);
    #endif
  #else
    vec3 n = normalize(normalWorld);
    if (!gl_FrontFacing) n = -n;
    vec3 l = normalize(vec3(-.81,.69,.146));
    float incidence = dot(n,l);
    float edge = incidence + (.14+.19*bold)*dry;
    float lit = smoothstep(-.035,.18,edge);
    float high = smoothstep(.613,.815,edge);
    float bounce = smoothstep(.52,.87,dot(n,normalize(vec3(.82,.26,-.38)))+.21*dry);
    float warm = .5 + .5*beam;
    vec3 c = tint;
    vec3 shade = c*vec3(.43,.43,.60) + vec3(.095,.086,.196);
    vec3 halfTone = c*vec3(.84,.70,.72)+vec3(.14,.10,.105);
    vec3 sun = c*vec3(.94,.86,.69)+vec3(.25,.16,.093);
    // At sunset, violet gathers on the unlit side of the plaster and the
    // flowers, while pale surfaces catch a wedge of reflected orange.
    shade = mix(shade, c*vec3(.41,.286,.57)+vec3(.132,.082,.20),bold);
    halfTone += bold * vec3(.085,.001,-.035);
    sun += bold*vec3(.096,.018,-.041);
    #if defined(METAL)
      shade = vec3(.39,.134,.18)+c*vec3(.19,.102,.13);
      halfTone = vec3(.71,.263,.083)+c*vec3(.25,.44,.15);
      sun = vec3(1.,.728,.264)+c*vec3(.04,.21,.41);
      high = smoothstep(.302,.438,edge);
      shade += bold*vec3(.018,-.062,.092);
    #elif defined(WOOD)
      lit = smoothstep(-.10,.08,incidence+(.11+.11*bold)*dry);
      shade = vec3(.161,.064,.173)+.29*c;
      halfTone = vec3(.236,.059,.073)+c*vec3(.99,.84,.69);
      sun = vec3(.463,.167,.04)+c*vec3(1.01,.91,.58);
      halfTone += bold*vec3(.124,.021,-.01);
    #elif defined(GEM)
      shade = c*vec3(.365,.39,.59)+vec3(.109,.069,.195);
      halfTone = c*vec3(.94,.854,.941)+vec3(.034,.049,.106);
      sun = c*.91+vec3(.32,.22,.18);
      high = smoothstep(.5,.78,edge);
    #endif
    // Use irregular color boundaries instead of reflected specular bands.
    float pool = mix(.8-.36*bold,1.,warm);
    result = mix(shade,halfTone,lit*pool);
    result = mix(result,sun,high*pool);
    #if defined(MATTE)
      // Preserve the deep cobalt of the pottery and racing lanes.
      float cobalt = smoothstep(.142,.33,c.b-c.r);
      result = mix(result,mix(c*vec3(.72,.67,.87),c*vec3(1.46,1.32,1.09)+vec3(.09,.067,.076),.43*lit+.57*high),cobalt);
    #endif
    result += vec3(.082,.085,.165)*bounce;
    #ifdef GEM
      result = mix(result,vec3(1.,.894,.681),.88*smoothstep(.92,.98,incidence+.065*dry));
    #elif defined(METAL)
      result = mix(result,vec3(1.,.929,.659),.72*smoothstep(.83,.94,edge));
    #elif defined(FLAT)
      result = mix(c,result,.22);
    #endif
    float body = .58 + .38*lit;
    result += stroke * vec3(.89,.78,.73)*body;
  #endif
  gl_FragColor = vec4(result,1.);
}`;

// Reuse the meshes, hit areas and animation state when comparing the finishes.
export function pigmentStudy(root, paper) {
  const marks = brushwork();
  const bold = { value: 0 };
  const paints = new Map();
  const parts = [];
  root.traverse((mesh) => {
    const original = mesh.material;
    const ground = mesh.userData.ground;
    if (!ground && !original?.isShaderMaterial) return;
    if (!paints.has(original)) {
      const uniforms = { bold, paper: { value: paper }, marks: { value: marks } };
      if (ground) {
        uniforms.printMap = { value: original.map };
        uniforms.repeatUV = { value: original.map.repeat };
      }
      const painted = new T.ShaderMaterial({
        uniforms,
        vertexShader,
        fragmentShader,
        side: T.DoubleSide,
        vertexColors: !ground,
        defines: ground ? { PRINT: 1, [ground]: 1 } : { ...original.defines },
      });
      paints.set(original, painted);
    }
    parts.push({ mesh, original, painted: paints.get(original) });
  });
  return (finish) => {
    bold.value = finish === 'gouache' ? 1 : 0;
    for (const part of parts) part.mesh.material = finish === 'original' ? part.original : part.painted;
  };
}
