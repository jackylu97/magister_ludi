/**
 * The Faith sheet's Bonuses tab (`src/ui/bonusesTab.ts`), asked on a real
 * board: the four figures, the tablets and what each wears, the empty places,
 * the next belief in each of its states, and the drawing.
 *
 * The spec is the final Faith sheet design (`docs/flags.md`, "Faith sheet,
 * final design: approved with changes (2026-11-26)"): four figures over the
 * first pass's tablets; "Paid each turn" leaves out the rites and the
 * founder's share; "Where it stands" counts the whole world and names no
 * religion the seat has not met; the next belief draws with a prophet that has
 * both charges, or calls one.
 *
 * The world is `faithTabsWorld` (`faithTabHelpers.ts`). The drawing is built
 * in a stand-in document.
 */

import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { explainReligionLedgerByPlace } from '../../src/sim/ledgerFold';
import { readEmpire } from '../../src/sim/readings';
import { explainPurchaseCost, purchaseError } from '../../src/sim/purchase';
import { explainNextRung, maxReligions, nextRungWords, pantheonPlaces } from '../../src/sim/religion';
import { CITY_YIELD_KEYS } from '../../src/sim/resourceData';
import { bumpRevision, createUnit, playerById } from '../../src/sim/state';
import { techDef } from '../../src/sim/techData';
import {
  BONUS_WORDS,
  type BonusCard,
  type BonusesModel,
  type NextBelief,
  bonusesTabModel,
  drawBonusesTab,
  prophetReadyToDraw,
} from '../../src/ui/bonusesTab';
import { cityDisplayName } from '../../src/ui/cityDisplay';
import { UNMET_INK, religionInk, religionMet } from '../../src/ui/faithWorld';
import { signedFigure } from '../../src/ui/figures';
import {
  type FakeNode,
  all,
  byClass,
  byKey,
  faithTabsWorld,
  fire,
  installFakeDocument,
  textOf,
} from './faithTabHelpers';
import { sourceOf } from './faithHelpers';

/** Every tablet, gods first. */
function tablets(model: BonusesModel): BonusCard[] {
  return [...model.gods.cards, ...model.beliefs.followers, ...model.beliefs.enhancers];
}

function tablet(model: BonusesModel, key: string): BonusCard {
  const found = tablets(model).find((one) => one.key === key);
  if (found === undefined) throw new Error(`no tablet ${key}`);
  return found;
}

