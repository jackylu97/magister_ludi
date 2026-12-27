import { describe, expect, it } from 'vitest';
import { applyCommand, type Command } from '../../src/sim/commands';
import { handOverCity } from '../../src/sim/combat';
import { awardBeadGrant } from '../../src/sim/beads';
import { bumpRevision, type QueueItem } from '../../src/sim/state';
import { GREAT_WORK, type WorkElement } from '../../src/sim/greatWorkData';
import { addGreatWorkPoints, foldGreatWorkContribution, greatWorkProgress, greatWorkOpen, settleProjections, explainGreatWorkContribution, affordableGreatWorkPoints } from '../../src/sim/greatWork';
import { collectYields } from '../../src/sim/yields/empire';
import { foldCity, foldCityAllocation } from '../../src/sim/yields/town';
import { liveEffects } from '../../src/sim/statecraft/evaluator';
import { currentWorldAge } from '../../src/sim/worldClock';
import { visibilityAt, VISIBLE } from '../../src/sim/visibility';
import { buildError } from '../../src/sim/tech';
import { snapshotState, restoreState } from '../../src/sim/game';
import { fixture, ready, accepted } from './greatWorkHelpers';

describe('Great Work contributions', () => {
  it('opens for every seat when one researches Alchemy and gates the project before that', () => {
    const { state, capital, rival } = fixture(false);
    expect(greatWorkOpen(state)).toBe(false);
    expect(buildError(state, 0, 'project', 'greatWork', capital)).toMatch(/fifth age/);
    state.players[1]!.techsResearched.push('alchemy');
    bumpRevision(state);
    expect(currentWorldAge(state)).toBe(5);
    expect(greatWorkProgress(state, 0).open).toBe(true);
    expect(buildError(state, 0, 'project', 'greatWork', capital)).toBeNull();
    expect(buildError(state, 1, 'project', 'greatWork', rival)).toBeNull();
    expect(buildError(state, 0, 'building', 'theMagnumOpus', capital)).toMatch(/no longer/);
  });

  for (const workYield of ['production', 'science', 'culture'] as const) {
    it(`contributes ${workYield} once and pauses normal production`, () => {
      const { state, capital, player } = fixture();
      const queue: QueueItem[] = [{ kind: 'project', id: 'greatWork', workYield }];
      accepted(state, { type: 'setCityProduction', playerId: 0, cityId: capital.id, queue });
      queue[0] = { kind: 'project', id: 'greatWork', workYield: 'production' };
      expect(capital.queue[0]).toMatchObject({ workYield });
      const gross = foldCity(state, capital, [], null);
      const allocation = foldCityAllocation(state, capital);
      expect(foldGreatWorkContribution(allocation.work)).toBe(gross[workYield]);
      expect(allocation.yields.production).toBe(0);
      expect(allocation.yields[workYield]).toBe(0);
      const other = workYield === 'science' ? 'culture' : 'science';
      expect(allocation.yields[other]).toBe(gross[other]);
      const hammers = capital.hammerBasket;
      collectYields(state);
      expect(player.work?.points).toBe(gross[workYield]);
      expect(capital.hammerBasket).toBe(hammers);
    });
  }

  it('adds contributions from towns choosing different yields and carries stage overflow', () => {
    const { state, capital, second, player } = fixture();
    capital.queue = [{ kind: 'project', id: 'greatWork', workYield: 'science' }];
    second.queue = [{ kind: 'project', id: 'greatWork', workYield: 'culture' }];
    player.work = { points: GREAT_WORK.stagePoints - 1, boons: [] };
    bumpRevision(state);
    const expected = [capital, second].reduce((sum, city) => sum + foldGreatWorkContribution(foldCityAllocation(state, city).work), 0);
    collectYields(state);
    expect(player.work.points).toBeCloseTo(GREAT_WORK.stagePoints - 1 + expected);
    expect(greatWorkProgress(state, 0).pendingBoons).toBe(1);
    addGreatWorkPoints(state, 0, 1e9);
    expect(player.work.points).toBe(GREAT_WORK.stagePoints * GREAT_WORK.stages.length);
  });

  it('does not make a rounded economy faster than an equal-income specialist before card bonuses', () => {
    const { state, capital } = fixture();
    const gross = { food: 0, production: 200, science: 200, culture: 200, gold: 200, faith: 200 };
    const project = { kind: 'project', id: 'greatWork', workYield: 'production' } as const;
    const rounded = foldGreatWorkContribution(explainGreatWorkContribution(state, capital, gross, project))
      + affordableGreatWorkPoints(state, 0, 'gold', gross.gold)
      + affordableGreatWorkPoints(state, 0, 'faith', gross.faith);
    for (const voice of ['production', 'science', 'culture'] as const) {
      const specialised = { food: 0, production: 0, science: 0, culture: 0, gold: 0, faith: 0, [voice]: 1000 };
      const points = foldGreatWorkContribution(explainGreatWorkContribution(state, capital, specialised, { ...project, workYield: voice }));
      expect(points).toBeGreaterThanOrEqual(rounded);
    }
    expect(affordableGreatWorkPoints(state, 0, 'gold', 1000)).toBeGreaterThanOrEqual(rounded);
    expect(affordableGreatWorkPoints(state, 0, 'faith', 1000)).toBeGreaterThanOrEqual(rounded);
  });

  it('adds a line for the seat\'s beads to a town\'s points and to what gold and faith buy', () => {
    // The user's ruling of 2026-12-15 (`docs/flags.md`): the more beads a seat
    // holds, the more points it makes. Beads have no cap, so the line keeps growing.
    const { state, capital } = fixture();
    const gross = { food: 0, production: 200, science: 0, culture: 0, gold: 0, faith: 0 };
    const project = { kind: 'project', id: 'greatWork', workYield: 'production' } as const;
    const points = () => foldGreatWorkContribution(explainGreatWorkContribution(state, capital, gross, project));
    const none = points();
    const bought = affordableGreatWorkPoints(state, 0, 'gold', 1000);
    expect(explainGreatWorkContribution(state, capital, gross, project).some(line => line.source.startsWith('Beads'))).toBe(false);
    for (let i = 0; i < 10; i++) awardBeadGrant(state, 0, 'theWagerOfTheLamp');
    const percent = 10 * GREAT_WORK.pointsPercentPerBead;
    const lines = explainGreatWorkContribution(state, capital, gross, project);
    expect(lines.filter(line => line.source === 'Beads · 10')).toHaveLength(1);
    expect(points()).toBeCloseTo(none * (1 + percent / 100));
    expect(affordableGreatWorkPoints(state, 0, 'gold', 1000)).toBeCloseTo(bought * (1 + percent / 100), 0);
    // A rival's beads change nothing for this seat.
    for (let i = 0; i < 5; i++) awardBeadGrant(state, 1, 'theWagerOfTheLamp');
    expect(points()).toBeCloseTo(none * (1 + percent / 100));
  });

  it('prices capital purchases in whole currency and records actual spending', () => {
    const { state, capital, player } = fixture();
    const gold = player.gold, faith = player.faithPool;
    const goldSpent = player.goldSpent, faithSpent = player.faithSpent;
    accepted(state, { type: 'buyGreatWorkPoints', playerId: 0, cityId: capital.id, points: 10, currency: 'gold' });
    accepted(state, { type: 'buyGreatWorkPoints', playerId: 0, cityId: capital.id, points: 10, currency: 'faith' });
    expect(player.gold).toBe(gold - 7);
    expect(player.faithPool).toBe(faith - 4);
    expect(player.goldSpent).toBe(goldSpent + 7);
    expect(player.faithSpent).toBe(faithSpent + 4);
    expect(player.work?.points).toBe(20);
  });

  it('refuses bad purchase, choice and project commands without changing state', () => {
    const { state, capital, second, rival } = fixture();
    const buy = { type: 'buyGreatWorkPoints', playerId: 0, cityId: capital.id, points: 10, currency: 'gold' } as const;
    const commands = [
      { ...buy, points: NaN }, { ...buy, points: Infinity }, { ...buy, points: -1 },
      { ...buy, points: 1e20 }, { ...buy, currency: 'food' },
      { ...buy, cityId: second.id }, { ...buy, cityId: rival.id },
      { type: 'chooseGreatWorkBoon', playerId: 0, element: 'wood' },
      { type: 'chooseGreatWorkBoon', playerId: 0, element: 'wrong' },
      { type: 'beginProjection', playerId: 0, cityId: capital.id },
      { type: 'setCityProduction', playerId: 0, cityId: capital.id, queue: [{ kind: 'project', id: 'greatWork', workYield: 'food' }] },
    ];
    for (const command of commands) {
      const before = snapshotState(state);
      expect(applyCommand(state, command as Command).ok, JSON.stringify(command)).toBe(false);
      expect(snapshotState(state)).toBe(before);
    }
  });
});

