import { T } from '../court-of-seven/studio.js';
import { gouacheTexture } from './paint.js';
import { paperTexture } from './paper.js';

const vertexShader = `
varying vec3 N,P,C;
varying vec3 localPoint, weights;
varying vec2 st;
void main() {
  vec4 world = modelMatrix*vec4(position,1.);
  localPoint = position;
  weights = normal*normal;
  P = world.xyz;
  N = normalize(vec3(vec4(normalMatrix*normal,0.)*viewMatrix));
  st = uv;
  #ifdef USE_COLOR
    C = color;
  #else
    C = vec3(1.);
  #endif
  gl_Position = projectionMatrix * viewMatrix * world;
}`;

const fragmentShader = `
varying vec3 N,P,C;
varying vec3 localPoint, weights;
varying vec2 st;
uniform sampler2D gouache;
#ifdef PAPER
  uniform sampler2D paperMap;
  uniform vec2 impression;
#endif
uniform float dry;
#ifdef PRINT
  uniform sampler2D printMap;
  uniform vec2 repeatUV;
#endif
#ifdef INTERIOR
  // The window is a strip in world space, shared by the surface and its props.
  uniform vec4 windowPlane;
  uniform vec2 opening;
#endif
#ifdef FLAG
  uniform vec2 weaveOffset;
#endif

// Keep the strokes on each moving part. Deforming cloth has a stable weave
// in UV space. Merged wood and stone have no UVs, so blend the three planes.
vec2 pigment(sampler2D sheet, float scale){
  #if defined(FLAG)
    vec2 p=st*vec2(.54,1.36)+weaveOffset;
  #elif defined(INLAY)
    vec2 p=st*repeatUV*vec2(1.18,.08);
  #else
    vec3 p=localPoint;
    #if defined(VAPOUR)
      p*=.079;
    #elif defined(CARDSTOCK)
      p*=.55;
    #elif defined(DISTANCE) || defined(PAVING)
      p*=.109;
    #elif defined(WOOD)
      p*=vec3(.135,.33,.26);
    #else
      p*=.194;
    #endif
  #endif
  p*=scale;
  #if defined(FLAG) || defined(INLAY)
    return texture2D(sheet,p).rg;
  #else
    return texture2D(sheet,p.zy).rg*weights.x+
           texture2D(sheet,p.xz).rg*weights.y+
           texture2D(sheet,p.xy).rg*weights.z;
  #endif
}
#ifdef PAVING
  uniform vec3 bases[BANNER_COUNT];
  float shadeOnStone(float d){
    float mask=0.;
    for(int j=0;j<BANNER_COUNT;j++){
      vec2 q=P.xz-bases[j].xy;
      float foot=length(vec2(q.x+.67*q.y-.29,1.14*q.y));
      float base=1.-smoothstep(.74,.83,foot+.046*d);
      float pole=(1.-smoothstep(.082,.151,abs(q.x+1.91*q.y)+.037*d))*smoothstep(-3.,-.41,q.y)*step(q.y,0.);
      float cloth=(1.-smoothstep(.77,1.,abs(q.x+1.91*q.y)+.04*d))*smoothstep(-2.56,-1.7,q.y)*(1.-smoothstep(-1.066,-.61,q.y));
      mask=max(mask,bases[j].z*max(base,max(pole,cloth)));
    }
    return mask;
  }
#endif
#if defined(TABLE) || defined(ISLAND)
  uniform mat4 sunlight;
  uniform highp sampler2DShadow silhouettes;
  float exposure(vec3 n, float d){
    // A stone mullion throws one broad diagonal across the whole still life.
    float line = P.x + 1.45*P.y + .23*P.z + .08*d;
    float shaft = 1.-smoothstep(5.63,5.81,line);
    float shadow = P.x - .75*P.y + .43*P.z;
    shaft = max(shaft, smoothstep(4.58,4.74,shadow+.044*d));
    shaft *= smoothstep(-4.31,-4.13,P.x+P.y+1.48-.4*P.z+.058*d);
    vec3 uv = (sunlight * vec4(P+n*.017,1.)).xyz*.5+.5;
    vec2 texel=1./vec2(textureSize(silhouettes,0));
    vec2 q=uv.xy+texel*vec2(d, -d)*.69;
    float ref=uv.z-.00052;
    // Partial coverage leaves a narrow midtone along the cast shadows.
    #ifdef RUG
      vec2 r=texel*1.4;
      float occ=.25*(texture(silhouettes,vec3(q+r,ref-.0006))+
                     texture(silhouettes,vec3(q-r,ref-.0006))+
                     texture(silhouettes,vec3(q+vec2(r.x,-r.y),ref-.0006))+
                     texture(silhouettes,vec3(q-vec2(r.x,-r.y),ref-.0006)));
    #else
      float occ=texture(silhouettes,vec3(q,ref));
    #endif
    #ifdef ISLAND
      // Open sky over the miniature. No window frame, with fill from the sea.
      return .24+.76*occ;
    #else
      return shaft*occ;
    #endif
  }
#endif

void main(){
  // The board's pigment map averages 0.543. Centre it to preserve the palette.
  float stroke=pigment(gouache,1.).r-.543;
  // The dry brush skips over low spots. Let these marks interrupt the
  // light boundary more than the colour inside an evenly lit plane.
  float dab=sign(stroke)*smoothstep(.012,.044,abs(stroke));
  float dotting=stroke*4.4+dry*.41*dab;
  float fleck=0.;
  float fibre=0.;
  #ifdef PAPER
    vec2 press=pigment(paperMap,2.35);
    fibre=(press.g-.5)*impression.y;
    #if !defined(DISTANCE) && !defined(WOOD) && !defined(FELT) && !defined(SILK)
      fleck=smoothstep(.24,.77,press.r)*smoothstep(-.022,.018,stroke)*impression.x;
      #ifdef ISLAND
        // Narrow shaded walls need a finer edge than the full-size hall.
        fleck*=.34;
      #endif
    #endif
  #endif
  vec3 n = normalize(N);
  if(!gl_FrontFacing) n=-n;
  vec3 key=normalize(vec3(-1.,.79,.43));
  float t=dot(n,key);
  // A little warm pigment breaks through on the shaded side of each fold.
  float edge = t + .136*dotting;
  float castEdge=dotting+fleck*1.1;
  float turn=edge+.17*fleck;
  float light = smoothstep(-.134,.061,turn);
  float top = smoothstep(.43,.575,edge);
  float sun = 1.;
  #if defined(TABLE) || defined(ISLAND)
    sun = exposure(n,castEdge);
  #endif
  #ifdef INTERIOR
    float distanceToEdge=abs(dot(windowPlane,vec4(P,1.))+.065*castEdge)-opening.x;
    sun=mix(opening.y,1.,1.-smoothstep(-.065,.065,distanceToEdge));
  #endif
  #if defined(HALL) || defined(PAVING)
    float v = P.y+.72*P.x+.072*castEdge+.16*P.z+min(P.z+1.,0.)*.86;
    sun = .06+.94*max(1.-smoothstep(2.07,2.32,abs(v-2.8)),1.-smoothstep(1.24,1.5,abs(v-10.2)));
    // Parallel bands from the narrow, high windows of the side aisles.
    sun=max(sun,1.-smoothstep(.64,.82,abs(v+3.92)));
  #endif
  #ifdef PAVING
    // The side windows stop short of the apse. Light from the open end
    // catches the upper arches, piers and steps behind the standards.
    float rear=smoothstep(3.5,8.,-P.z);
    float window=P.y+.55*P.x-.137*(P.z+20.)+.06*castEdge;
    float rays=max(1.-smoothstep(2.69,2.97,abs(window-2.82)),
                   1.-smoothstep(3.24,3.54,abs(window-12.56)));
    sun=max(sun,rear*rays);
    float groundShade=P.y<.067?shadeOnStone(castEdge):0.;
    sun*=1.-groundShade;
  #endif
  float halfLight = light*(.2+.8*sun);
  float coverage=light*sun;
  float wash=1.;
  vec3 ink = C;
  vec3 paint;
  float tooth = .55;
  #ifdef PRINT
    ink=sRGBTransferOETF(texture2D(printMap,st*repeatUV)).rgb;
    #ifdef INTERIOR
      coverage=sun;
      wash=.37;
      tooth=.35;
      vec3 dusk=ink*vec3(.52,.53,.74)+vec3(.025,.026,.091);
      vec3 noon=ink*vec3(1.11,.95,.86)+vec3(.072,.029,.018);
      #ifdef CHART
        // Keep labels and heraldic colours distinct on the printed map.
        dusk=ink*vec3(.76,.81,.95)+vec3(.026,.025,.057);
        noon=ink*vec3(1.035,1.,.96)+vec3(.018,.01,.01);
        wash=.1;
        tooth=.14;
      #elif defined(LINEN)
        dusk=ink*vec3(.52,.56,.85)+vec3(.026,.032,.107);
        noon=ink*vec3(.84,.92,1.12)+vec3(.111,.082,.115);
        wash=.19;
      #elif defined(SKYPRINT)
        dusk=ink*vec3(.57,.71,.89);
        noon=ink;
        wash=.12;
        tooth=.21;
      #elif defined(BROCADE)
        sun*=.6+.4*smoothstep(-.15,.03,turn);
        coverage=sun;
        noon=ink*vec3(1.08,.98,.92)+vec3(.04,.014,.013);
        dusk=ink*vec3(.61,.54,.73)+vec3(.024,.016,.065);
      #elif defined(CARDSTOCK)
        // Like the shrine windows, shade the ink from honey to deep violet
        // across the diagonal. Keep the illustration clear under the wash.
        sun=1.-smoothstep(.4,1.35,st.x+.72*(1.-st.y));
        coverage=sun;
        dusk=ink*vec3(.82,.83,.9)+vec3(.027,.027,.06);
        noon=ink*vec3(1.,.965,.91)+vec3(.053,.04,.026);
        wash=.06;
        tooth=.09;
      #elif defined(LEAF)
        dusk=ink*vec3(.79,.8,.89)+vec3(.09,.078,.102);
        noon=ink;
        wash=.1;
        tooth=.16;
      #endif
      paint=mix(dusk,noon,sun);
    #elif defined(INLAY)
      wash=0.;
      paint=mix(vec3(.99,.577,.109),vec3(1.,.806,.314),step(.39,st.y));
      paint+=smoothstep(.57,.69,ink.b)*vec3(.07,.13,.29);
      tooth=.18;
    #elif defined(SILK) || defined(FELT)
      wash=.15;
      coverage=sun;
      // Dyed cloth. Only the embossing is read from the original artwork.
      vec3 dark=vec3(.069,.097,.225);
      vec3 lapis=vec3(.126,.238,.45);
      #ifdef SILK
        lapis=vec3(.14,.228,.448);
      #endif
      paint=mix(dark,lapis,.21+.58*sun);
      #ifdef SILK
        float margins=max(1.-smoothstep(.169,.208,st.x),smoothstep(.86,.896,st.x));
        paint=mix(paint,vec3(.089,.151,.328),margins*.72);
      #endif
      paint+=.23*(ink-vec3(.093,.095,.18));
      tooth=.32;
    #elif defined(FLAG)
      float portrait = smoothstep(.445,.525,st.y)*(1.-smoothstep(.846,.88,st.y))*
        (1.-smoothstep(.345,.425,abs(st.x-.5)));
      // Light bounced off the nave floor reaches the standards even
      // outside the window beams. Keep the folds and the cast edges.
      float beam = .38+.62*(.41+.59*sun)*(.4+.6*light);
      vec3 velvet = ink*vec3(.46,.466,.54)+vec3(.029,.015,.048);
      vec3 silk = ink*vec3(1.14,1.,.92)+vec3(.12,.057,.028);
      paint=mix(velvet,silk,beam);
      paint=mix(paint,ink,portrait*.93);
      wash=.56*(1.-portrait);
      tooth=.53*(1.-portrait*.92);
    #else
      paint=ink;
    #endif
  #elif defined(VAPOUR)
    // Cumulus has a cool, continuous base and a few broken coral edges.
    float v=t + dotting*.21 + .07*sin(P.x*4.+sin(P.y*3.)) + .06*sin(P.y*7.+P.x*2.);
    // Dapple the boundary in both directions, keeping bright cloud tops quiet.
    v+=fleck*.26*(1.-smoothstep(.16,.51,v))*(1.-2.*smoothstep(-.23,.04,v));
    coverage=smoothstep(-.43,.14,v);
    wash=.78;
    vec3 shadow=vec3(.473,.48,.677);
    vec3 middle=vec3(.964,.514,.337);
    paint=mix(shadow,middle,smoothstep(-.43,-.07,v));
    paint=mix(paint,vec3(1.,.707,.47),smoothstep(.16,.41,v));
    paint=mix(paint,vec3(1.,.845,.635),smoothstep(.57,.76,v));
    paint=mix(paint,vec3(.614,.562,.686),.52*smoothstep(.1,2.,-P.y));
    tooth=.48;
  #elif defined(GROVE)
    wash=.42;
    coverage=light;
    paint=mix(C*.32+vec3(.007,.044,.065),C*vec3(1.04,.85,.55)+vec3(.12,.044,.005),light*(.59+.41*top));
  #elif defined(HILLS)
    wash=0.;
    paint=C+vec3(.055,.034,.012)*(light-.5);
    tooth=.24;
  #elif defined(FLAT)
    wash=0.;
    paint=C;
    tooth=.11;
  #elif defined(GEM)
    wash=.26;
    vec3 deep=C*vec3(.53,.38,.68)+vec3(.07,.042,.119);
    paint=mix(deep,C,light*(.65+.35*sun));
    paint=mix(paint,C*.84+vec3(.315,.24,.192),top);
    float glint=dot(n,normalize(vec3(-.42,.58,.77)));
    paint=mix(paint,vec3(1.,.933,.764),smoothstep(.971,.986,glint+.015*dotting));
    tooth=.12;
  #elif defined(METAL)
    wash=.38;
    tooth=.2;
    vec3 gold=mix(vec3(.943,.475,.106),vec3(1.,.721,.286),top);
    vec3 bronze=vec3(.443,.202,.084)+.148*C;
    paint=mix(bronze,gold,.19+.81*halfLight);
    paint+=vec3(.105,.202,.307)*smoothstep(.829,.91,edge)*sun;
  #elif defined(WOOD)
    wash=.65;
    tooth=.46;
    paint=mix(C*vec3(.48,.35,.36)+vec3(.054,.029,.052), C*vec3(1.14,.87,.54)+vec3(.167,.042,.026),halfLight);
    paint+=vec3(.127,.093,.06)*top*sun;
  #elif defined(RUG)
    wash=.78;
    paint=mix(C*vec3(.39,.42,.73)+vec3(.03,.026,.065),C,halfLight);
  #else
    float stone = smoothstep(.57,.89,C.r)*smoothstep(.42,.7,C.g);
    vec3 warm=C*vec3(1.05,.862,.746)+vec3(.106,.036,.027);
    vec3 cool=C*vec3(.463,.42,.608)+vec3(.042,.064,.119);
    cool=mix(cool, vec3(.346,.393,.606),stone*.86);
    paint=mix(cool,warm,halfLight);
    paint+=vec3(.103,.112,.093)*top*sun;
    paint+=vec3(.095,.031,.008)*smoothstep(.65,.92,-edge)*stone;
  #endif
  // The last strip of warm underpaint sits just inside the blue wash.
  // Use the light masks, so only shadows produce this band.
  float shade=1.-smoothstep(.09,.86,coverage);
  float fringe=smoothstep(.075,.31,coverage)*(1.-smoothstep(.49,.91,coverage));
  float luma=dot(paint,vec3(.3,.6,.1));
  vec3 blue=paint*vec3(.54,.79,.99)+vec3(.014,.031,.078)+luma*vec3(.03,.068,.083);
  vec3 ochre=paint*vec3(.6,.43,.31)+vec3(.19,.047,.024)+vec3(.65,.27,.18)*luma;
  wash*=smoothstep(.08,.31,luma);
  paint=mix(paint,blue,wash*shade*.74);
  paint=mix(paint,ochre,wash*fringe*.93);
  #ifdef DISTANCE
    paint=mix(paint,vec3(.636,.59,.756),.23*smoothstep(14.,44.,-P.z));
  #endif
  #ifdef PAVING
    // Warm daylight reflected off the stone reaches the shaded reveals.
    paint=mix(paint,vec3(.93,.76,.67),rear*(.08+.27*shade));
    paint *= 1.-.296*groundShade;
  #endif
  // Opaque lights hide the paper. A thin blue wash lets more show through.
  float amount=tooth*(.52+.48*smoothstep(.08,.48,luma));
  amount*=mix(1.,.47+shade*.98,wash);
  #ifdef PAVING
    // Foreshortening makes high contrast daubs streak across the floor.
    amount*=1.-.46*abs(n.y);
  #endif
  float pigmentDepth=stroke*.94+dry*.051*dab;
  float broken=shade*(.25+.75*(1.-smoothstep(.06,.27,abs(turn))));
  vec3 underpaint=vec3(.19,.083,.039)*fleck*broken*wash;
  // The strength of the surface relief is independent of the colour wash.
  // Dark dyed panels still have a tooth even when they take very little light.
  float paperWeight=.78+.22*smoothstep(.08,.52,luma);
  #if defined(CARDSTOCK)
    paperWeight*=.26;
  #elif defined(INTERIOR) && defined(PRINT)
    paperWeight*=.49;
  #elif defined(FLAG)
    paperWeight*=.84*(1.-portrait);
  #elif defined(FELT) || defined(SILK)
    paperWeight*=.59;
  #elif defined(MATTE) || defined(VAPOUR)
    paperWeight*=.77;
  #endif
  float relief=fibre*(.142+.097*shade)*paperWeight;
  gl_FragColor=vec4(paint+pigmentDepth*amount+underpaint+relief,1.);
}`;

