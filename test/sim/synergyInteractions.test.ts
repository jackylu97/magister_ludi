import { describe, expect, it } from 'vitest';
import { applyCommand } from '../../src/sim/commands';
import { foundCityAt, payOccasionRiders, tileContextAt } from '../../src/sim/cities';
import { raiseImprovement } from '../../src/sim/map';
import { grantExperience, ranksHeld } from '../../src/sim/ranks';
import { bumpRevision, createUnit, type GameState } from '../../src/sim/state';
import { explainCardCityYields } from '../../src/sim/statecraft/evaluator';
import type { DoctrineId, OrderId } from '../../src/sim/statecraftData';
import { foldTile } from '../../src/sim/yields/hex';
import { at, bareState } from './improvementHelpers';

function seat(state: GameState, card: OrderId): void {
  const sc = state.players[0]!.statecraft;
  if (!sc.orders.includes(card)) sc.orders.push(card);
  sc.slots.push({ card, sealedUntil: state.turn });
  bumpRevision(state);
}

describe('November synergy interactions', () => {
  it('retirement keeps rank yields after Veteran Colonies leaves the council', () => {
    const state = bareState();
    const town = foundCityAt(state, 0, at(state, 5, 5));
    const unit = createUnit(state, 0, 'warrior', 5, 5);
    grantExperience(state, unit, 10);
    expect(ranksHeld(unit)).toBe(2);
    seat(state, 'veteranColonies');
    const population = town.population;
    expect(applyCommand(state, { type: 'disbandUnit', playerId: 0, unitId: unit.id }).ok).toBe(true);
    expect(town.population).toBe(population + 2);
    state.players[0]!.statecraft.slots = [];
    bumpRevision(state);
    const paid = explainCardCityYields(state, town).find(line => line.card === 'veteranColonies');
    expect(paid).toMatchObject({ food: 8, production: 8 });
  });

  it('a technology grants experience to military units but not workers', () => {
    const state = bareState();
    foundCityAt(state, 0, at(state, 5, 5));
    const soldier = createUnit(state, 0, 'warrior', 5, 5);
    const worker = createUnit(state, 0, 'worker', 5, 5);
    seat(state, 'dominionTheFieldOfMars');
    payOccasionRiders(state, state.players[0]!, 'tech');
    payOccasionRiders(state, state.players[0]!, 'tech');
    expect(soldier.experience).toBe(4);
    expect(ranksHeld(soldier)).toBe(1);
    expect(worker.experience ?? 0).toBe(0);
    expect(state.players[0]!.ranksEarned).toBe(1);
  });

  it.each(['academy', 'holySite'] as const)('equivalent %s works receive one final doubling', improvement => {
    const state = bareState();
    foundCityAt(state, 0, at(state, 5, 5));
    const tile = at(state, 5, 4);
    raiseImprovement(tile, improvement, state.turn);
    seat(state, 'theMonasticUniversity');
    const sc = state.players[0]!.statecraft;
    const read = () => foldTile(tile, tileContextAt(state, 0, tile));
    const base = read();
    sc.doctrines.push('thePandidakterion' as DoctrineId);
    bumpRevision(state);
    const once = read();
    expect(once.science).toBe(base.science * 2);
    expect(once.faith).toBe(base.faith * 2);
    sc.doctrines.push('theTwoSanctuaries' as DoctrineId);
    bumpRevision(state);
    expect(read()).toEqual(once);
  });

  it('the Anteroom excludes open and fulfilled commissions but keeps counting charters', () => {
    const state = bareState();
    const city = foundCityAt(state, 0, at(state, 5, 5));
    seat(state, 'theAnteroom');
    const sc = state.players[0]!.statecraft;
    sc.orders.push('dominionTheFirstProvince', 'mintCharter');
    bumpRevision(state);
    const culture = () => explainCardCityYields(state, city)
      .filter(line => line.card === 'theAnteroom').reduce((sum, line) => sum + line.culture, 0);
    expect(culture()).toBe(3);
    sc.commissionsFulfilled = [{ card: 'dominionTheFirstProvince', turn: state.turn }];
    bumpRevision(state);
    expect(culture()).toBe(3);
  });
});
