import { describe, expect, it } from 'vitest';
import { fixture, accepted } from './greatWorkHelpers';
import { bumpRevision } from '../../src/sim/state';
import { explainGreatWorkPurchase, foldGreatWorkPurchase, explainGreatWorkContribution, foldGreatWorkContribution, affordableGreatWorkPoints } from '../../src/sim/greatWork';
import { doctrineDef, orderDef } from '../../src/sim/statecraftData';
import { snapshotState } from '../../src/sim/game';
import { applyCommand } from '../../src/sim/commands';
import { removeUnfinishedWork } from '../../src/sim/greatWorkLedger';

// These are provisional R3 card values. Keep each transaction on the shared reader.
describe('Great Work card conversions', () => {
  it('combines Open Market with point bonuses and uses the same affordable price for bots', () => {
    const { state, player, capital } = fixture();
    player.statecraft.orders.push('commerceOpenMarket', 'theLastOffering');
    player.statecraft.slots.push({ card: 'commerceOpenMarket', sealedUntil: state.turn }, { card: 'theLastOffering', sealedUntil: state.turn });
    player.statecraft.doctrines.push('theOperaDelDuomo');
    bumpRevision(state);
    // Opera adds 100% buying power and Open Market adds 25% on the same base.
    const cost = foldGreatWorkPurchase(explainGreatWorkPurchase(675, 'gold', state, 0));
    expect(cost).toBe(200);
    expect(affordableGreatWorkPoints(state, 0, 'gold', 200)).toBe(675);
    expect(foldGreatWorkPurchase(explainGreatWorkPurchase(676, 'gold', state, 0))).toBe(201);
    // Open Market affects gold only. The Last Offering supplies the faith bonus.
    expect(affordableGreatWorkPoints(state, 0, 'faith', 100)).toBe(375);
    expect(affordableGreatWorkPoints(state, 0, 'gold', 0)).toBe(0);
    player.gold = cost;
    accepted(state, { type: 'buyGreatWorkPoints', playerId: 0, cityId: capital.id, currency: 'gold', points: 675 });
    expect(player.gold).toBe(0);
    expect(player.work!.points).toBe(675);
  });

  it('Opera del Duomo doubles gold buying power and leaves city points alone', () => {
    const { state, player, capital } = fixture();
    player.statecraft.doctrines.push('theOperaDelDuomo');
    bumpRevision(state);
    // The build list of 2026-12-16 took the penalty off the row.
    expect(doctrineDef('theOperaDelDuomo').effects).toEqual([
      { kind: 'greatWorkBonus', currency: 'gold', percent: 100 },
    ]);
    const gold = foldGreatWorkPurchase(explainGreatWorkPurchase(300, 'gold', state, 0));
    expect(gold).toBe(100);
    const before = player.gold;
    accepted(state, { type: 'buyGreatWorkPoints', playerId: 0, cityId: capital.id, currency: 'gold', points: 300 });
    expect(player.gold).toBe(before - gold);
    expect(player.work!.points).toBe(300);
    const gross = { food: 100, production: 100, gold: 100, science: 100, culture: 100, faith: 100 };
    const lines = explainGreatWorkContribution(state, capital, gross, { kind: 'project', id: 'greatWork', workYield: 'culture' });
    expect(foldGreatWorkContribution(lines)).toBe(100);
    expect(lines.filter(line => line.yield === 'culture').reduce((sum, line) => sum + line.amount, 0)).toBe(100);
    expect(foldGreatWorkPurchase(explainGreatWorkPurchase(250, 'faith', state, 0))).toBe(100);
  });

  it('uses the modified faith quote for acceptance and leaves a refused purchase unchanged', () => {
    const { state, player, capital } = fixture();
    player.statecraft.orders.push('theLastOffering');
    player.statecraft.slots.push({ card: 'theLastOffering', sealedUntil: state.turn });
    bumpRevision(state);
    expect(orderDef('theLastOffering').effects).toEqual([{ kind: 'greatWorkBonus', currency: 'faith', percent: 50 }]);
    const points = 376;
    const cost = foldGreatWorkPurchase(explainGreatWorkPurchase(points, 'faith', state, 0));
    expect(cost).toBe(101);
    player.faithPool = cost - 1;
    const command = { type: 'buyGreatWorkPoints', playerId: 0, cityId: capital.id, currency: 'faith', points } as const;
    const before = snapshotState(state);
    expect(applyCommand(state, command).ok).toBe(false);
    expect(snapshotState(state)).toBe(before);
    player.faithPool = cost;
    accepted(state, command);
    expect(player.faithPool).toBe(0);
    expect(player.work!.points).toBe(points);
  });

  it('never removes a completed stage or damages an active Projection', () => {
    const { state, player, capital } = fixture();
    player.work = { points: 6400 + 410, boons: [{ element: 'air', turn: state.turn }] };
    expect(removeUnfinishedWork(state, 0, 5)).toBe(20);
    expect(player.work.points).toBe(6790);
    expect(removeUnfinishedWork(state, 0, 100)).toBe(390);
    expect(player.work.points).toBe(6400);
    expect(removeUnfinishedWork(state, 0, 100)).toBe(0);
    player.work.points = 19200;
    player.work.projection = { cityId: capital.id, startedTurn: state.turn, endsTurn: state.turn + 7 };
    const projection = { ...player.work.projection };
    expect(removeUnfinishedWork(state, 0, 100)).toBe(0);
    expect(player.work.projection).toEqual(projection);
  });
});
