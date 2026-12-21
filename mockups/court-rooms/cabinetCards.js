import { faces } from '../court-of-seven/lettering';
// Share the stand and stock across all the cards of a given format.
import { T, bake, ball, box, canvas, picture, rod, shade, star, tau } from '../court-of-seven/studio';
import { interior } from './interior';
import { opaque } from '../hermes-table/paint';
import { rhombus } from './print';
import { cardFormats, makeMount } from './cabinetFrames';

const binding = {
  civic: '#265492',
  military: '#a5392b',
  economic: '#bb7229',
  wildcard: '#703d83',
  wonder: '#863842',
  legacy: '#213974',
  belief: '#1b665f',
  government: '#662946',
  charter: '#175352',
  doctrine: '#69316c',
  timed: '#8d4533',
  ability: '#573370',
};
const brass = '#eaac50',
  gilt = '#ffe2a3';

// The game's splash files have a consistent format per family. Reserve
// the right space from frame one, before the paintings have decoded.
export function stockHeight(form) {
  return cardFormats[form]?.rise ?? 1;
}
export function paperRatio(form) {
  const format = cardFormats[form];
  return format ? format.width / format.height : 0.71;
}
function spark(p, x, y, r) {
  p.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i * tau) / 8,
      d = i % 2 ? r * 0.26 : r;
    p.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d);
  }
  p.fill();
}

// The two Council printing blocks are CSS image URLs. Give the SVG an
// intrinsic pixel size for drawImage, especially on WebKit.
async function image(source) {
  if (!source) return;
  const img = new Image();
  if (source.startsWith('url("data:image/svg+xml,')) {
    const dimensions = encodeURIComponent('svg width="720" height="720" xmlns');
    source = source.slice(5, -2).replace('svg%20xmlns', dimensions);
  }
  img.src = source;
  await img.decode();
  return img;
}
function framedPrint(p, { ink, name, painting }, scene, emblem) {
  const { width: w, height: h } = p.canvas;
  p.fillStyle = binding[ink] || binding.belief;
  p.fillRect(0, 0, w, h);
  if (!scene) return monogram(p, name, w / 2, h / 2);
  // Even the landscape JPEGs a few pixels off 16:9 keep all four corners.
  if (painting) {
    const fit = Math.min(w / scene.naturalWidth, h / scene.naturalHeight);
    const width = fit * scene.naturalWidth,
      height = fit * scene.naturalHeight;
    p.drawImage(scene, (w - width) / 2, (h - height) / 2, width, height);
  } else {
    p.drawImage(scene, 0, 0, w, h);
    if (emblem) p.drawImage(emblem, (w - h) / 2, 0, h, h);
    else monogram(p, name, w / 2, h / 2);
  }
}

function monogram(p, name, x, y) {
  const letters = name
    .split(/\s+/)
    .filter((s) => s.length > 2 && s !== 'The')
    .slice(0, 2)
    .map((s) => s[0])
    .join('');
  p.save();
  p.font = '144px ' + faces.name;
  p.fillStyle = gilt;
  p.textAlign = 'center';
  p.fillText(letters || name[0], x, y, 340);
  p.restore();
}
function print(p, data, scene, emblem) {
  if (cardFormats[data.form]) return framedPrint(p, data, scene, emblem);
  const { ink, name, rarity, painting } = data;
  const hue = binding[ink] || '#623553';
  const diamonds = { common: 1, uncommon: 2, rare: 3 }[rarity];
  p.fillStyle = hue;
  p.fillRect(0, 0, 480, 680);
  const corner = new Path2D('M32 568 V172 Q32 80 134 62 L240 33 L346 62 Q448 80 448 172 V568 L409 612 H71 Z');
  p.save();
  p.clip(corner);
  if (scene) {
    const w = 416,
      h = 579;
    if (painting) {
      const fit = Math.max(w / scene.naturalWidth, h / scene.naturalHeight);
      const sw = scene.naturalWidth * fit,
        sh = scene.naturalHeight * fit;
      const person = ink === 'legacy' || ink === 'timed';
      p.drawImage(scene, 240 - sw / 2, 33 + (h - sh) * (person ? 0.08 : 0.5), sw, sh);
    } else {
      p.drawImage(scene, 31, 32, 418, 582);
    }
  }
  if (emblem) p.drawImage(emblem, 32, 119, 416, 416);
  else if (!painting || !scene) monogram(p, name, 240, 377);
  p.restore();
  const wash = p.createLinearGradient(0, 0, 395, 680);
  wash.addColorStop(0, '#fff4a842');
  wash.addColorStop(0.4, '#dda04100');
  wash.addColorStop(0.68, '#4021340a');
  wash.addColorStop(1, '#16091c88');
  p.fillStyle = wash;
  p.fillRect(0, 0, 480, 680);
  p.strokeStyle = '#311426';
  p.lineWidth = 11;
  p.stroke(corner);
  p.lineWidth = 5;
  p.strokeStyle = '#f9c775';
  p.stroke(corner);
  p.strokeRect(9, 9, 462, 662);
  p.lineWidth = 1.8;
  p.strokeRect(17, 17, 446, 646);
  p.fillStyle = gilt;
  for (const s of [-1, 1]) {
    spark(p, 240 + 186 * s, 57, 24);
    spark(p, 240 + 125 * s, 41, 7);
    spark(p, 240 + s * 191, 611, 9);
    p.beginPath();
    p.moveTo(240 + s * 143, 633);
    p.lineTo(240 + s * 56, 633);
    p.stroke();
  }
  if (diamonds) {
    for (let i = 0; i < diamonds; i++) rhombus(p, 240 + (i - (diamonds - 1) / 2) * 29, 633, 9, gilt);
  } else {
    spark(p, 240, 630, 22);
    for (const s of [-1, 1]) rhombus(p, 240 + s * 35, 632, 4, brass);
  }
}

