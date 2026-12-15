/**
 * The diorama camera's animated pan — the seat-change gesture.
 *
 * Everything here is arithmetic on the pan target: no GL context, no clock of
 * its own (`panTo`/`stepPan` are handed the time, exactly as the move animation
 * is). The two things worth pinning down are the ones nobody can check by eye:
 * that a pan across the east–west seam takes the short way round instead of
 * unwinding the whole board, and that the tween lands *exactly* on its
 * destination rather than wherever the last sampled frame fell.
 */

import { describe, expect, it } from 'vitest';
import { Vector3 } from 'three';

import { type Bounds, DioramaCamera } from '../../src/render3d/camera3d';
import { deepTilt } from '../../src/render3d/zoomPitch';
import { boardBounds, wrapWidth } from '../../src/render3d/layout';
import { VIEW3D } from '../../src/render3d/lookData';
import { generateMap } from '../../src/sim/mapgen';

const CAMERA = VIEW3D.camera;

it('allows a gallery camera to inspect closer without changing the game camera or its opening scale', () => {
  const game = new DioramaCamera(), gallery = new DioramaCamera(1.2);
  for (const camera of [game, gallery]) { camera.resize(900, 600); camera.openAt(12, 10); }
  expect(gallery.radius).toBe(game.radius);
  game.zoomByFactor(20, 450, 300); gallery.zoomByFactor(20, 450, 300);
  expect(game.radius).toBe(CAMERA.minFrustum); expect(gallery.radius).toBe(1.2);
  gallery.pan(20, -10);
  expect(gallery.radius).toBe(1.2); expect(CAMERA.minFrustum).toBe(1.5);
});

/**
 * `maxFrustum` — how far out the diorama can zoom — was cut to two-thirds of
 * its former 46 (2026-08-30, the "reduce max zoom" ruling). Pinned deliberately,
 * against the historical value, so a future change to the widest view is a
 * decision rather than a drift.
 */
describe('camera.maxFrustum', () => {
  it('is two-thirds of the pre-ruling ceiling of 46', () => {
    expect(CAMERA.maxFrustum).toBeCloseTo(46 * (2 / 3), 1);
    expect(CAMERA.maxFrustum).toBeLessThan(46);
  });
});

const map = generateMap(11, 'duel');
const period = wrapWidth(map);
const bounds = boardBounds(map);

/** A camera that knows about the board, so wrapping and clamping are live. */
function seated(): DioramaCamera {
  const camera = new DioramaCamera();
  camera.resize(1200, 800);
  camera.setBoard(bounds, period);
  return camera;
}

it.each([100, 0.01])('cancels a pan while further zoom at the limit leaves the camera still (%s)', factor => {
  const camera = seated();
  expect(camera.zoomByFactor(factor, 470, 180)).toBe(true);
  camera.panTo(camera.target.x + 4, camera.target.z + 4, true, 0);
  expect(camera.isPanning).toBe(true);
  const revision = camera.projectionRevision;
  const target = camera.target.clone();
  for (let i = 0; i < 48; i++) expect(camera.zoomByFactor(factor, 470, 180)).toBe(false);
  expect(camera.stepPan(CAMERA.panMs)).toBe(false);
  expect(camera.target).toEqual(target);
  expect(camera.projectionRevision).toBe(revision);
});