// A single directional depth print follows the moving parts. At rest even
// camera parallax reuses the same print. Letters and transparent glows cast none.
export function sunPrint() {
  const target = new T.WebGLRenderTarget(1536, 1024);
  target.depthTexture = new T.DepthTexture(target.width, target.height);
  target.depthTexture.compareFunction = T.LessEqualCompare;
  target.depthTexture.minFilter = target.depthTexture.magFilter = T.LinearFilter;
  const camera = new T.OrthographicCamera(-11, 11, 8, -8, 0.2, 44);
  const center = new T.Vector3(0, 1.56, 0);
  camera.position.copy(center).add(new T.Vector3(-16, 12.64, 6.88));
  camera.lookAt(center);
  camera.layers.set(1);
  camera.updateMatrixWorld();
  const depth = new T.MeshDepthMaterial({ side: T.DoubleSide, colorWrite: false });
  return {
    uniforms: {
      sunlight: { value: camera.projectionMatrix.clone().multiply(camera.matrixWorldInverse) },
      silhouettes: { value: target.depthTexture },
    },
    expose(renderer, scene) {
      const current = renderer.getRenderTarget(),
        override = scene.overrideMaterial;
      scene.overrideMaterial = depth;
      try {
        renderer.setRenderTarget(target);
        renderer.render(scene, camera);
      } finally {
        renderer.setRenderTarget(current);
        scene.overrideMaterial = override;
      }
    },
  };
}

