/**
 * **Commerce batch T7, the pair cards** (`docs/plans/commerce-themes-
 * triage.md`, questions 3 and 4, answered yes). The sheets' sync tests
 * (`commerce.test.ts`, `dominion.test.ts`) check the two rows against both
 * sheets. This file checks what the batch built:
 *
 *   · the `cardDrafted` moment: which seams fire it, and which do not;
 *   · The Art Dealers, a shared Commerce and Magisterial card. It paid on the
 *     moment until batch R1, and now pays +3 gold for each Order in a chair;
 *   · The Standing Army, moved from the Dominion file to the shared file and
 *     now dealt to Commerce seats too (Tier I since batch R1);
 *   · every pair of decks that holds Commerce keeps a shared card at Tier I or
 *     earlier (ruling (qqqqqq) 14).
 */

import { describe, expect, it } from 'vitest';

import { foundCityAt } from '../../../src/sim/cities';
import { applyCommand } from '../../../src/sim/commands';
import { createMap, getTileAt } from '../../../src/sim/map';
import { makeRng } from '../../../src/sim/rng';
import { bumpEconomy } from '../../../src/sim/slate';
import { type GameState, type Player, bumpRevision, playerById } from '../../../src/sim/state';
import {
  describeCard,
  explainCardEmpireYields,
  foldCardYields,
  stripRefs,
  windfallPayout,
} from '../../../src/sim/statecraft';
import { openFreeDraft } from '../../../src/sim/statecraft/draft';
import {
  type DeckId,
  type DoctrineId,
  type OrderId,
  DECK_FILE_ORDERS,
  DECK_IDS,
  orderDef,
  orderIsDealt,
  orderType,
  ordersForDecks,
} from '../../../src/sim/statecraftData';
import { resetVisibility } from '../../../src/sim/visibility';
import { newGame } from '../newGameHelpers';

const ART_DEALERS = 'theArtDealers' as OrderId;
const STANDING_ARMY = 'dominionTheStandingArmy' as OrderId;

/** One seat with a capital on a flat grassland board, beside a second seat. */
function board(): { state: GameState; player: Player } {
  const state = newGame({
    seed: 1,
    sizeName: 'duel',
    players: [
      { name: 'A', color: '#a00', isHuman: true },
      { name: 'B', color: '#00a', isHuman: true },
    ],
  });
  state.map = createMap({ width: 16, height: 10, terrain: 'grassland' });
  resetVisibility(state);
  state.tileOwner = new Array<number | null>(16 * 10).fill(null);
  state.units = [];
  state.cities = [];
  state.camps = [];
  state.nextEntityId = 1;
  state.rng = makeRng(12345);
  foundCityAt(state, 0, getTileAt(state.map, 4, 4)!);
  return { state, player: playerById(state, 0)! };
}

/** Re-reads the board after a write the test made by hand. */
function touch(state: GameState): void {
  bumpRevision(state);
  bumpEconomy(state);
}

/** Puts an Order in a chair for seat 0, the way the reading sees it. */
function seat(state: GameState, player: Player, id: OrderId): void {
  const sc = player.statecraft;
  if (!sc.orders.includes(id)) sc.orders.push(id);
  sc.slots.push({ card: id, sealedUntil: state.turn });
  touch(state);
}

/** Lays an Order hand of the given cards in front of seat 0. */
function offer(player: Player, ...ids: OrderId[]): void {
  player.statecraft.pendingOrder = { options: ids };
}

/** Takes the first card of the hand, through the reducer. */
function pick(state: GameState): void {
  expect(applyCommand(state, { type: 'chooseOrder', playerId: 0, optionIndex: 0 }).ok).toBe(true);
}

// --- the moment --------------------------------------------------------------

/**
 * **The Art Dealers has not ridden the moment since batch R1.** It paid 15
 * gold on it, and now pays for each card seated instead. Magisterial's The
 * Court Painter (batch MG2) and The Accessions Register (batch MG5) ride it
 * now, and `test/sim/decks/magisterialDraft.test.ts` pins both. So
 * these tests lend The Art Dealers its old rider for the length of one test,
 * and give the row its own effects back after: the worker keeps its modules
 * between files, so a row left changed would change other files' tests.
 */
function withDraftRider(run: () => void): () => void {
  return () => {
    const def = orderDef(ART_DEALERS);
    const own = def.effects;
    def.effects = [{ kind: 'windfallRider', occasion: 'cardDrafted', grant: { yield: 'gold', amount: 15 } }];
    try {
      run();
    } finally {
      def.effects = own;
    }
  };
}

