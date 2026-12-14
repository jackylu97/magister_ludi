import {
  type MeshStandardMaterial,
  CanvasTexture,
  RepeatWrapping,
  SRGBColorSpace,
  CustomBlending,
  SrcAlphaFactor,
  OneMinusSrcAlphaFactor,
  OneFactor,
} from 'three';

// A strip of painted earth. The middle is opaque and the grassy margins fade
// over the terrain. It is drawn once per material, never per road or frame.
function trailBrush(context: CanvasRenderingContext2D) {
  const c = context;
  const canvas = c.canvas,
    w = (canvas.width = 2048),
    h = (canvas.height = 128);
  let seed = 54617;
  const rnd = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const n = () => rnd() * 2 - 1,
    pick = (colors: string[]) => colors[Math.floor(rnd() * colors.length)];

  const stroke = (x: number, y: number, a: number, b: number, angle: number, color: string, alpha: number) => {
    c.globalAlpha = alpha;
    c.fillStyle = color;
    const daub = (px: number) => {
      c.beginPath();
      c.ellipse(px, y, a, b, angle, 0, 2 * Math.PI);
      c.fill();
    };
    daub(x);
    if (x < a + b) daub(x + w);
    if (x > w - a - b) daub(x - w);
  };
  const edge = (x: number, s: number) =>
    64 + s * (34 + 3.2 * Math.sin(x * 0.041 + s) + 1.9 * Math.cos(x * 0.017 - s * 3) + 3.4 * Math.sin(x * 0.029 + s));
  const tones = ['#e5c299', '#dfb48c', '#e8cca0', '#c99870', '#f0d4a0'];
  const base = '#dfbd91';
  for (let i = 0; i < 700; i++) {
    const x = rnd() * w,
      s = n() < 0 ? 1 : -1;
    stroke(
      x,
      edge(x, s) + s * 2,
      20 + rnd() * 54,
      7 + rnd() * 15,
      0.14 * n(),
      pick(['#987549', '#b99254', '#817539', '#9a9a54']),
      rnd() * 0.21,
    );
  }
  c.globalAlpha = 1;
  c.beginPath();
  for (const s of [-1, 1])
    for (let k = 0; k <= w; k += 4) {
      const x = s < 0 ? k : w - k;
      c.lineTo(x, edge(x, s) + n() * 2);
    }
  c.closePath();
  c.fillStyle = base;
  c.fill();
  for (let i = 0; i < 220; i++) {
    const x = rnd() * w,
      y = 64 + 32 * n(),
      a = 15 + rnd() * 80,
      color = pick(tones);
    for (let j = 0; j < 4; j++)
      stroke(
        x + 19 * n(),
        y + n() * 7,
        a * (0.4 + 0.6 * rnd()),
        3 + rnd() * 12,
        n() * 0.1,
        color,
        0.15 + 0.32 * rnd(),
      );
  }
  // Stepped, broken margins. A natural bank of cooler green on the outside.
  for (let i = 0; i < 94; i++) {
    const x = rnd() * w,
      s = n() < 0 ? 1 : -1,
      amount = 1 + rnd() * 0.8;
    const col = pick(['#899849', '#8a923a', '#99a345', '#b4ad4d', '#657d3a']);
    for (let j = 0; j < 7; j++) {
      const a = x + n() * 35;
      stroke(
        a,
        edge(a, s) + s * (n() * 7 + 8),
        8 + rnd() * 23,
        4 + rnd() * 7,
        n() * 0.16,
        col,
        0.19 * amount + 0.36 * rnd(),
      );
    }
    for (let j = 0; j < 10; j++) {
      const a = x + 4 * j;
      stroke(
        a,
        edge(a, s) + s * (n() * 4 + 5),
        1.1 + 1.5 * rnd(),
        rnd() * 6 + 3,
        n() * 0.39,
        pick([col, '#d2bf6b', '#a0b041']),
        0.43 + rnd() * 0.42,
      );
    }
  }
  for (let i = 0; i < 43; i++) {
    const u = rnd() * w,
      v = n() * 33 + 64;
    for (let j = 0; j < 5; j++) {
      const r = 1 + 4 * rnd();
      stroke(
        u + n() * 21,
        v + n() * 8,
        r * 1.4,
        r * 0.68,
        0.32 * n(),
        pick(['#f6d990', '#ad7645', '#ffedbe']),
        0.29 + 0.41 * rnd(),
      );
    }
  }
  for (let j = 0; j < 36; j++) {
    const x = rnd() * w,
      s = rnd() > 0.5 ? 1 : -1;
    for (let k = 0; k < 17; k++) {
      const a = x + n() * 60;
      stroke(
        a,
        edge(a, s) + s * (n() * 9 + 4),
        3 + 6 * rnd(),
        2 + 5 * rnd(),
        n() * 0.44,
        pick(['#a5ac51', '#879539', '#d6c767', '#c9af5d', '#8d9c3b']),
        0.68,
      );
    }
  }
  c.globalAlpha = 1;
  c.globalCompositeOperation = 'destination-in';
  const fade = c.createLinearGradient(0, 0, 0, h);
  for (const [u, opacity] of [
    [0, 0],
    [0.075, 0.19],
    [0.17, 0.58],
    [0.25, 0.9],
    [0.31, 1],
    [0.69, 1],
    [0.75, 0.9],
    [0.83, 0.58],
    [0.925, 0.19],
    [1, 0],
  ])
    fade.addColorStop(u, 'rgba(0,0,0,' + opacity + ')');
  c.fillStyle = fade;
  c.fillRect(0, 0, w, h);
  const tex = new CanvasTexture(canvas);
  tex.colorSpace = SRGBColorSpace;
  tex.wrapS = RepeatWrapping;
  tex.anisotropy = 4;
  return tex;
}

