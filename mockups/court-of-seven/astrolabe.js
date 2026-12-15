import { anchor, ball, bake, gold, gilt, glow, ring, rod, star, tau } from './studio.js';

// A raised gauntlet balances the little orrery on the table.
export function handOfTheSun(scene) {
  const arm = anchor(scene, -2.34, 3.171, -3.733);
  const silk = '#252350',
    finger = '#dba056';
  rod(arm, [-0.29, -1.83, -0.46], [-0.05, -0.35, -0.126], 0.592, silk, 'CLOTH', 0.314, 11);
  for (const i of [-1, 0, 1]) {
    const r = i * 0.087;
    rod(
      arm,
      [-0.072, -0.52 + r, -0.15],
      [-0.069, -0.489 + r, -0.148],
      0.36 - r * 0.24,
      i === 0 ? gilt : gold,
    );
  }
  rod(arm, [-0.056, -0.438, -0.13], [0, -0.017, 0], 0.181, '#26162c', 'CLOTH', 0.233, 10);
  ball(arm, -0.03, -0.083, 0.023, 0.236, 0.239, 0.146, '#291632', 'CLOTH', 11);
  star(arm, -0.023, -0.122, 0.161, 0.145, gilt, 6, 0.56);
  ball(arm, -0.023, -0.111, 0.187, 0.052, 0.062, 0.046, '#558cec');
  const digits = [
    [
      [-0.18, -0.119, 0],
      [-0.304, 0.021, 0.05],
      [-0.34, 0.167, 0.093],
      [-0.318, 0.266, 0.127],
    ],
    [
      [-0.118, -0.012, 0.042],
      [-0.195, 0.157, 0.168],
      [-0.205, 0.282, 0.157],
      [-0.182, 0.325, 0.08],
    ],
    [
      [-0.017, 0.023, 0.068],
      [-0.075, 0.145, 0.188],
      [-0.066, 0.249, 0.177],
      [-0.043, 0.289, 0.113],
    ],
    [
      [0.081, -0.02, 0.07],
      [0.056, 0.098, 0.182],
      [0.062, 0.202, 0.169],
      [0.085, 0.242, 0.117],
    ],
    [
      [0.132, -0.136, 0.037],
      [0.23, -0.044, 0.12],
      [0.315, 0.06, 0.079],
      [0.313, 0.172, 0.001],
    ],
  ];
  for (const d of digits)
    for (let j = 0; j < 3; j++) {
      rod(arm, d[j], d[j + 1], 0.067 - j * 0.012, j === 1 ? gilt : finger, 'METAL', 0.061 - j * 0.019, 7);
      ball(arm, ...d[j], 0.066 - j * 0.011, 0.069 - j * 0.011, 0.061 - j * 0.011, '#794026', 'METAL', 8);
    }
  bake(arm);
  const orb = anchor(arm, -0.02, 0.853, 0);
  ball(orb, 0, 0, 0, 0.293, 0.293, 0.293, '#4379fa');
  for (let j = 0; j < 2; j++) {
    const orbit = ring(orb, 0, 0, 0, 0.44 + j * 0.063, 0.013, j ? gold : gilt);
    orbit.rotation.x = 1.03 + j * 0.33;
    orbit.rotation.z = 0.1;
  }
  star(orb, -0.147, 0.108, 0.26, 0.113, '#fffbd6', 4, 0.26, 'FLAT');
  glow(orb, 0, 0, 0.329, 1.95, 1.95, '#426dff', 0.65);
  glow(orb, -0.133, 0.104, 0.332, 0.567, 0.56, '#78caff', 0.84);
  glow(orb, 0, -0.088, 0.337, 1.38, 1.38, '#53cbff', 0.26);
  const specks = anchor(orb);
  for (let j = 0; j < 3; j++) {
    const r = (j * tau) / 3;
    ball(specks, Math.sin(r) * 0.483, 0, Math.cos(r) * 0.483, 0.037, 0.049, 0.037, '#ffeca4', 'FLAT', 8);
  }
  return (time) => {
    orb.position.y = 0.841 + Math.sin(time * 1.691) * 0.057;
    orb.rotation.z = 0.341 + Math.cos(time * 0.717) * 0.125;
    specks.rotation.y = time * 0.683;
  };
}