describe('the tablets', () => {
  it('wear the Ledger’s figure for their own source, and only the gods and beliefs are tablets', () => {
    const { state } = faithTabsWorld();
    const model = bonusesTabModel(state, 0);
    const ledger = explainReligionLedgerByPlace(state, 0);
    for (const card of tablets(model)) {
      const entry = ledger.find((line) => line.source.kind === 'card' && `card:${line.source.card}` === card.key);
      expect(card.paid, card.key).toEqual(entry?.paid ?? card.paid);
    }
    // No rite, no founder's share and no other faith's belief is a tablet.
    const keys = tablets(model).map((one) => one.key);
    expect(keys).not.toContain('card:omenReading');
    expect(keys).not.toContain('card:choirs');
    expect(keys.some((key) => key.startsWith('founderShare'))).toBe(false);
  });

  it('deal the gods in the pantheon’s order, and say what each empty place waits for', () => {
    const { state } = faithTabsWorld();
    const model = bonusesTabModel(state, 0);
    expect(model.gods.cards.map((one) => one.key)).toEqual(['card:keeperOfTheHearth', 'card:sacredFire']);
    expect(model.gods.cards.every((one) => one.kind === 'god')).toBe(true);
    const places = pantheonPlaces(state, 0);
    expect(model.gods.note).toBe(`2 of ${places.length}`);
    const empty = places.map((place, index) => ({ place, index })).filter(({ place }) => place.belief === null);
    expect(model.gods.ghosts).toHaveLength(empty.length);
    const rung = explainNextRung(state, 0, readEmpire(state, 0).totals.faith);
    let first = true;
    empty.forEach(({ place, index }, at) => {
      const ghost = model.gods.ghosts[at]!;
      expect(ghost.title).toBe(`A ${['first', 'second', 'third', 'fourth', 'fifth'][index]} god`);
      if (place.awaits !== null) {
        expect(ghost.text).toBe(`${techDef(place.awaits).name} opens this place.`);
        return;
      }
      if (first && (rung.kind === 'open' || rung.kind === 'waiting')) expect(ghost.text).toBe(nextRungWords(rung));
      first = false;
    });
  });

  it('hold your religion’s beliefs in their two rows, with the empty places after the next one', () => {
    const { state } = faithTabsWorld();
    const model = bonusesTabModel(state, 0);
    expect(model.beliefs.title).toBe('Beliefs of the Grain Cult');
    expect(model.beliefs.followers.map((one) => one.key)).toEqual(['card:theQuietHours', 'card:templeSpires']);
    expect(model.beliefs.enhancers.map((one) => one.key)).toEqual(['card:theLongPrayer']);
    expect(model.beliefs.note).toBe('followers 2 of 3 · enhancers 1 of 2');
    // The third follower place is the next belief, so no follower ghost is left.
    expect(model.nextPool).toBe('follower');
    expect(model.beliefs.followerGhosts).toEqual([]);
    // Theology is not known, so the empty enhancer place says what opens it.
    expect(model.beliefs.enhancerGhosts.map((ghost) => ghost.text)).toEqual(['Needs Theology.']);
  });

  it('count the room The Seven Councils opens (batch DT15)', () => {
    const { state } = faithTabsWorld();
    expect(bonusesTabModel(state, 0).beliefs.note).toBe('followers 2 of 3 · enhancers 1 of 2');
    state.players[0]!.statecraft.doctrines.push('theSevenCouncils' as never);
    bumpRevision(state);
    const model = bonusesTabModel(state, 0);
    expect(model.beliefs.note).toBe('followers 2 of 4 · enhancers 1 of 3');
    expect(model.beliefs.followerGhosts).toMatchObject([
      { title: 'A fourth follower belief', text: 'Needs a prophet.' },
    ]);
    expect(model.beliefs.enhancerGhosts).toMatchObject([
      { title: 'A second enhancer belief', text: 'Needs Theology.' },
      { title: 'A third enhancer belief', text: 'Needs Theology.' },
    ]);
  });

  it('say a building-gated belief pays once its building stands, and then that the building pays', () => {
    const { state, uruk } = faithTabsWorld();
    const before = tablet(bonusesTabModel(state, 0), 'card:templeSpires');
    expect(before.quiet).toBe('It pays once a Wat stands.');
    uruk.buildings.push('wat');
    bumpRevision(state);
    const after = tablet(bonusesTabModel(state, 0), 'card:templeSpires');
    expect(CITY_YIELD_KEYS.every((key) => after.paid[key] === 0)).toBe(true);
    expect(after.quiet).toBe('The Wat pays, and is counted with buildings.');
  });

  it('count the towns a tablet paid in', () => {
    const { state } = faithTabsWorld();
    const fire = tablet(bonusesTabModel(state, 0), 'card:sacredFire');
    const ours = state.cities.filter((city) => city.ownerId === 0).length;
    expect(fire.towns).toBe(ours);
  });
});

