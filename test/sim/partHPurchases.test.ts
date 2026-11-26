import { describe, expect, it } from 'vitest';
import { foundCityAt } from '../../src/sim/cities';
import { explainPurchaseCost, type PurchasableItem } from '../../src/sim/purchase';
import { bumpRevision, type GameState } from '../../src/sim/state';
import { cardPurchaseRiders } from '../../src/sim/statecraft';
import type { OrderId } from '../../src/sim/statecraftData';
import { TECH_IDS, techDef } from '../../src/sim/techData';
import { at, bareState } from './improvementHelpers';

function seat(state: GameState, card: OrderId): void {
  const sc = state.players[0]!.statecraft;
  sc.orders.push(card);
  sc.slots.push({ card, sealedUntil: state.turn });
  bumpRevision(state);
}

describe('purchase bonuses on production cards', () => {
  const rows: { card: OrderId; extra: number; item: PurchasableItem; other: PurchasableItem }[] = [
    { card: 'theSpearMakers', extra: .4, item: { kind: 'unit', id: 'warrior' }, other: { kind: 'unit', id: 'worker' } },
    { card: 'theLandHunger', extra: .5, item: { kind: 'unit', id: 'settler' }, other: { kind: 'unit', id: 'worker' } },
    { card: 'theCityArchitects', extra: .3, item: { kind: 'building', id: 'market' }, other: { kind: 'building', id: 'granary' } },
    { card: 'theCornerstone', extra: .25, item: { kind: 'building', id: 'monument' }, other: { kind: 'building', id: 'library' } },
    { card: 'theOldPatterns', extra: .4, item: { kind: 'building', id: 'granary' }, other: { kind: 'building', id: 'market' } },
  ];

  it.each(rows)('$card changes only its named gold purchases', ({ card, extra, item, other }) => {
    const state = bareState();
    const city = foundCityAt(state, 0, at(state, 4, 4));
    state.players[0]!.techsResearched = TECH_IDS.filter(id => techDef(id).age <= 2);
    bumpRevision(state);
    const price = (subject: PurchasableItem) => explainPurchaseCost(state, 0, city.id, subject, 'gold')!.total;
    const base = price(item);
    const otherBase = price(other);
    seat(state, card);
    expect(price(item)).toBe(Math.ceil(base / (1 + extra) - 1e-9));
    expect(price(other)).toBe(otherBase);
    expect(cardPurchaseRiders(state, 0, item.kind, item.kind === 'unit' ? item.id : undefined,
      city, item.kind === 'building' ? item.id : undefined, 'faith').filter(line => line.card === card)).toEqual([]);
  });

  it('moves a building from the current-age bonus to the earlier-age bonus when research advances', () => {
    const state = bareState();
    const city = foundCityAt(state, 0, at(state, 4, 4));
    const player = state.players[0]!;
    player.techsResearched = TECH_IDS.filter(id => techDef(id).age <= 2);
    seat(state, 'theCityArchitects');
    seat(state, 'theOldPatterns');
    const sources = () => cardPurchaseRiders(state, 0, 'building', undefined, city, 'market', 'gold').map(line => line.card);
    expect(sources()).toEqual(['theCityArchitects']);
    player.techsResearched = TECH_IDS.filter(id => techDef(id).age <= 3);
    bumpRevision(state);
    expect(sources()).toEqual(['theOldPatterns']);
  });

  it('adds the new unit bonus to existing buying power before rounding', () => {
    const state = bareState();
    const city = foundCityAt(state, 0, at(state, 4, 4));
    const price = () => explainPurchaseCost(state, 0, city.id, { kind: 'unit', id: 'warrior' }, 'gold')!.total;
    const base = price();
    seat(state, 'theSpearMakers');
    seat(state, 'commerceOpenMarket');
    expect(price()).toBe(Math.ceil(base / 1.65 - 1e-9));
  });
});
