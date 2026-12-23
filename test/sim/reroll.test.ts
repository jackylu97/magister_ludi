import { useFixtures } from './rerollFixtures';
useFixtures();
import { describe, expect, it } from 'vitest';

import { type Command, applyCommand } from '../../src/sim/commands';
import { runCommissions } from '../../src/sim/commissions';
import { foundCityAt } from '../../src/sim/cities';
import { dispatch, snapshotState } from '../../src/sim/game';
import { getTileAt } from '../../src/sim/map';
import {
  drawBeliefOffer,
  explainRerollCost,
  explainBeliefRerollCost,
  nextBeliefRerollCost,
  nextRerollCost,
  openFaithLadder,
  rerollError,
  rerollKindFor,
  settleReroll,
} from '../../src/sim/religion';
import { RELIGION } from '../../src/sim/religionData';
import { drawDoctrineOffer, drawOrderOffer, offerSize, tallyOf } from '../../src/sim/statecraft';
import { type OrderId, governmentDef, poolDoctrines, slotLayout } from '../../src/sim/statecraftData';
import { drawGreatPersonOffer } from '../../src/sim/greatPeople';
import { type Family, LIVE_GREAT_PERSON_IDS, greatPersonDef } from '../../src/sim/greatPeopleData';
import { type GameState, playerById, bumpRevision } from '../../src/sim/state';
import { ABILITY_TECH } from '../../src/sim/techData';
import { createGame } from './newGameHelpers';

// --- harness ----------------------------------------------------------------

function game(seed = 7) {
  return createGame({
    seed,
    sizeName: 'duel',
    players: [
      { name: 'Ada', color: '#d4502e', isHuman: true },
      { name: 'Bors', color: '#3a7fe8' },
    ],
  });
}

function found(state: GameState, playerId: number) {
  const unit = state.units.find((u) => u.ownerId === playerId)!;
  return foundCityAt(state, playerId, getTileAt(state.map, unit.col, unit.row)!);
}

function learn(state: GameState, playerId: number, ...techs: string[]): void {
  const player = playerById(state, playerId)!;
  for (const tech of techs) {
    if (!player.techsResearched.includes(tech as never)) {
      player.techsResearched.push(tech as never);
      bumpRevision(state);
    }
  }
}

/** The technology that opens the door, read through the ability so a move moves this. */
function openTheDoor(state: GameState, playerId: number): void {
  const gate = ABILITY_TECH.get(RELIGION.reroll.ability);
  if (gate !== undefined) learn(state, playerId, gate);
}

/** A seat holding an Order draft, with the door open and a bank of `faith`. */
function drafting(seed = 7, faith = 500) {
  const g = game(seed);
  found(g.state, 0);
  openTheDoor(g.state, 0);
  const player = playerById(g.state, 0)!;
  player.faithPool = faith;
  bumpRevision(g.state);
  player.statecraft.pendingOrder = drawOrderOffer(g.state, player);
  return g;
}

/**
 * A seat holding a **Doctrine** draft: a government of the tier whose pool the
 * hand came from, so the redeal draws from the same bag the deal did.
 */
function doctrineDrafting(seed = 7, faith = 500) {
  const g = game(seed);
  found(g.state, 0);
  openTheDoor(g.state, 0);
  const player = playerById(g.state, 0)!;
  player.faithPool = faith;
  bumpRevision(g.state);
  const sc = player.statecraft;
  sc.government = 'councilOfElders';
  bumpRevision(g.state);
  sc.pendingDoctrine = drawDoctrineOffer(g.state, player, governmentDef(sc.government).tier);
  return g;
}

/** A seat holding a **great-person** draft, narrowed or not. */
function nameDrafting(seed = 7, faith = 500, family?: Family) {
  const g = game(seed);
  found(g.state, 0);
  openTheDoor(g.state, 0);
  const player = playerById(g.state, 0)!;
  player.faithPool = faith;
  bumpRevision(g.state);
  player.greatPersonOffer = drawGreatPersonOffer(g.state, player, family);
  return g;
}

// --- the price --------------------------------------------------------------