describe('Great Work boons', () => {
  it('allows a repeated element and reports each chosen stage to all consumers', () => {
    const { state, capital, second, player } = fixture();
    addGreatWorkPoints(state, 0, GREAT_WORK.stagePoints * 2);
    const sizes = [capital.population, second.population];
    for (const stage of [1, 2]) {
      const result = accepted(state, { type: 'chooseGreatWorkBoon', playerId: 0, element: 'wood' });
      expect(result).toMatchObject({ greatWorkEvents: [{ kind: 'stageComplete', playerId: 0, stage, element: 'wood' }] });
    }
    expect([capital.population, second.population]).toEqual(sizes.map(size => size + 4));
    expect(player.work?.boons.map(boon => boon.element)).toEqual(['wood', 'wood']);
    expect(greatWorkProgress(state, 0).pendingBoons).toBe(0);
    expect(state.greatWorkEvents).toHaveLength(2);
  });

  it('uses the grant paths for Earth, Water, Air and Metal', () => {
    for (const element of ['earth', 'water', 'air', 'metal'] as const) {
      const { state, capital, player } = fixture();
      addGreatWorkPoints(state, 0, GREAT_WORK.stagePoints);
      if (element === 'earth') capital.queue = [{ kind: 'building', id: 'granary' }];
      if (element === 'water') { player.researching = 'mining'; player.researchQueue = []; }
      bumpRevision(state);
      const rerolls = player.statecraft.freeRerolls ?? 0;
      accepted(state, { type: 'chooseGreatWorkBoon', playerId: 0, element });
      if (element === 'earth') expect(capital.buildings).toContain('granary');
      if (element === 'water') expect(player.techsResearched).toContain('mining');
      if (element === 'air') {
        expect(player.statecraft.freeRerolls).toBe(rerolls + 3);
        expect(Boolean(player.statecraft.pendingDoctrine) || (player.statecraft.waitingDoctrineOffers ?? 0) > 0).toBe(true);
      }
      if (element === 'metal') {
        const units = state.units.filter(unit => unit.ownerId === 0);
        expect(units).toHaveLength(5);
        expect(units.every(unit => unit.freeUpkeep)).toBe(true);
      }
    }
  });

  it('expires Fire on its absolute turn through the existing effect reader', () => {
    const { state } = fixture();
    addGreatWorkPoints(state, 0, GREAT_WORK.stagePoints);
    accepted(state, { type: 'chooseGreatWorkBoon', playerId: 0, element: 'fire' });
    expect(liveEffects(state, 0).filter(row => row.card === 'workFire')).toHaveLength(1);
    state.turn += 10;
    bumpRevision(state);
    expect(liveEffects(state, 0).filter(row => row.card === 'workFire')).toHaveLength(0);
  });
});

