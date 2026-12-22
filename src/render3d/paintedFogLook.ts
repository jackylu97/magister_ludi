/**
 * The painted look's fog: three registers on one chart table.
 *
 * `fog3d.ts` states the rule this finishes — the three states are three
 * *pictures*, never three opacities — and the painted board already keeps half
 * of it: a hex nobody has charted discards every scrap of geometry it owns, in
 * the colour pass and the shadow pass alike, so the table shows through. What it
 * did not yet have was a table worth showing, or a register to remember with.
 * The user's plate (`mockups/fog-study/three-registers.png`) and the four-way
 * review that followed it (`docs/plans/painted-fog-study.md`) settle both:
 *
 *   uncharted  **paper on the table.** A real surface at the ground datum,
 *              wearing the world-space grain and a faint ruled hex, lit by the
 *              same sun and — the point — *receiving the explored relief's cast
 *              shadows*, so the diorama reads as a relief model set down on a
 *              chart rather than as sculpture beside a flat marker. Out in the
 *              margin, where a whole disc is uncharted, the paper takes the
 *              sea's wash (`marginaliaWater`'s rule, and for its reason).
 *   remembered **the same world, in shadow.** Civ's own convention, and the one
 *              the user chose off the plate: full pigment, full geometry, the
 *              sun turned down to `shadowedSun` and shifted a little toward the
 *              ink. Nothing about the hex moves — a hill keeps its silhouette
 *              and its colour — so what separates memory from sight is light,
 *              which is the one thing a player never has to be taught.
 *   visible    **the lit model**, untouched. The sun's warmth is the whole tell
 *              for what a seat is looking at right now.
 *
 * INK IS DISCRETE, LIGHT IS CONTINUOUS
 * ------------------------------------
 * The uncharted frontier is a whole hex either way — it is where the sculpt
 * ends — so the discard reads the vision channel with **nearest** filtering and
 * lands on hex edges. The lit edge is light, not ink, so it fades: a second,
 * **linearly filtered** field carries one weight per cell and the material
 * samples it at the fragment's own world position.
 *
 * That second field is where the hex grid has to be paid for. An offset-row map
 * is sheared against world space — the neighbour above a texel is `(c, r-1)` on
 * even rows and `(c-1, r-1)` on odd ones — so a linear filter over a `W×H`
 * texture would blend the wrong hexes. The field is therefore **doubled in x**:
 * cell `(col, row)` writes texel `2·col + (row & 1)`, which puts every texel
 * exactly under its own hex centre (`x = √3/2 · texelX`), and the interleaved
 * texels are filled with the mean of the two cells they sit between. World
 * space maps onto it linearly and exactly, wrap copies included — `u` repeats
 * with a period of one map width because `2W` texels span one world period.
 *
 * THE REVEAL
 * ----------
 * A cell that changes register eases over `revealMs` rather than cutting: paper
 * dissolves into the world, and the sun comes up on a hex the seat has just
 * looked at. It is a clock, so it is optional — `apply(levels)` with no
 * timestamp completes every transition on the spot, which is what a headless
 * test asks for and what a seat change does. **Nothing here rebuilds anything**:
 * a reveal is texel writes on two small textures, and the geometry a remembered
 * hex owns is the geometry a visible one owns, so no batch changes visibility
 * and no shadow is rebaked. That is the whole of audit finding 2's fog half —
 * see `docs/plans/painted-performance-audit.md`.
 */

import {
  BufferGeometry, Color, DataTexture, Float32BufferAttribute, LinearFilter,
  RGBAFormat, RepeatWrapping, UnsignedByteType, Vector2, Vector3, Vector4, type IUniform,
} from 'three';

import { VIEW3D } from './lookData';

const PAINTED_FOG = VIEW3D.painted.fog;
/** The city screen's set-back ground and the rim of light on a worked hex. See `SET_BACK_PAINT`. */
const SET_BACK = VIEW3D.territory.citizens.ground;
/** How long the ground takes to set back and to come back, in milliseconds. Zero arrives whole. */
export const PAINTED_SET_BACK_MS = SET_BACK.fadeMs;

/**
 * A palette name to its colour. The sheet names inks rather than writing them
 * out (`PaintedFogSpec`), and an unknown name is a typo worth failing on rather
 * than a silent black page.
 */
