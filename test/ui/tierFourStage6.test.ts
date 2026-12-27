/**
 * **The Tier IV build, group 6, on the screens**: the second card of an Order
 * hand (The Estates General) and the faith prices beside the gold ones (The
 * Commendams). `payoutNews.test.ts` has the words for what a card gave.
 */
import { describe, expect, it } from 'vitest';

import { foundCityAt, refreshCityDerived } from '../../src/sim/cities';
import { applyCommand } from '../../src/sim/commands';
import { type City, type GameState, bumpRevision, playerById } from '../../src/sim/state';
import type { DoctrineId } from '../../src/sim/statecraftData';
import { buildListModel } from '../../src/ui/cityPanel';
import { compendiumSections } from '../../src/ui/compendium';
import { reliquaryCalls } from '../../src/ui/reliquaryScreen';
import { hirePrice, sendCommandFor, sendWords, tradeContext } from '../../src/ui/tradeScreen';
import { at, bareState } from '../sim/improvementHelpers';
import { uiSource } from './sourceHelpers';

function realm(card: boolean): { state: GameState; city: City; other: City } {
  const state = bareState(30, 12);
  state.wars = [];
  const build = (col: number): City => {
    const city = foundCityAt(state, 0, at(state, col, 5));
    city.population = 5;
    city.queue = [];
    refreshCityDerived(state, city);
    return city;
  };
  const city = build(5);
  const other = build(9);
  const player = playerById(state, 0)!;
  player.gold = 5_000;
  player.faithPool = 5_000;
  if (card) player.statecraft.doctrines.push('theCommendams' as DoctrineId);
  bumpRevision(state);
  return { state, city, other };
}

describe('faith beside gold', () => {
  it('shows a faith price on the build rows, and only with the Doctrine', () => {
    const banks = (card: boolean): Set<string> => {
      const { state, city } = realm(card);
      const cells = buildListModel(state, city, 0, 'all', false)
        .flatMap((shelf) => shelf.rows).filter((row) => row.kind === 'building' || row.kind === 'unit')
        .flatMap((row) => row.cells).filter((cell) => cell.look.look === 'buy');
      return new Set(cells.map((cell) => cell.look.bank));
    };
    expect(banks(true)).toEqual(new Set(['gold', 'faith']));
    expect(banks(false)).toEqual(new Set(['gold']));
  });

  it('offers a hired route in both banks, and sends what the player chose', () => {
    const { state } = realm(true);
    playerById(state, 0)!.techsResearched.push('currency');
    bumpRevision(state);
    const ctx = tradeContext(state, 0);
    expect(ctx.faith).not.toBeNull();
    expect(hirePrice(ctx, 'faith')).toBe(hirePrice(ctx, 'gold'));
    const row = ctx.reading.rows.find((one) => one.modes.length > 0)!;
    expect(sendCommandFor(ctx, row, row.modes[0]!, 'faith')).toMatchObject({ kind: 'hire', currency: 'faith' });
    expect(sendCommandFor(ctx, row, row.modes[0]!)).not.toHaveProperty('currency');
    if (ctx.slotFree) expect(sendWords(ctx, 'faith').small).toMatch(/ faith$/);
    expect(tradeContext(realm(false).state, 0).faith).toBeNull();
  });

  it('shows a great person call in faith beside the gold one', () => {
    const { state } = realm(true);
    const golden = { card: 'theCommendams', effect: { kind: 'rule', rule: 'buyGreatPersonWithGold' }, expiresTurn: 99 };
    expect(reliquaryCalls(state, 0).some((call) => call.currency === 'faith')).toBe(false);
    (playerById(state, 0)!.timed ??= []).push(golden as never);
    bumpRevision(state);
    const calls = reliquaryCalls(state, 0).filter((call) => call.purchase === 'gold');
    expect(calls.map((call) => call.currency)).toEqual([undefined, 'faith']);
  });

  it('gives the tech tree and the ground a second button under the same gate', () => {
    const tree = uiSource('ui/techTree.ts');
    expect(tree).toContain("!faithPaysForGold(state, playerId, 'goldBuysResearch')");
    expect(tree).toContain("{ type: 'buyResearch', playerId, ...(currency === 'faith' ? { currency } : {}) }");
    expect(uiSource('ui/cityPanel.ts')).toContain("if (faithMayBuyHexes(state, localPlayerId())) banks.push('faith');");
  });
});

describe('the second card of a hand', () => {
  const main = uiSource('main.ts');
  it('is said before the first pick and after it, with a way to stop', () => {
    expect(main).toContain("note: 'You take two cards from each hand. You pay for the hand once.'");
    expect(main).toContain("'Take one more Order'");
    expect(main).toContain("note: 'You may take one more card from this hand.'");
    expect(main).toContain("send({ type: 'passOrderHand', playerId: seat })");
  });
});

describe('the wonders of The House of Salomon in the Compendium', () => {
  it('name the Doctrine and the technology', () => {
    const entry = compendiumSections().flatMap((section) => section.entries).find((one) => one.id === 'wonder:theDeepCaves')!;
    const said = JSON.stringify(entry);
    expect(said).toContain('[[doctrine:theHouseOfSalomon|The House of Salomon]]');
    expect(said).toContain('You also need [[tech:education|Scholarship]].');
  });
});

it('a refused close leaves the hand', () => {
  const { state } = realm(false);
  const before = JSON.stringify(state);
  expect(applyCommand(state, { type: 'passOrderHand', playerId: 0 }).ok).toBe(false);
  expect(JSON.stringify(state)).toBe(before);
});
