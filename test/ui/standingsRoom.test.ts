import { afterEach, expect, it, vi } from 'vitest';
import { Group, PerspectiveCamera, Scene } from 'three';
import { FakeDom } from './keywordCardsHelpers';
import { newGame } from '../sim/newGameHelpers';
import { rosterFor } from '../../src/ui/gameSetup';
import { victoryPage } from '../../src/ui/victoryScreen';
// @ts-expect-error The live room is JavaScript.
import { comparison } from '../../mockups/court-rooms/comparison';

// Keep the real Three scene graph. The painted frame needs a browser canvas.
vi.mock('../../mockups/court-rooms/scoreFrame', () => ({
  scoreFrame(camera: PerspectiveCamera) {
    camera.add(new Group());
    return { tracks: vi.fn(), move: vi.fn(), hide: vi.fn() };
  },
}));

afterEach(() => vi.unstubAllGlobals());

it('keeps the score board in the visible hall when Standings reopens in a new scene', () => {
  const { document, window } = new FakeDom();
  vi.stubGlobal('document', document);
  vi.stubGlobal('innerWidth', window.innerWidth);
  vi.stubGlobal('innerHeight', window.innerHeight);
  const camera = new PerspectiveCamera();
  const board = comparison(document.body, camera, vi.fn(), vi.fn(), vi.fn());
  const state = newGame({ seed: 4, sizeName: 'duel', players: rosterFor(2), barbarians: true });
  function open(hall: Scene) {
    const page = victoryPage(state, 0);
    for (const column of page.columns) Object.assign(column, { portrait: { src: '' }, face: { x: 0.5, y: 0.5 } });
    board.read(page, 0);
    board.move(hall, 1, 0, true);
  }

  const first = new Scene();
  open(first);
  const frame = camera.children[0];
  expect(first.getObjectById(frame.id)).toBe(frame);
  board.hide();
  const second = new Scene();
  // The banners appear before the player opens the comparison.
  board.move(second, 0, 0, true);
  expect(camera.parent).toBe(second);
  open(second);
  expect(second.getObjectById(frame.id)).toBe(frame);
  expect(first.getObjectById(frame.id)).toBeUndefined();
  expect(camera.children).toHaveLength(1);
});