function chartColor(name: string, where: string): Color {
  const value = VIEW3D.palette[name];
  if (value === undefined) throw new Error(`view3d.json: painted.fog.${where} names an unknown palette colour: ${name}`);
  return new Color(value);
}

/** Pointy-top hexes of circumradius 1: √3 between columns, 1.5 between rows. */
const COLUMN_PITCH = Math.sqrt(3);
const ROW_PITCH = 1.5;
/** World x → doubled-grid texel index. The whole reason the field is doubled. */
const TEXEL_PER_X = 2 / COLUMN_PITCH;

/**
 * The lit weight a linearly-filtered sample carries, given the falloff in hexes.
 *
 * The sample ramps linearly from 1 at a visible cell's centre to 0 at a
 * remembered one's, so it *is* the fraction of the way across, and the edge
 * between them sits at a half. `falloff` is therefore read in hexes directly: a
 * half fades over half a hex, centred on the edge. The GLSL is the same
 * smoothstep; this is its dual, and the register test holds the two together.
 */
export function paintedSunWeight(sample: number, falloff: number): number {
  const half = Math.max(0.01, falloff) * 0.5;
  const t = (sample - (0.5 - half)) / (2 * half);
  const clamped = t <= 0 ? 0 : t >= 1 ? 1 : t;
  return clamped * clamped * (3 - 2 * clamped);
}

/** Where a cell writes in the doubled grid: its own hex centre, exactly. */
export function paintedLightIndex(cell: number, width: number): { x: number; y: number } {
  const row = Math.floor(cell / width), col = cell - row * width;
  return { x: col * 2 + (row & 1), y: row };
}

/** World position → doubled-grid coordinates, in texels. Linear and exact. */
export function paintedLightCoords(x: number, z: number): { x: number; y: number } {
  return { x: x * TEXEL_PER_X, y: z / ROW_PITCH };
}

interface PaintedLightField {
  texture: DataTexture;
  size: Vector2;
  /** Per-cell state, so the in-between texels can be re-meaned in place. */
  lit: Uint8Array;
  charted: Uint8Array;
  write(cell: number, lit: number, charted: number): boolean;
  /**
   * The city screen's set-back ground (see `SET_BACK_PAINT`). `back` is 255
   * for a hex the open city does not work and 0 for one it works; `far` is 255
   * for a hex that city cannot work at all, and for the city's own hex.
   */
  writeBack(cell: number, back: number, far: number): boolean;
  /** The CPU's reading of what the shader samples. Bilinear, wrapped in x. */
  read(x: number, z: number): { lit: number; charted: number };
  dispose(): void;
}

/**
 * The continuous field: one texel per cell at its own hex centre, doubled in x
 * so the filter blends the hexes that are actually adjacent in the world.
 *
 * Red is how lit a cell is, green how far the world has soaked through the
 * paper. Both are sampled with `LinearFilter` — green at a texel centre, where
 * a bilinear filter returns that texel exactly, which is how the chart paper
 * gets a hex-hard dissolve out of a smooth texture.
 */
