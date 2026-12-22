import { brush } from '../hermes-table/paint';
import { faces } from '../court-of-seven/lettering';

const inks = {
  ocean: '#284887',
  coast: '#5587ad',
  lake: '#4b7fab',
  grassland: '#a9b460',
  plains: '#e4bd70',
  desert: '#eea55b',
  tundra: '#b9afa1',
  snow: '#f3e3bf',
  mountain: '#ab794b',
};

// Paint adjoining patches wet-on-wet. Keep a sharp contour between the sea
// and the land, with a narrow strip of unpainted paper at the water's edge.
export function drawWorld(canvas, { map, starts }) {
  const w = (canvas.width = 1440);
  const h = (canvas.height = 820);
  const dx = w / map.width;
  const dy = h / map.height;
  const p = canvas.getContext('2d');
  const x = (t) => (t.col + (t.row % 2 ? 0.75 : 0.25)) * dx;
  const y = (t) => (t.row + 0.5) * dy;
  const water = (t) => ['ocean', 'coast', 'lake'].includes(t.terrain);
  const swatch = document.createElement('canvas');
  swatch.width = w;
  swatch.height = h;
  const ink = swatch.getContext('2d');
  function wash(land) {
    ink.clearRect(0, 0, w, h);
    for (const t of map.tiles) {
      if (water(t) === land) continue;
      ink.fillStyle = t.feature === 'forest' || t.feature === 'jungle' ? '#779963' : inks[t.terrain];
      ink.beginPath();
      ink.ellipse(x(t), y(t), dx * 0.68, dy * 0.65, 0, 0, Math.PI * 2);
      ink.fill();
    }
    p.save();
    p.filter = 'blur(' + Math.max(2, dx * 0.3) + 'px)';
    p.drawImage(swatch, 0, 0);
    p.restore();
  }
  wash(true);
  const image = p.getImageData(0, 0, w, h);
  for (let i = 3; i < image.data.length; i += 4)
    image.data[i] = Math.min(255, Math.max(0, (image.data[i] - 107) * 16));
  ink.putImageData(image, 0, 0);
  p.clearRect(0, 0, w, h);
  p.fillStyle = inks.ocean;
  p.fillRect(0, 0, w, h);
  const land = document.createElement('canvas');
  land.width = w;
  land.height = h;
  land.getContext('2d').drawImage(swatch, 0, 0);
  wash(false);
  p.save();
  p.shadowColor = '#193458';
  p.shadowOffsetY = 5;
  p.shadowBlur = 5;
  p.drawImage(land, 0, 0);
  p.shadowColor = '#ffe2a1';
  p.shadowOffsetY = 0;
  p.shadowBlur = 3;
  for (let i = 0; i < 3; i++) p.drawImage(land, 0, 0);
  p.restore();

  p.strokeStyle = '#ffe2a12e';
  p.lineWidth = 1.5;
  for (let n = 1; n < 12; n++) {
    p.beginPath();
    p.moveTo(n * 120, 0);
    p.lineTo(n * 120, h);
    p.moveTo(0, n * 120 + 50);
    p.lineTo(w, n * 120 + 50);
    p.stroke();
  }
  const triangle = (a, b, c, color) => {
    p.fillStyle = color;
    p.beginPath();
    p.moveTo(...a);
    p.lineTo(...b);
    p.lineTo(...c);
    p.fill();
  };
  for (const t of map.tiles) {
    const j = Math.sin(t.col * 33 + t.row * 125);
    p.save();
    p.translate(x(t), y(t));
    p.scale(dx, dy);
    if (t.terrain === 'mountain' || (t.hills && j > 0.42)) {
      if (t.terrain !== 'mountain') p.scale(0.62, 0.47);
      triangle([-0.77, 0.49], [0, -0.91], [0.89, 0.47], '#75444a');
      triangle([-0.77, 0.49], [0, -0.91], [0.12, 0.51], '#ed9248');
      triangle([-0.26, -0.43], [0, -0.91], [0.32, -0.37], '#ffedbe');
    } else if (t.feature !== 'none' && j < 0.42) {
      for (let i = 0; i < 2; i++) {
        p.translate(i ? 0.51 : -0.32, j * 0.32 + 0.17);
        p.fillStyle = '#61422a';
        p.fillRect(-0.05, -0.15, 0.1, 0.47);
        p.fillStyle = i ? '#205952' : '#386544';
        p.beginPath();
        p.ellipse(0, -0.32, 0.19, 0.47, 0.04, 0, Math.PI * 2);
        p.fill();
      }
    } else if (water(t) && j > 0.94) {
      p.strokeStyle = '#a6d9e59c';
      p.lineWidth = 0.066;
      p.beginPath();
      p.moveTo(-0.58, 0);
      p.quadraticCurveTo(-0.3, 0.19, 0, 0);
      p.quadraticCurveTo(0.3, 0.19, 0.58, 0);
      p.stroke();
    }
    p.restore();
  }
  brush(p, 0.68);
  starts.forEach((start, i) => {
    if (!start) return;
    p.save();
    p.translate(Math.min(w - 26, Math.max(26, x(start))), y(start));
    p.fillStyle = i ? '#26192f' : '#af3822';
    p.strokeStyle = '#ffe2a0';
    p.lineWidth = 4;
    p.shadowColor = '#251531aa';
    p.shadowOffsetX = 4;
    p.shadowOffsetY = 6;
    p.beginPath();
    p.arc(0, 0, i ? 21 : 26, 0, 2 * Math.PI);
    p.fill();
    p.stroke();
    p.shadowColor = 'transparent';
    p.fillStyle = '#fff1cc';
    p.textAlign = 'center';
    p.font = '600 30px ' + faces.num;
    p.fillText(i + 1, 0, 10);
    p.restore();
  });
}
