import { afterEach, describe, expect, it, vi } from 'vitest';

import { type CardGift, logCardNews, logCardPayout, settleCardPayouts } from '../../src/sim/cardPayouts';
import { type OrderId, ORDER_IDS } from '../../src/sim/statecraftData';
import { cardNewsText, createPayoutNews } from '../../src/ui/payoutNews';
import type { PayoutShow } from '../../src/ui/payoutShow';
import { woodedWorker } from '../sim/improvementHelpers';

const play = vi.hoisted(() => vi.fn<PayoutShow['play']>());
vi.mock('../../src/ui/payoutShow', () => ({
  createPayoutShow: () => ({ play, tick: vi.fn(), clear: vi.fn(), dispose: vi.fn() }),
}));

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  play.mockClear();
});

function fixture() {
  vi.useFakeTimers();
  vi.stubGlobal('window', { setTimeout, clearTimeout, innerWidth: 1280, innerHeight: 720 });
  vi.stubGlobal('document', { querySelector: () => null });
  const { state, city } = woodedWorker();
  const player = state.players[0]!;
  const panTo = vi.fn();
  const tell = vi.fn();
  const news = createPayoutNews({
    state: () => state,
    seat: () => player.id,
    project: () => null,
    projectTown: () => null,
    panTo,
    tell,
  });
  news.reset();
  function pay(entry: Parameters<typeof logCardPayout>[2]) {
    logCardPayout(state, player, entry);
  }
  function finishBuild() {
    pay({ card: ORDER_IDS[0]!, yield: 'production', amount: 10, at: { col: 2, row: 3 }, townId: city.id });
    settleCardPayouts(player, 'production', city.id, { kind: 'build', name: 'Granary' });
  }
  return { news, tell, state, player, pay, finishBuild, panTo, city };
}

describe('camera focus for card payouts', () => {
  it('returns the first displayed trigger before the cards appear and does not pan again', () => {
    const { news, pay, finishBuild, panTo } = fixture();
    finishBuild();
    const at = { col: 0, row: 4 };
    pay({ card: ORDER_IDS[1]!, yield: 'gold', amount: 8, at });
    pay({ card: ORDER_IDS[1]!, yield: 'gold', amount: 9, at: { col: 3, row: 1 } });
    expect(news.afterHandOver(1900)).toEqual(at);
    expect(play).not.toHaveBeenCalled();
    vi.runAllTimers();
    expect(play.mock.calls[0]?.[0].map((event) => event.amount)).toEqual([17, 10]);
    expect(panTo).not.toHaveBeenCalled();
    expect(news.afterHandOver(1900)).toBeUndefined();
  });

  it('says each gift to its owner once, and to no other seat', () => {
    const { news, tell, state, player, city } = fixture();
    const other = createPayoutNews({
      state: () => state, seat: () => 1, project: () => null, projectTown: () => null, panTo: vi.fn(), tell: vi.fn(),
    });
    other.reset();
    logCardNews(state, player, 'theLandsturm', { kind: 'units', units: [{ type: 'warrior', count: 1 }], townIds: [city.id] });
    news.afterHandOver(0);
    news.afterHandOver(0);
    expect(tell).toHaveBeenCalledTimes(1);
    expect(tell).toHaveBeenCalledWith(`The Landsturm: you gain 1 Warrior in ${city.name}.`, { col: city.col, row: city.row });
    expect(state.players[1]?.statecraft.cardNews).toBeUndefined();
    expect(play).not.toHaveBeenCalled();
  });

  it('skips cards without a location and uses a town even if it finished nothing', () => {
    const { news, pay, city } = fixture();
    pay({ card: ORDER_IDS[0]!, yield: 'culture', amount: 12 });
    pay({ card: ORDER_IDS[1]!, yield: 'food', amount: 8, townId: city.id });
    expect(news.afterHandOver(1900)).toEqual({ col: city.col, row: city.row });
  });

  it('keeps the unit fallback when only the summary has a location', () => {
    const { news, pay } = fixture();
    const at = { col: 2, row: 1 };
    pay({ card: 'no-order-face', yield: 'gold', amount: 30, at });
    for (const card of ORDER_IDS.slice(0, 3)) pay({ card, yield: 'gold', amount: 10 });
    pay({ card: ORDER_IDS[3]!, yield: 'gold', amount: 5, at });
    expect(news.afterHandOver(1900)).toBeUndefined();
    vi.runAllTimers();
    expect(play.mock.calls[0]?.[0]).toHaveLength(3);
  });

  it('uses a completed town as the subject and preserves the pan for a midturn build', () => {
    const { news, finishBuild, city, panTo } = fixture();
    finishBuild();
    expect(news.afterHandOver(1900)).toEqual({ col: city.col, row: city.row });
    vi.runAllTimers();
    finishBuild();
    news.afterOrder();
    vi.runAllTimers();
    expect(panTo).toHaveBeenCalledTimes(1);
    expect(panTo).toHaveBeenCalledWith(city.col, city.row);
  });
});

describe('what a card gave that is not a yield', () => {
  const news = (card: string, gift: CardGift) => ({ seq: 1, turn: 1, card, gift });
  it('is one short line, and names up to three towns', () => {
    const { state, city } = fixture();
    const four = [city.id, city.id, city.id, city.id];
    expect(cardNewsText(state, news('theInwardRoads', { kind: 'building', building: 'library', townIds: [city.id] })))
      .toBe(`The Inward Roads: Library built in ${city.name}.`);
    expect(cardNewsText(state, news('theLandsturm', { kind: 'units', units: [{ type: 'warrior', count: 4 }], townIds: four })))
      .toBe('The Landsturm: you gain 4 Warriors in 4 towns.');
    expect(cardNewsText(state, news('theDevshirme', { kind: 'card', order: 'smallTheFirstCaravan' as OrderId })))
      .toBe('The Devshirme: you gain the Order The First Caravan.');
  });
});