it('projects each wrap copy into the CSS viewport used for picking', () => {
  const view = seated();
  let revision = view.projectionRevision;
  view.panTo(period - 0.25, 10, false, 0);
  function check(width: number, height: number): void {
    expect(view.projectionRevision).toBeGreaterThan(revision);
    revision = view.projectionRevision;
    const points = [-period, 0, period].map(offset => new Vector3(0.25 + offset, 1.4, 10));
    // Callers retain both the badge centre and its rim while measuring a hit.
    const projected = points.map(point => view.projectPoint(point));
    points.forEach((point, index) => {
      const ndc = point.clone().project(view.camera);
      const screen = projected[index]!;
      expect(screen).toEqual({
        x: (ndc.x * 0.5 + 0.5) * Math.max(1, width),
        y: (-ndc.y * 0.5 + 0.5) * Math.max(1, height),
        ndcX: ndc.x,
        ndcY: ndc.y,
      });
      expect(view.groundAt(screen.x, screen.y, point.y).distanceTo(point)).toBeLessThan(1e-9);
    });
  }
  check(1200, 800);
  view.resize(853, 479);
  check(853, 479);
  view.pan(37, -21);
  check(853, 479);
  view.zoomByFactor(1.3, 247, 100);
  check(853, 479);
  expect(view.stepPan(0)).toBe(false);
  expect(view.projectionRevision).toBe(revision);
  view.frameCells({ minX: 10, maxX: 18, minZ: 8, maxZ: 14 }, true, 0);
  view.stepPan(CAMERA.panMs / 2);
  check(853, 479);
  view.resize(0, 0);
  check(0, 0);
});

/** The wrapped distance between two world x values, in either direction. */
function seamDistance(a: number, b: number): number {
  const raw = Math.abs(((a - b) % period + period) % period);
  return Math.min(raw, period - raw);
}

describe('DioramaCamera.panTo', () => {
  it('jumps immediately when asked not to animate', () => {
    const camera = seated();
    camera.panTo(12, 9, false, 0);
    expect(camera.isPanning).toBe(false);
    expect(camera.target.x).toBeCloseTo(12, 6);
    expect(camera.target.z).toBeCloseTo(9, 6);
  });

  it('jumps rather than tweening a distance nobody would see', () => {
    const camera = seated();
    camera.panTo(10, 10, false, 0);
    camera.panTo(10 + CAMERA.panSnapDistance / 2, 10, true, 0);
    expect(camera.isPanning).toBe(false);
  });

  it('eases to the destination and lands on it exactly', () => {
    const camera = seated();
    camera.panTo(6, 6, false, 0);
    camera.panTo(20, 14, true, 1000);
    expect(camera.isPanning).toBe(true);
    // The tween owns the target from here; nothing has moved yet.
    expect(camera.target.x).toBeCloseTo(6, 6);

    expect(camera.stepPan(1000 + CAMERA.panMs / 2)).toBe(true);
    const halfway = camera.target.x;
    expect(halfway).toBeGreaterThan(6);
    expect(halfway).toBeLessThan(20);

    // Sampled past the end: the final step lands on the destination, not on the
    // eased value of whatever frame happened to arrive last.
    expect(camera.stepPan(1000 + CAMERA.panMs * 1.7)).toBe(true);
    expect(camera.isPanning).toBe(false);
    expect(camera.target.x).toBeCloseTo(20, 6);
    expect(camera.target.z).toBeCloseTo(14, 6);
    // And an idle camera reports no frame to draw.
    expect(camera.stepPan(9999)).toBe(false);
  });

  it('crosses the seam the short way', () => {
    const camera = seated();
    // Just east of the origin, panning to just west of the far edge: the short
    // way is a few units backwards across the seam, not most of a map forwards.
    camera.panTo(1, 5, false, 0);
    const destination = period - 2;
    camera.panTo(destination, 5, true, 0);

    let previous = camera.target.x;
    let travelled = 0;
    for (let t = 16; t <= CAMERA.panMs + 16; t += 16) {
      camera.stepPan(t);
      travelled += seamDistance(camera.target.x, previous);
      previous = camera.target.x;
    }
    // Three hexes of travel, not most of the board.
    expect(travelled).toBeLessThan(period / 4);
    expect(seamDistance(camera.target.x, destination)).toBeCloseTo(0, 6);
  });

  it('keeps the zoom the player chose', () => {
    const camera = seated();
    const before = camera.radius;
    camera.panTo(18, 11, true, 0);
    camera.stepPan(CAMERA.panMs);
    expect(camera.radius).toBe(before);
  });

  it('yields to the player’s own hand', () => {
    const camera = seated();
    camera.panTo(4, 4, false, 0);
    camera.panTo(24, 12, true, 0);

    camera.pan(10, 10);
    expect(camera.isPanning).toBe(false);
    // The drag, not the abandoned tween, is what the target says.
    const dragged = camera.target.x;
    expect(camera.stepPan(CAMERA.panMs)).toBe(false);
    expect(camera.target.x).toBe(dragged);
  });

  it('is dropped by a re-frame of the whole board', () => {
    const camera = seated();
    camera.panTo(24, 12, true, 0);
    camera.frameBoard(bounds);
    expect(camera.isPanning).toBe(false);
  });
});

