import { anchor, ball, box, gilt, gold, lathe, pin, plate, ring, star } from '../court-of-seven/studio.js';

const walnut = '#80301e',
  lightWood = '#ae431e',
  red = '#e83a17',
  blackwood = '#4a2021';

// A bowed nameplate carved into the rail. Both faces share the same moulding.
function cartouche(g, y, z, w, shoulder = 0.09) {
  const arc = [];
  for (let i = -18; i <= 18; i++) {
    const u = i / 18;
    arc.push([u * w, shoulder + 0.367 * Math.pow(1 - u * u, 1.48)]);
  }
  arc.push([w, -0.177], [w * 0.916, -0.27], [-w * 0.916, -0.27], [-w, -0.177]);
  plate(g, 0, y, z, arc, gold, 'METAL', 0.047, 0.012);
  plate(
    g,
    0,
    y,
    z + 0.056,
    arc.map(([x, y]) => [x * 0.966, y * 0.873]),
    '#241930',
    'MATTE',
    0.018,
  );
  const center = y + (shoulder - 0.09) / 2;
  for (const d of [-1, 1]) star(g, d * w * 0.819, center, z + 0.077, 0.074, gilt);
  return center;
}

export function countingFrame(g) {
  for (const y of [0.357, 3.273]) {
    box(g, 0, y, 0, 8.539, 0.381, 0.485, walnut, 0.042, 'WOOD');
    for (const d of [-1, 1]) {
      box(g, 0, y + d * 0.159, 0.006, 8.61, 0.045, 0.513, lightWood, 0.014, 'WOOD');
    }
    box(g, 0, y, 0.243, 7.56, 0.027, 0.026, gold, 0.006, 'METAL');
  }
  cartouche(g, 3.34, 0.321, 1.487);
  for (const d of [-1, 1]) {
    const post = anchor(g, 4.077 * d, 0, 0);
    box(post, 0, 0.128, 0, 0.947, 0.255, 1.213, blackwood, 0.054, 'WOOD');
    box(post, 0, 0.241, 0, 0.932, 0.062, 1.19, gold, 0.016, 'METAL');
    box(post, 0, 0.346, 0, 0.756, 0.172, 0.797, lightWood, 0.036, 'WOOD');
    lathe(
      post,
      0,
      0,
      0,
      [
        [0.296, 0.383],
        [0.293, 0.532],
        [0.228, 0.63],
        [0.191, 0.875],
        [0.174, 2.658],
        [0.196, 2.986],
        [0.303, 3.132],
        [0.306, 3.32],
        [0, 3.32],
      ],
      walnut,
      'WOOD',
      24,
    );
    for (const [y, r, h] of [
      [0.596, 0.251, 0.093],
      [0.793, 0.214, 0.057],
      [2.97, 0.224, 0.069],
      [3.103, 0.311, 0.088],
    ]) {
      pin(post, 0, y, 0, r, h, gold, 'METAL', 24);
    }
    box(post, 0, 3.307, 0, 0.735, 0.348, 0.784, lightWood, 0.042, 'WOOD');
    pin(post, 0, 3.548, 0, 0.269, 0.157, gold, 'METAL', 24, 0.18);
    ball(post, 0, 3.744, 0, 0.206, 0.207, 0.204, gold, 'METAL', 26);
    ring(post, 0, 3.733, 0, 0.214, 0.021, gilt).rotation.x = Math.PI / 2;
    ball(post, 0, 3.315, 0.386, 0.087, 0.087, 0.045, gold, 'METAL');
  }
}

export function trackFrame(g, dividers = true) {
  for (const d of [-1, 1]) {
    const y = d * 2.746;
    box(g, 0, y, 0, 11.506, 0.346, 0.314, walnut, 0.048, 'WOOD');
    box(g, 5.558 * d, 0, 0, 0.324, 5.707, 0.302, walnut, 0.041, 'WOOD');
    box(g, 0, y + d * 0.128, 0.15, 11.362, 0.04, 0.041, lightWood, 0.008, 'WOOD');
    box(g, 0, y - d * 0.128, 0.151, 11.349, 0.032, 0.027, gold, 0.008, 'METAL');
    box(g, 5.427 * d, 0, 0.142, 0.028, 5.232, 0.038, gold, 0.009, 'METAL');
    if (dividers) box(g, 0, d * 0.857, 0.041, 10.741, 0.012, 0.013, '#b68349', 0, 'METAL');
    for (const side of [-1, 1]) {
      const shoe = anchor(g, 5.545 * side, y, 0);
      box(shoe, 0, 0, 0, 0.519, 0.456, 0.354, lightWood, 0.049, 'WOOD');
      pin(shoe, 0, 0, 0.183, 0.161, 0.047, gold, 'METAL', 24).rotation.x = Math.PI / 2;
      ball(shoe, 0, 0, 0.208, 0.093, 0.093, 0.069, red, 'GEM');
    }
    for (const j of [-1, 0, 1]) star(g, d * 5.574, j * 1.719, 0.154, 0.083, gilt);
  }
  // The tilted face foreshortens the plaque. Lift its shoulders so tall
  // letters near the ends have the same breathing room as the centre.
  return cartouche(g, 2.754, 0.15, 1.48, 0.205);
}

export function coralPawn(g) {
  lathe(
    g,
    0,
    0,
    0,
    [
      [0, 0],
      [0.202, 0],
      [0.204, 0.077],
      [0.182, 0.105],
      [0.157, 0.109],
      [0.128, 0.16],
      [0.088, 0.346],
      [0.101, 0.399],
      [0, 0.406],
    ],
    red,
    'MATTE',
    24,
  );
  pin(g, 0, 0.116, 0, 0.165, 0.041, gilt);
  pin(g, 0, 0.387, 0, 0.124, 0.047, gold);
  ball(g, 0, 0.514, 0, 0.145, 0.144, 0.145, '#fff2c8', 'GEM');
}
