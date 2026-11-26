/**
 * **The tabs over the hand, and the slips on the two shelves**
 * (`src/ui/statecraftShelf.ts`; ruled 2026-11-25 in `docs/flags.md`,
 * "Statecraft screen: charters and commissions in tabs").
 *
 * The readings are pure and are tested against a real game. The slips and the
 * tab bar are built in the small stand-in DOM (`keywordCardsHelpers.ts`), so
 * the tests can read the words a player sees. This file checks:
 *
 *   1. the split: the Orders tab holds only cards a chair can take, and a
 *      commission and a charter each have their own tab;
 *   2. a commission's slip, open and met, and the order of the shelf;
 *   3. a charter's slip, for each kind of thing a charter opens;
 *   4. the "New" record, which is interface memory only;
 *   5. the tab bar: real buttons, the counts, the dot, and the empty line;
 *   6. no raw keyword mark on any slip of any live commission or charter.
 */

import { afterEach, describe, expect, it } from 'vitest';

import { settleCampBounty } from '../../src/sim/camps';
import { ownedTiles } from '../../src/sim/cities';
import { runCommissions } from '../../src/sim/commissions';
import { type GameState, bumpRevision, citiesOf, playerById } from '../../src/sim/state';
import {
  commissionRewardText,
  describeCommission,
  markBuildingKinds,
  neverSeatedError,
} from '../../src/sim/statecraft';
import { ORDER_IDS, type OrderId, isBoon, orderDef, orderIsDealt } from '../../src/sim/statecraftData';
import { techCostFor } from '../../src/ui/techPrice';
import {
  SHELF_WORDS,
  charterPays,
  charterSlip,
  charterSlipNode,
  charterStanding,
  commissionSlip,
  commissionSlipNode,
  createSeenRecord,
  handSplit,
  shelfNode,
  shelfTabOf,
  tabsNode,
} from '../../src/ui/statecraftShelf';
import { createGame } from '../sim/newGameHelpers';
import { found } from '../sim/statecraftHelpers';
import { type FakeNode, installFakeDom } from './keywordCardsHelpers';

const FRONTIER = 'dominionClearTheFrontier' as OrderId;
const STRONGROOM = 'theStrongroom' as OrderId;
/** One charter of each kind. */
const TECH_CHARTER = 'theObserversCharter' as OrderId;
const BUILDING_CHARTER = 'mintCharter' as OrderId;
const WORK_CHARTER = 'theHillforts' as OrderId;
const UNIT_CHARTER = 'theMusterCharter' as OrderId;
const RITE_CHARTER = 'theFast' as OrderId;

function solo(): GameState {
  return createGame({
    seed: 5,
    sizeName: 'duel',
    players: [{ name: 'Ada', color: '#d4502e', isHuman: true }],
    barbarians: true,
  }).state;
}

function hold(state: GameState, id: OrderId): void {
  const sc = playerById(state, 0)!.statecraft;
  if (!sc.orders.includes(id)) sc.orders.push(id);
  bumpRevision(state);
}

function clearCamp(state: GameState): void {
  const unit = state.units.find((u) => u.ownerId === 0)!;
  settleCampBounty(state, 0, { col: unit.col, row: unit.row });
}

/** A dealt Order that a chair can take. */
function seatableOrder(state: GameState): OrderId {
  const sc = playerById(state, 0)!.statecraft;
  return ORDER_IDS.find((id) => orderIsDealt(id) && neverSeatedError(sc, id) === null)!;
}

const LIVE = ORDER_IDS.filter((id) => orderIsDealt(id));

/** Everything a reader sees in a built node, its titles included. */
function seen(node: FakeNode): string {
  const titles = [node, ...node.descendants()]
    .map((one) => (one as unknown as { title?: unknown }).title)
    .filter((title): title is string => typeof title === 'string');
  return [node.textContent, ...titles].join('\n');
}

let restore: (() => void) | null = null;

function dom(): void {
  restore = installFakeDom().restore;
}

afterEach(() => {
  restore?.();
  restore = null;
});