export function frescoPaint() {
  const params = new URLSearchParams(location.search);
  const dry = params.get('texture') !== 'wash';
  const dots = dry && params.get('stipple') !== 'off';
  const fibre = dry && params.get('paper') !== 'off';
  const paper = {
    gouache: { value: gouacheTexture },
    dry: { value: dry ? 1 : 0 },
  };
  if (dots || fibre) {
    paper.paperMap = { value: paperTexture() };
    paper.impression = { value: new T.Vector2(dots ? 0.88 : 0, fibre ? 0.85 : 0) };
  }
  function coat(root, kind, extras = {}) {
    const solids = new Map();
    const parts = [];
    root.traverse((m) => {
      const old = m.material,
        ground = m.userData.ground;
      if (!ground && !old?.isShaderMaterial) return;
      if (kind === 'INTERIOR' && (old.defines?.INTERIOR || (!ground && !old.vertexColors))) return;
      const defines = ground ? { PRINT: 1, [ground]: 1 } : { ...old.defines };
      const textured =
        (kind === 'INTERIOR' && (ground || defines.CLOTH || defines.METAL)) ||
        defines.FLAG ||
        defines.MATTE ||
        defines.VAPOUR ||
        defines.GROVE ||
        defines.WOOD ||
        defines.RUG ||
        defines.FELT ||
        defines.SILK;
      if (paper.paperMap && textured) defines.PAPER = 1;
      defines[kind] = 1;
      if (kind === 'PAVING') defines.BANNER_COUNT = extras.bases.value.length;
      let paint = solids.get(old);
      if (!paint) {
        const uniforms = { ...paper, ...extras };
        if (ground) {
          uniforms.printMap = { value: old.map };
          uniforms.repeatUV = { value: old.map.repeat };
          if (defines.FLAG) uniforms.weaveOffset = { value: m.userData.weaveOffset };
        }
        paint = new T.ShaderMaterial({
          uniforms,
          vertexShader,
          fragmentShader,
          defines,
          side: T.DoubleSide,
          vertexColors: !ground,
        });
        solids.set(old, paint);
      }
      if ((kind === 'TABLE' || kind === 'ISLAND') && !ground && !defines.FLAT) m.layers.enable(1);
      parts.push({ m, paint });
    });
    const apply = () => {
      for (const { m, paint } of parts) m.material = paint;
    };
    apply();
    return apply;
  }
  return { coat };
}