describe('the card-drafted moment', () => {
  it('pays a rider on it 15 gold when a card is picked from a draft', withDraftRider(() => {
    const { state, player } = board();
    seat(state, player, ART_DEALERS);
    offer(player, 'marketDay' as OrderId);
    const gold = player.gold;
    const culture = player.culturePool;
    const science = player.sciencePool;
    pick(state);
    expect(player.statecraft.orders).toContain('marketDay');
    expect(player.gold - gold).toBe(15);
    // Gold only: the card pays nothing else.
    expect(player.culturePool).toBe(culture);
    expect(player.sciencePool).toBe(science);
  }));

  it('counts a charter, after its grant is applied', withDraftRider(() => {
    const { state, player } = board();
    seat(state, player, ART_DEALERS);
    offer(player, 'thePlantersCharter' as OrderId);
    const gold = player.gold;
    pick(state);
    expect(player.charteredBuildings).toContain('plantationHouse');
    expect(player.gold - gold).toBe(15);
  }));

  it('counts a pick from a free draft, which is the same pick', withDraftRider(() => {
    const { state, player } = board();
    seat(state, player, ART_DEALERS);
    expect(openFreeDraft(state, player)).toBe(true);
    const gold = player.gold;
    pick(state);
    expect(player.gold - gold).toBe(15);
  }));

  it('pays once for each card drafted', withDraftRider(() => {
    const { state, player } = board();
    seat(state, player, ART_DEALERS);
    const gold = player.gold;
    offer(player, 'marketDay' as OrderId);
    pick(state);
    offer(player, 'theMineralTrade' as OrderId);
    pick(state);
    expect(player.gold - gold).toBe(30);
  }));

  it('pays nothing for a Reform, a Doctrine or a refused pick', withDraftRider(() => {
    const { state, player } = board();
    seat(state, player, ART_DEALERS);
    const gold = player.gold;
    offer(player, 'marketDay' as OrderId);
    expect(applyCommand(state, { type: 'reform', playerId: 0 }).ok).toBe(true);
    expect(player.gold).toBe(gold);
    // A Doctrine is held, not drafted into the collection.
    player.statecraft.pendingDoctrine = { options: ['theSteppeConfederacy' as DoctrineId] };
    expect(applyCommand(state, { type: 'chooseDoctrine', playerId: 0, optionIndex: 0 }).ok).toBe(true);
    expect(player.statecraft.doctrines).toContain('theSteppeConfederacy');
    expect(player.gold).toBe(gold);
    // A refused pick changes nothing.
    offer(player, 'marketDay' as OrderId);
    expect(applyCommand(state, { type: 'chooseOrder', playerId: 0, optionIndex: 3 }).ok).toBe(false);
    expect(player.gold).toBe(gold);
  }));

  it('pays nothing while the rider sits in the collection and not in a chair', withDraftRider(() => {
    const { state, player } = board();
    player.statecraft.orders.push(ART_DEALERS);
    touch(state);
    offer(player, 'marketDay' as OrderId);
    const gold = player.gold;
    pick(state);
    expect(player.gold).toBe(gold);
  }));

  it('does not pay a rider for drafting itself', withDraftRider(() => {
    const { state, player } = board();
    offer(player, ART_DEALERS);
    const gold = player.gold;
    pick(state);
    expect(player.statecraft.orders).toContain(ART_DEALERS);
    expect(player.gold).toBe(gold);
  }));

  it('is a payout of 15 gold and nothing else, read off the seated card', withDraftRider(() => {
    const { state, player } = board();
    seat(state, player, ART_DEALERS);
    const payout = windfallPayout(state, 0, 'cardDrafted');
    expect(payout.grants).toHaveLength(1);
    expect(payout.grants[0]).toMatchObject({ yield: 'gold', amount: 15 });
    // A different moment is not this one.
    expect(windfallPayout(state, 0, 'draftRerolled').grants).toHaveLength(0);
  }));

  it('pays nothing on The Art Dealers since batch R1, which took its rider off', () => {
    const { state, player } = board();
    seat(state, player, ART_DEALERS);
    expect(windfallPayout(state, 0, 'cardDrafted').grants).toHaveLength(0);
  });
});

// --- the seams, pinned by source --------------------------------------------