describe('the split over the three tabs', () => {
  it('puts each card in its own tab', () => {
    expect(shelfTabOf(FRONTIER)).toBe('commissions');
    expect(shelfTabOf(TECH_CHARTER)).toBe('charters');
    expect(shelfTabOf(BUILDING_CHARTER)).toBe('charters');
    const state = solo();
    expect(shelfTabOf(seatableOrder(state))).toBe('orders');
  });

  it('keeps a commission, a charter and a Boon out of the Orders tab, and a seated card too', () => {
    const state = solo();
    const order = seatableOrder(state);
    const boon = LIVE.find((id) => isBoon(id))!;
    for (const id of [order, FRONTIER, TECH_CHARTER, boon]) hold(state, id);
    const sc = playerById(state, 0)!.statecraft;
    const split = handSplit(sc, new Set());
    expect(split.orders).toEqual([order]);
    expect(split.commissions).toEqual([FRONTIER]);
    expect(split.charters).toEqual([TECH_CHARTER]);
    // A Boon paid on the draft and takes no chair: it is in the binder only.
    expect([...split.orders, ...split.commissions, ...split.charters]).not.toContain(boon);
    // Every card the Orders tab holds is one the reducer would seat.
    for (const id of split.orders) expect(neverSeatedError(sc, id)).toBeNull();
    // A card in the staged arrangement leaves the hand.
    expect(handSplit(sc, new Set([order])).orders).toEqual([]);
  });
});

describe('a commission’s slip', () => {
  it('shows the measure, have / need, the bar and the reward while open', () => {
    const state = solo();
    found(state, 0);
    hold(state, FRONTIER);
    clearCamp(state);
    const slip = commissionSlip(state, 0, FRONTIER);
    expect(slip.name).toBe('Clear the Frontier');
    expect(slip.met).toBe(false);
    expect(slip.parts.map((part) => [part.label, part.have, part.need])).toEqual([['camps cleared', 1, 2]]);
    expect(slip.share).toBe(0.5);
    const spec = orderDef(FRONTIER).commission!;
    expect(slip.reward).toBe(markBuildingKinds(commissionRewardText(spec)));
    dom();
    const node = commissionSlipNode(slip, false, false) as unknown as FakeNode;
    const words = node.textContent;
    expect(words).toContain('camps cleared');
    expect(node.querySelector('.council-slip-fig')!.textContent).toBe('1 / 2');
    expect(words).toContain(SHELF_WORDS.reward);
    expect(words).not.toContain(SHELF_WORDS.rewardKept);
    expect(node.querySelector('.council-slip-bar')!.childNodes[0]!.style.width).toBe('50%');
    expect(node.tagName).toBe('ARTICLE');
  });

  it('marks a met commission met, says the reward is kept, and puts it after the open ones', () => {
    const state = solo();
    found(state, 0);
    hold(state, FRONTIER);
    hold(state, STRONGROOM);
    clearCamp(state);
    clearCamp(state);
    runCommissions(state);
    const sc = playerById(state, 0)!.statecraft;
    expect(handSplit(sc, new Set()).commissions).toEqual([STRONGROOM, FRONTIER]);
    const slip = commissionSlip(state, 0, FRONTIER);
    expect(slip.met).toBe(true);
    expect(slip.share).toBe(1);
    dom();
    const node = commissionSlipNode(slip, false, false) as unknown as FakeNode;
    expect(node.className).toContain('is-met');
    expect(node.textContent).toContain(`✓ ${SHELF_WORDS.met}`);
    expect(node.textContent).toContain(SHELF_WORDS.rewardKept);
    expect(SHELF_WORDS.rewardKept).toBe('Reward kept:');
  });

  it('prints the same reward the card prints, for every live commission', () => {
    for (const id of LIVE) {
      const spec = orderDef(id).commission;
      if (spec === undefined) continue;
      expect(describeCommission(spec)[0]!.text.endsWith(`. Reward: ${commissionRewardText(spec)}`), id).toBe(true);
    }
  });
});