/**
 * `frameCells` — the "open a city" camera move: pan and zoom together, to a
 * small rectangle rather than the whole board.
 *
 * Three things about it are not exercised by anything above and are exactly
 * what could regress silently: the zoom actually tightens onto a small
 * rectangle (unlike `panTo`, which never touches it), the zoom-out ceiling it
 * is bounded by is the diorama's ordinary one rather than one `frameBoard`
 * raised, and the target lands biased off the rectangle's true centre so a
 * fixed-width panel would not cover it — never *on* the centre.
 */
describe('DioramaCamera.frameCells', () => {
  const rect: Bounds = { minX: 10, maxX: 13, minZ: 8, maxZ: 11 };

  it('jumps to a tightened zoom, biased off the rectangle centre', () => {
    const camera = seated();
    camera.panTo(0, 0, false, 0);
    const before = camera.radius;

    camera.frameCells(rect, false, 0);
    expect(camera.isPanning).toBe(false);
    // A three-unit rectangle needs far less frustum than the default zoom.
    expect(camera.radius).toBeLessThan(before);

    const centreX = (rect.minX + rect.maxX) / 2;
    const centreZ = (rect.minZ + rect.maxZ) / 2;
    // The camera looks along a fixed azimuth (see the module docblock), so
    // "biased" must move the target off centre in at least one axis — never
    // land exactly on it.
    const offCentre = Math.hypot(camera.target.x - centreX, camera.target.z - centreZ);
    expect(offCentre).toBeGreaterThan(0);
  });

  it('never raises the zoom-out ceiling the way frameBoard does', () => {
    const camera = seated();
    const ceiling = CAMERA.maxFrustum;
    // A rectangle far larger than the whole board would ask `frameBoard` for
    // a frustum past its ceiling; `frameCells` must clamp to it instead of
    // raising it.
    const huge: Bounds = { minX: -5000, maxX: 5000, minZ: -5000, maxZ: 5000 };
    camera.frameCells(huge, false, 0);
    expect(camera.radius).toBeCloseTo(ceiling, 6);

    // Proof the ceiling itself did not move: an ordinary `frameBoard` right
    // after still fits the real board at its own (much smaller) frustum,
    // which it could not if `frameCells` had left the ceiling raised to
    // whatever `huge` needed.
    camera.frameBoard(bounds);
    expect(camera.radius).toBeLessThan(ceiling);
  });

  it('eases the pan and the zoom together, landing exactly on both', () => {
    const camera = seated();
    camera.panTo(0, 0, false, 0);
    const startRadius = camera.radius;

    camera.frameCells(rect, true, 1000);
    expect(camera.isPanning).toBe(true);
    // The tween owns both from here; nothing has moved yet.
    expect(camera.target.x).toBeCloseTo(0, 6);
    expect(camera.radius).toBeCloseTo(startRadius, 6);

    expect(camera.stepPan(1000 + CAMERA.panMs / 2)).toBe(true);
    const midRadius = camera.radius;
    // Framing a tiny rectangle only ever zooms *in* from the default.
    expect(midRadius).toBeLessThan(startRadius);
    expect(midRadius).toBeGreaterThan(0);

    expect(camera.stepPan(1000 + CAMERA.panMs * 1.7)).toBe(true);
    expect(camera.isPanning).toBe(false);
    // Lands on the same answer the immediate jump would have given.
    const jumped = seated();
    jumped.panTo(0, 0, false, 0);
    jumped.frameCells(rect, false, 0);
    expect(camera.target.x).toBeCloseTo(jumped.target.x, 6);
    expect(camera.target.z).toBeCloseTo(jumped.target.z, 6);
    expect(camera.radius).toBeCloseTo(jumped.radius, 6);
  });

  it('is cancelled by the player’s own hand, like any other pan', () => {
    const camera = seated();
    camera.panTo(0, 0, false, 0);
    camera.frameCells(rect, true, 0);
    camera.pan(5, 5);
    expect(camera.isPanning).toBe(false);
    expect(camera.stepPan(CAMERA.panMs)).toBe(false);
  });
});

