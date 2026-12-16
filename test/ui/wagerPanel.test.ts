/**
 * **One wager as a panel** (`src/ui/wagerPanel.ts`), the shared part of the
 * offer page and the Abacus page: where a figure sits on the track, who shows
 * on a track, what each page shows of the seat's own figure, and the parts of
 * a figure on the hover card.
 *
 * The rulings this holds (2026-11-27, `docs/flags.md`): a track shows a marker
 * only for a leader who has claimed that wager ("indicators should only appear
 * for those who have chosen the milestone"), labelled with the leader's name
 * and the milestone's figure and no "claims"; the seat's own fill shows on the
 * offer page for every wager and on the Abacus page only on its claimed wager.
 */

import { describe, expect, it } from 'vitest';

import { applyCommand } from '../../src/sim/commands';
import { foundCityAt } from '../../src/sim/cities';
import { WAGER_METRICS, type WagerCalibration } from '../../src/sim/wagerMilestoneData';
import { closeMilestoneAge, openMilestoneAge, wagerMetricNow } from '../../src/sim/wagerMilestones';
import { seatName } from '../../src/sim/leaderData';
import { newGame } from '../sim/newGameHelpers';
import { trackMarkers, trackScale, wagerFigure, wagerPanels, wagerParts } from '../../src/ui/wagerPanel';
import { milestoneUiState as board } from './milestoneHelpers';
import { uiSource } from './sourceHelpers';

/** A duel with every mark at `marks`, the second age dealt when `age` is two. */
function game(marks: [number, number, number], age: 1 | 2 = 2) {
  const rows = () => Object.fromEntries(WAGER_METRICS.map((id) => [id, marks]));
  const calibration = { weights: { perArmyStrength: 1, perDefeat: 1 }, marks: { 1: { score: marks }, 2: rows(), 3: rows(), 4: rows() } } as WagerCalibration;
  const state = newGame({
    seed: 14,
    sizeName: 'duel',
    players: [{ name: 'Human', color: 'red', isHuman: true }, { name: 'Bot', color: 'blue' }],
    wagerSetup: { mode: 'calibrated', calibration },
  });
  if (age === 2) openMilestoneAge(state, 2);
  return state;
}

describe('the track’s scale', () => {
  it('starts at nought when the figures are near it', () => {
    const scale = trackScale([40, 60, 85], [5, 48]);
    expect(scale.floor).toBe(0);
    expect(scale.at(0)).toBe(0);
    expect(scale.at(40)).toBeLessThan(scale.at(60));
    expect(scale.at(60)).toBeLessThan(scale.at(85));
    expect(scale.at(1e9)).toBe(100);
    expect(scale.at(-5)).toBe(0);
  });

  it('starts at a plain floor under the lowest figure when every figure is far from nought', () => {
    // The approved design's own example: a route wager at 31 with marks of 40,
    // 60 and 85 starts at 20.
    expect(trackScale([40, 60, 85], [31, 48]).floor).toBe(20);
    const scale = trackScale([1206, 1609, 2012], [1500, 1702]);
    expect(scale.floor).toBeGreaterThan(0);
    expect(scale.floor).toBeLessThanOrEqual(1206);
    expect(scale.floor % 100).toBe(0);
    expect(scale.at(scale.floor)).toBe(0);
  });

  it('writes a figure in full, never as 1.9k', () => {
    expect(wagerFigure(1900)).toBe('1,900');
    expect(wagerFigure(12.6)).toBe('13');
    expect(wagerFigure(1234567)).toBe('1,234,567');
  });
});

describe('who shows on a track', () => {
  const scale = trackScale([40, 60, 85], [10, 20, 80]);
  const claimant = (playerId: number, name: string, now: number, figure: number) => ({ playerId, name, ink: '#123456', you: playerId === 0, now, figure });

  it('labels each claimant with the leader’s name and the milestone it claimed, and no "claims"', () => {
    const [marker] = trackMarkers([claimant(1, 'Mansa Musa', 71, 60)], scale, false);
    expect(marker!.label).toBe('Mansa Musa · 60');
    expect(marker!.label).not.toContain('claim');
  });

  it('puts two near claimants on two rows, and hangs a label left near the track’s end', () => {
    const markers = trackMarkers([claimant(1, 'A', 20, 60), claimant(2, 'B', 22, 40), claimant(3, 'C', 80, 85)], scale, false);
    expect(markers.map((m) => m.row)).toEqual([0, 1, 0]);
    expect(markers[2]!.right).toBe(true);
    expect(markers[0]!.right).toBe(false);
  });

  it('alternates rows on a small panel', () => {
    const markers = trackMarkers([claimant(1, 'A', 10, 60), claimant(2, 'B', 80, 40)], scale, true);
    expect(markers.map((m) => m.row)).toEqual([0, 1]);
  });
});