describe('what a reroll costs', () => {
  it('starts at the Order base price and folds to its own lines', () => {
    const g = drafting();
    const price = explainRerollCost(g.state, 0);
    expect(RELIGION.reroll.base.order).toBe(25);
    expect(price.total).toBe(25);
    expect(price.lines).toEqual([{ source: 'A fresh hand', amount: 25 }]);
    // Rule 5, for a price: the fold *is* the figure.
    expect(price.lines.reduce((sum, line) => sum + line.amount, 0)).toBe(price.total);
  });

  it('rises by the exponent for every reroll already taken', () => {
    const g = drafting();
    const sc = playerById(g.state, 0)!.statecraft;
    const seen: number[] = [];
    for (let taken = 0; taken < 6; taken++) {
      sc.pendingOrder!.paidRerolls = taken;
      seen.push(nextRerollCost(g.state, 0));
    }
    expect(seen).toEqual([25, 50, 100, 200, 400, 800]);
    // And the rise is a line of its own, so the button can say why.
    sc.pendingOrder!.paidRerolls = 2;
    const price = explainRerollCost(g.state, 0);
    expect(price.lines).toEqual([
      { source: 'A fresh hand', amount: 25 },
      { source: '2 rerolls already taken', amount: 75 },
    ]);
  });

  it('rises again with the age, named by its numeral', () => {
    const g = drafting();
    const player = playerById(g.state, 0)!;
    // Æra III: `highestAge` reads the deepest node held.
    learn(g.state, 0, 'ironWorking');
    expect(nextRerollCost(g.state, 0)).toBe(40);
    expect(explainRerollCost(g.state, 0).lines).toEqual([
      { source: 'A fresh hand', amount: 25 },
      { source: 'Æra III', amount: 15 },
    ]);
    // Both riders at once, folded in one order and floored once.
    player.statecraft.pendingOrder!.paidRerolls = 3;
    expect(nextRerollCost(g.state, 0)).toBe(320);
    expect(explainRerollCost(g.state, 0).lines.reduce((s, l) => s + l.amount, 0)).toBe(320);
  });
});

// --- the refusals -----------------------------------------------------------

describe('when a reroll is refused', () => {
  it('refuses a seat with no draft on the table', () => {
    const g = game();
    found(g.state, 0);
    openTheDoor(g.state, 0);
    playerById(g.state, 0)!.faithPool = 500;
    bumpRevision(g.state);
    expect(rerollKindFor(playerById(g.state, 0)!)).toBeNull();
    expect(rerollError(g.state, 0)).toContain('no draft');
  });

  it('refuses a seat whose calendars have not opened the door', () => {
    const g = game();
    found(g.state, 0);
    const player = playerById(g.state, 0)!;
    player.faithPool = 500;
    bumpRevision(g.state);
    player.statecraft.pendingOrder = drawOrderOffer(g.state, player);
    expect(rerollError(g.state, 0)).toBe('Your calendars cannot yet call for a second reading');
  });

  it('refuses a bank that cannot pay, and says both figures', () => {
    const g = drafting(7, 12);
    expect(rerollError(g.state, 0)).toBe('A second reading asks 25 faith and Ada has 12');
  });

  it('leaves the state byte-identical when it refuses — generator included', () => {
    const g = drafting(7, 12);
    const before = snapshotState(g.state);
    expect(applyCommand(g.state, { type: 'rerollOffer', playerId: 0 } as Command).ok).toBe(false);
    expect(snapshotState(g.state)).toEqual(before);
  });
});

// --- the redeal -------------------------------------------------------------