describe('DioramaCamera.openAt', () => {
  it('jumps straight to the point, never animating', () => {
    const camera = seated();
    camera.panTo(0, 0, false, 0);
    camera.openAt(9, 4);
    expect(camera.isPanning).toBe(false);
    expect(camera.target.x).toBeCloseTo(9, 6);
    expect(camera.target.z).toBeCloseTo(4, 6);
  });

  it('keeps the opening scale independent of the closest zoom', () => {
    const camera = seated();
    camera.openAt(0, 0);
    expect(camera.radius).toBeCloseTo(6.8);
    expect(camera.radius).toBe(CAMERA.openingFrustum);
    expect(camera.radius).toBeGreaterThan(CAMERA.minFrustum);
    expect(camera.radius).toBeLessThan(CAMERA.frustum);
  });

  it('is cancelled by the player’s own hand, like any other pan', () => {
    const camera = seated();
    camera.openAt(9, 4);
    camera.pan(5, 5);
    expect(camera.isPanning).toBe(false);
    expect(camera.stepPan(CAMERA.panMs)).toBe(false);
  });
});

describe('close zoom and city framing', () => {
  it('keeps the ground under the pointer when zoom also changes pitch', () => {
    const view = seated();
    view.openAt(12, 12);
    const cursor = [493, 205] as const;
    const anchor = view.groundAt(...cursor);
    view.setZoomPitch(radius => radius < 5 ? 34 : radius > 10 ? 68 : CAMERA.elevation);
    for (const [radius, angle] of [[3, 34], [15, 68], [6.8, CAMERA.elevation], [3, 34]] as const) {
      view.zoomByFactor(view.radius / radius, ...cursor);
      expect(view.elevationDegrees).toBe(angle);
      expect(view.groundAt(...cursor).distanceTo(anchor)).toBeLessThan(1e-9);
      view.pan(21, -32);
      const projected = view.projectPoint(anchor);
      expect(projected.x).toBeCloseTo(cursor[0] + 21, 7);
      expect(projected.y).toBeCloseTo(cursor[1] - 32, 7);
      view.pan(-21, 32);
    }
    view.frameCells({ minX: 8, maxX: 16, minZ: 8, maxZ: 16 }, false, 0);
    expect(view.elevationDegrees).toBe(34);
    view.setZoomPitch(null);
    expect(view.elevationDegrees).toBe(CAMERA.elevation);
  });

  it('keeps ground picking and dragging aligned at opening, close and city zoom', () => {
    const view = new DioramaCamera();
    view.resize(1200, 800);
    view.openAt(12, 10);
    const check = () => {
      const ground = new Vector3(view.target.x + 1.3, 0, view.target.z + 2.1);
      const screen = ground.clone().project(view.camera);
      const x = (screen.x + 1) * 600, y = (1 - screen.y) * 400;
      expect(view.groundAt(x, y).distanceTo(ground)).toBeLessThan(1e-9);
      view.pan(35, -24);
      const moved = ground.clone().project(view.camera);
      expect((moved.x + 1) * 600 - x).toBeCloseTo(35, 7);
      expect((1 - moved.y) * 400 - y).toBeCloseTo(-24, 7);
    };
    check();
    const anchor = view.groundAt(493, 205);
    view.zoomByFactor(100, 493, 205);
    expect(view.atClosestZoom).toBe(true);
    expect(view.groundAt(493, 205).distanceTo(anchor)).toBeLessThan(1e-9);
    check();
    view.frameCells({ minX: 10, maxX: 18, minZ: 8, maxZ: 14 }, false, 0);
    check();
  });

  it('fits the same work radius with or without motion, at the board pitch throughout', () => {
    const instant = seated(), animated = seated();
    const before = animated.camera.quaternion.clone();
    const region = { minX: 10, maxX: 18, minZ: 8, maxZ: 14 };
    instant.frameCells(region, false, 100);
    animated.frameCells(region, true, 100);
    expect(animated.isPanning).toBe(true);
    for (const t of [0, 0.25, 0.5, 1]) {
      animated.stepPan(100 + CAMERA.panMs * t);
      expect(animated.camera.quaternion.angleTo(before)).toBeCloseTo(0, 6);
      expect(animated.facing.angleTo(before)).toBeCloseTo(0, 6);
    }
    expect(animated.isPanning).toBe(false);
    expect(animated.radius).toBeCloseTo(instant.radius, 9);
    expect(animated.target.distanceTo(instant.target)).toBeLessThan(1e-9);
    expect(animated.eyeDirection.distanceTo(instant.eyeDirection)).toBeLessThan(1e-9);
  });
});