/** Install after the board lighting and fog hooks. Timber and rocks in the
 * same batch have negative V coordinates and keep their vertex colours. */
export function paintLimestone(material: MeshStandardMaterial): void {
  if (typeof document === 'undefined') return;
  const context = document.createElement('canvas').getContext('2d');
  if (!context) return;
  const brush = trailBrush(context);
  material.blending = CustomBlending;
  // At a fork two soft verges overlap. A translucent margin must never
  // occlude the next strip. Keep the depth test against buildings and units.
  material.depthWrite = false;
  material.blendSrc = SrcAlphaFactor;
  material.blendDst = OneMinusSrcAlphaFactor;
  material.blendSrcAlpha = OneFactor;
  material.addEventListener('dispose', () => brush.dispose());

  const hook = material.onBeforeCompile;
  const key = material.customProgramCacheKey();
  material.customProgramCacheKey = () => key + ':limestone';
  material.onBeforeCompile = function (shader, renderer) {
    hook.call(this, shader, renderer);
    shader.uniforms.uTrail = { value: brush };
    shader.vertexShader =
      'attribute vec2 trail; varying vec2 vTrail;\n' +
      shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvTrail=trail;');
    shader.fragmentShader =
      'uniform sampler2D uTrail; varying vec2 vTrail;\n' +
      shader.fragmentShader
        .replace(
          '#include <color_fragment>',
          `
      #include <color_fragment>
      float routeAlpha=1.;
      if (vTrail.y>=0.) {
        vec4 dab=texture2D(uTrail,vTrail);
        if(dab.a<.04) discard;
        float verge=1.-smoothstep(.122,.33,min(vTrail.y,1.-vTrail.y));
        diffuseColor.rgb=mix(dab.rgb,vec3(.15,.078,.046),verge*.24);
        routeAlpha=dab.a;
      }
    `,
        )
        .replace('#include <opaque_fragment>', '#include <opaque_fragment>\ngl_FragColor.a=routeAlpha;');
  };
}