describe('the redeal', () => {
  it('replaces the hand, charges the bank and counts the reroll', () => {
    const g = drafting(7, 500);
    const player = playerById(g.state, 0)!;
    const first = player.statecraft.pendingOrder!.options;
    expect(dispatch(g, { type: 'rerollOffer', playerId: 0 } as Command).ok).toBe(true);
    expect(player.faithPool).toBe(500 - 25);
    expect(player.statecraft.rerollsTaken).toBe(1);
    expect(player.statecraft.pendingOrder?.options).not.toBe(first);
    expect(player.statecraft.pendingOrder?.options.length).toBe(first.length);
    // And the next one is dearer, which the button prints before the click.
    expect(nextRerollCost(g.state, 0)).toBe(50);
  });

  it('counts only paid gold rerolls as purchases and pays their renown riders', () => {
    const g = drafting();
    const player = g.state.players[0]!;
    const sc = player.statecraft;
    const cards = ['theBrokersRedraw', 'theDoubleEntry', 'thePatronsLedger', 'theVotiveAccounts'] as OrderId[];
    for (const card of cards) sc.slots.push({ card, sealedUntil: g.state.turn });
    player.gold = 1000;
    sc.freeRerolls = 1;
    bumpRevision(g.state);
    const renown = player.renownPool;
    const spent = player.goldSpent;
    expect(settleReroll(g.state, player, 'gold')?.paid).toBe(0);
    expect(settleReroll(g.state, player, 'faith')?.paid).toBe(25);
    expect(tallyOf(sc, 'theVotiveAccounts' as OrderId)).toBe(0);
    expect(player.renownPool).toBe(renown);
    expect(settleReroll(g.state, player, 'gold')?.paid).toBe(150);
    expect(player.goldSpent - spent).toBe(150);
    expect(tallyOf(sc, 'theVotiveAccounts' as OrderId)).toBe(0);
    expect(player.renownPool - renown).toBeCloseTo(30);
  });

  it('counts paid and free rerolls toward The Apocrypha and gives familyless renown for each', () => {
    const g = drafting(7, 2000);
    const player = g.state.players[0]!;
    const sc = player.statecraft;
    sc.orders.push('commissionTheApocrypha');
    sc.slots.push({ card: 'theCastingOfLots', sealedUntil: 0 }, { card: 'theBrokersRedraw', sealedUntil: 0 });
    sc.freeRerolls = 2;
    player.gold = 5000;
    const earned = player.renownPool;
    const families = { ...player.renownByFamily };
    bumpRevision(g.state);
    for (let index = 0; index < 6; index++) {
      const currency = index % 2 === 0 ? 'gold' : 'faith';
      expect(applyCommand(g.state, { type: 'rerollOffer', playerId: 0, currency }).ok).toBe(true);
      expect(tallyOf(sc, 'commissionTheApocrypha')).toBe(index + 1);
      expect(player.renownPool - earned).toBe((index + 1) * 25);
      expect(player.renownByFamily).toEqual(families);
      if (index < 5) expect(runCommissions(g.state)).toEqual([]);
    }
    expect(runCommissions(g.state).map(report => report.card)).toEqual(['commissionTheApocrypha']);
    bumpRevision(g.state);
    for (const kind of ['order', 'doctrine', 'belief', 'greatPerson'] as const) {
      expect(offerSize(g.state, 0, kind, true)).toBe(offerSize(g.state, 0, kind) + 1);
    }
    expect(applyCommand(g.state, { type: 'rerollOffer', playerId: 0 }).ok).toBe(true);
    expect(sc.pendingOrder!.options).toHaveLength(offerSize(g.state, 0, 'order', true));
    expect(drawOrderOffer(g.state, player).options).toHaveLength(offerSize(g.state, 0, 'order'));
  });

  it('widens each kind of rerolled hand while keeping normal deals at their original size', () => {
    const g = game();
    found(g.state, 0);
    const player = g.state.players[0]!;
    player.decks = ['dominion', 'magisterial'];
    const sc = player.statecraft;
    sc.government = 'councilOfElders';
    sc.commissionsFulfilled = [{ card: 'commissionTheApocrypha', turn: g.state.turn }];
    sc.freeRerolls = 3;
    bumpRevision(g.state);
    const reroll = () => expect(applyCommand(g.state, { type: 'rerollOffer', playerId: 0 }).ok).toBe(true);

    sc.pendingOrder = drawOrderOffer(g.state, player);
    expect(sc.pendingOrder.options).toHaveLength(3);
    reroll();
    expect(sc.pendingOrder.options).toHaveLength(4);
    delete sc.pendingOrder;

    sc.pendingDoctrine = drawDoctrineOffer(g.state, player, governmentDef(sc.government).tier);
    expect(sc.pendingDoctrine.options).toHaveLength(3);
    reroll();
    expect(sc.pendingDoctrine.options).toHaveLength(4);
    delete sc.pendingDoctrine;

    player.pantheon.pending = drawBeliefOffer(g.state, player);
    expect(player.pantheon.pending.options).toHaveLength(3);
    reroll();
    expect(player.pantheon.pending.options).toHaveLength(4);
    delete player.pantheon.pending;

    player.greatPersonOffer = drawGreatPersonOffer(g.state, player, 'scholar');
    expect(player.greatPersonOffer.options).toHaveLength(3);
    reroll();
    expect(player.greatPersonOffer.options).toHaveLength(4);
    expect(sc.freeRerolls).toBe(0);
    g.state.recruited.push(player.greatPersonOffer.options[0]!);
    expect(applyCommand(g.state, { type: 'chooseGreatPerson', playerId: 0, optionIndex: 0 }).ok).toBe(true);
    expect(player.greatPersonOffer.options).toHaveLength(4);
    expect(player.greatPersonOffer.options.every(id => greatPersonDef(id).family === 'scholar')).toBe(true);
  });

  it('deals the same replacement hand from the same seed', () => {
    const a = drafting(11, 500);
    const b = drafting(11, 500);
    expect(dispatch(a, { type: 'rerollOffer', playerId: 0 } as Command).ok).toBe(true);
    expect(dispatch(b, { type: 'rerollOffer', playerId: 0 } as Command).ok).toBe(true);
    expect(playerById(a.state, 0)!.statecraft.pendingOrder).toEqual(
      playerById(b.state, 0)!.statecraft.pendingOrder,
    );
  });

  it('leaves the pity and the tier exactly where they were', () => {
    const g = drafting(7, 500);
    const sc = playerById(g.state, 0)!.statecraft;
    sc.orderSkips = 3;
    sc.drafts = 6;
    sc.tier = 1;
    expect(dispatch(g, { type: 'rerollOffer', playerId: 0 } as Command).ok).toBe(true);
    // A pass banks pity; paying for another hand is the opposite bargain.
    expect(sc.orderSkips).toBe(3);
    expect(sc.drafts).toBe(6);
  });

  it("keeps the culture the hand cost, and a free hand's lack of one (Magisterial batch MG5)", () => {
    // The Magisterial triage's reading 11: a rerolled hand keeps the price of
    // the hand it replaced, because the reroll is paid in faith, not culture.
    const g = drafting(7, 500);
    const sc = playerById(g.state, 0)!.statecraft;
    sc.pendingOrder!.price = 61;
    const first = sc.pendingOrder!.options;
    expect(dispatch(g, { type: 'rerollOffer', playerId: 0 } as Command).ok).toBe(true);
    expect(sc.pendingOrder?.options).not.toBe(first);
    expect(sc.pendingOrder?.price).toBe(61);
    // A second redraw keeps it too.
    expect(dispatch(g, { type: 'rerollOffer', playerId: 0 } as Command).ok).toBe(true);
    expect(sc.pendingOrder?.price).toBe(61);
    // A free hand had no price, and its redraw has none.
    delete sc.pendingOrder!.price;
    expect(dispatch(g, { type: 'rerollOffer', playerId: 0 } as Command).ok).toBe(true);
    expect(sc.pendingOrder).toBeDefined();
    expect('price' in sc.pendingOrder!).toBe(false);
  });

  it('refuses a seat that has ended its turn', () => {
    const g = drafting(7, 500);
    g.state.turnEnded[0] = true;
    const before = snapshotState(g.state);
    expect(applyCommand(g.state, { type: 'rerollOffer', playerId: 0 } as Command).ok).toBe(false);
    expect(snapshotState(g.state)).toEqual(before);
  });
});

