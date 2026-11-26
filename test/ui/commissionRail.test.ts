/**
 * The commission chips and card counters (batch C). No jsdom in this suite
 * (see `holdingsRail.test.ts`), so the pure halves are exercised against a
 * real game and the mounting is read from the sources:
 *
 *   1. **what the chips say** — one for each open commission held, in
 *      collection order and with no chair needed, the count in words, a ring
 *      that fills, "Fulfilled · reward paid" on the turn after the goal is met
 *      and nothing the turn after that;
 *   2. **the card counter** — the same counters the chip prints;
 *   3. **where it is mounted** — under the empire panel, at most four chips
 *      (three on a short window) and then "+N more", never in the top bar,
 *      and disposed through `gameDisposers` (batch UX3).
 */

import { describe, expect, it } from 'vitest';
import { uiSource } from './sourceHelpers';
import { createGame } from '../sim/newGameHelpers';

import { settleCampBounty } from '../../src/sim/camps';
import { runCommissions } from '../../src/sim/commissions';
import { type GameState, bumpRevision, playerById } from '../../src/sim/state';
import type { OrderId } from '../../src/sim/statecraftData';
import {
  CHIP_CAP,
  CHIP_HEIGHT_PX,
  FULFILLED_WORDS,
  SHORT_WINDOW_CHIP_CAP,
  SHORT_WINDOW_PX,
  capChips,
  chipCap,
  chipCountWords,
  chipName,
  chipRing,
  chipsFingerprint,
  commissionChips,
  moreWords,
} from '../../src/ui/commissionRail';
import { commissionCounters, commissionStanding } from '../../src/ui/commissionGoal';
import { counterFigure } from '../../src/ui/goalCounter';
import { found } from '../sim/statecraftHelpers';

const FRONTIER = 'dominionClearTheFrontier' as OrderId;
const STRONGROOM = 'theStrongroom' as OrderId;

function solo(): GameState {
  return createGame({
    seed: 5,
    sizeName: 'duel',
    players: [{ name: 'Ada', color: '#d4502e', isHuman: true }],
    barbarians: true,
  }).state;
}

function hold(state: GameState, id: OrderId): void {
  const player = playerById(state, 0)!;
  if (!player.statecraft.orders.includes(id)) player.statecraft.orders.push(id);
  bumpRevision(state);
}

function clearCamp(state: GameState): void {
  const unit = state.units.find((u) => u.ownerId === 0)!;
  settleCampBounty(state, 0, { col: unit.col, row: unit.row });
}

describe('the chips', () => {
  it('show nothing with no open commission', () => {
    const state = solo();
    expect(commissionChips(state, 0)).toEqual([]);
  });

  it('show one chip per open commission, in collection order, with the count in words', () => {
    const state = solo();
    found(state, 0);
    hold(state, FRONTIER);
    hold(state, STRONGROOM);
    clearCamp(state);
    // A quarter of The Strongroom's goal, which is 1,500 gold since Commerce
    // batch T1.
    playerById(state, 0)!.gold = 375;
    const chips = commissionChips(state, 0);
    expect(chips.map((chip) => chip.card)).toEqual([FRONTIER, STRONGROOM]);
    expect(chips[0]!.name).toBe('Clear the Frontier');
    // The A3 face's ink and suit (batch C1): Clear the Frontier is a Dominion
    // commission, typed Wildcard on its deck's sheet. The Strongroom is typed
    // Wildcard on the Commerce sheet since batch T1.
    expect(chips[0]!.ink).toBe('wildcard');
    expect(chips[0]!.suits).toEqual(['swords']);
    expect(chips[1]!.ink).toBe('wildcard');
    expect(chips[1]!.suits).toEqual(['coins']);
    expect(chipCountWords(chips[0]!)).toBe('1 / 2 camps cleared');
    expect(chipRing(chips[0]!)).toBe(50);
    expect(chipCountWords(chips[1]!)).toBe('375 / 1500 gold in the treasury');
    expect(chipRing(chips[1]!)).toBe(25);
  });

  it('shows open progress without a chair', () => {
    const state = solo();
    found(state, 0);
    hold(state, FRONTIER);
    clearCamp(state);
    expect(commissionChips(state, 0).map(chip => chip.card)).toEqual([FRONTIER]);
    expect(commissionCounters(state, 0, FRONTIER).map(counterFigure)).toEqual(['1 / 2']);
  });

  it('read "Fulfilled · reward paid" the turn after the goal is met, and are gone after that', () => {
    const state = solo();
    found(state, 0);
    hold(state, FRONTIER);
    clearCamp(state);
    clearCamp(state);
    runCommissions(state);
    // The resolution has run; the turn moves on as `applyEndTurn` moves it.
    state.turn += 1;
    const chips = commissionChips(state, 0);
    expect(chips).toHaveLength(1);
    expect(chips[0]!.fulfilled).toBe(true);
    expect(chipCountWords(chips[0]!)).toBe(FULFILLED_WORDS);
    expect(FULFILLED_WORDS).toBe('Fulfilled · reward paid');
    expect(chipRing(chips[0]!)).toBe(100);
    expect(commissionStanding(state, 0, FRONTIER)).toBe('fulfilled');
    state.turn += 1;
    expect(commissionChips(state, 0)).toEqual([]);
  });

  it('fingerprint the count, the seat and the fulfilment', () => {
    const state = solo();
    found(state, 0);
    hold(state, FRONTIER);
    const before = chipsFingerprint(commissionChips(state, 0), 0);
    expect(chipsFingerprint(commissionChips(state, 0), 1)).not.toBe(before);
    clearCamp(state);
    expect(chipsFingerprint(commissionChips(state, 0), 0)).not.toBe(before);
  });

  it('strip the "Commission:" prefix from a chip’s name only', () => {
    expect(chipName('Commission: Clear the Frontier')).toBe('Clear the Frontier');
    expect(chipName('The Strongroom')).toBe('The Strongroom');
  });
});