describe('a charter’s slip', () => {
  it('says what a technology charter opens, and where its research stands', () => {
    const state = solo();
    hold(state, TECH_CHARTER);
    const player = playerById(state, 0)!;
    const cost = techCostFor(state, player, 'astronomy');
    const slip = charterSlip(state, 0, TECH_CHARTER);
    expect(slip.kind).toBe('technology');
    expect(slip.opens).toContain('[[tech:astronomy|');
    expect(slip.opens).toContain(SHELF_WORDS.kind.technology);
    expect(slip.standing).toEqual({ words: SHELF_WORDS.notResearched, figure: `0 / ${cost}`, share: 0, done: false });
    player.researching = 'astronomy';
    player.sciencePool = 10;
    expect(charterStanding(state, 0, TECH_CHARTER)).toMatchObject({
      words: SHELF_WORDS.researching,
      figure: `10 / ${cost}`,
      done: false,
    });
    // Science left over from earlier research can hold more than the price
    // until the technology lands: the figure shows no more than the price.
    player.sciencePool = cost * 50 + 15;
    expect(charterStanding(state, 0, TECH_CHARTER)).toMatchObject({ figure: `${cost} / ${cost}`, share: 1 });
    player.researching = null;
    player.techsResearched.push('astronomy');
    expect(charterStanding(state, 0, TECH_CHARTER)).toEqual({
      words: SHELF_WORDS.researched,
      figure: null,
      share: 1,
      done: true,
    });
  });

  it('shows what a charter’s building pays now, and not how many towns have built it', () => {
    // The user, 2026-11-25: "charters should just show the bonus that their
    // technology or buildings produce, no need to show how many cities have
    // built a building".
    const state = solo();
    hold(state, BUILDING_CHARTER);
    expect(charterStanding(state, 0, BUILDING_CHARTER)).toEqual({ words: SHELF_WORDS.paysNothingYet, figure: null, share: null, done: false });
    const city = found(state, 0);
    expect(charterSlip(state, 0, BUILDING_CHARTER).kind).toBe('building');
    expect(charterSlip(state, 0, BUILDING_CHARTER).pays).toEqual([]);
    city.buildings.push('coinworks');
    bumpRevision(state);
    expect(charterStanding(state, 0, BUILDING_CHARTER)).toEqual({ words: SHELF_WORDS.paysNow, figure: null, share: null, done: false });
    const slip = charterSlip(state, 0, BUILDING_CHARTER);
    // The figures are the new reading's (`explainCharterPays`), each voice rounded.
    expect(slip.pays).toEqual(charterPays(state, 0, BUILDING_CHARTER));
    expect(slip.pays.find((figure) => figure.voice === 'gold')?.amount).toBeGreaterThan(0);
    dom();
    const node = charterSlipNode(slip, false, false) as unknown as FakeNode;
    const text = seen(node);
    expect(text).toContain(SHELF_WORDS.paysNow);
    expect(node.querySelector('.council-slip-pays')!.childNodes.length).toBe(slip.pays.length);
    // No count of towns anywhere on the slip.
    expect(text).not.toMatch(/\d+ \/ \d+/);
  });

  it('keeps a technology charter’s research line, and adds what it pays once it pays', () => {
    const state = solo();
    hold(state, TECH_CHARTER);
    playerById(state, 0)!.techsResearched.push('astronomy');
    bumpRevision(state);
    const slip = charterSlip(state, 0, TECH_CHARTER);
    expect(slip.standing?.words).toBe(SHELF_WORDS.researched);
    // Astronomy opens a verb and no line of the books, so it pays nothing to show.
    expect(slip.pays).toEqual([]);
    dom();
    expect(seen(charterSlipNode(slip, false, false) as unknown as FakeNode)).not.toContain(SHELF_WORDS.paysNow);
  });

  it('counts the towns whose land holds a charter’s improvement', () => {
    const state = solo();
    hold(state, WORK_CHARTER);
    const city = found(state, 0);
    expect(charterSlip(state, 0, WORK_CHARTER).kind).toBe('improvement');
    expect(charterStanding(state, 0, WORK_CHARTER)!.figure).toBe('0 / 1');
    const tile = ownedTiles(state, city).find((one) => one.col !== city.col || one.row !== city.row)!;
    tile.improvement = 'hillfort';
    expect(charterStanding(state, 0, WORK_CHARTER)).toMatchObject({ figure: '1 / 1', done: true });
  });

  it('reads a unit charter from the unlock gate and the army, and a rite charter from the ability gate', () => {
    const state = solo();
    hold(state, UNIT_CHARTER);
    hold(state, RITE_CHARTER);
    expect(charterSlip(state, 0, UNIT_CHARTER).kind).toBe('unit');
    const unit = charterStanding(state, 0, UNIT_CHARTER)!;
    expect([SHELF_WORDS.notAvailable, SHELF_WORDS.inArmy]).toContain(unit.words);
    if (unit.words === SHELF_WORDS.inArmy) expect(unit.figure).toBe('0');
    else expect(unit.figure).toBeNull();
    expect(charterSlip(state, 0, RITE_CHARTER).kind).toBe('rite');
    // The pick writes the rite onto the seat (`applyCharter`); the ability gate reads it.
    playerById(state, 0)!.charteredRites.push(...orderDef(RITE_CHARTER).charter!.unlocks.rites!);
    expect(charterStanding(state, 0, RITE_CHARTER)).toEqual({
      words: SHELF_WORDS.riteOpen,
      figure: null,
      share: null,
      done: true,
    });
  });

  it('draws the done state in its own row, and the card’s clauses without its keyword', () => {
    const state = solo();
    hold(state, TECH_CHARTER);
    playerById(state, 0)!.techsResearched.push('astronomy');
    dom();
    const node = charterSlipNode(charterSlip(state, 0, TECH_CHARTER), false, false) as unknown as FakeNode;
    expect(node.className).toContain('is-done');
    expect(node.querySelector('.council-slip-row.is-done')!.textContent).toBe(`✓ ${SHELF_WORDS.researched}`);
    expect(node.querySelectorAll('.council-slip-clause').length).toBeGreaterThan(0);
  });
});