describe('Projection', () => {
  it('requires all stages, their choices and an owned city, and no beads', () => {
    const { state, capital, rival, player } = fixture();
    ready(state, 0, 0);
    expect(player.beads).toHaveLength(0);
    expect(applyCommand(state, { type: 'beginProjection', playerId: 0, cityId: rival.id }).ok).toBe(false);
    player.work!.points -= GREAT_WORK.stagePoints;
    bumpRevision(state);
    expect(applyCommand(state, { type: 'beginProjection', playerId: 0, cityId: capital.id }).ok).toBe(false);
    ready(state);
    const result = accepted(state, { type: 'beginProjection', playerId: 0, cityId: capital.id });
    expect(result).toMatchObject({ greatWorkEvents: [{ kind: 'projectionBegun', playerId: 0, cityId: capital.id, endsTurn: state.turn + 7 }] });
    expect(visibilityAt(state, 1, capital.col, capital.row)).toBe(VISIBLE);
    const before = snapshotState(state);
    expect(applyCommand(state, { type: 'beginProjection', playerId: 0, cityId: capital.id }).ok).toBe(false);
    expect(snapshotState(state)).toBe(before);
  });

  it('wins after seven complete turn resolutions, not six', () => {
    const { state, capital } = fixture();
    ready(state);
    accepted(state, { type: 'beginProjection', playerId: 0, cityId: capital.id });
    const began = state.turn;
    for (let i = 0; i < 7; i++) {
      accepted(state, { type: 'endTurn', playerId: 0 });
      accepted(state, { type: 'endTurn', playerId: 1 });
      expect(state.winnerId).toBe(i === 6 ? 0 : null);
    }
    expect(state.turn).toBe(began + 7);
  });

  for (const interruptedAfter of [0, 1, 2, 3, 4, 5, 6]) {
    it(`breaks on capture after ${interruptedAfter} turns and starts a fresh seven-turn Projection`, () => {
      const { state, capital, second, player } = fixture();
      ready(state);
      accepted(state, { type: 'beginProjection', playerId: 0, cityId: capital.id });
      state.turn += interruptedAfter;
      bumpRevision(state);
      handOverCity(state, capital, 1, 'stormed');
      expect(player.work?.projection).toBeUndefined();
      expect(greatWorkProgress(state, 0).stages).toBe(3);
      expect(player.beads).toHaveLength(7);
      expect(state.players[1]!.beads).toHaveLength(1);
      expect(state.greatWorkEvents?.[state.greatWorkEvents.length - 1]).toMatchObject({ kind: 'projectionBroken', captorId: 1 });
      accepted(state, { type: 'beginProjection', playerId: 0, cityId: second.id });
      settleProjections(state, state.turn + 6);
      expect(state.winnerId).toBeNull();
      settleProjections(state, state.turn + 7);
      expect(state.winnerId).toBe(0);
    });
  }

  it('pays a capture award past seven beads and does not reward a diplomatic transfer', () => {
    const { state, capital, second } = fixture();
    ready(state); ready(state, 1);
    accepted(state, { type: 'beginProjection', playerId: 0, cityId: capital.id });
    handOverCity(state, capital, 1, 'stormed');
    // Beads have no cap (the user, 2026-12-15): the captor's eighth bead lands.
    expect(state.players[1]!.beads).toHaveLength(8);
    accepted(state, { type: 'beginProjection', playerId: 0, cityId: second.id });
    handOverCity(state, second, 1);
    expect(state.players[1]!.beads).toHaveLength(8);
    expect(state.players[0]!.work?.projection).toBeUndefined();
  });

  it('replays purchases, boons and Projection identically from the same saved position', () => {
    const { state, capital } = fixture();
    for (let i = 0; i < 7; i++) awardBeadGrant(state, 0, 'theWagerOfTheLamp');
    const before = snapshotState(state);
    const commands: Command[] = [
      { type: 'buyGreatWorkPoints', playerId: 0, cityId: capital.id, points: GREAT_WORK.stagePoints * 3, currency: 'gold' },
      ...['wood', 'fire', 'air'].map(element => ({ type: 'chooseGreatWorkBoon' as const, playerId: 0, element: element as WorkElement })),
      { type: 'beginProjection', playerId: 0, cityId: capital.id },
    ];
    for (const command of commands) accepted(state, command);
    const restored = restoreState(before);
    for (const command of commands) accepted(restored, command);
    expect(snapshotState(restored)).toBe(snapshotState(state));
  });
});
