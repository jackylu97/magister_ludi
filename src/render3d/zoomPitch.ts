import { VIEW3D } from './lookData';

const { tilt, openingFrustum, elevation } = VIEW3D.camera;
const radians = Math.PI / 180;
const { radius: levelRadius, angle: levelAngle } = tilt.detail;
const { radius: closeRadius, angle: closeAngle } = tilt.close;
const { radius: farRadius, angle: farAngle } = tilt.wide;

// A row of hexes occupies sin(pitch) / radius of the screen, up to a constant.
// If the log of the sine rises faster than log(radius), the rows move backwards.
// Interpolate the log of the sine with a shared slope at play zoom. A slope
// between zero and one keeps both the tilt and the row spacing moving forward.
function segment(r0: number, r1: number, a0: number, a1: number, slope0: number, slope1: number) {
  const span = Math.log(r1 / r0);
  const from = Math.log(Math.sin(a0 * radians));
  const delta = Math.log(Math.sin(a1 * radians)) - from;
  return (radius: number) => {
    const t = Math.log(radius / r0) / span;
    const tangents = span * t * (1 - t) * ((1 - t) * slope0 - t * slope1);
    const height = from + delta * t * t * (3 - 2 * t) + tangents;
    return Math.asin(Math.exp(height)) / radians;
  };
}

// Ease through the final degree of tilt before the detail view holds steady.
const closeSlope = .24;
const playSlope = .46;
const detail = segment(levelRadius, closeRadius, levelAngle, closeAngle, 0, closeSlope);
const close = segment(closeRadius, openingFrustum, closeAngle, elevation, closeSlope, playSlope);
const wide = segment(openingFrustum, farRadius, elevation, farAngle, playSlope, 0);

export function deepTilt(radius: number): number {
  if (radius <= levelRadius) return levelAngle;
  if (radius < closeRadius) return detail(radius);
  if (radius === closeRadius) return closeAngle;
  if (radius >= farRadius) return farAngle;
  if (radius === openingFrustum) return elevation;
  return radius < openingFrustum ? close(radius) : wide(radius);
}