// --- the tally the shrine engine reads --------------------------------------

describe('the reroll tally', () => {
  it('raises the count on every card in a chair, and on no card on the bench', () => {
    const g = drafting(7, 500);
    const player = playerById(g.state, 0)!;
    const sc = player.statecraft;
    const index = slotLayout(sc.government).indexOf('wildcard');
    const seated = 'commerceOpenMarket' as (typeof sc.orders)[number];
    const benched = 'commerceSaltTithes' as (typeof sc.orders)[number];
    sc.orders.push(seated, benched);
    sc.slots[index] = { card: seated, sealedUntil: g.state.turn };
    bumpRevision(g.state);

    expect(dispatch(g, { type: 'rerollOffer', playerId: 0 } as Command).ok).toBe(true);
    expect(sc.slots[index]?.rerollsSeen).toBe(1);
    // A second, and it accumulates on the chair.
    sc.pendingOrder = drawOrderOffer(g.state, player);
    expect(dispatch(g, { type: 'rerollOffer', playerId: 0 } as Command).ok).toBe(true);
    expect(sc.slots[index]?.rerollsSeen).toBe(2);
    // The bench watched nothing: the card is held, not seated.
    expect(sc.orders).toContain(benched);
    expect(sc.slots.some((slot) => slot?.card === benched)).toBe(false);
  });
});

// --- the free hand ----------------------------------------------------------