describe('the panels on the offer page', () => {
  it('shows every wager large with the seat’s own fill, and nobody on a track before a claim', () => {
    const state = board();
    const before = JSON.stringify(state);
    const panels = wagerPanels(state, 0, { page: 'offer' });
    expect(panels).toHaveLength(3);
    expect(panels[2]!.metric).toBe('score');
    for (const panel of panels) {
      expect(panel.size).toBe('large');
      expect(panel.fill).not.toBeNull();
      expect(panel.markers).toEqual([]);
      expect(panel.pressable).toBe(true);
      expect(panel.milestones.map((m) => m.text)).toEqual(['100', '200', '300']);
      // Each mark pays one bead (the user, 2026-12-15).
      expect(panel.milestones.map((m) => m.beads)).toEqual([1, 1, 1]);
    }
    expect(JSON.stringify(state)).toBe(before);
  });

  it('shows a rival’s claim on that wager’s track alone, once it is made', () => {
    const state = board();
    expect(applyCommand(state, { type: 'chooseWager', playerId: 1, index: 1, age: 2 }).ok).toBe(true);
    const panels = wagerPanels(state, 0, { page: 'offer' });
    // The marker names the next mark the rival has not passed.
    expect(panels[1]!.markers.map((m) => m.label)).toEqual([`${seatName(state, 1)} · 100`]);
    expect(panels[0]!.markers).toEqual([]);
    expect(panels[2]!.markers).toEqual([]);
  });

  it('dresses the pressed wager as chosen and puts the seat on its track before Confirm', () => {
    const state = board();
    const panels = wagerPanels(state, 0, { page: 'offer', selected: { index: 0 } });
    expect(panels[0]!.dress).toBe('chosen');
    // The whole track is the seat's: every mark on it, and the marker at the next one.
    expect(panels[0]!.milestones.every((m) => m.mine)).toBe(true);
    expect(panels[0]!.markers.map((m) => [m.you, m.figure])).toEqual([[true, '100']]);
    expect(panels[1]!.dress).toBe('plain');
  });

  it('closes the other wagers once the seat has claimed, and nothing can be pressed', () => {
    const state = board();
    applyCommand(state, { type: 'chooseWager', playerId: 0, index: 2, age: 2 });
    const panels = wagerPanels(state, 0, { page: 'offer' });
    expect(panels.map((p) => p.dress)).toEqual(['closed', 'closed', 'chosen']);
    expect(panels.every((p) => !p.pressable)).toBe(true);
  });
});

