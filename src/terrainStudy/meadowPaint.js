import {
  DataTexture,
  LinearFilter,
  LinearMipmapLinearFilter,
  RepeatWrapping,
  RGFormat,
  RGBAFormat,
  Color,
  Vector3,
} from 'three';

// A repeating two-colour print. Red holds the value of the wash, green
// the much smaller, individually drawn strokes along its edges. Mid grey
// leaves the underlying paint alone in either channel.
function meadowPrint() {
  const size = 512,
    mask = size - 1;
  const data = new Uint8Array(size * size * 2).fill(128);
  let state = 4174;
  const rand = () => (state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296;
  const jitter = () => rand() * 2 - 1;

  // Shear the brush along a line. Wrapping individual bristles also
  // preserves the silhouettes of strokes that straddle the print seam.
  function stroke(channel, x, y, rx, ry, slope, value, opacity, softness) {
    for (let row = Math.ceil(y - ry); row <= y + ry; row++) {
      const v = (row - y) / ry;
      const centre = x + (row - y) * slope + channel * 0.09 * ry * (v * v - 0.5);
      const width = rx * (1 + (channel ? 0.26 : -0.12) * v);
      for (let col = Math.ceil(centre - width); col <= centre + width; col++) {
        const u = (col - centre) / width;
        const edge = 1 - u * u - v * v;
        if (edge <= 0) continue;
        const i = ((row & mask) * size + (col & mask)) * 2 + channel;
        data[i] = Math.round(data[i] + (value - data[i]) * opacity * Math.min(1, edge / softness));
      }
    }
  }

  // Broken swathes of light, each made with overlapping, offset strokes.
  for (let i = 0; i < 126; i++) {
    const x = rand() * size,
      y = rand() * size,
      angle = jitter() * 0.48,
      r = 21 + rand() * 73;
    const tone = 128 + jitter() * 111;
    for (let j = 0; j < 13; j++) {
      const u = jitter() * r * 0.75;
      stroke(
        0,
        x + u,
        y + u * angle + jitter() * r * 0.27,
        r * (0.24 + rand() * 0.5),
        r * (0.08 + rand() * 0.22),
        0.3,
        tone + 15 * jitter(),
        0.69,
        0.4,
      );
    }
  }
  // Taper the tips and splay the outside strokes of each tuft. The smaller
  // flecks break up the runs of parallel marks.
  for (let i = 0; i < 123; i++) {
    const x = rand() * size,
      y = rand() * size,
      slope = jitter() * 0.54,
      lean = jitter() * 0.43 - 0.36;
    const n = 3 + Math.floor(rand() * 6),
      h = 2.65 + rand() * 3.2;
    const tone = rand() > 0.17 ? 245 : 37;
    const d = 2.7 + rand() * 1.48;
    for (let j = 0; j < n; j++) {
      const s = j - (n - 1) * 0.5,
        u = s * d + jitter();
      const px = x + u,
        py = y + u * slope + jitter() * 2.6 + s * s * 0.15;
      const tip = h * (0.65 + rand() * 0.7 - 0.5 * Math.abs(s / n));
      const slant = lean - s * 0.083 + jitter() * 0.15;
      const w = 0.78 + rand() * 0.65;
      stroke(1, px, py, w, tip, slant, tone, 0.59 + rand() * 0.41, 0.39);
    }
  }
  for (let i = 0; i < 69; i++) {
    const x = rand() * size,
      y = rand() * size,
      n = 3 + rand() * 28,
      tilt = jitter() * 0.63;
    for (let j = 0; j < n; j++) {
      const u = jitter() * 22;
      stroke(
        1,
        x + u,
        y + tilt * u + jitter() * 8,
        0.54 + rand() * 0.89,
        0.55 + rand() * 1.2,
        jitter() * 0.7,
        rand() < 0.2 ? 51 : 255,
        0.4 + rand() * 0.6,
        0.47,
      );
    }
  }
  const print = new DataTexture(data, size, size, RGFormat);
  print.wrapS = print.wrapT = RepeatWrapping;
  print.generateMipmaps = true;
  print.magFilter = LinearFilter;
  print.minFilter = LinearMipmapLinearFilter;
  print.needsUpdate = true;
  return print;
}

// Low-frequency underpainting on the same doubled grid as the board's
// light field. Keep water colour out of the filtered sample at the coast.
function underpaint(map, colors) {
  const w = map.width * 2,
    h = map.height;
  const data = new Uint8Array(w * h * 4);
  const palette = Object.fromEntries(
    ['grassland', 'plains', 'floodplain', 'oasis', 'desert', 'tundra', 'snow'].map((k) => [
      k,
      new Color(colors[k]),
    ]),
  );
  const forest = new Color('#326344'),
    jungle = new Color('#24624b');
  const tone = new Color();
  for (const t of map.tiles) {
    const key = t.feature === 'floodplain' || t.feature === 'oasis' ? t.feature : t.terrain;
    if (!palette[key]) continue;
    tone.copy(palette[key]);
    if (key !== 'tundra' && key !== 'snow') {
      if (t.feature === 'forest') tone.lerp(forest, 0.64);
      if (t.feature === 'jungle') tone.lerp(jungle, 0.73);
    }
    const k = 4 * (t.row * w + t.col * 2 + (t.row & 1));
    data[k] = Math.round(tone.r * 255);
    data[k + 1] = Math.round(tone.g * 255);
    data[k + 2] = Math.round(tone.b * 255);
    data[k + 3] = 255;
  }
  // A centre occupies every second column, staggered on odd rows. Average
  // premultiplied colours in between, including the last-to-first pair.
  for (let y = 0; y < h; y++)
    for (let x = 1 - (y & 1); x < w; x += 2) {
      const i = 4 * (y * w + x),
        l = 4 * (y * w + ((x + w - 1) % w)),
        r = 4 * (y * w + ((x + 1) % w));
      for (let c = 0; c < 4; c++) data[i + c] = (data[l + c] + data[r + c] + 1) >> 1;
    }
  const tex = new DataTexture(data, w, h, RGBAFormat);
  tex.magFilter = tex.minFilter = LinearFilter;
  tex.wrapS = RepeatWrapping;
  tex.needsUpdate = true;
  return tex;
}

// The wash and the two axes of the overlapping print must each complete
// a whole number of repeats over the cylinder.
function meadowFrequency(period) {
  const repeat = (value) => Math.max(1, Math.round(period * value)) / period;
  return new Vector3(repeat(0.178), repeat(0.083), repeat(0.038));
}

const meadowLight = `
 vec2 fineBrush=texture2D(studyMeadow,p*meadowFreq.x).rg-.502;
 vec2 skew=p.x*vec2(meadowFreq.y,-meadowFreq.z)+p.y*meadowFreq.zy;
 float broadBrush=texture2D(studyMeadow,skew).r-.502;
 vec2 warp=vec2(fineBrush.x,broadBrush)*vec2(.72,.43)+.072*vec2(flock-.5,mineral-.5);
 vec4 groundTone=texture2D(underpaint,vPaintedLightUv+warp/paintedLightSize);
 // Leave exposed rock alone. Snow takes the broad wash but no blades.
 float turf=smoothstep(.074,.151,diffuseColor.g-diffuseColor.b);
 float snow=smoothstep(.49,.71,diffuseColor.b);
 diffuseColor.rgb += max(turf,snow)*(groundTone.rgb-diffuseColor.rgb*groundTone.a)*.59;
 float grass=vTurfWeight*turf;
 float field=fineBrush.x*.74+1.03*broadBrush;
 float bristle=clamp((flock-.5)*3.2,-.43,.43);
 float wet=smoothstep(-.20,.22,field+.14*bristle)-.5;
 float blades=fineBrush.y*(.55+.87*smoothstep(-.24,.22,broadBrush));
 vec3 mass=mix(vec3(.107,.088,.065),vec3(.54,.25,-.03),grass*grass);
 diffuseColor.rgb *= 1.+(wet+.43*field)*mass;
 diffuseColor.rgb *= 1.+bristle*(.027+.067*grass)+min(0.,blades)*grass*.55;
 diffuseColor.rgb += grass*(max(0.,blades)*vec3(.335,.266,.111)+vec3(.014,.002,.000));
`;

// The land material has already read either the triangle or baked colour,
// along with both grains. Paint over it before lighting and fog are applied.
export function createMeadowPaint(map, colors, period) {
  const print = meadowPrint(),
    ground = underpaint(map, colors);
  const uniforms = {
    studyMeadow: { value: print },
    underpaint: { value: ground },
    meadowFreq: { value: meadowFrequency(period) },
  };
  return {
    install(shader) {
      Object.assign(shader.uniforms, uniforms);
      shader.fragmentShader =
        'uniform sampler2D studyMeadow, underpaint; uniform vec3 meadowFreq;\n' +
        shader.fragmentShader.replace(
          '#include <alphamap_fragment>',
          `{${meadowLight}}\n#include <alphamap_fragment>`,
        );
    },
    dispose() {
      print.dispose();
      ground.dispose();
    },
  };
}
