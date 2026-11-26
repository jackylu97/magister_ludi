import { milestoneUiState as board } from './milestoneHelpers';
import { describe, expect, it } from 'vitest';
import {
  wagerBoards,
  wagerFigure,
  wagerTrackFraction,
} from '../../src/ui/wagerSheet';

import { applyCommand } from '../../src/sim/commands';


describe('milestone standings', () => {
  it('shows the current shared goals and leaves the state unchanged', () => {
    const state = board();
    const before = JSON.stringify(state);
    const boards = wagerBoards(state, 0);
    expect(boards).toHaveLength(3);
    expect(boards[2]!.face.id).toBe('score');
    for (const row of boards) {
      expect(row.face.bar).toBe(200);
      expect(row.rows).toHaveLength(2);
      expect(row.rows.every((seat) => Number.isFinite(seat.at))).toBe(true);
    }
    expect(JSON.stringify(state)).toBe(before);
  });
  it('shows only the local choice, with its chosen target', () => {
    const state = board();
    expect(applyCommand(state, { type: 'chooseWager', playerId: 0, index: 2, mark: 2, age: 2 }).ok).toBe(true);
    expect(wagerBoards(state, 0)[2]!.face).toMatchObject({ staked: true, bar: 300 });
    expect(wagerBoards(state, 1).every((row) => !row.face.staked)).toBe(true);
  });
  it('has no standings without calibrated wagers', () => {
    const state = board();
    delete state.wagerBook;
    expect(wagerBoards(state, 0)).toEqual([]);
  });
  it('clamps progress and preserves fractional target precision', () => {
    expect(wagerTrackFraction(-2, 10)).toBe(0);
    expect(wagerTrackFraction(12, 10)).toBe(1);
    expect(wagerTrackFraction(3, 0)).toBe(0);
    expect(wagerTrackFraction(3, 10)).toBe(0.3);
    expect(wagerFigure(2.46, 2.5)).toBe('2.5');
    expect(wagerFigure(2.46, 3)).toBe('2');
  });
});
