/** Opening a city should not cost a second scene rebuild after founding. */
import { describe, expect, it, vi } from 'vitest';
import { DirectionalLight, Object3D, OrthographicCamera, Scene, type WebGLRenderer } from 'three';

// @ts-expect-error The browser helper is JavaScript, with no standalone declaration.
import { createCounterShadows, separatePaintedShadows } from '../../src/render3d/paintedShadows.js';
import { DioramaCamera } from '../../src/render3d/camera3d';
import { deepTilt } from '../../src/render3d/zoomPitch';
import { CityFocusVignette } from '../../src/render3d/vignette3d';
import { VIEW3D } from '../../src/render3d/lookData';
import { Renderer3D } from '../../src/render3d/renderer3d';
import { signCities, signCityCells, signTerritory } from '../../src/render3d/cities3d';
import { signImprovements, signImprovedCells } from '../../src/render3d/improvements3d';
import { signRoadCells } from '../../src/render3d/roads3d';
import { signSites } from '../../src/render3d/sites3d';
import { signUnits } from '../../src/render3d/pieces';
import { signFeatureCells } from '../../src/render3d/board3d';
import { createMap } from '../../src/sim/map';
import { createUnit } from '../../src/sim/state';
import { foundCityAt } from '../../src/sim/cities';
import { resetVisibility } from '../../src/sim/visibility';
import { newGame } from '../sim/newGameHelpers';

const CAMERA = VIEW3D.camera;
const GOLDEN: [number, number, number] = [.55, .85, -.35];

/** The counter gate over a real light, as `paintedShadows.test.ts` drives it. */
function counterGate() {
  const light = new DirectionalLight();
  const renderer = { shadowMap: { needsUpdate: false } } as unknown as WebGLRenderer;
  return { light, gate: createCounterShadows(renderer, light, VIEW3D.painted.shadows.counterCoverage) };
}

describe('shadows during city framing', () => {
  it.each([
    [1280, 800, 1, false],
    [800, 1280, 1, false],
    [1280, 800, .25, true],
  ] as const)('refits once at %ix%i for a work radius of %f', (width, height, span, closest) => {
    const view = new DioramaCamera();
    view.resize(width, height);
    const { gate } = counterGate();
    const update = () => gate.update(view.target, view.shadowRadius, GOLDEN, view.shadowReach);
    expect(update()).toBe(true);
    // A one-unit radius now fits above the new limit. The quarter-unit
    // case still checks the clamp at the closest zoom.
    view.frameCells({ minX: -span, maxX: span, minZ: -span, maxZ: span }, true, 0);
    // The shadow box covers both zoom endpoints for the entire move.
    // A wider fit grows it once at departure, a narrower one shrinks it on arrival.
    let renders = 0;
    for (let frame = 0; frame <= 20; frame++) {
      view.stepPan(CAMERA.panMs * frame / 20);
      renders += Number(update());
    }
    expect(renders).toBe(1);
    expect(view.atClosestZoom).toBe(closest);
    expect(update()).toBe(false);
  });
  it('keeps the shadow box steady while framing a city from Detail zoom', () => {
    const view = new DioramaCamera();
    view.resize(1280, 800);
    view.setZoomPitch(deepTilt);
    view.zoomByFactor(100, 640, 400);
    const { gate } = counterGate();
    const update = () => gate.update(view.target, view.shadowRadius, GOLDEN, view.shadowReach);
    expect(update()).toBe(true);
    view.frameCells({ minX: -4, maxX: 4, minZ: -4, maxZ: 4 }, true, 0);
    let renders = 0;
    for (let frame = 0; frame <= 20; frame++) {
      view.stepPan(CAMERA.panMs * frame / 20);
      renders += Number(update());
      expect(gate.boxExtent).toBeGreaterThanOrEqual(view.groundReach);
    }
    expect(renders).toBe(1);
  });
});

describe('the static sun across a founding', () => {
  it('bakes once however many hexes the town cleared', () => {
    const scene = new Scene(), camera = new OrthographicCamera();
    camera.layers.enable(2);
    const ground = new Object3D(); ground.layers.set(0); ground.castShadow = true; scene.add(ground);
    const sun = new DirectionalLight(), counters = new DirectionalLight();
    sun.shadow.autoUpdate = false; sun.shadow.needsUpdate = false;
    let bakes = 0;
    const map = {
      enabled: true, autoUpdate: false, needsUpdate: false,
      render(lights: DirectionalLight[], _world?: Scene, _eye?: OrthographicCamera): void {
        if (!this.enabled || (!this.autoUpdate && !this.needsUpdate)) return;
        for (const light of lights) {
          if (!light.shadow.autoUpdate && !light.shadow.needsUpdate) continue;
          if (light === sun) bakes++;
          light.shadow.needsUpdate = false;
        }
        this.needsUpdate = false;
      },
    };
    const controller = separatePaintedShadows({ shadowMap: map }, sun, counters) as { bakes: number };
    // What a founding does: the town's own hex, its clutter, and every wood the
    // sweep finds felled, each through the one invalidation seam.
    const invalidate = (): void => { sun.shadow.needsUpdate = true; map.needsUpdate = true; };
    for (let cell = 0; cell < 19; cell++) invalidate();
    map.render([sun, counters], scene, camera);
    expect(controller.bakes).toBe(1);
    expect(bakes).toBe(1);
    // And the eased frames behind it bake nothing at all.
    for (let frame = 0; frame < 20; frame++) map.render([sun, counters], scene, camera);
    expect(controller.bakes).toBe(1);
  });
});

