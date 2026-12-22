import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { bonusesTabModel, drawBonusesTab } from '../../src/ui/bonusesTab';
import { type bindObjectHover, placeObjectHover } from '../../src/ui/objectHover';
import { createRiteReadingCache, drawRitesTab, freshRitesView, holdRite, ritesTabModel } from '../../src/ui/ritesTab';
import { faithTabsWorld, installFakeDocument } from './faithTabHelpers';

describe('object label placement', () => {
  const view = { width: 800, height: 600 };
  const card = { width: 300, height: 100 };

  it('sits below the piece, pointing at its centre even when near an edge', () => {
    const anchor = { left: 25, right: 95, top: 50, bottom: 130 };
    expect(placeObjectHover(anchor, card, view)).toEqual({ left: 10, top: 140, tail: 50, above: false });
  });

  it('flips above the rail and keeps the point clear of the corner', () => {
    const anchor = { left: 780, right: 800, top: 510, bottom: 600 };
    expect(placeObjectHover(anchor, card, view)).toEqual({ left: 490, top: 400, tail: 283, above: true });
  });

  it('keeps a long description on screen when neither side has enough space', () => {
    const anchor = { left: 350, right: 450, top: 250, bottom: 350 };
    expect(placeObjectHover(anchor, { ...card, height: 560 }, view)).toMatchObject({ left: 250, top: 30 });
  });
});

describe('Faith descriptions in the court', () => {
  let undo: () => void;
  beforeEach(() => { undo = installFakeDocument(); });
  afterEach(() => undo());

  function labels() {
    const byKey = new Map<string, string>();
    const hover: typeof bindObjectHover = (anchor, kind, name, write) => {
      const detail = document.createElement('div');
      write(detail);
      byKey.set(anchor.dataset.key!, kind + ' ' + name + ' ' + detail.textContent);
    };
    return { byKey, hover };
  }

  it('keeps the shrine directions and moves a tablet’s effects to its own label', () => {
    const { state } = faithTabsWorld();
    const model = bonusesTabModel(state, 0);
    const { byKey, hover } = labels();
    const tab = drawBonusesTab(model, { next() {}, hover }, null);
    expect(tab.querySelector('.rt-say')?.textContent).toBe(model.rest);
    expect(byKey.get('card:templeSpires')).toContain('It pays once a Wat stands.');
    expect(byKey.has('next')).toBe(false);
  });

  it('keeps destination previews and the selected rite on the rail when holding a rite', () => {
    const { state, uruk } = faithTabsWorld();
    const readings = createRiteReadingCache().readings(state, 0);
    const { byKey, hover } = labels();
    const handlers = { hover, hold() {}, letGo() {}, startIn() {}, startBest() {}, stepBest() {}, greatRite() {} };
    drawRitesTab(ritesTabModel(state, 0, freshRitesView(), readings), handlers);
    expect(byKey.get('rite:omenReading')).toContain('Omen Reading');
    expect(byKey.get('town:' + uruk.id)).toContain('keeps Omen Reading');

    byKey.clear();
    const held = holdRite(freshRitesView(), 'omenReading');
    const tab = drawRitesTab(ritesTabModel(state, 0, held, readings), handlers).element;
    expect(byKey.has('rite:omenReading')).toBe(false);
    expect(byKey.has('town:' + uruk.id)).toBe(false);
    expect(tab.querySelector('.rt-say')?.textContent).toContain('Omen Reading');
    expect(tab.querySelector('.rt-best')).not.toBeNull();
  });
});
