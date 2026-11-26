import { describe, expect, it } from 'vitest';
import { valueContext } from '../../../src/ai/bot';
import { explainCitizenLevy } from '../../../src/ai/value';
import { foundCityAt } from '../../../src/sim/cities';
import { handOverCity } from '../../../src/sim/combat';
import { pruneTimedEffects } from '../../../src/sim/religion';
import { applyCommand } from '../../../src/sim/commands';
import { returnLeviedCitizens } from '../../../src/sim/levies';
import { explainPurchaseCost } from '../../../src/sim/purchase';
import { bumpRevision } from '../../../src/sim/state';
import type { LevyUse, OrderId } from '../../../src/sim/statecraftData';
import { levyMenuModel } from '../../../src/ui/levyMenu';
import { at, bareState } from '../improvementHelpers';

function board() {
  const state = bareState(20, 12);
  const player = state.players[0]!;
  const home = foundCityAt(state, 0, at(state, 4, 5));
  const town = foundCityAt(state, 0, at(state, 12, 5));
  home.population = 12;
  town.population = 11;
  const cards: OrderId[] = ['theWanderingScholars', 'theKontor', 'levyOfTheLand'];
  player.statecraft.orders = cards;
  player.statecraft.slots = cards.map(card => ({ card, sealedUntil: state.turn }));
  bumpRevision(state);
  const levy = (cityId: number, use: LevyUse) => applyCommand(state, { type: 'levyCitizen', playerId: 0, cityId, use });
  const advance = (turn: number) => {
    state.turn = turn;
    bumpRevision(state);
    returnLeviedCitizens(state);
  };
  return { state, player, home, town, levy, advance };
}

describe('The Wandering Scholars', () => {
  it('pays for the original population, records scholar renown and returns only its own citizen', () => {
    const { state, player, home, town, levy, advance } = board();
    const turn = state.turn;
    const science = player.sciencePool;
    const renown = player.renownByFamily.scholar;
    const preview = levyMenuModel(state, 0, home)!.lines.find(line => line.use === 'scholar')!;
    expect(preview.figure).toContain('60');
    expect(preview.figure).toContain('24 scholar renown');
    expect(explainCitizenLevy(home, 'scholar', valueContext(state, player)).terms[0]!.value).toBeGreaterThan(0);
    expect(levy(town.id, 'scholar').ok).toBe(false);
    expect(levy(town.id, 'production').ok).toBe(true);
    expect(levy(home.id, 'scholar').ok).toBe(true);
    expect(player.sciencePool - science).toBe(60);
    expect(player.renownByFamily.scholar - renown).toBe(24);
    expect(home.population).toBe(11);
    expect(home.levy?.returns).toEqual([{ turn: turn + 10, ownerId: 0 }]);
    expect(town.levy?.returns).toBeUndefined();
    advance(turn + 9);
    expect(home.population).toBe(11);
    advance(turn + 10);
    expect(home.population).toBe(12);
    expect(town.population).toBe(10);
    advance(turn + 11);
    expect(home.population).toBe(12);
  });
});

describe('The Kontor', () => {
  it('keeps the discount for the player who paid when the capital changes hands', () => {
    const { state, home, levy, advance } = board();
    const start = state.turn;
    const rate = () => explainPurchaseCost(state, home.ownerId, home.id, { kind: 'route' }, 'gold')!.total;
    const full = rate();
    expect(levy(home.id, 'buyingPower').ok).toBe(true);
    expect(applyCommand(state, { type: 'unslotOrder', playerId: 0, slotIndex: 1 }).ok).toBe(true);
    expect(rate()).toBe(Math.ceil(full / 2));
    handOverCity(state, home, 1);
    advance(start + 2);
    pruneTimedEffects(state);
    expect(rate()).toBe(full);
    handOverCity(state, home, 0);
    advance(start + 9);
    expect(rate()).toBe(Math.ceil(full / 2));
    advance(start + 10);
    expect(rate()).toBe(full);
  });

  it('halves capital gold prices, renews the duration and leaves other towns and levies alone', () => {
    const { state, home, town, levy, advance } = board();
    const start = state.turn;
    const gold = (cityId: number) => explainPurchaseCost(state, 0, cityId, { kind: 'building', id: 'granary' }, 'gold')!.total;
    const before = gold(home.id);
    const elsewhere = gold(town.id);
    expect(levy(town.id, 'buyingPower').ok).toBe(false);
    expect(levy(home.id, 'production').ok).toBe(true);
    expect(gold(home.id)).toBe(before);
    advance(start + 10);
    expect(levy(home.id, 'buyingPower').ok).toBe(true);
    expect(gold(home.id)).toBe(Math.ceil(before / 2));
    expect(gold(town.id)).toBe(elsewhere);
    expect(home.levy?.returns).toBeUndefined();
    advance(start + 19);
    expect(levy(home.id, 'buyingPower').ok).toBe(true);
    expect(gold(home.id)).toBe(Math.ceil(before / 2));
    advance(start + 28);
    expect(gold(home.id)).toBe(Math.ceil(before / 2));
    advance(start + 29);
    expect(gold(home.id)).toBe(before);
  });
});