describe('the "New" mark', () => {
  it('takes every card held at the first look as seen, and marks only a card drafted after it', () => {
    const state = solo();
    hold(state, FRONTIER);
    const record = createSeenRecord();
    record.sync(state);
    expect(record.unseen(0, [FRONTIER])).toEqual([]);
    hold(state, STRONGROOM);
    record.sync(state);
    expect(record.unseen(0, [FRONTIER, STRONGROOM])).toEqual([STRONGROOM]);
    record.see(0, [STRONGROOM]);
    expect(record.unseen(0, [FRONTIER, STRONGROOM])).toEqual([]);
  });

  it('starts again for a new game, such as a load', () => {
    const state = solo();
    const record = createSeenRecord();
    record.sync(state);
    hold(state, STRONGROOM);
    record.sync(state);
    expect(record.unseen(0, [STRONGROOM])).toEqual([STRONGROOM]);
    // A loaded game is a new state object: what it holds is seen at once.
    const loaded = structuredClone(state);
    record.sync(loaded);
    expect(record.unseen(0, [STRONGROOM])).toEqual([]);
  });

  it('puts the red edge and the word on a new slip only', () => {
    const state = solo();
    hold(state, TECH_CHARTER);
    dom();
    const fresh = charterSlipNode(charterSlip(state, 0, TECH_CHARTER), true, false) as unknown as FakeNode;
    expect(fresh.className).toContain('is-new');
    expect(fresh.querySelector('.council-slip-new')!.textContent).toBe(SHELF_WORDS.isNew);
    const old = charterSlipNode(charterSlip(state, 0, TECH_CHARTER), false, false) as unknown as FakeNode;
    expect(old.className).not.toContain('is-new');
    expect(old.querySelector('.council-slip-new')).toBeNull();
  });
});