export function createPaintedLightField(width: number, height: number): PaintedLightField {
  const lightWidth = width * 2, cells = width * height;
  const data = new Uint8Array(lightWidth * height * 4);
  const texture = new DataTexture(data, lightWidth, height, RGBAFormat, UnsignedByteType);
  texture.minFilter = texture.magFilter = LinearFilter;
  // The board's three wrap copies sample one field: 2W texels are one world
  // period, so a repeating u wraps exactly onto the canonical cell.
  texture.wrapS = RepeatWrapping;
  texture.generateMipmaps = false;
  texture.needsUpdate = true;
  const lit = new Uint8Array(cells), charted = new Uint8Array(cells);
  // Blue and alpha: the city screen's set-back ground. Zero everywhere unless
  // the player manages a city's citizens.
  const back = new Uint8Array(cells), far = new Uint8Array(cells);
  const channels = [lit, charted, back, far];
  /** Writes one pair of channels of one cell: its own texel and the two mean texels beside it. */
  function paint(cell: number, first: number): void {
    const row = Math.floor(cell / width), col = cell - row * width;
    for (const step of [0, 1, -1]) {
      // The interleaved texel sits halfway between two same-row hexes, so it
      // carries their mean and the ramp between two cell centres stays straight.
      const other = row * width + ((col + step) % width + width) % width;
      const x = col * 2 + (row & 1) + step;
      const i = (row * lightWidth + ((x % lightWidth) + lightWidth) % lightWidth) * 4;
      for (const channel of [first, first + 1]) {
        data[i + channel] = (channels[channel]![cell]! + channels[channel]![other]!) / 2;
      }
    }
    texture.needsUpdate = true;
  }
  return {
    texture, size: new Vector2(lightWidth, height), lit, charted,
    write(cell, litValue, chartedValue) {
      if (cell < 0 || cell >= cells) return false;
      if (lit[cell] === litValue && charted[cell] === chartedValue) return false;
      lit[cell] = litValue; charted[cell] = chartedValue;
      paint(cell, 0);
      return true;
    },
    writeBack(cell, backValue, farValue) {
      if (cell < 0 || cell >= cells) return false;
      if (back[cell] === backValue && far[cell] === farValue) return false;
      back[cell] = backValue; far[cell] = farValue;
      paint(cell, 2);
      return true;
    },
    read(x, z) {
      const coords = paintedLightCoords(x, z);
      // A texel's centre sits at its own index: the shader's half-texel offset
      // is inside the uv, so the reading is taken in texel units directly.
      const u = coords.x, v = Math.max(0, Math.min(height - 1, coords.y));
      const x0 = Math.floor(u), y0 = Math.floor(v), fx = u - x0, fy = v - y0;
      const at = (tx: number, ty: number, channel: number): number => {
        const cx = ((tx % lightWidth) + lightWidth) % lightWidth;
        const cy = Math.max(0, Math.min(height - 1, ty));
        return data[(cy * lightWidth + cx) * 4 + channel]! / 255;
      };
      const bilinear = (channel: number): number =>
        (at(x0, y0, channel) * (1 - fx) + at(x0 + 1, y0, channel) * fx) * (1 - fy) +
        (at(x0, y0 + 1, channel) * (1 - fx) + at(x0 + 1, y0 + 1, channel) * fx) * fy;
      return { lit: bilinear(0), charted: bilinear(1) };
    },
    dispose() { texture.dispose(); },
  };
}

type PaintedFogUniforms = Record<string, IUniform>;

/** Every knob the three registers read, as uniforms a slider can move live. */
export function paintedFogUniforms(light: PaintedLightField): PaintedFogUniforms {
  return {
    paintedLight: { value: light.texture },
    paintedLightSize: { value: light.size },
    paintedFogPaper: { value: chartColor(PAINTED_FOG.paper, 'paper') },
    paintedFogInk: { value: chartColor(PAINTED_FOG.ink, 'ink') },
    paintedFogEdge: { value: PAINTED_FOG.sunFalloff },
    paintedFogCloud: { value: PAINTED_FOG.chartCloud },
    paintedFogChartRule: { value: PAINTED_FOG.chartRule },
    paintedFogRuleWidth: { value: PAINTED_FOG.ruleWidth },
    paintedFogShadowedSun: { value: PAINTED_FOG.shadowedSun },
    paintedFogShadowedCool: { value: PAINTED_FOG.shadowedCool },
    paintedFogShadowedShade: { value: PAINTED_FOG.shadowedShade },
    paintedFogSoak: { value: PAINTED_FOG.chartSoak },
    // The city screen's set-back ground. `paintedBackOn` is 0 unless the player
    // manages citizens, and the shader skips the whole block at 0.
    paintedBackOn: { value: 0 },
    paintedRimOn: { value: 0 },
    // The settler lens's three tints (`SET_BACK_PAINT`, "The tints"). 0 unless that lens is up.
    paintedTintOn: { value: 0 },
    paintedTintFresh: { value: new Color(VIEW3D.lens.siteFreshColor) },
    paintedTintCoast: { value: new Color(VIEW3D.lens.siteCoastColor) },
    paintedTintDry: { value: new Color(VIEW3D.lens.siteDryColor) },
    paintedTintRefused: { value: new Color(VIEW3D.lens.siteRefusedColor) },
    paintedTintStrength: { value: new Vector4(VIEW3D.lens.siteOpacity, VIEW3D.lens.siteOpacity, VIEW3D.lens.siteDryOpacity, VIEW3D.lens.siteRefusedOpacity) },
    paintedBackEdge: { value: SET_BACK.edge },
    paintedBackFree: { value: new Vector3(SET_BACK.freeShade, SET_BACK.freeGrey, SET_BACK.freeCool) },
    paintedBackFar: { value: new Vector3(SET_BACK.farShade, SET_BACK.farGrey, SET_BACK.farCool) },
    paintedBackInk: { value: new Color(SET_BACK.ink) },
    paintedRimColor: { value: new Color(SET_BACK.rim) },
    paintedRim: { value: new Vector4(SET_BACK.rimInset, SET_BACK.rimReach, SET_BACK.rimWarmth, SET_BACK.rimLift) },
  };
}