describe('a belief hand’s own ladder', () => {
  // **Re-ruled 2026-09-06, evening** (the user: "make the first reroll free and
  // the following ones cost faith… Prophet rolls should work the same way…
  // Prophet re-rolls reset per roll, and are entirely separate from order
  // drafts"). Every belief hand — the ladder's, a prophet's, a founding's —
  // wears its own count (`BeliefOffer.rerolls`): the first asking is free, the
  // next is the Order draft's base and age multiplier raised to the paid
  // askings on this hand, no door, and `rerollsTaken` never moves.
  it('asks nothing the first time, raises no Order count and redeals the gods', () => {
    const g = game();
    found(g.state, 0);
    learn(g.state, 0, 'divination');
    const player = playerById(g.state, 0)!;
    player.faithPool = 500;
    bumpRevision(g.state);
    player.pantheon.pending = drawBeliefOffer(g.state, player);
    expect(rerollKindFor(player)).toBe('belief');
    expect(rerollError(g.state, 0)).toBeNull();
    expect(explainBeliefRerollCost(g.state, 0)).toEqual({ lines: [], total: 0 });

    const first = player.pantheon.pending.options;
    expect(dispatch(g, { type: 'rerollOffer', playerId: 0 } as Command).ok).toBe(true);
    expect(player.faithPool).toBe(500);
    expect(player.statecraft.rerollsTaken).toBe(0);
    expect(player.pantheon.pending?.rerolls).toBe(1);
    expect(player.pantheon.pending?.options).not.toBe(first);
  });

  it('prices the second asking on the hand’s own count, through no door, and the pick pays nothing', () => {
    const g = game();
    found(g.state, 0);
    learn(g.state, 0, 'divination');
    const player = playerById(g.state, 0)!;
    player.faithPool = 200;
    bumpRevision(g.state);
    openFaithLadder(g.state);
    // The rung was paid at the deal; the hand carries the record.
    expect(player.pantheon.pending?.rungCost).toBe(40);
    expect(player.faithPool).toBe(160);
    // No door on the gods: the calendars gate Order hands only.
    expect(player.techsResearched).not.toContain(ABILITY_TECH.get(RELIGION.reroll.ability)!);
    expect(rerollError(g.state, 0)).toBeNull();
    expect(dispatch(g, { type: 'rerollOffer', playerId: 0 } as Command).ok).toBe(true);
    expect(player.faithPool).toBe(160);
    // The second asking is priced: the base at Æra I, one paid asking's worth
    // of exponent — 35 — and nothing of the Order ladder moves.
    const price = nextBeliefRerollCost(g.state, 0);
    expect(price).toBe(RELIGION.reroll.base.belief);
    expect(explainBeliefRerollCost(g.state, 0).lines.map((line) => line.source))
      .toContain('Asking the gods again');
    expect(dispatch(g, { type: 'rerollOffer', playerId: 0 } as Command).ok).toBe(true);
    expect(player.faithPool).toBe(160 - price);
    expect(player.pantheon.pending?.rerolls).toBe(2);
    expect(player.statecraft.rerollsTaken).toBe(0);
    expect(nextRerollCost(g.state, 0)).toBe(RELIGION.reroll.base.order);
    // A third asking climbs the hand's ladder.
    expect(nextBeliefRerollCost(g.state, 0))
      .toBe(Math.floor(RELIGION.reroll.base.belief * RELIGION.reroll.beliefExponent));
    // The rung rides through every redeal, and the pick asks nothing more.
    expect(player.pantheon.pending?.rungCost).toBe(40);
    expect(dispatch(g, { type: 'chooseBelief', playerId: 0, optionIndex: 0 } as Command).ok)
      .toBe(true);
    expect(player.faithPool).toBe(160 - price);
    expect(player.pantheon.rungs).toBe(1);
  });

  it('refuses a paid asking the bank cannot cover, and touches nothing', () => {
    const g = game();
    found(g.state, 0);
    learn(g.state, 0, 'divination');
    const player = playerById(g.state, 0)!;
    player.faithPool = 40;
    bumpRevision(g.state);
    openFaithLadder(g.state);
    expect(dispatch(g, { type: 'rerollOffer', playerId: 0 } as Command).ok).toBe(true);
    expect(player.faithPool).toBe(0);
    expect(rerollError(g.state, 0)).toMatch(/^Asking again costs \d+ faith/);
    const before = snapshotState(g.state);
    expect(applyCommand(g.state, { type: 'rerollOffer', playerId: 0 } as Command).ok).toBe(false);
    expect(snapshotState(g.state)).toEqual(before);
  });

  it('starts every hand’s count afresh — a prophet’s reroll resets per roll', () => {
    const g = game();
    found(g.state, 0);
    learn(g.state, 0, 'divination');
    const player = playerById(g.state, 0)!;
    player.faithPool = 500;
    bumpRevision(g.state);
    openFaithLadder(g.state);
    dispatch(g, { type: 'rerollOffer', playerId: 0 } as Command);
    dispatch(g, { type: 'rerollOffer', playerId: 0 } as Command);
    expect(player.pantheon.pending?.rerolls).toBe(2);
    dispatch(g, { type: 'chooseBelief', playerId: 0, optionIndex: 0 } as Command);
    // The next hand, dealt by anyone, knows nothing of the last one's askings.
    player.pantheon.pending = drawBeliefOffer(g.state, player);
    expect(player.pantheon.pending.rerolls ?? 0).toBe(0);
    expect(nextBeliefRerollCost(g.state, 0)).toBe(0);
  });

  it('rerolls the paid hand first when a seat is holding both', () => {
    const g = drafting(7, 500);
    const player = playerById(g.state, 0)!;
    learn(g.state, 0, 'divination');
    player.pantheon.pending = drawBeliefOffer(g.state, player);
    const gods = player.pantheon.pending.options;
    expect(rerollKindFor(player)).toBe('order');
    const outcome = settleReroll(g.state, player);
    expect(outcome?.kind).toBe('order');
    expect(outcome?.paid).toBe(25);
    // The free hand is untouched: one verb, and it answers the one that costs.
    expect(player.pantheon.pending.options).toEqual(gods);
  });
});

