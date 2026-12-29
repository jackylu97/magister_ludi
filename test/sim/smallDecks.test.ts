/**
 * The small playtest set (`GameConfig.smallDecks`, `OrderDef.small`). The card
 * lists are `docs/plans/small-decks-lists-2026-12-13.md`.
 */
import { describe, expect, it } from 'vitest';

import { type Game } from '../../src/sim/game';
import { type GameConfig, normalizeConfig } from '../../src/sim/state';
import { eligibleFor } from '../../src/sim/statecraft/draft';
import { neverSeatedError } from '../../src/sim/statecraft/council';
import { type DeckId, DECK_IDS, ORDER_IDS, SMALL_SET_ORDER_IDS, orderDef, orderFitsSlot, orderType } from '../../src/sim/statecraftData';
import { createGame } from './newGameHelpers';

function duel(decks: DeckId[], smallDecks: boolean): Game {
  const config: GameConfig = {
    seed: 7,
    sizeName: 'duel',
    players: [
      { name: 'Ada', color: '#d4502e', isHuman: true, decks },
      { name: 'Bors', color: '#3a7fe8' },
    ],
    ...(smallDecks ? { smallDecks: true } : {}),
  };
  return createGame(config);
}

describe('the small decks option', () => {
  it('deals only rows marked small when it is on', () => {
    const game = duel(['magisterial', 'commerce'], true);
    const pool = eligibleFor(game.state, game.state.players[0]!);
    expect(pool.length).toBeGreaterThan(0);
    for (const id of pool) expect(orderDef(id).small, id).toBe(true);
  });

  it('deals unmarked rows too when it is off', () => {
    const game = duel(['magisterial', 'commerce'], false);
    const pool = eligibleFor(game.state, game.state.players[0]!);
    expect(pool.some((id) => orderDef(id).small !== true)).toBe(true);
    expect(game.state.smallDecks).toBeUndefined();
  });

  it('writes no key for a game with the full decks', () => {
    const base = { seed: 1, sizeName: 'duel', players: [] };
    expect('smallDecks' in normalizeConfig({ ...base, smallDecks: false })).toBe(false);
    expect(normalizeConfig({ ...base, smallDecks: true }).smallDecks).toBe(true);
  });

  it('gives every deck some small cards in every tier from 0 to 4', () => {
    for (const deck of DECK_IDS) {
      for (let band = 0; band <= 4; band++) {
        const rows = [...ORDER_IDS, ...SMALL_SET_ORDER_IDS].filter((id) => {
          const def = orderDef(id);
          return def.small === true && def.retired !== true && def.band === band && def.decks?.length === 1 && def.decks[0] === deck;
        });
        expect(rows.length, `${deck} tier ${band}`).toBeGreaterThanOrEqual(3);
      }
    }
  });

  it('offers a seatable Order of each type for every deck pair at each ordinary tier', () => {
    // Devotion and Magisterial used to offer no Military Order at Tier IV.
    // Reuse one opening position since only the decks and draft tier vary.
    const { state } = duel(['devotion', 'magisterial'], true);
    const player = state.players[0]!;
    for (const [i, first] of DECK_IDS.entries()) {
      for (const second of DECK_IDS.slice(i + 1)) {
        player.decks = [first, second];
        for (let tier = 0; tier <= 4; tier++) {
          const pool = eligibleFor(state, player, tier)
            .filter(id => neverSeatedError(player.statecraft, id) === null);
          const types = new Set(pool.map(orderType));
          for (const type of ['military', 'economic', 'civic'] as const) {
            expect(types, `${first} + ${second} at tier ${tier}`).toContain(type);
          }
        }
      }
    }
  });

  it('keeps Dominion rewards for Civic and Economic chairs alongside Military Orders', () => {
    for (const id of [
      'smallTheCapturedArms', 'smallTheWarHallSchools', 'theCaptiveCraftsmen',
      'smallThePacifiedMarches', 'smallTheRegimentalSchools', 'theFortressAcademies',
    ] as const) {
      expect(orderType(id), id).toBe('civic');
    }
    expect(orderType('smallDominionTheGeneralStaff')).toBe('economic');
    expect(orderFitsSlot('martialLaw', 'military')).toBe(true);
    expect(orderFitsSlot('martialLaw', 'civic')).toBe(false);
    expect(orderFitsSlot('martialLaw', 'wildcard')).toBe(true);
  });

  it('marks no retired row', () => {
    for (const id of ORDER_IDS) {
      const def = orderDef(id);
      if (def.small === true) expect(def.retired, id).not.toBe(true);
    }
  });
});