// --- the shader ------------------------------------------------------------

/**
 * The painterly style composes the sun into the face pigment on one line, so
 * that is the line the remembered register takes the sun back out of. A missing
 * match is silent by construction — `String.replace` returns the source — and
 * `test/render/paintedFog.test.ts` compiles the real painterly source to make
 * sure it is never silently missing.
 */
const PAINTERLY_SUN = {
  find: 'facePaint=mix(facePaint,sunPaint,light);',
  replace: 'facePaint=mix(facePaint,sunPaint,light*paintedSun);',
};

/** Shared by every register: where this fragment is, and how lit it is. */
const LIGHT_HEAD = `
uniform sampler2D paintedLight;
uniform vec2 paintedLightSize;
varying vec2 vPaintedLightUv;
varying vec3 vPaintedWorld;
`;

const LIGHT_VERTEX = `
vec4 paintedWorldPosition = vec4(transformed, 1.0);
#ifdef USE_INSTANCING
  paintedWorldPosition = instanceMatrix * paintedWorldPosition;
#endif
paintedWorldPosition = modelMatrix * paintedWorldPosition;
vPaintedWorld = paintedWorldPosition.xyz;
vPaintedLightUv = vec2(
  (paintedWorldPosition.x * ${TEXEL_PER_X.toFixed(7)} + .5) / paintedLightSize.x,
  (paintedWorldPosition.z / ${ROW_PITCH.toFixed(1)} + .5) / paintedLightSize.y);
`;

/**
 * The chart's own ruling: the hex a point stands in, then how far out of it the
 * point is. The rounding is cube rounding rather than a rectangle's, so the line
 * lands on the hex's own six edges instead of on a circle inscribed in them.
 */
const RULE_FUNCTIONS = `
vec2 paintedCellCentre(vec2 p) {
  float q = p.x * 0.5773503 - p.y / 3.0, r = p.y * 0.6666667;
  float cx = q, cz = r, cy = -q - r;
  float rx = floor(cx + .5), ry = floor(cy + .5), rz = floor(cz + .5);
  float dx = abs(rx - cx), dy = abs(ry - cy), dz = abs(rz - cz);
  if (dx > dy && dx > dz) rx = -ry - rz; else if (dy > dz) ry = -rx - rz; else rz = -rx - ry;
  return vec2(1.7320508 * (rx + rz * .5), 1.5 * rz);
}
float paintedHexRule(vec2 p, float width) {
  vec2 d = p - paintedCellCentre(p);
  float edge = max(abs(d.x), max(abs(d.x * .5 + d.y * .8660254), abs(-d.x * .5 + d.y * .8660254))) / .8660254;
  // The antialiasing width is taken from the position rather than from the
  // edge: the edge's own derivative explodes where the nearest cell changes,
  // which is exactly the line, and the line would come out dotted.
  float aa = fwidth(p.x + p.y) * 1.2 + 1e-4;
  return smoothstep(1.0 - width - aa, 1.0 - width + aa, edge);
}
`;

const REGISTER_HEAD = `
uniform vec3 paintedFogPaper;
uniform vec3 paintedFogInk;
uniform float paintedFogEdge;
uniform float paintedFogChartRule;
uniform float paintedFogRuleWidth;
uniform float paintedFogShadowedSun;
uniform float paintedFogShadowedCool;
uniform float paintedFogShadowedShade;
uniform float paintedBackOn;
uniform float paintedRimOn;
uniform float paintedTintOn;
uniform vec3 paintedTintFresh;
uniform vec3 paintedTintCoast;
uniform vec3 paintedTintDry;
uniform vec3 paintedTintRefused;
uniform vec4 paintedTintStrength;
uniform float paintedBackEdge;
uniform vec3 paintedBackFree;
uniform vec3 paintedBackFar;
uniform vec3 paintedBackInk;
uniform vec3 paintedRimColor;
uniform vec4 paintedRim;
`;