describe('each draft has its own reroll price', () => {
  it('refuses every reroll when the last eligible name was taken and lets the player close the hand', () => {
    const g = nameDrafting(7, 1000, 'scholar');
    const player = playerById(g.state, 0)!;
    player.gold = 1000;
    player.statecraft.orders.push('theBrokersRedraw');
    player.statecraft.slots.push({ card: 'theBrokersRedraw', sealedUntil: 0 });
    g.state.recruited.push(...LIVE_GREAT_PERSON_IDS.filter(id => greatPersonDef(id).family === 'scholar'));
    bumpRevision(g.state);
    for (const stock of [0, 1]) {
      player.statecraft.freeRerolls = stock;
      bumpRevision(g.state);
      for (const currency of ['faith', 'gold'] as const) {
        const before = snapshotState(g.state);
        const result = applyCommand(g.state, { type: 'rerollOffer', playerId: 0, currency });
        expect(result).toEqual({ ok: false, error: expect.stringContaining('No great person remains') });
        expect(snapshotState(g.state)).toEqual(before);
      }
    }
    expect(applyCommand(g.state, { type: 'chooseGreatPerson', playerId: 0, optionIndex: 0 })).toMatchObject({
      ok: true,
      greatPersonOfferRefreshed: expect.stringContaining('already been called'),
    });
    expect(player.greatPersonOffer).toBeUndefined();
  });

  it('lists the base price for each hand', () => {
    const g = drafting();
    for (const [kind, base] of [['order', 25], ['doctrine', 100], ['greatPerson', 50]] as const) {
      const price = explainRerollCost(g.state, 0, kind);
      expect(price.lines).toEqual([{ source: 'A fresh hand', amount: base }]);
      expect(price.total).toBe(base);
    }
  });

  it('applies the age multiplier to each paid reroll of that hand', () => {
    const g = doctrineDrafting();
    const player = playerById(g.state, 0)!;
    learn(g.state, 0, 'ironWorking');
    player.statecraft.pendingDoctrine!.paidRerolls = 3;
    expect(nextRerollCost(g.state, 0)).toBe(40);
    expect(nextRerollCost(g.state, 0, 'doctrine')).toBe(1280);
    expect(nextRerollCost(g.state, 0, 'greatPerson')).toBe(80);
  });

  it('spends the stock first, doubles the paid price and resets it on a new deal', () => {
    const g = doctrineDrafting();
    const player = playerById(g.state, 0)!;
    const sc = player.statecraft;
    sc.freeRerolls = 1;
    expect(dispatch(g, { type: 'rerollOffer', playerId: 0 } as Command).ok).toBe(true);
    expect(player.faithPool).toBe(500);
    expect(nextRerollCost(g.state, 0, 'doctrine')).toBe(100);
    expect(dispatch(g, { type: 'rerollOffer', playerId: 0 } as Command).ok).toBe(true);
    expect(player.faithPool).toBe(400);
    expect(nextRerollCost(g.state, 0, 'doctrine')).toBe(200);
    expect(nextRerollCost(g.state, 0, 'order')).toBe(25);
    expect(nextRerollCost(g.state, 0, 'greatPerson')).toBe(50);
    sc.pendingDoctrine = drawDoctrineOffer(g.state, player, governmentDef(sc.government).tier);
    expect(nextRerollCost(g.state, 0, 'doctrine')).toBe(100);
  });

  it('deals the Doctrine hand again from the seat’s own tier, and the same seed deals the same', () => {
    const a = doctrineDrafting(11);
    const b = doctrineDrafting(11);
    const first = playerById(a.state, 0)!.statecraft.pendingDoctrine!.options;
    expect(dispatch(a, { type: 'rerollOffer', playerId: 0 } as Command).ok).toBe(true);
    expect(dispatch(b, { type: 'rerollOffer', playerId: 0 } as Command).ok).toBe(true);
    const dealt = playerById(a.state, 0)!.statecraft.pendingDoctrine!;
    expect(dealt.options).not.toBe(first);
    expect(dealt.options.length).toBe(first.length);
    // The tier is the seat's government's, so every card dealt belongs to the
    // pool the first hand came from.
    for (const id of dealt.options) {
      expect(poolDoctrines(governmentDef('councilOfElders').tier)).toContain(id);
    }
    expect(dealt).toEqual(playerById(b.state, 0)!.statecraft.pendingDoctrine);
  });

  it('deals a bought scholar draft again as scholars', () => {
    // The Academy's hand is narrowed when it is bought (`OFFER_PURCHASES`), and
    // a reroll that widened it would hand back something other than what was
    // paid for. The narrowing rides on the offer.
    const g = nameDrafting(9, 500, 'scholar');
    const player = playerById(g.state, 0)!;
    expect(player.greatPersonOffer?.family).toBe('scholar');
    expect(dispatch(g, { type: 'rerollOffer', playerId: 0 } as Command).ok).toBe(true);
    const dealt = player.greatPersonOffer!;
    expect(dealt.family).toBe('scholar');
    for (const id of dealt.options) expect(greatPersonDef(id).family).toBe('scholar');
  });

  it('leaves an ordinary hand unnarrowed through the redeal', () => {
    const g = nameDrafting();
    const player = playerById(g.state, 0)!;
    expect(player.greatPersonOffer?.family).toBeUndefined();
    expect(dispatch(g, { type: 'rerollOffer', playerId: 0 } as Command).ok).toBe(true);
    expect(player.greatPersonOffer?.family).toBeUndefined();
    expect(player.greatPersonOffer?.options.length).toBeGreaterThan(0);
  });

  it('asks the same door of both, and refuses byte-identically when it is shut', () => {
    for (const make of [doctrineDrafting, nameDrafting]) {
      const g = make(7, 500);
      // The calendars, taken back off the seat: a heavy hand meets the Order
      // draft's door and no other.
      const player = playerById(g.state, 0)!;
      const gate = ABILITY_TECH.get(RELIGION.reroll.ability)!;
      player.techsResearched = player.techsResearched.filter((id) => id !== gate);
      bumpRevision(g.state);
      expect(rerollError(g.state, 0)).toBe('Your calendars cannot yet call for a second reading');
      const before = snapshotState(g.state);
      expect(applyCommand(g.state, { type: 'rerollOffer', playerId: 0 } as Command).ok).toBe(false);
      expect(snapshotState(g.state)).toEqual(before);
    }
  });

  it('refuses a bank that cannot cover the doubled price, and touches nothing', () => {
    // Enough for an Order hand and not for a heavy one — the exact seam the
    // doubling opens, and the state must come out of it unchanged.
    const g = doctrineDrafting(7, 40);
    expect(rerollError(g.state, 0)).toBe('A second reading asks 100 faith and Ada has 40');
    const before = snapshotState(g.state);
    expect(applyCommand(g.state, { type: 'rerollOffer', playerId: 0 } as Command).ok).toBe(false);
    expect(snapshotState(g.state)).toEqual(before);
  });

  it('raises no chair’s tally: the Votive Tally counts Order drafts alone', () => {
    const g = doctrineDrafting();
    const sc = playerById(g.state, 0)!.statecraft;
    const index = slotLayout(sc.government).indexOf('wildcard');
    const seated = 'commerceOpenMarket' as (typeof sc.orders)[number];
    sc.orders.push(seated);
    sc.slots[index] = { card: seated, sealedUntil: g.state.turn };
    bumpRevision(g.state);
    expect(dispatch(g, { type: 'rerollOffer', playerId: 0 } as Command).ok).toBe(true);
    expect(sc.rerollsTaken).toBe(1);
    expect(sc.slots[index]?.rerollsSeen ?? 0).toBe(0);
  });

  /**
   * The precedence is `firstBlocker`'s — the order the interface raises the four
   * hands in — so the verb answers the hand the player is looking at, and the
   * free hand is behind every hand that charges the bank.
   */
  it('answers the hands in the order the interface raises them', () => {
    const g = drafting(7, 500);
    const player = playerById(g.state, 0)!;
    learn(g.state, 0, 'divination');
    player.statecraft.government = 'councilOfElders';
    bumpRevision(g.state);
    player.statecraft.pendingDoctrine = drawDoctrineOffer(g.state, player, 1);
    player.pantheon.pending = drawBeliefOffer(g.state, player);
    player.greatPersonOffer = drawGreatPersonOffer(g.state, player);

    expect(rerollKindFor(player)).toBe('order');
    delete player.statecraft.pendingOrder;
    expect(rerollKindFor(player)).toBe('doctrine');
    delete player.statecraft.pendingDoctrine;
    expect(rerollKindFor(player)).toBe('belief');
    delete player.pantheon.pending;
    expect(rerollKindFor(player)).toBe('greatPerson');
    // A spent roster leaves an empty hand behind for an instant; it blocks
    // nothing and is not a hand to reroll.
    player.greatPersonOffer = { options: [] };
    expect(rerollKindFor(player)).toBeNull();
  });
});