function paper(width) {
  const g = new T.Group();
  box(g, 0, 0.5, 0, width, 1, 0.022, '#ac7046', 0.011, 'MATTE');
  box(g, 0, 0.5, 0.011, width, 1, 0.019, '#ffebc7', 0.009, 'MATTE');
  bake(g);
  interior(g);
  return g;
}
function stand(framed) {
  const g = new T.Group();
  // Short, occluded contact beneath the foot and a longer, diffuse shadow
  // cast by the standing card. Both move with the stand.
  const shadow = canvas(384, 256, (p) => {
    for (const [x, y, w, h, blur, a] of [
      [116, 19, 208, 160, 2, 0.48],
      [57, 117, 259, 108, 12, 0.82],
      [58, 122, 256, 101, 4, 0.93],
    ]) {
      p.filter = 'blur(' + blur + 'px)';
      p.fillStyle = 'rgba(10,10,52,' + a + ')';
      p.fillRect(x, y, w, h);
    }
  });
  picture(g, 0.022, 0.008, -0.133, 1.24, 0.91, shadow).rotation.x = -Math.PI / 2;
  shade(g, 0.02, 2.21, 1.22, 0.009, 0.67);
  box(g, 0, 0.026, 0, 0.82, 0.052, 0.355, '#381824', 0.016, 'WOOD');
  box(g, 0, 0.053, 0, 0.824, 0.022, 0.352, brass, 0.008, 'METAL');
  box(g, 0, 0.084, 0, 0.791, 0.055, 0.32, '#782e22', 0.014, 'WOOD');
  box(g, 0, 0.124, -0.081, 0.724, 0.047, 0.118, '#95552e', 0.011, 'WOOD');
  box(g, 0, 0.113, 0.108, 0.772, 0.037, 0.106, '#a8562b', 0.008, 'WOOD');
  box(g, 0, 0.133, 0.151, 0.774, 0.012, 0.021, gilt, 0.005, 'METAL');
  for (const s of [-1, 1]) {
    const x = s * 0.305;
    rod(g, [x, 0.055, -0.088], [x, 0.425, -0.127], 0.019, brass);
    const tip = framed ? 0.162 : 0.23;
    box(g, x, (tip + 0.095) / 2, 0.077, 0.047, tip - 0.095, 0.046, brass, 0.011, 'METAL');
    ball(g, x, tip, 0.078, 0.031, framed ? 0.022 : 0.036, 0.029, gilt, 'METAL', 12);
    for (let i = 0; i < 3; i++)
      ball(g, s * (0.207 + i * 0.044), 0.087, 0.16, 0.009, 0.009, 0.007, gilt, 'METAL', 8);
  }
  ball(g, 0, 0.099, 0.164, 0.09, 0.055, 0.019, brass, 'METAL', 16);
  ball(g, 0, 0.099, 0.179, 0.071, 0.042, 0.012, '#243157', 'GEM', 16);
  star(g, 0, 0.099, 0.193, 0.036, gilt, 4);
  bake(g);
  interior(g);
  return g;
}

export function cardLibrary(draw) {
  const pages = new Map();
  const stocks = new Map(),
    mounts = new Map();
  function get(slot) {
    const key = slot.dataset.figure;
    const data = slot.print;
    const format = cardFormats[data.form];
    const ratio = paperRatio(data.form);
    let entry = pages.get(key);
    if (!entry) {
      const map = canvas(format?.width ?? 480, format?.height ?? 680, (p) => print(p, data));
      if (!stocks.has(ratio)) stocks.set(ratio, format ? makeMount(format) : paper(ratio));
      const page = stocks.get(ratio).clone();
      const face = format
        ? opaque(page, 0, format.center, 0.0745, ratio * format.printHeight, format.printHeight, map)
        : opaque(page, 0, 0.5, 0.021, ratio - 0.05, 0.95, map);
      if (!format) {
        face.userData.ground = 'CARDSTOCK';
        interior(face);
      }
      entry = { page, face, map };
      Promise.all([image(data.painting || data.land), image(data.mark)])
        .then(([back, mark]) => {
          if (pages.get(key) !== entry) return;
          print(map.image.getContext('2d'), data, back, mark);
          map.needsUpdate = true;
          draw();
        })
        .catch(() => console.warn('Missing Cabinet illustration', data.name));
    }
    // Move a visible card to the most recently used end of the cache.
    pages.delete(key);
    pages.set(key, entry);
    if (!mounts.has(!!format)) mounts.set(!!format, stand(!!format));
    const plinth = mounts.get(!!format).clone();
    plinth.scale.x = ratio > 1 ? 1.42 : ratio === 1 ? 1.12 : 1;
    return { plinth, piece: entry.page.clone() };
  }
  function trim(visible) {
    for (const [key, { face, map }] of pages) {
      if (pages.size <= 32) break;
      if (visible.has(key)) continue;
      map.dispose();
      face.geometry.dispose();
      face.material.dispose();
      pages.delete(key);
    }
  }
  return { get, trim };
}