/**
 * Declared at the top of `main` so the painterly block, further down the same
 * function, can take the sun out through `PAINTERLY_SUN`: a remembered hex keeps
 * `shadowedSun` of the light it would have had, and the fill is left alone, so
 * what comes out is the same pigment under a cloud rather than a different
 * colour. The weight itself is the continuous field's, smoothstepped over
 * `sunFalloff` hexes so the edge of sight is a soft one.
 */
const REGISTER_WEIGHT = `
vec4 paintedField = texture2D(paintedLight, vPaintedLightUv);
float paintedLit = smoothstep(.5 - paintedFogEdge * .5, .5 + paintedFogEdge * .5, paintedField.r);
float paintedSun = mix(paintedFogShadowedSun, 1.0, paintedLit);
`;

/**
 * And the other half of the same claim, after the light has been composed: a
 * shadow on this table is blue, so memory is shifted that way too and knocked
 * back a little. Both terms are multiplied out by the lit weight, so watched
 * ground is untouched to the bit.
 */
const REGISTER_PAINT = `
vec3 paintedCool = mix(outgoingLight, paintedFogInk, paintedFogShadowedCool) * paintedFogShadowedShade;
outgoingLight = mix(paintedCool, outgoingLight, paintedLit);
`;

/**
 * **The city screen's set-back ground**, for the Manage citizens mode.
 *
 * The user, 2026-11-20, on the first styling pass: "i hate the artifacts from
 * the gray shading in the background, could we do that more naturally?" That
 * shade was one flat grey decal on each hex. It showed seams between hexes and
 * steps where neighbours differ in height, and it lay as a film over trees and
 * water.
 *
 * So the shade is made the way remembered ground is made: in the board's own
 * materials, from the board's own colours. A hex the open city does not work
 * keeps its pigment and its shape, a little darker and a little greyer, and
 * its trees and water go with it. There is no decal, so there is no seam.
 *
 * It reads the two spare channels of the light field:
 *   blue   1 on a hex that is set back, 0 on a hex the city works;
 *   alpha  1 on a hex the city cannot work at all (set back further), and on
 *          the city's own hex (which is lit, and has no rim).
 *
 * Each fragment reads the field twice. The reading at its own hex centre is
 * exact, so the inside of a hex is one even tone and a lit hex has the shape
 * of a hex. The reading at its own position is the filtered one, and the two
 * are blended over the last `paintedBackEdge` of the way to the hex edge. Both
 * neighbours reach the same filtered value on their shared edge, so the tone
 * is continuous and the step between a lit hex and a set-back hex is soft.
 *
 * **The rim.** A worked hex has a band of warmer, brighter ground just inside
 * its edge (`paintedRim`: where it starts, how far in it reaches, how much of
 * the warm colour it adds, how much it lifts the ground's own colour). It is
 * light on the model and not a mark laid on top, so the territory border and
 * everything else that is drawn over the ground stay over it.
 *
 * Cost: with the mode off, one uniform test for each fragment. With it on, one
 * more texture reading and the arithmetic of one hex. Turning the mode on or
 * off writes texels of one small texture and one uniform. Nothing is rebuilt.
 * `paintedBackOn` is the strength of the shade and `paintedRimOn` of the rim,
 * each 0 to 1. A city screen with the mode off shows a lighter shade and the
 * full rim; the mode shows the full shade and a fainter rim under its
 * outlines. Both move over `PAINTED_SET_BACK_MS` (`applySetBack`).
 *
 * **The tints.** The settler lens colours each hex that would take a city
 * with one flat tint (the user, 2026-11-21: simple tile colouring "in the way
 * they do it" in Civ VI and VII, and "make sure there's no awkward spacing on
 * the tiles"). It is done here and not with a decal on each hex, for the same
 * reason the shade is: a decal leaves a sliver of bare ground or a darker seam
 * where two neighbours differ in height, and it lies as a film over a unit.
 * Here a fragment takes the tint of the hex its own ground position is in, so
 * two tinted neighbours meet on one edge with no gap and no overlap, a slope
 * or a cliff takes the colour of the hex it stands in, and the trees take it
 * with the ground. Units, cities and badges are not the board's materials, so
 * they keep their own colours.
 *
 * The tint reads the alpha channel at the fragment's own hex centre, which is
 * exact, so the edge of a tint is the edge of the hex. On a hex that is not set
 * back (blue 0), alpha is 0 for no tint, a quarter for fresh water, a half for
 * coast, three quarters for dry ground, and 1 for land that takes no city (a
 * light red; the user, 2026-11-22: "just a light red tint, not as heavy as
 * before"). `paintedTintOn` is 0 unless the settler lens is up, so the city
 * screen's own use of alpha (its own hex) is never read as a tint. The settler
 * lens sets no hex back, so no hex is darker because two things were drawn on
 * it.
 */