// --- a card that forbids the Order reroll -----------------------------------

/**
 * **Officials by Merit** (Magisterial batch MG6, the triage's reading 13): a
 * card may forbid the reroll of an Order hand. The clause is asked in
 * `rerollError` for an Order hand only, so the heavy hands meet exactly the
 * clauses they met before. The card's own tests are in
 * `test/sim/decks/magisterialHands.test.ts`.
 */
describe('a card that forbids the Order reroll', () => {
  /** Seats Officials by Merit for seat 0, in a chair of its own. */
  function seatOfficials(state: GameState): void {
    const sc = playerById(state, 0)!.statecraft;
    const card = 'officialsByMerit' as (typeof sc.orders)[number];
    sc.orders.push(card);
    sc.slots.push({ card, sealedUntil: state.turn });
    bumpRevision(state);
  }

  it('refuses the Order hand, and touches nothing', () => {
    const g = drafting();
    expect(rerollError(g.state, 0)).toBeNull();
    seatOfficials(g.state);
    expect(rerollError(g.state, 0)).toBe('Your laws forbid rerolling an Order hand');
    const before = snapshotState(g.state);
    expect(applyCommand(g.state, { type: 'rerollOffer', playerId: 0 } as Command).ok).toBe(false);
    expect(snapshotState(g.state)).toEqual(before);
  });

  it('leaves a Doctrine hand and a great-person hand to their own clauses', () => {
    for (const make of [doctrineDrafting, nameDrafting]) {
      const g = make(7, 500);
      seatOfficials(g.state);
      expect(rerollError(g.state, 0)).toBeNull();
      expect(dispatch(g, { type: 'rerollOffer', playerId: 0 } as Command).ok).toBe(true);
    }
  });

  it('leaves a belief hand its free first asking', () => {
    const g = game();
    found(g.state, 0);
    learn(g.state, 0, 'divination');
    const player = playerById(g.state, 0)!;
    player.faithPool = 500;
    seatOfficials(g.state);
    player.pantheon.pending = drawBeliefOffer(g.state, player);
    expect(rerollKindFor(player)).toBe('belief');
    expect(rerollError(g.state, 0)).toBeNull();
    expect(dispatch(g, { type: 'rerollOffer', playerId: 0 } as Command).ok).toBe(true);
    expect(player.faithPool).toBe(500);
  });
});