/** Every `src/sim` file, with its comments taken out. */
const SIM = import.meta.glob('../../../src/sim/**/*.ts', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>;

function code(text: string): string {
  return text
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .split('\n')
    .map((line) => line.replace(/\/\/.*$/, ''))
    .join('\n');
}

/** The files of `src/sim` whose code (not comments) holds `needle`, by short path. */
function filesWith(needle: string): string[] {
  return Object.entries(SIM)
    .filter(([, text]) => code(text).includes(needle))
    .map(([path]) => path.replace('../../../src/sim/', ''))
    .sort();
}

describe('the seams of the card-drafted moment', () => {
  it('is named in code by its declaration and by one helper, and nowhere else', () => {
    expect(filesWith("'cardDrafted'")).toEqual(['statecraft/draft.ts', 'statecraftData.ts']);
    const draft = code(SIM['../../../src/sim/statecraft/draft.ts']!);
    const helper = /export function payCardDrafted\([\s\S]*?\n\}/.exec(draft)?.[0] ?? '';
    expect(helper, 'payCardDrafted found').toContain("'cardDrafted'");
    expect(draft.split("'cardDrafted'")).toHaveLength(2);
  });

  it('is paid by one seam, the card settled, after the card, its charter and its units', () => {
    // `payCardDrafted` is called from one tail, `settleCardTaken` in
    // `cities.ts`, and from nowhere else in the sim (Magisterial batch MG14).
    // Every way a card enters the collection goes through that tail: the
    // reducer's pick and The Cabinet of Curiosities' card.
    expect(filesWith('payCardDrafted(')).toEqual(['cities.ts', 'statecraft/draft.ts']);
    const cities = code(SIM['../../../src/sim/cities.ts']!);
    expect(cities.split('payCardDrafted(')).toHaveLength(2);
    const tail = /export function settleCardTaken\([\s\S]*?\n\}/.exec(cities)?.[0] ?? '';
    expect(tail.length, 'settleCardTaken found').toBeGreaterThan(100);
    const units = tail.indexOf('raiseOnDraft(');
    const law = tail.indexOf('forgetTheLaw(state)');
    const paid = tail.indexOf('payCardDrafted(');
    expect(units, 'the on-draft grants are paid first').toBeGreaterThan(-1);
    expect(law, 'the law is dropped for a charter after them').toBeGreaterThan(units);
    expect(paid, 'and the moment is paid last').toBeGreaterThan(Math.max(units, law));
    expect(tail).toContain('payCardDrafted(state, player, price)');
    // The pick reads the hand's price before it removes the hand (Magisterial
    // batch MG5), settles the card, and hands both to the tail.
    const commands = code(SIM['../../../src/sim/commands.ts']!);
    expect(commands).not.toContain('payCardDrafted');
    expect(commands).not.toContain('raiseOnDraft');
    const body = /function applyChooseOrder\([\s\S]*?\n\}/.exec(commands)?.[0] ?? '';
    expect(body.length, 'applyChooseOrder found').toBeGreaterThan(100);
    const price = body.indexOf('pendingOrder?.price');
    const settled = body.indexOf('settleOrderChoice(');
    const taken = body.indexOf('settleCardTaken(state, actor, taken, price)');
    expect(price, 'the price is read before the card is settled').toBeGreaterThan(-1);
    expect(price).toBeLessThan(settled);
    expect(taken, 'and the tail runs after the card is settled').toBeGreaterThan(settled);
    // The tail's other caller is the granted card, with no price.
    const raise = /export function payImmediateGrants\([\s\S]*?\n\}/.exec(cities)?.[0] ?? '';
    expect(raise).toContain('settleCardTaken(state, player, addToCollection(player, drawn))');
    expect(cities.split('settleCardTaken(')).toHaveLength(3);
    // The third caller is the card of a captured town's former owner (The
    // Devshirme), paid by `payWindfallGrants` with no price.
    expect(filesWith('settleCardTaken(')).toEqual(['cities.ts', 'commands.ts', 'statecraft/evaluator.ts']);
    // In draft.ts the only call is the definition itself.
    const draft = code(SIM['../../../src/sim/statecraft/draft.ts']!);
    expect(draft.split('payCardDrafted(')).toHaveLength(2);
    expect(draft).toContain('export function payCardDrafted(');
  });

  it('is not paid by a Reform or a Doctrine', () => {
    const draft = code(SIM['../../../src/sim/statecraft/draft.ts']!);
    for (const name of ['reformAt', 'settleDoctrineChoice', 'settleDoctrineSkip']) {
      const body = new RegExp(`export function ${name}\\([\\s\\S]*?\\n\\}`).exec(draft)?.[0] ?? '';
      expect(body.length, `${name} found`).toBeGreaterThan(50);
      expect(body, name).not.toContain('payCardDrafted');
      expect(body, name).not.toContain('cardDrafted');
    }
  });
});

// --- the two rows ------------------------------------------------------------

describe('The Art Dealers', () => {
  it('is a shared Commerce and Magisterial row, Tier I, common and Economic, and dealt', () => {
    expect(DECK_FILE_ORDERS.common).toContain(ART_DEALERS);
    const def = orderDef(ART_DEALERS);
    expect(def.name).toBe('The Art Dealers');
    expect(def.decks).toEqual(['commerce', 'magisterial']);
    expect(def.band).toBe(1);
    expect(def.rarity).toBe('common');
    expect(orderType(ART_DEALERS)).toBe('economic');
    // Batch R1 (the user, 2026-10-25: "revise: +3 gold for each card slotted
    // in your government").
    expect(def.text).toBe('+3 gold for each card seated in your government.');
    expect(def.effects).toEqual([
      { kind: 'pays', where: 'empire', basis: 'count', to: 'gold', amount: 3, count: 'slottedOrders' },
    ]);
    expect(orderIsDealt(ART_DEALERS)).toBe(true);
    expect(ordersForDecks(['commerce', 'dominion'])).toContain(ART_DEALERS);
    expect(ordersForDecks(['magisterial', 'devotion'])).toContain(ART_DEALERS);
    expect(ordersForDecks(['dominion', 'scientific'])).not.toContain(ART_DEALERS);
  });

  it('says what it does in words', () => {
    const words = describeCard(ART_DEALERS).map((clause) => stripRefs(clause.text));
    expect(words).toEqual(['+3 gold per Order you have seated']);
  });


  it('pays +3 gold for each Order in a chair, itself included, and nothing for a charter or a card off the council', () => {
    const { state, player } = board();
    const gold = (): number => foldCardYields(explainCardEmpireYields(state, 0)).gold;
    // In the collection and not in a chair, it pays nothing.
    player.statecraft.orders.push(ART_DEALERS);
    touch(state);
    expect(gold()).toBe(0);
    // Seated alone, it counts itself.
    seat(state, player, ART_DEALERS);
    expect(gold()).toBe(3);
    seat(state, player, 'marketDay' as OrderId);
    expect(gold()).toBe(6);
    // A card held and not seated does not count.
    player.statecraft.orders.push('theMineralTrade' as OrderId);
    touch(state);
    expect(gold()).toBe(6);
    // A charter takes no chair, so drafting one adds nothing.
    offer(player, 'thePlantersCharter' as OrderId);
    pick(state);
    expect(player.statecraft.orders).toContain('thePlantersCharter');
    expect(gold()).toBe(6);
  });
});

describe('The Standing Army', () => {
  it('moves to the shared file for Dominion and Commerce, with its id, text, tier and type', () => {
    expect(DECK_FILE_ORDERS.common).toContain(STANDING_ARMY);
    expect(DECK_FILE_ORDERS.dominion).not.toContain(STANDING_ARMY);
    const def = orderDef(STANDING_ARMY);
    expect(def.name).toBe('The Standing Army');
    expect(def.decks).toEqual(['dominion', 'commerce']);
    // Tier I since batch R1 (the user: "move to tier 1 (barracks appear later)").
    expect(def.band).toBe(1);
    expect(def.rarity).toBe('uncommon');
    expect(orderType(STANDING_ARMY)).toBe('military');
    // Batch DS2 cut the Barracks half: one effect, one line.
    expect(def.text).toBe('Garrisoned units cost no upkeep.');
    expect(def.effects).toEqual([{ kind: 'upkeepRebate', free: true, where: 'garrison' }]);
    expect(orderIsDealt(STANDING_ARMY)).toBe(true);
  });

  it('is dealt to a Commerce seat and still to a Dominion seat', () => {
    expect(ordersForDecks(['commerce', 'expansionist'])).toContain(STANDING_ARMY);
    expect(ordersForDecks(['dominion', 'magisterial'])).toContain(STANDING_ARMY);
    expect(ordersForDecks(['devotion', 'scientific'])).not.toContain(STANDING_ARMY);
  });
});

describe('each Commerce pair keeps an early shared card (ruling (qqqqqq) 14)', () => {
  it('holds a live shared card at Tier I or earlier for Commerce and every other deck', () => {
    const early = (other: DeckId): string[] =>
      DECK_FILE_ORDERS.common
        .filter((id) => {
          const def = orderDef(id);
          return (
            orderIsDealt(id) &&
            def.band <= 1 &&
            def.decks.includes('commerce') &&
            def.decks.includes(other)
          );
        })
        .map((id) => orderDef(id).name);
    for (const other of DECK_IDS) {
      if (other === 'commerce') continue;
      expect(early(other).length, `Commerce and ${other}`).toBeGreaterThan(0);
    }
    expect(early('dominion')).toContain('The Standing Army');
    expect(early('magisterial')).toContain('The Art Dealers');
  });
});