const SET_BACK_PAINT = `
if (paintedBackOn > 0.0 || paintedTintOn > 0.0) {
  vec2 paintedHexCentre = paintedCellCentre(vPaintedWorld.xz);
  vec2 paintedOff = vPaintedWorld.xz - paintedHexCentre;
  float paintedHexEdge = max(abs(paintedOff.x), max(abs(paintedOff.x * .5 + paintedOff.y * .8660254),
    abs(-paintedOff.x * .5 + paintedOff.y * .8660254))) / .8660254;
  vec4 paintedOwn = texture2D(paintedLight, vec2(
    (paintedHexCentre.x * ${TEXEL_PER_X.toFixed(7)} + .5) / paintedLightSize.x,
    (paintedHexCentre.y / ${ROW_PITCH.toFixed(1)} + .5) / paintedLightSize.y));
  vec2 paintedBack = mix(paintedOwn.ba, paintedField.ba,
    smoothstep(1.0 - paintedBackEdge, 1.0, paintedHexEdge));
  float paintedFar = paintedBack.x * paintedBack.y, paintedFree = paintedBack.x - paintedFar;
  float paintedGrey = dot(outgoingLight, vec3(.2126, .7152, .0722));
  vec3 paintedFreeTone = mix(mix(outgoingLight, vec3(paintedGrey), paintedBackFree.y),
    paintedBackInk * paintedGrey, paintedBackFree.z) * paintedBackFree.x;
  vec3 paintedFarTone = mix(mix(outgoingLight, vec3(paintedGrey), paintedBackFar.y),
    paintedBackInk * paintedGrey, paintedBackFar.z) * paintedBackFar.x;
  float paintedDepth = 1.0 - paintedHexEdge;
  float paintedRimBand = (1.0 - step(.5, paintedOwn.b)) * (1.0 - step(.5, paintedOwn.a))
    * smoothstep(0.0, paintedRim.x, paintedDepth)
    * (1.0 - smoothstep(paintedRim.x, paintedRim.y, paintedDepth)) * paintedRimOn;
  outgoingLight = mix(outgoingLight, paintedFreeTone, paintedFree * paintedBackOn);
  outgoingLight = mix(outgoingLight, paintedFarTone, paintedFar * paintedBackOn);
  outgoingLight = outgoingLight * (1.0 + paintedRim.w * paintedRimBand)
    + paintedRimColor * (paintedRim.z * paintedRimBand);
  if (paintedTintOn > 0.0) {
    float paintedTintKind = paintedOwn.a * (1.0 - step(.5, paintedOwn.b));
    vec3 paintedTint = paintedTintKind < .37 ? paintedTintFresh : (paintedTintKind < .63 ? paintedTintCoast
      : (paintedTintKind < .88 ? paintedTintDry : paintedTintRefused));
    float paintedTintWeight = paintedTintKind < .37 ? paintedTintStrength.x : (paintedTintKind < .63 ? paintedTintStrength.y
      : (paintedTintKind < .88 ? paintedTintStrength.z : paintedTintStrength.w));
    outgoingLight = mix(outgoingLight, paintedTint, step(.12, paintedTintKind) * paintedTintWeight * paintedTintOn);
  }
}
`;

