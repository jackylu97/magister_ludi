import { describe, expect, it } from 'vitest';
import { foundCityAt, loseCitizen, spendCitizen } from '../../src/sim/cities';
import { commissionCollection, commissionFigure, runCommissions } from '../../src/sim/commissions';
import { applyCommand } from '../../src/sim/commands';
import { renownThreshold } from '../../src/sim/renown';
import { levyAt, levyGrantFor } from '../../src/sim/levies';
import { addBuilding, bumpRevision, claimWonder } from '../../src/sim/state';
import { tallyOf } from '../../src/sim/statecraft';
import type { OrderId } from '../../src/sim/statecraftData';
import { TECH_IDS, techDef } from '../../src/sim/techData';
import { at, bareState } from './improvementHelpers';

describe('commission goals and collection groups', () => {
  it('keeps two general rewards until each can open an offer', () => {
    const state = bareState();
    const player = state.players[0]!;
    foundCityAt(state, player.id, at(state, 4, 4));
    const first = 'dominionClearTheFrontier';
    const second = 'dominionTheBorderFortress';
    player.statecraft.orders = [first, second];
    player.statecraft.tallies = [{ card: first, count: 2 }, { card: second, count: 1 }];
    player.techsResearched = player.techsResearched.filter(id => id !== 'epicPoetry');
    player.renownPool = renownThreshold(state, player);
    bumpRevision(state);
    expect(runCommissions(state)).toEqual([]);
    expect(commissionCollection(player.statecraft).open).toEqual([first, second]);

    player.techsResearched.push('epicPoetry');
    bumpRevision(state);
    expect(runCommissions(state).map(row => row.card)).toEqual([first]);
    expect(player.greatPersonOffer?.family).toBe('general');
    expect(runCommissions(state)).toEqual([]);
    expect(commissionCollection(player.statecraft).open).toEqual([second]);
    expect(applyCommand(state, { type: 'chooseGreatPerson', playerId: player.id, optionIndex: 0 }).ok).toBe(true);
    expect(runCommissions(state).map(row => row.card)).toEqual([second]);
    expect(player.greatPersonOffer?.family).toBe('general');
    expect(commissionCollection(player.statecraft).fulfilled).toEqual([first, second]);
  });

  it('requires every ordinary technology of the first three ages (the ruling of 2026-12-03)', () => {
    const state = bareState();
    const player = state.players[0]!;
    const card = 'theSumOfKnowledge';
    player.statecraft.orders = [card];
    const early = TECH_IDS.filter(id => techDef(id).age <= 3 && techDef(id).charter !== true);
    expect(early.length).toBeGreaterThan(0);
    // One ordinary technology of the first three ages short: not met.
    player.techsResearched = early.slice(1);
    expect(commissionFigure(state, player.id, 'firstThreeAgesResearchComplete')).toBe(0);
    // Every one of them, with no fourth-age technology and no charter: met.
    player.techsResearched = early;
    expect(TECH_IDS.some(id => techDef(id).age === 4 && player.techsResearched.includes(id))).toBe(false);
    expect(commissionFigure(state, player.id, 'firstThreeAgesResearchComplete')).toBe(1);
    expect(commissionCollection(player.statecraft).open).toEqual([card]);
    expect(runCommissions(state).map(report => report.card)).toEqual([card]);
    expect(commissionCollection(player.statecraft)).toEqual({ seatable: [], charters: [], open: [], fulfilled: [card] });
  });
});

describe('citizen costs', () => {
  it('records each payment once, uses the previous population and leaves famine out', () => {
    const state = bareState();
    const town = foundCityAt(state, 0, at(state, 4, 4));
    const player = state.players[0]!;
    town.population = 8;
    const cards: OrderId[] = ['theWorkersTown', 'theSoldiersHouseholds', 'theMartyrology'];
    player.statecraft.orders.push(...cards);
    player.statecraft.slots = cards.map(card => ({ card, sealedUntil: state.turn }));
    bumpRevision(state);
    player.statecraft.pendingOrder = { options: ['theStrongroom'] };
    const before = player.culturePool;
    loseCitizen(state, town);
    expect(tallyOf(player.statecraft, 'theMartyrology')).toBe(0);
    spendCitizen(state, town);
    expect(tallyOf(player.statecraft, 'theMartyrology')).toBe(1);
    expect(player.culturePool - before).toBe(35);
    expect(town.levy?.turn).toBeUndefined();
    expect(town.timed?.filter(row => row.card === 'theSoldiersHouseholds')).toHaveLength(1);
    spendCitizen(state, town);
    expect(tallyOf(player.statecraft, 'theMartyrology')).toBe(2);
    expect(town.timed?.filter(row => row.card === 'theSoldiersHouseholds')).toHaveLength(1);
  });

  it('adds both faith levy grants in the holy city and prices its original population', () => {
    const state = bareState();
    const home = foundCityAt(state, 0, at(state, 4, 4));
    const player = state.players[0]!;
    home.population = 15;
    at(state, 4, 4).improvement = 'holySite';
    state.religions.push({ id: 0, founderId: 0, name: 'A', pantheon: [], follower: [], enhancer: [],
      foundedTurn: state.turn, holySite: { col: 4, row: 4 } } as typeof state.religions[number]);
    addBuilding(state, home, 'pyramidOfTheSun');
    claimWonder(state, 'pyramidOfTheSun', home);
    player.statecraft.orders.push('theOblates', 'theMartyrology');
    player.statecraft.slots = ['theOblates', 'theMartyrology'].map(card => ({ card: card as OrderId, sealedUntil: state.turn }));
    bumpRevision(state);
    expect(levyGrantFor(state, 0, home, 'faith')).toMatchObject({ faithPerCitizen: 15, sciencePerCitizen: 5, renownPerCitizen: 3 });
    expect(levyAt(state, home, 'faith')).toMatchObject({ population: 14, faith: 225, science: 75, renown: 45 });
    expect(tallyOf(player.statecraft, 'theMartyrology')).toBe(1);
  });
});