describe('the cap', () => {
  it('shows at most four chips, and three on a window under 720 px tall (spec §6 and §10)', () => {
    expect(CHIP_CAP).toBe(4);
    expect(SHORT_WINDOW_CHIP_CAP).toBe(3);
    expect(SHORT_WINDOW_PX).toBe(720);
    expect(chipCap(900)).toBe(4);
    expect(chipCap(720)).toBe(4);
    expect(chipCap(719)).toBe(3);
  });

  it('reads the chip’s drawn height: a taller chip of a large window needs a taller window for four', () => {
    expect(CHIP_HEIGHT_PX).toBe(38);
    expect(chipCap(720, 38)).toBe(4);
    // 42.75 px is the chip at the large window's 18 px base: four chips are
    // 19 px taller, so a window is short until 739 px.
    expect(chipCap(738, 42.75)).toBe(3);
    expect(chipCap(739, 42.75)).toBe(4);
    // A chip no taller than the base height never moves the line.
    expect(chipCap(720, 30)).toBe(4);
  });

  it('folds a fifth chip or more into one “+N more” line', () => {
    const five = ['a', 'b', 'c', 'd', 'e'];
    expect(capChips(five, 4)).toEqual({ shown: ['a', 'b', 'c', 'd'], more: 1 });
    expect(capChips(five, 3)).toEqual({ shown: ['a', 'b', 'c'], more: 2 });
    expect(moreWords(2)).toBe('+2 more');
  });

  it('draws no “+N more” line at or under the cap', () => {
    expect(capChips(['a', 'b', 'c', 'd'], 4)).toEqual({ shown: ['a', 'b', 'c', 'd'], more: 0 });
    expect(capChips([], 4)).toEqual({ shown: [], more: 0 });
  });

  it('opens Statecraft from the “+N more” line, and re-reads the cap with the window’s height', () => {
    const rail = uiSource('commissionRail.ts');
    expect(rail).toContain("button.addEventListener('click', () => openAll());");
    expect(rail).toContain('const cap = chipCap(window.innerHeight, drawnChip > 0 ? drawnChip : CHIP_HEIGHT_PX);');
    expect(rail).toContain("const drawnChip = list.querySelector<HTMLElement>('.commission-chip')?.offsetHeight ?? 0;");
    expect(rail).toContain('cap === drawnCap');
    expect(uiSource('main.ts')).toContain('openAll: () => statecraft?.open(),');
  });
});

describe('where the chips live', () => {
  it('mounts the rail after the corner panel, registers its disposer, and redraws with the HUD', () => {
    const main = uiSource('main.ts');
    expect(main).toContain('else empireCornerEl.after(commissionRail.root);');
    expect(main).toContain('gameDisposers.push(() => commissionRail?.dispose());');
    expect(main).toContain('commissionRail?.render();');
    expect(main).toContain('openAt: (card) => statecraft?.openAt(card),');
  });

  it('hangs under the empire panel, as wide as it, and hides with the left column', () => {
    const css = uiSource('style.css');
    const rail = css.slice(css.indexOf('\n#hud-commissions {'));
    const body = rail.slice(0, rail.indexOf('}'));
    // The panel's bottom (12px under the bar) plus 8px, 16px from the left,
    // and 8px between chips: the corner panel board's spacing (batch SS2b).
    expect(body).toContain('top: calc(var(--topbar-h) + 12px + var(--empire-panel-h) + 8px);');
    expect(body).toContain('left: 16px;');
    // As wide as the card above them, which grows with a long figure (Quiet
    // Table, fourth pass, frame 7): its drawn width, with the floor as default.
    expect(body).toContain('width: var(--empire-corner-w, var(--empire-panel-w));');
    expect(uiSource('empireDrawer.ts')).toContain("setProperty('--empire-corner-w'");
    // 38 px at the type scale's 16 px base, growing with the type.
    expect(css).toContain('--commission-chip-h: calc(var(--scale-0) * 2.375);');
    expect(css).toContain('--commission-chip-gap: 8px;');
    expect(css).toContain('body:has(.city-mode:not([hidden])) #hud-commissions,');
    // Nothing moves down by the chips' height any more: the column below them
    // is empty.
    expect(css).not.toContain('--hud-commissions-h');
    expect(uiSource('commissionRail.ts')).not.toContain('--hud-commission-count');
  });

  it('opens each chip’s detail card to its right, 260 px wide at the type scale’s base', () => {
    const css = uiSource('style.css');
    const pop = css.slice(css.indexOf('\n.commission-pop {'));
    const body = pop.slice(0, pop.indexOf('}'));
    expect(body).toContain('left: calc(100% + 8px);');
    // 16 px times 16.25 is 260 px; it grows with the type on a large window.
    expect(body).toContain('width: calc(var(--scale-0) * 16.25);');
  });

  it('puts nothing in the top bar', () => {
    expect(uiSource('topBar.ts')).not.toContain('commission');
  });

  it('listens only on its own chips, never on the window or the document', () => {
    const rail = uiSource('commissionRail.ts');
    expect(rail).not.toContain('window.addEventListener');
    expect(rail).not.toContain('document.addEventListener');
  });
});