describe('the four figures', () => {
  it('count the towns that follow by majority, yours and foreign, and every follower', () => {
    const { state } = faithTabsWorld();
    const { towns, followers } = bonusesTabModel(state, 0).figures;
    // Uruk at home and Lagash abroad follow by majority.
    expect(towns).toEqual({ value: '2', label: 'towns follow', note: '1 yours · 1 foreign' });
    // Uruk's four and Lagash's three.
    expect(followers).toEqual({ value: '7', label: 'followers', note: 'citizens, in 2 towns' });
  });

  it('pay each turn what the gods and beliefs pay, and leave out the rites and the founder’s share', () => {
    const { state } = faithTabsWorld();
    const model = bonusesTabModel(state, 0);
    const own = new Set(tablets(model).map((one) => one.key));
    const ledger = explainReligionLedgerByPlace(state, 0);
    for (const key of CITY_YIELD_KEYS) {
      const want = ledger
        .filter((line) => line.source.kind === 'card' && own.has(`card:${line.source.card}`))
        .reduce((sum, line) => sum + line.paid[key], 0);
      expect(model.figures.paid.pays[key], key).toBeCloseTo(want, 9);
    }
    // The rite pays science in Uruk, and none of it is here.
    const rite = ledger.find((line) => line.source.kind === 'card' && line.source.card === 'omenReading')!;
    expect(rite.paid.science).toBeGreaterThan(0);
    expect(model.figures.paid.note).toBe('by your gods and beliefs');
  });

  it('rank the religion among all the world’s religions by towns', () => {
    const { state, ours, theirs } = faithTabsWorld();
    const rank = bonusesTabModel(state, 0).figures.rank;
    expect(rank.value).toBe('1st');
    expect(rank.label).toBe('of 2 religions');
    expect(rank.note).toBe(BONUS_WORDS.overTheWorld);
    expect(rank.bars.map((bar) => [bar.towns, bar.ours])).toEqual([
      [2, true],
      [1, false],
    ]);
    expect(rank.bars[0]!.ink).toBe(religionInk(state, ours));
    expect(rank.bars[1]!.name).toBe(religionMet(state, 0, theirs) ? theirs.name : null);
  });

  it('counts a religion the seat has not met, and never names it', () => {
    const { state, theirs, eridu, ours } = faithTabsWorld();
    // Nobody seat 0 can see follows the other faith, and the two empires have
    // never met: the faith is counted over the whole world and left unnamed.
    eridu.followers = { [ours.id]: eridu.population };
    const lagash = state.cities.find((city) => city.ownerId === 1)!;
    lagash.followers = { [theirs.id]: lagash.population };
    playerById(state, 0)!.metSeats = [];
    state.citySightings[0] = [];
    bumpRevision(state);
    expect(religionMet(state, 0, theirs)).toBe(false);
    const rank = bonusesTabModel(state, 0).figures.rank;
    const unmet = rank.bars.find((bar) => !bar.ours)!;
    expect(unmet.name).toBeNull();
    expect(unmet.ink).toBe(UNMET_INK);
    expect(unmet.towns).toBe(1);
  });

  it('with no religion, counts the religions founded against the most the world will hold', () => {
    const { state, ours } = faithTabsWorld();
    state.religions = state.religions.filter((one) => one.id !== ours.id);
    bumpRevision(state);
    const { figures } = bonusesTabModel(state, 0);
    expect(figures.rank.value).toBe(String(state.religions.length));
    expect(figures.rank.label).toBe(`of ${maxReligions(state)} religions`);
    expect(figures.rank.bars).toEqual([]);
    expect(figures.towns.note).toBe(BONUS_WORDS.noReligion);
    expect(figures.paid.note).toBe('by your gods');
  });
});