describe('the panels on the Abacus page', () => {
  it('shows the claimed wager large with the seat’s fill, and the others small with no fill', () => {
    const state = board();
    applyCommand(state, { type: 'chooseWager', playerId: 0, index: 1, age: 2 });
    applyCommand(state, { type: 'chooseWager', playerId: 1, index: 0, age: 2 });
    const panels = wagerPanels(state, 0, { page: 'abacus' });
    expect(panels.map((p) => p.size)).toEqual(['small', 'large', 'small']);
    expect(panels[1]!.fill).not.toBeNull();
    expect(panels[0]!.fill).toBeNull();
    expect(panels[2]!.fill).toBeNull();
    // A marker for every claimant of the wager and for no one else.
    expect(panels[1]!.markers.map((m) => m.playerId)).toEqual([0]);
    expect(panels[0]!.markers.map((m) => m.playerId)).toEqual([1]);
    expect(panels[2]!.markers).toEqual([]);
    expect(panels.every((p) => !p.pressable)).toBe(true);
  });

  it('shows all three small and none filled before the seat claims', () => {
    const panels = wagerPanels(board(), 0, { page: 'abacus' });
    expect(panels.every((p) => p.size === 'small' && p.fill === null)).toBe(true);
  });

  it('shows a claim kept once its milestone is reached, with its tray emptied onto the rod', () => {
    const state = game([1, 2, 3]);
    applyCommand(state, { type: 'chooseWager', playerId: 0, index: 2, age: 2 });
    const claimed = wagerPanels(state, 0, { page: 'abacus' }).find((p) => p.size === 'large')!;
    expect(claimed.outcome).toBe('kept');
    expect(claimed.note).toContain(`Reached on turn ${state.turn}.`);
    expect(claimed.milestones.every((m) => m.off)).toBe(true);
  });

  it('shows a claim lost when the age closes short of it, and the claim cleared', () => {
    const state = game([1e6, 2e6, 3e6]);
    applyCommand(state, { type: 'chooseWager', playerId: 0, index: 2, age: 2 });
    closeMilestoneAge(state);
    const claimed = wagerPanels(state, 0, { page: 'abacus' }).find((p) => p.size === 'large')!;
    expect(claimed.outcome).toBe('lost');
    expect(claimed.note).toContain('The age closed.');
    expect(claimed.milestones[2]!.off).toBe(true);
    // The parts belong to an open age; a closed one shows its closing figure.
    expect(claimed.card.parts).toBeNull();
  });

  it('shows the first age’s one score panel, filled, with each passed mark’s tray empty', () => {
    const state = game([1, 2, 1e9], 1);
    const panels = wagerPanels(state, 0, { page: 'abacus' });
    expect(panels).toHaveLength(1);
    expect(panels[0]!.metric).toBe('score');
    expect(panels[0]!.size).toBe('large');
    expect(panels[0]!.fill).not.toBeNull();
    expect(panels[0]!.milestones.map((m) => m.off)).toEqual([true, true, false]);
    expect(panels[0]!.milestones.map((m) => m.beads)).toEqual([1, 1, 1]);
    expect(panels[0]!.note).toBe('You have passed two of three.');
  });
});

describe('the hover card', () => {
  it('says what counts, and its parts add up to the simulation’s reading of every wager', () => {
    const state = game([100, 200, 300]);
    const settler = state.units.find((unit) => unit.ownerId === 0 && unit.type === 'settler')!;
    foundCityAt(state, 0, state.map.tiles.find((tile) => tile.col === settler.col && tile.row === settler.row)!);
    for (const metric of WAGER_METRICS) {
      const parts = wagerParts(state, 0, metric);
      if (parts === null) continue;
      const sum = parts.reduce((total, part) => total + part.value, 0);
      expect(sum, metric).toBeCloseTo(wagerMetricNow(state, 0, metric), 6);
      for (const part of parts) expect(part.label.length, metric).toBeGreaterThan(0);
    }
    // The four counters and the improved hexes keep only a total: no stand-in parts.
    for (const metric of ['scienceCulture', 'faithGold', 'purchases', 'buildings', 'improvements'] as const) {
      expect(wagerParts(state, 0, metric), metric).toBeNull();
    }
    const panel = wagerPanels(state, 0, { page: 'offer' })[2]!;
    expect(panel.card.counts.length).toBeGreaterThan(0);
    expect(panel.card.when).toContain('every turn');
  });

  it('opens on hover and on focus, from the name, in the stylesheet', () => {
    const css = uiSource('wagerPages.css');
    expect(css).toContain('.wp-id:hover .wp-card');
    expect(css).toContain('.wp-id:focus-within .wp-card');
    expect(uiSource('wagerPanel.ts')).toContain("id.tabIndex = 0;");
  });
});

describe('the frame', () => {
  it('is the Census scroll’s and the Rites tab’s ornament: the card corners’ marks as masks', () => {
    const panel = uiSource('wagerPanel.ts');
    expect(panel).toContain("orderFaceMarkUri('star')");
    expect(panel).toContain("orderFaceMarkUri('sun')");
    expect(panel).toContain("orderFaceMarkUri('moon')");
    const css = uiSource('wagerPages.css');
    for (const mark of ['var(--plate-star)', 'var(--plate-sun)', 'var(--plate-moon)']) expect(css).toContain(mark);
  });

  it('moves nothing for ever: no endless animation and no filter over the page', () => {
    const css = uiSource('wagerPages.css');
    expect(css).not.toContain('infinite');
    expect(css).not.toMatch(/(^|[^-])filter:/m);
    expect(css).not.toContain('backdrop-filter');
  });
});
