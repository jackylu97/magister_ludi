import { canvas, picture } from '../court-of-seven/studio';
export const ink = '#342133',
  paper = '#fff0ce',
  brass = '#f4bd64',
  cinnabar = '#942e21';
export const serif = 'Georgia,serif',
  sans = 'system-ui,sans-serif',
  mono = 'Menlo,monospace';
export function text(p, words, x, y, size, color = ink, font = serif, align = 'center', width = 2000) {
  p.font = size + 'px ' + font;
  p.fillStyle = color;
  p.textAlign = align;
  p.textBaseline = 'middle';
  p.fillText(words, x, y, width);
}
export function wrap(p, s, size, width, font = serif) {
  p.font = size + 'px ' + font;
  const lines = [];
  let line = '';
  for (const word of s.split(/\s+/)) {
    if (line && p.measureText(line + ' ' + word).width > width) {
      lines.push(line);
      line = word;
    } else line += (line ? ' ' : '') + word;
  }
  if (line) lines.push(line);
  return lines;
}
export function panel(parent, x, y, z, w, h, density = 218) {
  const map = canvas(Math.round(w * density), Math.round(h * density), () => {});
  const plate = picture(parent, x, y, z, w, h, map);
  plate.material.depthWrite = true;
  plate.material.alphaTest = 0.06;
  const { width, height } = map.image;
  return function print(paint) {
    const ctx = map.image.getContext('2d');
    ctx.clearRect(0, 0, width, height);
    ctx.save();
    paint(ctx, width, height);
    ctx.restore();
    map.needsUpdate = true;
  };
}
export function rhombus(p, x, y, r, color) {
  p.save();
  p.translate(x, y);
  p.rotate(Math.PI / 4);
  p.fillStyle = color;
  p.fillRect(-r, -r, r * 2, r * 2);
  p.restore();
}