describe('board zoom pitch', () => {
  it('keeps the pointer anchored and rows moving in one direction through every stop', () => {
    const view = seated();
    view.setZoomPitch(deepTilt);
    view.openAt(12, 12);
    const cursor = [550, 360] as const;
    const anchor = view.groundAt(...cursor);
    const move = (radius: number) => view.zoomByFactor(view.radius / radius, ...cursor);
    move(CAMERA.minFrustum);
    let previous = Infinity;
    let previousPitch = view.elevationDegrees;
    for (let step = 0; step <= 240; step++) {
      const radius = CAMERA.minFrustum * (CAMERA.maxFrustum / CAMERA.minFrustum) ** (step / 240);
      move(radius);
      const spacing = Math.sin(view.elevationDegrees * Math.PI / 180) / view.radius;
      expect(spacing).toBeLessThan(previous);
      expect(view.elevationDegrees).toBeGreaterThanOrEqual(previousPitch);
      expect(view.groundAt(...cursor).distanceTo(anchor)).toBeLessThan(1e-8);
      previous = spacing;
      previousPitch = view.elevationDegrees;
    }
    for (const [radius, angle] of [[1.5, 35], [2.5, 35], [3, 36], [6.8, 50], [19, 78]] as const) {
      move(radius);
      expect(view.elevationDegrees).toBeCloseTo(angle);
    }
  });

  it('holds the angle to frame a city and resumes manual zoom without jumping', () => {
    const view = seated();
    view.setZoomPitch(deepTilt);
    for (const radius of [1.5, 23]) {
      view.zoomByFactor(view.radius / radius, 600, 400);
      const pitch = view.elevationDegrees;
      view.frameCells({ minX: 8, maxX: 16, minZ: 8, maxZ: 16 }, true, 0);
      view.stepPan(CAMERA.panMs);
      expect(view.elevationDegrees).toBe(pitch);
      view.zoomByFactor(radius === 1.5 ? .9999 : 1.0001, 600, 400);
      expect(Math.abs(view.elevationDegrees - pitch)).toBeLessThan(.05);
    }
    view.resetZoom();
    expect(view.elevationDegrees).toBeCloseTo(deepTilt(view.radius));
    view.openAt(10, 8);
    expect(view.elevationDegrees).toBe(CAMERA.elevation);
  });
});