describe('the next belief', () => {
  it('calls a prophet in the capital when none can draw, at the purchase gate’s price', () => {
    const { state, uruk } = faithTabsWorld();
    const next = bonusesTabModel(state, 0).next!;
    expect(next.title).toBe('A third follower belief');
    expect(next.text).toBe(BONUS_WORDS.takesAProphet);
    const item = { kind: 'unit', id: 'prophet' } as const;
    expect(next.act).toEqual({ kind: 'call', cityId: uruk.id, price: explainPurchaseCost(state, 0, uruk.id, item, 'faith')!.total });
    expect(next.refusal).toBeNull();
  });

  it('carries the purchase gate’s sentence when the call is refused', () => {
    const { state, uruk } = faithTabsWorld();
    playerById(state, 0)!.faithPool = 0;
    bumpRevision(state);
    const next = bonusesTabModel(state, 0).next!;
    expect(next.refusal).toBe(purchaseError(state, 0, uruk.id, { kind: 'unit', id: 'prophet' }, 'faith'));
    expect(next.refusal).not.toBeNull();
  });

  it('draws with a prophet that has both charges, named by the town nearest it', () => {
    const { state, uruk } = faithTabsWorld();
    const prophet = createUnit(state, 0, 'prophet', 4, 5);
    bumpRevision(state);
    expect(prophetReadyToDraw(state, 0)).toEqual({ unitId: prophet.id, near: cityDisplayName(state, uruk) });
    const next = bonusesTabModel(state, 0).next!;
    expect(next.act).toEqual({ kind: 'draw', unitId: prophet.id });
    expect(next.text).toBe(`Your prophet near ${cityDisplayName(state, uruk)} has both charges.`);
  });

  it('says what opens the enhancer place once the followers are full', () => {
    const { state, ours } = faithTabsWorld();
    ours.follower = ['theQuietHours', 'templeSpires', 'feastDays'];
    bumpRevision(state);
    const model = bonusesTabModel(state, 0);
    expect(model.nextPool).toBe('enhancer');
    expect(model.next).toEqual({ title: 'A second enhancer belief', text: 'Needs Theology.', act: null, refusal: null });
  });

  it('is gone when every place is full', () => {
    const { state, ours } = faithTabsWorld();
    ours.follower = ['theQuietHours', 'templeSpires', 'feastDays'];
    ours.enhancer = ['theLongPrayer', 'inquisition'];
    bumpRevision(state);
    const model = bonusesTabModel(state, 0);
    expect(model.next).toBeNull();
    expect(model.beliefs.followerGhosts).toEqual([]);
    expect(model.beliefs.enhancerGhosts).toEqual([]);
  });

  it('founds the religion with a prophet called in the capital, before one is founded', () => {
    const { state, ours, uruk } = faithTabsWorld();
    state.religions = state.religions.filter((one) => one.id !== ours.id);
    bumpRevision(state);
    const model = bonusesTabModel(state, 0);
    expect(model.beliefs.title).toBe('Beliefs of your religion');
    expect(model.next!.title).toBe(BONUS_WORDS.found);
    expect(model.next!.act?.kind).toBe('call');
    expect(model.next!.act).toMatchObject({ cityId: uruk.id });
    // With a prophet already in the field, the place says where it founds.
    createUnit(state, 0, 'prophet', 4, 5);
    bumpRevision(state);
    const waiting = bonusesTabModel(state, 0).next!;
    expect(waiting.act).toBeNull();
    expect(waiting.text).toContain('founds it where it plants the holy site');
  });

  it('says why no religion can be founded with no gods', () => {
    const { state, ours } = faithTabsWorld();
    state.religions = state.religions.filter((one) => one.id !== ours.id);
    playerById(state, 0)!.pantheon.beliefs = [];
    bumpRevision(state);
    const model = bonusesTabModel(state, 0);
    expect(model.next).toEqual({
      title: BONUS_WORDS.found,
      text: 'You have no gods to found a religion on.',
      act: null,
      refusal: null,
    });
    expect(model.rest).toBe(BONUS_WORDS.nothing);
  });
});

// --- the drawing ---------------------------------------------------------------------------