/** The board's materials: the head, the vertex hook and the register paint. */
export const PAINTED_FOG_GLSL = {
  lightHead: LIGHT_HEAD,
  lightVertex: LIGHT_VERTEX,
  registerHead: REGISTER_HEAD + RULE_FUNCTIONS,
  registerWeight: REGISTER_WEIGHT,
  registerPaint: REGISTER_PAINT + SET_BACK_PAINT,
  painterlySun: PAINTERLY_SUN,
  /**
   * The paper's own shader. It reads the world's progress at its cell centre —
   * where a linear filter returns the texel exactly — so the dissolve is a
   * whole hex even though the field it comes from is smooth.
   */
  chartHead: `
attribute float paintedCell;
uniform sampler2D paintedFog;
uniform vec2 paintedFogSize;
varying vec2 vPaintedChartUv;
`,
  chartVertex: `
vec2 paintedChartCell = vec2(mod(paintedCell, paintedFogSize.x), floor(paintedCell / paintedFogSize.x));
vPaintedChartUv = (vec2(paintedChartCell.x * 2.0 + mod(paintedChartCell.y, 2.0), paintedChartCell.y) + .5)
  / paintedLightSize;
`,
  chartFragmentHead: `
varying vec2 vPaintedChartUv;
uniform float paintedFogSoak;
uniform float paintedFogCloud;
float paintedSoakNoise(vec2 p) {
  return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453);
}

// Smooth, horizontally periodic noise. Hash all four corners together.
float paintedCloudNoise(vec2 p, float period) {
  vec2 cell = floor(p), f = fract(p);
  vec2 x = mod(cell.x + vec2(0., 1.), period);
  vec2 y = cell.y + vec2(0., 1.);
  vec4 n = fract(x.xyxy * .1031 + y.xxyy * .11369);
  n *= n + 19.19;
  n = fract(n * (n + n));
  f = f * f * (3. - 2. * f);
  return mix(mix(n.x, n.y, f.x), mix(n.z, n.w, f.x), f.y);
}

// These folds follow the page across the wrap seam. Nothing under the
// paper (terrain, coasts, resources) contributes to the pattern.
vec3 paintedClouds(vec3 paper) {
  float period = max(1., floor(paintedLightSize.x * .1 + .5));
  vec2 p = vPaintedLightUv * vec2(period, paintedLightSize.y * .29);
  // Fade individual strokes as the camera pulls back past a pixel per stroke.
  float tooth = 1. - smoothstep(.38, 1., fwidth(p.y) * 32.);
  float curl = paintedCloudNoise(p + 13., period) - .5;
  p += vec2(.50, .84) * curl;
  float broad = paintedCloudNoise(p + vec2(4., 37.), period);
  float billow = paintedCloudNoise(p * 2. + 8., period * 2.);
  float tuft = paintedCloudNoise(p * 5., period * 5.);
  float brush = (paintedCloudNoise(p * vec2(8., 32.), period * 8.) - .5) * tooth;
  float bank = broad * .56 + billow * .30 + tuft * .14 + brush * .065;
  // Build up thin pools of blue ink, leaving a light lip along the crest.
  float ink = .56 * smoothstep(.31, .76, bank)
    + .30 * smoothstep(.50, .54, bank) + .14 * smoothstep(.64, .66, bank);
  float lip = 1. - smoothstep(.0, .055, abs(bank - .48));
  float light = .33 * (1. - smoothstep(.21, .54, bank)) + .19 * lip + .13 * brush;
  return mix(paper, paintedFogInk, paintedFogCloud * ink) * (1. + paintedFogCloud * light);
}
`,
  chartDiscard: `
float paintedCharted = texture2D(paintedLight, vPaintedChartUv).g;
if (paintedCharted > .98) discard;
if (paintedCharted > 0.0 && paintedSoakNoise(floor(vPaintedWorld.xz * paintedFogSoak)) < paintedCharted) discard;
`,
  /**
   * **The paper takes the sun's shadow, and not its colour.**
   *
   * The table is a lit surface on purpose — that is the whole reason it is a
   * plane at the ground datum and not a flat marker: the explored relief throws
   * its shadows across it, and a mountain standing in charted country tells you
   * where the light is coming from even over ground nobody has walked. But a
   * chart is a chart at every hour, and at golden hour a cream page lit by a
   * warm directional light came out **peach** — the user saw it on the plate.
   *
   * So the light reaching the paper is reduced to one number before it is used.
   * `outgoingLight / diffuseColor` is what the rig contributed and nothing the
   * page itself is; its luminance is the shading — the cast shadow, the ambient
   * fill, the hour's strength — and that scalar re-tints the page's own cream
   * (and the margin's sea wash, which rides the same vertex colour). Nothing of
   * the sun's hue survives the fold, and every scrap of its shadow does.
   */
  chartPaint: `
vec3 paintedPaperLight = outgoingLight / max(diffuseColor.rgb, vec3(1e-4));
float paintedPaperShade = dot(paintedPaperLight, vec3(.2126, .7152, .0722));
diffuseColor.rgb = paintedClouds(diffuseColor.rgb);
outgoingLight = diffuseColor.rgb * paintedPaperShade;
outgoingLight = mix(outgoingLight, paintedFogInk,
  paintedHexRule(vPaintedWorld.xz, paintedFogRuleWidth) * paintedFogChartRule);
`,
};

