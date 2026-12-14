import { Color } from 'three';

/** Three's lighting and the pigment painted on the terrain both use linear RGB. */
function ink(hex: string): string {
  const {r, g, b} = new Color(hex);
  return `vec3(${r.toFixed(5)}, ${g.toFixed(5)}, ${b.toFixed(5)})`;
}

/** Water only. The same distance bake serves the shore, the shelf and the river mouth. */
export function seaWashGLSL(bodyTone: number): string {
  return `
// One tapered pull of a flat brush, with a few shorter touches underneath.
// It fades before its cell boundary and falls away when the camera pulls back.
float seaDab(vec2 at, float width, float px) {
  vec2 d = abs(at);
  float lip = width * (1.0 - d.x * d.x);
  return (1.0 - smoothstep(lip - px, lip + px, d.y)) * (1.0 - smoothstep(.64, 1.0, d.x));
}
vec2 seaFlecks(vec2 p, float time, float tooth, float pixel) {
  if (pixel >= .068) return vec2(0.0);
  vec2 grid = vec2(p.x * .82, p.y * 1.34);
  grid.x += floor(grid.y) * .43;
  vec2 i = floor(grid), d = fract(grid) - .5;
  float pick = vtestHash(i + 1.4);
  float seed = vtestHash(i + 71.2);
  float phase = time * (.5 + pick * .42) + seed * 47.0;
  d -= vec2((seed - .5) * .26 + .028 * sin(phase), (pick - .5) * .47);
  d.y += d.x * (.25 * (seed - .5) + .21 * (pick - .5) + d.x * .15) + tooth * .015;
  float px = clamp(pixel, .0001, .052);
  float span = .085 + .153 * seed;
  float shade = seaDab(vec2((d.x - .015) / (span * 1.16), d.y - .013), .053, px);
  float mainDab = seaDab(vec2(d.x / span, d.y), .029, px);
  float echo = seaDab(vec2((d.x + span * .63) / (span * .54), d.y - .068), .019, px);
  float tip = seaDab(vec2((d.x - span * .63) / (span * .28), d.y + .068), .015, px);
  float light = .52 + .48 * sin(phase);
  float touches = mainDab + light * (.78 * echo + .62 * tip);
  return vec2(touches * light * smoothstep(.43, .77, pick), shade * (.58 + .42 * light))
    * (1.0 - smoothstep(.024, .068, pixel));
}

vec3 washSea(vec3 water, vec2 p, float time, out float wet) {
  float lapis = step(1.5, vtestSeaWash);
  float lake = 1.0 - step(0.0, water.z);
  vec3 field = texture2D(vtestSeaField, (p - vtestSeaFieldShape.xy) * vtestSeaFieldShape.zw).rgb;
  float shore = max(0.0, field.r);
  float pixel = max(fwidth(p.x), fwidth(p.y)), aa = max(.009, fwidth(shore) * .9);
  // The broad patches stay fixed to the board. A tilt and a little deflection
  // give the grain a direction without aligning it to the rows of hexes.
  float cloud = vtestNoise(p * vec2(.45, .8)) - .5;
  vec2 along = vec2(p.x, p.y + p.x * .085 + cloud * .21);
  float pigment = vtestNoise(along * vec2(1.52, 4.7)) - .5;
  float paper = texture2D(studyMineral, p * .27).r - .5;
  float tooth = texture2D(studyFlock, along * vec2(.045, .29)).r - .5;
  float wash = .74 * cloud + .42 * pigment + .21 * tooth;
  float speckle = tooth * .32 + paper * .22;
  // The baked shelf allows a soft transition, while a small amount of the
  // painter's own strokes keeps the colour of each seafaring tile legible.
  float shelf = field.g + wash * 1.94 + water.y * .054;
  float offshore = smoothstep(-.55, .55, shelf);
  vec3 coast = mix(${ink('#288fa5')}, ${ink('#307fc0')}, lapis);
  vec3 ocean = mix(${ink('#235998')}, ${ink('#294693')}, lapis);
  vec3 light = mix(${ink('#71d4b8')}, ${ink('#69c4d6')}, lapis);
  light = mix(light, mix(${ink('#83b99d')}, ${ink('#83b9ae')}, lapis), lake);
  vec3 paint = mix(coast, ocean, offshore);
  paint = mix(paint, mix(${ink('#267775')}, ${ink('#377a93')}, lapis), lake);
  float tone = dot(vtestSeaBase, vec3(.2126, .7152, .0722)) / ${bodyTone.toFixed(4)};
  paint *= .99 + clamp(tone - 1.0, -.12, .12) * .75 + wash * .39 + speckle;
  paint = mix(paint, light, smoothstep(.08, .34, wash) * mix(.13, .055, offshore));
  // The shelf breaks into scallops. Leave a gap in the foam at river mouths.
  float clear = smoothstep(.105, .275, field.b + pigment * .04);
  float edge = shore + wash * .38 + tooth * .026;
  float shoalEdge = shore + pigment * .13 - cloud * .55 + tooth * .046;
  float shoal = .53 * (1.0 - smoothstep(.14, .88, shoalEdge))
              + .47 * (1.0 - smoothstep(.24, .39, shoalEdge + wash * .11));
  shoal *= 1.0 - .19 * lake;
  paint = mix(paint, light, min(1.0, shoal * (.79 - .12 * lapis + speckle)) * clear);
  paint = mix(paint, vtestSeaMouth, (1.0 - clear) * (1.0 - smoothstep(.0, .78, shore)) * .86);
  wet = 1.0;
  if (shore < .84) {
    float lap = sin(time * .76 + cloud * 9.6 + pigment * 2.0);
    float breakUp = vtestNoise(p * 4.2 + vec2(0.0, .045 * time));
    float waterline = shore + .033 * pigment + .018 * tooth + .017 * lap;
    float surf = waterline - .076 + .054 * (breakUp - .5);
    float crest = 1.0 - smoothstep(.01, aa + .038, abs(surf));
    float back = abs(edge - .263 - .033 * lap + .039 * breakUp);
    float lip = 1.0 - smoothstep(.003, aa * 1.45 + .019, abs(shoalEdge - .396 - .027 * lap));
    paint = mix(paint, vtestSeaFoam, lip * .28 * smoothstep(.38,.67, breakUp) * clear * (1.0 - lake));
    float foam = crest * (.45 + breakUp * .50)
      + (1.0 - smoothstep(.005, .027 + aa, back)) * smoothstep(.40, .73, breakUp) * .55;
    paint = mix(paint, ${ink('#bce5c1')}, clear * (.65 - .32 * lake) * (1.0 - smoothstep(.01, .23, waterline)));
    paint = mix(paint, vtestSeaFoam, clear * min(1.0, foam) * (1.0 - lake * .81));
    wet = smoothstep(.018 - aa, .044 + aa, waterline);
    paint = mix(paint, vtestSeaSand, (1.0 - wet) * clear);
  }
  // Let the same wash show through the broken white caps around rocks.
  // Only the foam geometry can reach this function with a negative sentinel.
  if (water.x < -5.0) {
    float spray = vtestNoise(p * 6.2 + vec2(.046 * time, 0.0)) + tooth * .45;
    paint = mix(paint, vtestSeaFoam, .72 * smoothstep(.24, .71, spray));
  }
  vec2 glints = seaFlecks(along, time, tooth, pixel) * smoothstep(.17, .57, shore);
  paint *= 1.0 - glints.y * (.19 + lapis * .05);
  return mix(paint, vtestSeaGlint, min(1.0, glints.x) * (.45 + lapis * .13) * (1.0 - .48 * lake));
}
`;
}