describe('the drawing', () => {
  let undo: () => void = () => undefined;
  beforeEach(() => {
    undo = installFakeDocument();
  });
  afterEach(() => undo());

  function draw(model: BonusesModel, done: string | null = null, acts: NonNullable<NextBelief['act']>[] = []): FakeNode {
    return drawBonusesTab(model, { next: (act) => acts.push(act) }, done) as unknown as FakeNode;
  }

  function faces(tab: FakeNode): FakeNode[] {
    return byClass(tab, 'bo-tablet');
  }

  it('draws every god and belief as a button tablet with its window and foot plate', () => {
    const { state } = faithTabsWorld();
    const model = bonusesTabModel(state, 0);
    const tab = draw(model);
    const drawn = faces(tab);
    expect(drawn.map((face) => face.dataset.src)).toEqual(tablets(model).map((one) => one.key));
    for (const face of drawn) {
      expect(face.tagName).toBe('BUTTON');
      expect(byClass(face, 'faith-window')).toHaveLength(1);
      expect(byClass(face, 'ip-plate')).toHaveLength(1);
    }
    // The figure on Keeper of the Hearth's plate is its faith.
    const hearth = drawn.find((face) => face.dataset.src === 'card:keeperOfTheHearth')!;
    const faith = tablet(model, 'card:keeperOfTheHearth').paid.faith;
    expect(textOf(byClass(hearth, 'ip-plate')[0]!)).toContain(String(Math.round(faith)));
  });

  it('draws the four figures, the rows’ headings, and the empty places as outlines', () => {
    const { state } = faithTabsWorld();
    const model = bonusesTabModel(state, 0);
    const tab = draw(model);
    const stats = byClass(tab, 'bo-stat');
    expect(stats).toHaveLength(4);
    expect(textOf(stats[0]!)).toContain('towns follow');
    expect(textOf(byClass(stats[2]!, 'bo-pay')[0]!)).toContain(signedFigure(model.figures.paid.pays.faith));
    expect(byClass(stats[3]!, 'bo-bar')).toHaveLength(model.figures.rank.bars.length);
    const heads = byClass(tab, 'bo-hd').map(textOf);
    expect(heads[0]).toContain('Your gods');
    expect(heads[1]).toContain('Beliefs of the Grain Cult');
    const ghosts = byClass(tab, 'bo-ghost').filter((node) => !node.className.includes('bo-next'));
    expect(ghosts).toHaveLength(model.gods.ghosts.length + model.beliefs.enhancerGhosts.length);
    expect(byClass(tab, 'bo-sep')).toHaveLength(1);
  });

  it('hands the next belief’s act to the sheet from its one button', () => {
    const { state } = faithTabsWorld();
    const model = bonusesTabModel(state, 0);
    const acts: NonNullable<NextBelief['act']>[] = [];
    const tab = draw(model, null, acts);
    const button = byKey(tab, 'next')!;
    expect(button.tagName).toBe('BUTTON');
    expect(textOf(button)).toContain('Call a prophet');
    fire(button, 'click');
    expect(acts).toEqual([model.next!.act]);
  });

  it('shuts the button and prints the gate’s sentence when the act is refused', () => {
    const { state } = faithTabsWorld();
    playerById(state, 0)!.faithPool = 0;
    bumpRevision(state);
    const model = bonusesTabModel(state, 0);
    const acts: NonNullable<NextBelief['act']>[] = [];
    const tab = draw(model, null, acts);
    const button = byKey(tab, 'next')!;
    expect(button.disabled).toBe(true);
    expect(textOf(byClass(tab, 'bo-next-refusal')[0]!)).toBe(model.next!.refusal);
    fire(button, 'click');
    expect(acts).toEqual([]);
  });

  it('says what was just done in the next place, with no button', () => {
    const { state } = faithTabsWorld();
    const tab = draw(bonusesTabModel(state, 0), 'The belief draft opens.');
    expect(byKey(tab, 'next')).toBeUndefined();
    const done = byClass(tab, 'bo-next')[0]!;
    expect(done.className).toContain('is-done');
    expect(textOf(done)).toBe('The belief draft opens.');
  });

  it('writes a tablet into the one line of words on a hover, and puts the line back after', () => {
    const { state } = faithTabsWorld();
    const model = bonusesTabModel(state, 0);
    const tab = draw(model);
    const say = byClass(tab, 'rt-say')[0]!;
    expect(textOf(say)).toBe(BONUS_WORDS.rest);
    const before = all(tab).length;
    for (const face of faces(tab)) {
      const card = tablet(model, face.dataset.src!);
      fire(face, 'pointerenter');
      expect(textOf(say).startsWith(`${card.name}. `)).toBe(true);
      // The clauses go through the descriptor writer: no raw keyword mark.
      expect(textOf(say)).not.toContain('[[');
      fire(face, 'pointerleave');
      expect(textOf(say)).toBe(BONUS_WORDS.rest);
    }
    // A hover rebuilt nothing but the line itself.
    expect(faces(tab)).toHaveLength(tablets(model).length);
    expect(all(tab).length).toBe(before);
    const spires = faces(tab).find((face) => face.dataset.src === 'card:templeSpires')!;
    fire(spires, 'focus');
    expect(textOf(say)).toContain('It pays once a Wat stands.');
  });

  it('says what "Where it stands" counts while it has the pointer', () => {
    const { state } = faithTabsWorld();
    const tab = draw(bonusesTabModel(state, 0));
    const rank = byKey(tab, 'rank')!;
    fire(rank, 'pointerenter');
    expect(textOf(byClass(tab, 'rt-say')[0]!)).toContain(BONUS_WORDS.rankSay);
  });

  it('prints no raw keyword mark anywhere', () => {
    const { state } = faithTabsWorld();
    expect(textOf(draw(bonusesTabModel(state, 0)))).not.toContain('[[');
  });
});

describe('the source', () => {
  it('draws a window through the one window module, and the clauses through the descriptor writer', () => {
    const tab = sourceOf('bonusesTab.ts');
    expect(tab).toContain('beliefWindowNode(card.belief');
    expect(tab).toContain('setDescriptorText(item, clause.text, { linked: false })');
    expect(tab).toContain('explainReligionLedgerByPlace(state, seat)');
    // Nothing on the tab moves on its own.
    expect(tab).not.toContain('requestAnimationFrame');
    expect(tab).not.toContain('setTimeout');
  });
});