// --- the paper -------------------------------------------------------------

interface ChartTile { col: number; row: number; water: boolean; }

/**
 * The table's paper, as one merged fan of hexagons at the ground datum.
 *
 * Six triangles a cell and no more: the ruling is drawn in the material off the
 * world position, not built as geometry, so the whole of a standard map's chart
 * is a single draw call that never changes again. `paintedCell` rides every
 * vertex exactly as the board's own terrain carries it, because the paper is
 * fog's other half and answers to the same texture.
 */
export function paintedChartGeometry(
  tiles: readonly ChartTile[], width: number, height: number, lift: number,
  sea: { color: Color; mix: number; region: number },
): BufferGeometry {
  const corners = Array.from({ length: 6 }, (_, i) => {
    const angle = (i + 0.5) * Math.PI / 3;
    return [Math.cos(angle), Math.sin(angle)] as const;
  });
  const water = new Set<number>();
  for (const tile of tiles) if (tile.water) water.add(tile.row * width + tile.col);
  const positions: number[] = [], normals: number[] = [], colors: number[] = [], cells: number[] = [];
  const paper = chartColor(PAINTED_FOG.paper, 'paper'), wash = new Color();
  for (const tile of tiles) {
    const cell = tile.row * width + tile.col;
    const x = COLUMN_PITCH * (tile.col + (tile.row % 2) * 0.5), z = tile.row * ROW_PITCH;
    // Only a hex whose whole disc is sea takes the margin's wash: a wash that
    // followed every hidden coast would chart the coastline for free.
    let open = tile.water;
    for (let dr = -sea.region; open && dr <= sea.region; dr++) {
      for (let dc = -sea.region; open && dc <= sea.region; dc++) {
        const row = tile.row + dr;
        if (row < 0 || row >= height) continue;
        const col = ((tile.col + dc) % width + width) % width;
        if (!water.has(row * width + col)) open = false;
      }
    }
    wash.copy(paper);
    if (open) wash.lerp(sea.color, sea.mix);
    for (let i = 0; i < 6; i++) {
      // Wound the other way round on purpose: increasing angle in (x, z) is
      // clockwise seen from above, which is the back face, and the paper would
      // be culled from the only side anybody looks at it from.
      const a = corners[(i + 1) % 6]!, b = corners[i]!;
      positions.push(x, lift, z, x + a[0], lift, z + a[1], x + b[0], lift, z + b[1]);
      for (let v = 0; v < 3; v++) {
        normals.push(0, 1, 0);
        colors.push(wash.r, wash.g, wash.b);
        cells.push(cell);
      }
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new Float32BufferAttribute(normals, 3));
  geometry.setAttribute('color', new Float32BufferAttribute(colors, 3));
  geometry.setAttribute('paintedCell', new Float32BufferAttribute(cells, 1));
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();
  return geometry;
}

/** The chart's own tunables, so the board need not reach into the look data. */
export const PAINTED_CHART = {
  lift: PAINTED_FOG.chartLift,
  sea: {
    color: chartColor(PAINTED_FOG.chartSea, 'chartSea'),
    mix: PAINTED_FOG.chartSeaMix,
    region: PAINTED_FOG.chartSeaRegion,
  },
};

/** The reveal's own clock, in milliseconds. Zero completes on the spot. */
export const PAINTED_REVEAL_MS = PAINTED_FOG.revealMs;

/** Smoothstep: the ease both channels of a reveal are written along. */
export function paintedRevealEase(t: number): number {
  const clamped = t <= 0 ? 0 : t >= 1 ? 1 : t;
  return clamped * clamped * (3 - 2 * clamped);
}