describe('the tab bar', () => {
  it('draws three real buttons with aria-pressed and a count each, and a dot on an unopened tab with something new', () => {
    dom();
    const chosen: string[] = [];
    const bar = tabsNode(
      {
        chosen: 'orders',
        counts: { orders: 14, commissions: 0, charters: 5 },
        fresh: { orders: false, commissions: false, charters: true },
      },
      'tab',
      (tab) => chosen.push(tab),
    ) as unknown as FakeNode;
    const buttons = bar.querySelectorAll('button');
    expect(buttons.map((button) => button.dataset.tab)).toEqual(['orders', 'commissions', 'charters']);
    expect(buttons.map((button) => button.getAttribute('aria-pressed'))).toEqual(['true', 'false', 'false']);
    expect(buttons.map((button) => button.dataset.nav)).toEqual(['tab:orders', 'tab:commissions', 'tab:charters']);
    expect(buttons.map((button) => button.querySelector('.council-tab-count')!.textContent)).toEqual(['14', '0', '5']);
    expect(buttons.map((button) => button.querySelector('.council-tab-dot') !== null)).toEqual([false, false, true]);
    expect(buttons[2]!.getAttribute('aria-label')).toBe('Charters, 5, with something new');
    const click = buttons[1]!.listeners.find((one) => one.type === 'click')!;
    click.fn({ stopPropagation: () => {} } as never);
    expect(chosen).toEqual(['commissions']);
  });

  it('never puts a dot on the tab that is open', () => {
    dom();
    const bar = tabsNode(
      {
        chosen: 'charters',
        counts: { orders: 1, commissions: 1, charters: 1 },
        fresh: { orders: false, commissions: false, charters: true },
      },
      'tab',
      () => {},
    ) as unknown as FakeNode;
    expect(bar.querySelectorAll('.council-tab-dot')).toHaveLength(0);
  });

  it('shows an empty shelf as one line of plain words', () => {
    dom();
    const commissions = shelfNode('commissions', [], 'row') as unknown as FakeNode;
    expect(commissions.textContent).toBe(SHELF_WORDS.noCommissions);
    const charters = shelfNode('charters', [], 'row') as unknown as FakeNode;
    expect(charters.textContent).toBe(SHELF_WORDS.noCharters);
  });

  it('gives the whole-hand layer’s slips the layer’s own keys', () => {
    const state = solo();
    hold(state, TECH_CHARTER);
    dom();
    const slip = charterSlipNode(charterSlip(state, 0, TECH_CHARTER), false, false);
    expect(slip.dataset.nav).toBe(`slip:${TECH_CHARTER}`);
    shelfNode('charters', [slip], 'grid');
    expect(slip.dataset.nav).toBe(`view:${TECH_CHARTER}`);
  });

  it('writes plain words with no identifier, no keyword mark and no dash', () => {
    const words: string[] = [];
    const walk = (value: unknown): void => {
      if (typeof value === 'string') words.push(value);
      else if (typeof value === 'function') words.push(String(value));
      else if (typeof value === 'object' && value !== null) Object.values(value).forEach(walk);
    };
    walk(SHELF_WORDS);
    for (const text of words) expect(text).not.toMatch(/\[\[|—/);
  });
});

describe('no raw keyword mark on any slip', () => {
  it('draws every live commission and charter with its marks drawn, never printed', () => {
    const state = solo();
    found(state, 0);
    dom();
    let commissions = 0;
    let charters = 0;
    for (const id of LIVE) {
      const tab = shelfTabOf(id);
      if (tab === 'orders') continue;
      const node = (
        tab === 'commissions'
          ? commissionSlipNode(commissionSlip(state, 0, id), true, false)
          : charterSlipNode(charterSlip(state, 0, id), true, false)
      ) as unknown as FakeNode;
      expect(seen(node), id).not.toContain('[[');
      if (tab === 'commissions') commissions += 1;
      else {
        charters += 1;
        // Every live charter says what it opens.
        expect(charterSlip(state, 0, id).opens, id).not.toBe('');
      }
    }
    expect(commissions).toBeGreaterThan(0);
    expect(charters).toBeGreaterThan(0);
    // A town to count in: the board's readings ran against a real empire.
    expect(citiesOf(state, 0)).toHaveLength(1);
  });
});