// --- the sweep ---------------------------------------------------------------

/**
 * A renderer standing on its own prototype, with every layer a counter — the
 * fixture `paintedUpdateScope.test.ts` uses, plus the camera and the wash, which
 * a founding reaches and a march does not.
 */
function sweepFixture() {
  const state = newGame({ seed: 7, sizeName: 'duel', players: [
    { name: 'A', color: '#ac3333', isHuman: true }, { name: 'B', color: '#3344ac', isHuman: true }] });
  state.map = createMap({ width: 12, height: 8, terrain: 'grassland' });
  state.units = []; state.cities = []; state.camps = []; state.tileOwner = Array(96).fill(null);
  resetVisibility(state); state.visibility[0]!.fill(2);
  createUnit(state, 0, 'settler', 2, 2);
  foundCityAt(state, 0, state.map.tiles[5 * 12 + 8]!);
  state.visibility[0]!.fill(2);

  const signatures = { units: () => signUnits(state, 0), cities: signCities, territory: signTerritory,
    improvements: signImprovements, roads: signRoadCells, sites: signSites };
  const calls = Object.fromEntries(Object.keys(signatures).map(key => [key, vi.fn()])) as
    Record<keyof typeof signatures, ReturnType<typeof vi.fn>>;
  const lens = vi.fn(), overlays = vi.fn();
  const view = new DioramaCamera();
  view.resize(1280, 800);
  const data: Record<string, unknown> = {
    state, map: state.map, fogSeat: 0, visibilitySignatures: null, paintedBoard: null,
    paintedWorks: null, paintedCities: null, paintedLook: null, paintedSites: null,
    paintedRoads: null, paintedTerritory: null,
    // Include the resource layer in the stationary board check.
    lensView: { mode: 'none', yields: false, resources: true }, religionSignature: 0,
    clearedCitiesSignature: signCityCells(state), clearedImprovementsSignature: signImprovedCells(state),
    clearedFeaturesSignature: signFeatureCells(state.map),
    applyFog: () => ({ tiles: 0 }), applyReveal: () => null, reveal: null,
    setHoveredUnitId: vi.fn(), rebuildOverlays: overlays, rebuildLens: lens,
    cityBannerAnchors: new Map(), clearGround: vi.fn(),
    view, vignette: new CityFocusVignette(), invalidate: vi.fn(), redraw: vi.fn(),
  };
  const runtime = Object.assign(Object.create(Renderer3D.prototype), data) as Renderer3D;
  for (const [key, sign] of Object.entries(signatures)) Object.assign(runtime, {
    [`rebuild${key[0]!.toUpperCase()}${key.slice(1)}`]: (shadowChanged?: boolean) => {
      calls[key as keyof typeof signatures](shadowChanged);
      Object.assign(runtime, { [`${key}Signature`]: sign(runtime.getGameState()!, 0) });
    },
  });
  runtime.setGameState(state);
  for (const call of [...Object.values(calls), lens, overlays]) call.mockClear();
  return { state, runtime, view, calls, lens, overlays };
}

describe('the town screen the founding opens', () => {
  it.each([true, false])('keeps pitch and existing layers on open and close (animate=%s)', animate => {
    const { runtime, state, view, calls, lens } = sweepFixture();
    const orientation = view.camera.quaternion.clone();
    for (const cell of [{ col: 8, row: 5 }, null]) {
      runtime.setCityFocus(cell, animate);
      // Replacing the state always refreshes an active resource lens.
      // Check that the focus change itself doesn't request a separate one.
      expect(lens).not.toHaveBeenCalled();
      runtime.setGameState(state);
      lens.mockClear();
      expect(view.isPanning).toBe(false);
      expect(view.camera.quaternion.angleTo(orientation)).toBeCloseTo(0, 6);
      for (const call of Object.values(calls)) expect(call).not.toHaveBeenCalled();
    }
  });
});
