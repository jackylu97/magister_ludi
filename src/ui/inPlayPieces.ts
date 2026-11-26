/**
 * **What is in force for a seat, as the In play screen lays it out.** No DOM
 * here: this module lists the pieces and reads their figures, `inPlayBoard.ts`
 * sorts and shelves them, and `inPlayScreen.ts` draws them. The rulings are in
 * `docs/flags.md`, from "In play: charters show their bonus only" (2026-11-25)
 * to "In play: the user's comments on the fourth pass" (2026-11-26).
 *
 * The pieces come from the same records the rules' walk reads
 * (`liveEffects` in `src/sim/statecraft/evaluator.ts`), source by source, and
 * sit in three groups. Each group holds a few kinds, and a kind is one stack
 * (`InPlayStack`):
 *
 *   - **The council**: the government and its Doctrines (`layout.government`),
 *     then the Orders in their chairs and the malices (one stack, `order`).
 *     An empty chair is not a piece (`layout.emptyChairs`);
 *   - **Standing**: the wonders; the empire buildings and the buildings that
 *     grant council chairs, which appear once because their empire effect
 *     applies once; the great people's legacies and the beads' caps; the
 *     beliefs (the pantheon's gods, the held religions' enhancers, and the
 *     holy city's share); every met commission, whose lasting reward is a
 *     piece; and every charter held, which is no piece of the walk;
 *   - **Temporary**: every timed effect in force, on the seat, on one of its
 *     towns or on one of its pieces; and every open commission.
 *
 * The leader's two abilities are the crest, drawn in the head.
 *
 * Technologies are never pieces (the user: "Resources and technologies should
 * definitely not be cards"). A charter's figure is the one place a
 * technology's lines show, and that figure is in no sum.
 *
 * `test/ui/inPlayPieces.test.ts` holds every entry of the walk to a piece on
 * this screen or to a technology, so a new source in the walk fails a test
 * until this module places it.
 *
 * The figures
 * -----------
 * Every figure is one reading by the card stamp's method (`cardImpact.ts`): the
 * books with the piece, less the books without it. A group's total is the set
 * of its pieces (`{ kind: 'pieces' }`), and the screen's totals line is the set
 * of every piece on the screen, crest included: the books with everything in
 * force, less the books with none of it. A piece's figure is rounded as the
 * Council screen rounds a plate (`councilPlate`): what its group's total loses
 * without it. So the council's figures here are the Council screen's own.
 *
 * A charter's figure is not a stamp: it is `explainCharterPays`
 * (`src/sim/ledgerFold.ts`), what the charter's building or technology pays
 * now. Those lines are already counted under the Ledger's classes, so the
 * figure is in no sum here.
 */

import type { CardImpactSubject, InPlayPiece, TimedHolder } from '../sim/cardImpact';
import { cardImpactWorlds } from '../sim/cardImpact';
import { beadCapEffects } from '../sim/beads';
import { commissionCollection } from '../sim/commissions';
import { type LedgerClass, LEDGER_CLASSES } from '../sim/ledgerClass';
import { explainCharterPays, explainLedger, foldCharterPays } from '../sim/ledgerFold';
import { authorityOf, explainAuthority, explainHappiness, happinessOf } from '../sim/meters';
import { readEmpire } from '../sim/readings';
import { explainRenown, renownPerTurn } from '../sim/renown';
import { roundYield } from '../sim/yieldFormat';
import { buildingDef, type BuildingId, isBuildingId, isEmpireBuilding, isWonder } from '../sim/buildingData';
import { tileOwnerCityId } from '../sim/cities';
import { FAMILIES, type Family, greatPersonDef, type GreatPersonId } from '../sim/greatPeopleData';
import { leaderDef } from '../sim/leaderData';
import { isMaliceId, maliceDef, type MaliceId } from '../sim/maliceData';
import { beliefDef, type BeliefId, isRiteId } from '../sim/religionData';
import { type GameState, type TimedEffect, cityById, playerById, wondersHeldBy } from '../sim/state';
import {
  EMPIRE_BUILDING_WORDS,
  anyCardDef,
  buildingOpensChairs,
  commissionFulfilledTurn,
  heldReligions,
  liveEffects,
  oneOfAKind,
  timedEffectIsLive,
} from '../sim/statecraft';
import { turnsLeftOn } from './turnsLeft';
import {
  type CardId,
  type DoctrineId,
  type GovernmentId,
  type OrderId,
  doctrineDef,
  governmentDef,
  isDoctrineId,
  isOrderId,
  orderDef,
  slotLayout,
} from '../sim/statecraftData';
import { unitDef } from '../sim/unitData';
import { COUNCIL_VOICES, type CouncilFigures, type CouncilVoice } from './councilTotals';
import type { PlateFigure } from './orderFace';
import { chipName } from './commissionRail';

/** The three groups, in the order a reader meets them: Standing at the left, then the council and Temporary at the right. */
export const IN_PLAY_GROUPS = ['standing', 'council', 'temporary'] as const;
export type InPlayGroupId = (typeof IN_PLAY_GROUPS)[number];

/**
 * **The kinds of piece**, one stack each, in drawing order. The government and
 * its Doctrines are the government column (`layout.government`), not a stack.
 */
export const IN_PLAY_STACKS = ['order', 'wonder', 'building', 'legacy', 'belief', 'met', 'charter', 'timed', 'open'] as const;
export type InPlayStackId = (typeof IN_PLAY_STACKS)[number];

/** Which group each stack sits in. */
export const STACK_GROUP: Readonly<Record<InPlayStackId, InPlayGroupId>> = {
  order: 'council',
  wonder: 'standing',
  building: 'standing',
  legacy: 'standing',
  belief: 'standing',
  met: 'standing',
  charter: 'standing',
  timed: 'temporary',
  open: 'temporary',
};

/** What an entry is: a stack's kind, the government column's two, a leader's ability, or an empty chair. */
export type InPlayKind = InPlayStackId | 'government' | 'doctrine' | 'ability' | 'chair';

/** The screen's words, in one table. Plain, and no number inside a sentence. */
export const IN_PLAY_WORDS = {
  title: 'In play',
  groups: {
    standing: 'Standing',
    council: 'The council',
    temporary: 'Temporary',
  } satisfies Record<InPlayGroupId, string>,
  stacks: {
    order: 'Orders',
    wonder: 'Wonders',
    building: 'Buildings',
    legacy: 'Legacies',
    belief: 'Beliefs',
    met: 'Commissions met',
    charter: 'Charters',
    timed: 'Timed effects',
    open: 'Open commissions',
  } satisfies Record<InPlayStackId, string>,
  government: 'Government',
  doctrine: 'Doctrine',
  emptyChair: 'an empty chair',
  pantheon: 'pantheon',
  holyCity: (town: string) => `Holy city: ${town}`,
  holyCityNoTown: 'The holy city',
  withTown: (town: string) => `with ${town}`,
  legacy: 'legacy',
  bead: 'bead',
  commission: 'commission',
  charter: 'charter',
  malice: 'malice',
  endsTurn: 'ends turn',
  bonusIsTemporary: 'Its bonus shows under Temporary while it runs',
  onSeat: 'your realm',
  toCouncil: 'Council',
  toInPlay: 'In play',
  door: 'In play',
  doorTitle:
    'Everything in force: your council, what stands (wonders, buildings, legacies, beliefs, commissions and charters) and what is temporary. I opens it too.',
  totalsLabel: 'What everything in play pays each turn. Press a total to sort every group by it.',
} as const;

/** Where a piece takes the player when it is clicked. */
export type InPlayLink =
  | { kind: 'council'; card: OrderId | null }
  | { kind: 'city'; cityId: number }
  | { kind: 'faith'; cityId: number | null }
  | { kind: 'reliquary'; person: GreatPersonId | null }
  | { kind: 'leader' }
  | null;

/** The drawn form of a piece. */
export type InPlayForm =
  | 'government'
  | 'doctrine'
  | 'order'
  | 'malice'
  | 'chair'
  | 'wonder'
  | 'belief'
  | 'holyCity'
  | 'legacy'
  | 'bead'
  | 'commission'
  | 'charter'
  | 'open'
  | 'timed'
  | 'ability';

/** One piece on the screen. */
export interface InPlayEntry {
  /** Stable across draws: the arrival's glow and the focus find a piece by it. */
  key: string;
  /** Its kind: which stack it is in, or which part of the council or head. */
  kind: InPlayKind;
  /** Its group, or the head's crest. */
  group: InPlayGroupId | 'crest';
  form: InPlayForm;
  /** The piece's own name, from its data row. */
  name: string;
  /** The small line under the name: its town, its pantheon, its holder. */
  sub: string | null;
  /** The card row whose text the piece shows, or null (a chair, a holy city). */
  card: CardId | null;
  /**
   * How the board without it is built, or null for what is no piece of the
   * walk: an empty chair, a charter, a commission met with no lasting reward,
   * an open commission.
   */
  piece: InPlayPiece | null;
  /** The figure's reading, or null where `piece` is null. */
  subject: CardImpactSubject | null;
  /** A temporary piece's last turn: it is in force until this turn begins. */
  endsTurn?: number;
  /**
   * The turns a piece with a duration has left, derived from `endsTurn` on the
   * turn the screen was built. Nothing stores it.
   */
  turnsLeft?: number;
  /**
   * The one quiet line of a seated card whose whole effect is a timed bonus:
   * it says where the bonus shows. A row with this is never blank.
   */
  waiting?: string;
  /** A council entry's chair, counted from nought. */
  chair?: number;
  /** A wonder's town, for its picture window and its link. */
  cityId?: number;
  /** A met commission: the turn it was met on. */
  metTurn?: number;
  link: InPlayLink;
}

export interface InPlayStack {
  id: InPlayStackId;
  group: InPlayGroupId;
  name: string;
  /** In the walk's order. The board sorts them (`inPlayBoard.ts`). */
  entries: InPlayEntry[];
  /** How many pieces the head counts. */
  count: number;
}

export interface InPlayLayout {
  /** The government column: the government, then its Doctrines. */
  government: InPlayEntry[];
  /** One stack for each kind, in `IN_PLAY_STACKS` order. */
  stacks: InPlayStack[];
  /** The council's empty chairs, in chair order. Not pieces. */
  emptyChairs: InPlayEntry[];
  /** The leader's abilities, for the crest. */
  crest: InPlayEntry[];
  /** The leader's name, or null for a seat with no leader. */
  leader: string | null;
  /**
   * Pieces read into the totals and drawn nowhere: the leader's own line (the
   * effects of the unique piece, which ride the leader's law).
   */
  hidden: InPlayPiece[];
}

/**
 * Is every effect of this Order a moment that starts a timed bonus? Such a
 * card pays nothing each turn itself: its bonus is a piece under Temporary
 * while it runs.
 */
function startsOnlyTimedBonuses(id: OrderId): boolean {
  const effects = orderDef(id).effects;
  return (
    effects.length > 0 &&
    effects.every(
      (effect) =>
        effect.kind === 'windfallRider' &&
        (effect.grant?.timed !== undefined || effect.grant?.actorTimed !== undefined),
    )
  );
}

/** A piece's reading by the stamp of one piece. */
function single(piece: InPlayPiece): CardImpactSubject {
  return { kind: 'pieces', pieces: [piece] };
}

/** The town that holds a holy site's hex, by name, or null. */
function holyTownName(state: GameState, col: number, row: number): string | null {
  const id = tileOwnerCityId(state, col, row);
  return id === null ? null : (cityById(state, id)?.name ?? null);
}

/** Does a commission's reward keep paying once it is met? Then the met commission is a piece. */
function rewardLasts(card: OrderId): boolean {
  return (orderDef(card).commission?.reward ?? []).some((reward) => (reward.lasting?.length ?? 0) > 0);
}

/**
 * **Every piece in force for this seat**, laid out by kind. No readings: the
 * door's count and the arrival read this, so it is cheap.
 */
export function inPlayLayout(state: GameState, seat: number): InPlayLayout {
  const player = playerById(state, seat);
  const stacksOf = (lists: Partial<Record<InPlayStackId, InPlayEntry[]>>): InPlayStack[] =>
    IN_PLAY_STACKS.map((id) => {
      const entries = lists[id] ?? [];
      return { id, group: STACK_GROUP[id], name: IN_PLAY_WORDS.stacks[id], entries, count: entries.length };
    });
  if (!player) return { government: [], stacks: stacksOf({}), emptyChairs: [], crest: [], leader: null, hidden: [] };
  const sc = player.statecraft;

  // The government column: the law, then its Doctrines in the order taken.
  const government: InPlayEntry[] = [
    {
      key: `government:${sc.government}`,
      kind: 'government',
      group: 'council',
      form: 'government',
      name: governmentDef(sc.government as GovernmentId).name,
      sub: null,
      card: sc.government,
      piece: { kind: 'government' },
      subject: { kind: 'government', id: sc.government as GovernmentId },
      link: { kind: 'council', card: null },
    },
  ];
  for (const id of sc.doctrines) {
    if (!isDoctrineId(id)) continue;
    government.push({
      key: `doctrine:${id}`,
      kind: 'doctrine',
      group: 'council',
      form: 'doctrine',
      name: doctrineDef(id).name,
      sub: null,
      card: id,
      piece: { kind: 'doctrine', id: id as DoctrineId },
      subject: { kind: 'doctrine', id: id as DoctrineId },
      link: { kind: 'council', card: null },
    });
  }

  // The council: the Order or the malice in each chair, in chair order, then a
  // malice with no chair. An empty chair is set apart: it is not a piece.
  const orders: InPlayEntry[] = [];
  const emptyChairs: InPlayEntry[] = [];
  const maliceAt = new Map<number, MaliceId>();
  const loose: MaliceId[] = [];
  for (const held of player.malices) {
    if (!isMaliceId(held.id)) continue;
    if (held.chair === undefined) loose.push(held.id);
    else maliceAt.set(held.chair, held.id);
  }
  const maliceEntry = (id: MaliceId, chair: number | undefined, index: number): InPlayEntry => ({
    key: `malice:${id}:${chair ?? `loose${index}`}`,
    kind: 'order',
    group: 'council',
    form: 'malice',
    name: maliceDef(id).name,
    sub: IN_PLAY_WORDS.malice,
    card: id,
    piece: { kind: 'malice', id },
    subject: single({ kind: 'malice', id }),
    ...(chair === undefined ? {} : { chair }),
    link: { kind: 'council', card: null },
  });
  sc.slots.forEach((slot, chair) => {
    const malice = maliceAt.get(chair);
    if (malice !== undefined) {
      orders.push(maliceEntry(malice, chair, 0));
      return;
    }
    if (slot !== null && isOrderId(slot.card)) {
      const id = slot.card;
      // **A card whose whole effect is a timed bonus points at where the bonus
      // shows** (the user, 2026-11-22: "it's added as a temporary ability ...
      // That's fine, we can keep it like this. I like this better actually, in
      // that it implies the bonus will persist even if i take the card out").
      // The bonus is its own piece under Temporary. The card's row has no figure
      // each turn, so it carries one quiet line and is not blank.
      const waiting = startsOnlyTimedBonuses(id) ? IN_PLAY_WORDS.bonusIsTemporary : null;
      orders.push({
        key: `order:${id}`,
        kind: 'order',
        group: 'council',
        form: 'order',
        name: orderDef(id).name,
        sub: null,
        card: id,
        piece: { kind: 'order', chair },
        subject: { kind: 'order', id },
        ...(waiting === null ? {} : { waiting }),
        chair,
        link: { kind: 'council', card: id },
      });
      return;
    }
    emptyChairs.push({
      key: `chair:${chair}`,
      kind: 'chair',
      group: 'council',
      form: 'chair',
      name: IN_PLAY_WORDS.emptyChair,
      sub: null,
      card: null,
      piece: null,
      subject: null,
      chair,
      link: { kind: 'council', card: null },
    });
  });
  loose.forEach((id, index) => orders.push(maliceEntry(id, undefined, index)));

  // Buildings with an empire effect: the wonders, and the empire buildings and
  // the buildings that open a chair. Each once, in the walk's order.
  const wonders: InPlayEntry[] = [];
  const buildings: InPlayEntry[] = [];
  const seen = new Set<BuildingId>();
  for (const city of state.cities) {
    if (city.ownerId !== seat) continue;
    for (const id of city.buildings) {
      if (seen.has(id) || (!oneOfAKind(id) && !buildingOpensChairs(id))) continue;
      seen.add(id);
      const wonder = isWonder(id);
      (wonder ? wonders : buildings).push({
        key: `wonder:${id}`,
        kind: wonder ? 'wonder' : 'building',
        group: 'standing',
        form: 'wonder',
        name: buildingDef(id).name,
        // An empire building says which it is.
        sub: isEmpireBuilding(id) ? EMPIRE_BUILDING_WORDS.inTown(city.name) : IN_PLAY_WORDS.withTown(city.name),
        card: id,
        piece: { kind: 'wonder', id },
        subject: single({ kind: 'wonder', id }),
        cityId: city.id,
        link: { kind: 'city', cityId: city.id },
      });
    }
  }

  // Beliefs: the pantheon, then each held religion's enhancers and its share.
  const beliefs: InPlayEntry[] = [];
  const beliefEntry = (id: BeliefId, sub: string): InPlayEntry => ({
    key: `belief:${id}`,
    kind: 'belief',
    group: 'standing',
    form: 'belief',
    name: beliefDef(id).name,
    sub,
    card: id,
    piece: { kind: 'belief', id },
    subject: single({ kind: 'belief', id }),
    link: { kind: 'faith', cityId: null },
  });
  for (const id of player.pantheon.beliefs) beliefs.push(beliefEntry(id, IN_PLAY_WORDS.pantheon));
  for (const faith of heldReligions(state, seat)) {
    for (const id of faith.enhancer) beliefs.push(beliefEntry(id, faith.name));
    const site = faith.holySite;
    const town = site === undefined ? null : holyTownName(state, site.col, site.row);
    beliefs.push({
      key: `holyCity:${faith.id}`,
      kind: 'belief',
      group: 'standing',
      form: 'holyCity',
      name: town === null ? IN_PLAY_WORDS.holyCityNoTown : IN_PLAY_WORDS.holyCity(town),
      sub: faith.name,
      card: null,
      piece: { kind: 'holyCity', religion: faith.id },
      subject: single({ kind: 'holyCity', religion: faith.id }),
      link: { kind: 'faith', cityId: null },
    });
  }

  // Legacies: the great people spent and not revoked, then the beads' caps.
  const legacies: InPlayEntry[] = [];
  for (const held of player.legacies) {
    if (held.revoked === true) continue;
    const person = greatPersonDef(held.id);
    if (person.onSpend && person.legacy.length === 0) continue;
    legacies.push({
      key: `legacy:${held.id}`,
      kind: 'legacy',
      group: 'standing',
      form: 'legacy',
      name: person.name,
      sub: IN_PLAY_WORDS.legacy,
      card: held.id,
      piece: { kind: 'legacy', id: held.id },
      subject: single({ kind: 'legacy', id: held.id }),
      link: { kind: 'reliquary', person: held.id },
    });
  }
  for (const held of beadCapEffects(player)) {
    legacies.push({
      key: `bead:${held.id}`,
      kind: 'legacy',
      group: 'standing',
      form: 'bead',
      name: held.name,
      sub: IN_PLAY_WORDS.bead,
      card: held.id,
      piece: { kind: 'bead', id: held.id },
      subject: single({ kind: 'bead', id: held.id }),
      link: null,
    });
  }

  // Commissions and charters, from the sim's own grouping. A met commission
  // whose reward lasts is a piece of the walk; one paid once is shown, with no
  // figure. An open commission and a charter are no piece.
  const met: InPlayEntry[] = [];
  const open: InPlayEntry[] = [];
  const charters: InPlayEntry[] = [];
  const held = commissionCollection(sc);
  for (const id of held.fulfilled) {
    const lasting = rewardLasts(id);
    const turn = commissionFulfilledTurn(sc, id);
    met.push({
      key: `commission:${id}`,
      kind: 'met',
      group: 'standing',
      form: 'commission',
      name: chipName(orderDef(id).name),
      sub: IN_PLAY_WORDS.commission,
      card: id,
      piece: lasting ? { kind: 'commission', card: id } : null,
      subject: lasting ? single({ kind: 'commission', card: id }) : null,
      ...(turn === undefined ? {} : { metTurn: turn }),
      link: { kind: 'council', card: null },
    });
  }
  for (const id of held.open) {
    open.push({
      key: `open:${id}`,
      kind: 'open',
      group: 'temporary',
      form: 'open',
      name: chipName(orderDef(id).name),
      sub: IN_PLAY_WORDS.commission,
      card: id,
      piece: null,
      subject: null,
      link: { kind: 'council', card: null },
    });
  }
  for (const id of held.charters) {
    charters.push({
      key: `charter:${id}`,
      kind: 'charter',
      group: 'standing',
      form: 'charter',
      name: orderDef(id).name,
      sub: IN_PLAY_WORDS.charter,
      card: id,
      piece: null,
      subject: null,
      link: { kind: 'council', card: null },
    });
  }

  // Temporary: every timed effect in force, one piece for each card on each holder.
  const timed: InPlayEntry[] = [];
  const addTimed = (
    entries: readonly TimedEffect[] | undefined,
    holder: TimedHolder,
    sub: string,
    link: InPlayLink,
  ): void => {
    const ends = new Map<CardId, number>();
    for (const entry of entries ?? []) {
      if (!timedEffectIsLive(state, entry, seat)) continue;
      ends.set(entry.card, Math.max(ends.get(entry.card) ?? 0, entry.expiresTurn));
    }
    for (const [card, endsTurn] of ends) {
      const where = holder.kind === 'seat' ? 'seat' : `${holder.kind}${holder.id}`;
      timed.push({
        key: `timed:${card}:${where}`,
        kind: 'timed',
        group: 'temporary',
        form: 'timed',
        name: anyCardDef(card).name,
        sub,
        card,
        piece: { kind: 'timed', card, holder },
        subject: { kind: 'timed', card, holder },
        endsTurn,
        turnsLeft: turnsLeftOn(state.turn, endsTurn),
        link,
      });
    }
  };
  addTimed(player.timed, { kind: 'seat' }, IN_PLAY_WORDS.onSeat, null);
  for (const city of state.cities) {
    if (city.ownerId !== seat || !city.timed?.length) continue;
    const rite = city.timed.some((entry) => isRiteId(entry.card));
    addTimed(city.timed, { kind: 'city', id: city.id }, city.name, rite ? { kind: 'faith', cityId: city.id } : { kind: 'city', cityId: city.id });
  }
  for (const unit of state.units) {
    if (unit.ownerId !== seat || !unit.timed?.length) continue;
    addTimed(unit.timed, { kind: 'unit', id: unit.id }, unitDef(unit.type).name, null);
  }
  timed.sort((a, b) => a.endsTurn! - b.endsTurn! || a.name.localeCompare(b.name));

  // The crest: the leader's two abilities, and the leader's own line hidden.
  const crest: InPlayEntry[] = [];
  const hidden: InPlayPiece[] = [];
  let leader: string | null = null;
  if (player.leader !== undefined) {
    const def = leaderDef(player.leader);
    leader = def.name;
    for (const ability of def.abilities) {
      crest.push({
        key: `ability:${ability.id}`,
        kind: 'ability',
        group: 'crest',
        form: 'ability',
        name: ability.name,
        sub: null,
        card: ability.id,
        piece: { kind: 'ability', id: ability.id },
        subject: single({ kind: 'ability', id: ability.id }),
        link: { kind: 'leader' },
      });
    }
    if ((unitDef(def.unit).effects?.length ?? 0) > 0) hidden.push({ kind: 'ability', id: player.leader });
  }

  const stacks = stacksOf({ order: orders, wonder: wonders, building: buildings, legacy: legacies, belief: beliefs, met, charter: charters, timed, open });
  return { government, stacks, emptyChairs, crest, leader, hidden };
}

/**
 * **What arrived since the seat last looked** (frames A2 and A3): the keys of
 * the wonders and beliefs that are new in force. Not state: a fact about what
 * this screen has shown, kept per seat for hot-seat, and empty after a load.
 *
 * `note` is asked after every change of the board with the seat's layout. The
 * first call for a seat only learns what is there, so nothing already in force
 * arrives. A wonder or a belief that is new after that is an arrival until the
 * seat opens In play and closes it again (`seen`).
 */
export interface InPlayArrivals {
  /** Learns the seat's pieces, and returns the keys that arrived just now. */
  note(seat: number, layout: InPlayLayout): string[];
  /** The arrivals not yet seen, top of their stacks on the next open. */
  fresh(seat: number): ReadonlySet<string>;
  /** The seat has seen them: the glow and the door's dot go. */
  seen(seat: number): void;
  /** Forgets everything: a new game or a load. */
  reset(): void;
}

/** The forms that arrive: a wonder finished, a belief chosen. */
const ARRIVING: readonly InPlayForm[] = ['wonder', 'belief'];

export function createInPlayArrivals(): InPlayArrivals {
  const known = new Map<number, Set<string>>();
  const fresh = new Map<number, Set<string>>();
  return {
    note(seat, layout) {
      const now = new Set<string>();
      for (const stack of layout.stacks) for (const entry of stack.entries) if (ARRIVING.includes(entry.form)) now.add(entry.key);
      const before = known.get(seat);
      known.set(seat, now);
      if (before === undefined) return [];
      const arrived = [...now].filter((key) => !before.has(key));
      if (arrived.length > 0) {
        const mine = fresh.get(seat) ?? new Set<string>();
        for (const key of arrived) mine.add(key);
        fresh.set(seat, mine);
      }
      // A piece that left (a wonder lost with its town) is no longer new.
      const mine = fresh.get(seat);
      if (mine !== undefined) for (const key of [...mine]) if (!now.has(key)) mine.delete(key);
      return arrived;
    },
    fresh(seat) {
      return fresh.get(seat) ?? new Set();
    },
    seen(seat) {
      fresh.delete(seat);
    },
    reset() {
      known.clear();
      fresh.clear();
    },
  };
}

/** Every entry the screen draws: the government column, then each stack. The crest and the empty chairs are not in it. */
export function layoutEntries(layout: InPlayLayout): InPlayEntry[] {
  return [...layout.government, ...layout.stacks.flatMap((stack) => stack.entries)];
}

/**
 * The entries with the arrivals first, in the order they arrived (frame A3:
 * "the wonder is on top of its stack with a glow"), and the rest in their own
 * order. The board keeps an arrival first at rest until the seat has seen it.
 */
export function arrivalsOnTop<T extends { key: string }>(entries: readonly T[], fresh: ReadonlySet<string>): T[] {
  if (fresh.size === 0) return [...entries];
  const top = entries.filter((entry) => fresh.has(entry.key));
  return [...top, ...entries.filter((entry) => !fresh.has(entry.key))];
}

/** The stack of one kind. */
export function stackOf(layout: InPlayLayout, id: InPlayStackId): InPlayStack {
  return layout.stacks.find((stack) => stack.id === id)!;
}

/** How many pieces the door counts: everything the screen draws, an empty chair not among them. */
export function inPlayCount(layout: InPlayLayout): number {
  return layoutEntries(layout).length;
}

/** The pieces of a stack, for its total. */
export function stackPieces(layout: InPlayLayout, stack: InPlayStackId): InPlayPiece[] {
  return stackOf(layout, stack).entries.flatMap((entry) => (entry.piece === null ? [] : [entry.piece]));
}

/** The pieces a group's total is read over. The council's include the government column. */
export function groupPieces(layout: InPlayLayout, group: InPlayGroupId): InPlayPiece[] {
  const column = group === 'council' ? layout.government : [];
  const own = layout.stacks.filter((stack) => stack.group === group).flatMap((stack) => stack.entries);
  return [...column, ...own].flatMap((entry) => (entry.piece === null ? [] : [entry.piece]));
}

/** Every piece the screen's totals line is read over: the three groups, the crest and the leader's own line. */
export function allPieces(layout: InPlayLayout): InPlayPiece[] {
  return [
    ...IN_PLAY_GROUPS.flatMap((group) => groupPieces(layout, group)),
    ...layout.crest.flatMap((entry) => (entry.piece === null ? [] : [entry.piece])),
    ...layout.hidden,
  ];
}

/**
 * **The books on a board**: the six yields as the turn banks them
 * (`readEmpire`), the two meters (`happinessOf`, `authorityOf`), and renown
 * each turn (`renownPerTurn`, the fold of `explainRenown`'s recurring half,
 * summed over every family; stage 7). The bots read the same nine channels
 * (`deckReading`, `src/ai/value.ts`).
 *
 * A figure here is the books on the stamp's two boards (`cardImpactWorlds`),
 * one less the other. That is the fold of the card stamp's own list
 * (`explainCardImpact`) without the labels: the bots price a card the same way
 * and `test/sim/aiCardStamp.slow.test.ts` holds the two equal, and
 * `test/ui/inPlayPieces.test.ts` holds it for the In play subjects. The labelled
 * list costs some twenty times as much at a late game, and this screen prints
 * figures only.
 */
export function booksOf(board: GameState, seat: number): CouncilFigures {
  const totals = readEmpire(board, seat).totals;
  return {
    food: totals.food,
    production: totals.production,
    gold: totals.gold,
    science: totals.science,
    culture: totals.culture,
    faith: totals.faith,
    happiness: happinessOf(board, seat),
    authority: authorityOf(board, seat),
    renown: renownPerTurn(board, seat),
  };
}

/** What a subject pays: the books with it, less the books without it. Zero where it has no pair. */
export function piecesFigures(state: GameState, seat: number, subject: CardImpactSubject, real?: CouncilFigures): CouncilFigures {
  const worlds = cardImpactWorlds(state, seat, subject);
  const out = {} as CouncilFigures;
  if (worlds === null) {
    for (const voice of COUNCIL_VOICES) out[voice] = 0;
    return out;
  }
  const after = worlds.with === state && real !== undefined ? real : booksOf(worlds.with, seat);
  const before = worlds.without === state && real !== undefined ? real : booksOf(worlds.without, seat);
  for (const voice of COUNCIL_VOICES) out[voice] = after[voice] - before[voice];
  return out;
}

/** A piece's plate: its figures rounded as the Council screen rounds them, against its stack's total. */
export function plateAgainst(reference: Readonly<CouncilFigures>, own: Readonly<CouncilFigures>): PlateFigure[] {
  const out: PlateFigure[] = [];
  for (const voice of COUNCIL_VOICES) {
    const amount = roundYield(reference[voice]) - roundYield(reference[voice] - own[voice]);
    if (amount !== 0) out.push({ voice, amount });
  }
  return out;
}

/**
 * A charter's figure: what its building or technology pays now
 * (`explainCharterPays`), each voice rounded on its own. It is in no total.
 */
export function charterPlate(state: GameState, seat: number, charter: OrderId): { figures: CouncilFigures; plate: PlateFigure[] } {
  const paid = foldCharterPays(explainCharterPays(state, seat, charter));
  const figures = {} as CouncilFigures;
  const plate: PlateFigure[] = [];
  for (const voice of COUNCIL_VOICES) {
    figures[voice] = paid[voice];
    const amount = roundYield(paid[voice]);
    if (amount !== 0) plate.push({ voice, amount });
  }
  return { figures, plate };
}

/** The figures the screen draws: the totals, each group's total, and each piece's plate. */
export interface InPlayReading {
  /** The screen's totals line, exact (the books with everything in force, less with none). */
  total: CouncilFigures;
  /** Each group's total, exact: the rounding reference of its pieces' plates. */
  groups: Record<InPlayGroupId, CouncilFigures>;
  /** The crest's total, exact: the rounding reference of the abilities' plates. */
  crest: CouncilFigures;
  /** Each piece's figures, exact, by key. A charter's are its reading, in no total. */
  figures: Map<string, CouncilFigures>;
  /** Each piece's plate, by key: what its group's total loses without it. Empty for a rule. */
  plates: Map<string, PlateFigure[]>;
  /** The Council screen's own totals line, exact: the rounding reference of the council's cards. */
  council: CouncilFigures;
  /** The books on the real board, exact: the empire's own figures. */
  books: CouncilFigures;
  /** False while some pieces' figures are still to read (`continueInPlayReading`). */
  done: boolean;
  /** How long the reading has taken so far, in milliseconds (the late-game measure). */
  ms: number;
}

/** A reading in progress: the figures so far, and the pieces still to read. */
interface ReadingInProgress {
  revision: number;
  reading: InPlayReading;
  /** Each piece still to read, with its rounding reference; a charter has none. */
  queue: { entry: InPlayEntry; reference: CouncilFigures | null }[];
}

/** One reading per board and seat, until the board's revision moves. */
const READINGS = new WeakMap<GameState, Map<number, ReadingInProgress>>();

/**
 * **The screen's totals and each group's total, read now; each piece's figure
 * read after.** A late game holds some seventy pieces and each is one board,
 * so the sheet opens on the totals and fills the pieces in short turns
 * (`continueInPlayReading`). The reading is kept until the board's revision
 * moves, so a second open in the same turn reads nothing. The sheet asks on
 * open and on a change of state, never on a frame.
 */
export function beginInPlayReading(state: GameState, seat: number, layout: InPlayLayout): InPlayReading {
  const memo = READINGS.get(state)?.get(seat);
  if (memo !== undefined && memo.revision === state.revision) return memo.reading;
  const started = performance.now();
  const books = booksOf(state, seat);
  const read = (subject: CardImpactSubject): CouncilFigures => piecesFigures(state, seat, subject, books);
  const groups = {} as Record<InPlayGroupId, CouncilFigures>;
  for (const group of IN_PLAY_GROUPS) groups[group] = read({ kind: 'pieces', pieces: groupPieces(layout, group) });
  const crestPieces = layout.crest.flatMap((entry) => (entry.piece === null ? [] : [entry.piece]));
  const crest = read({ kind: 'pieces', pieces: crestPieces });
  const total = read({ kind: 'pieces', pieces: allPieces(layout) });
  // The government, the Doctrines and the seated Orders round against the
  // Council screen's own totals line, so a card shows the same figure on both
  // screens. A malice is not on that line (stage 2), so it rounds against the
  // council group's total, which counts it.
  const council = read({ kind: 'council' });
  const queue: ReadingInProgress['queue'] = [];
  for (const entry of layoutEntries(layout)) {
    if (entry.kind === 'charter') queue.push({ entry, reference: null });
    else if (entry.subject === null) continue;
    else if (entry.group === 'council' && entry.form !== 'malice') queue.push({ entry, reference: council });
    else queue.push({ entry, reference: groups[entry.group as InPlayGroupId] });
  }
  for (const entry of layout.crest) if (entry.subject !== null) queue.push({ entry, reference: crest });
  const reading: InPlayReading = {
    total,
    groups,
    crest,
    council,
    books,
    figures: new Map(),
    plates: new Map(),
    done: queue.length === 0,
    ms: performance.now() - started,
  };
  const seats = READINGS.get(state) ?? new Map<number, ReadingInProgress>();
  seats.set(seat, { revision: state.revision, reading, queue });
  READINGS.set(state, seats);
  return reading;
}

/**
 * Reads pieces' figures off the queue for up to `budgetMs`, and answers
 * whether the reading is whole. Nothing to do once the board has moved on.
 */
export function continueInPlayReading(state: GameState, seat: number, budgetMs: number): boolean {
  const memo = READINGS.get(state)?.get(seat);
  if (memo === undefined || memo.revision !== state.revision) return true;
  const started = performance.now();
  const { reading, queue } = memo;
  while (queue.length > 0) {
    const { entry, reference } = queue.shift()!;
    if (reference === null) {
      const charter = charterPlate(state, seat, entry.card as OrderId);
      reading.figures.set(entry.key, charter.figures);
      reading.plates.set(entry.key, charter.plate);
    } else {
      const own = piecesFigures(state, seat, entry.subject!, reading.books);
      reading.figures.set(entry.key, own);
      reading.plates.set(entry.key, plateAgainst(reference, own));
    }
    if (performance.now() - started >= budgetMs) break;
  }
  reading.ms += performance.now() - started;
  reading.done = queue.length === 0;
  return reading.done;
}

/** **Every figure on the screen, read at once**: the tests' and the probes' reading. */
export function readInPlay(state: GameState, seat: number, layout: InPlayLayout = inPlayLayout(state, seat)): InPlayReading {
  const reading = beginInPlayReading(state, seat, layout);
  continueInPlayReading(state, seat, Number.POSITIVE_INFINITY);
  return reading;
}

// --- a total clicked (frame IH) ----------------------------------------------

/** One row of the breakdown sheet. */
export interface BreakdownRow {
  label: string;
  /** A small word after the label: the piece's town, its pantheon, its holder. */
  note?: string;
  /** Rounded so the sheet's summed rows add up to the empire's own figure. */
  amount: number;
  /** A piece alone, under the line for everything in play: not added in. */
  alone?: true;
}

export interface BreakdownSection {
  heading: string;
  /** A line under the heading, for a section whose rows are not added in. */
  note?: string;
  rows: BreakdownRow[];
}

/** The plain sheet a clicked total opens: every source of one voice. */
export interface InPlayBreakdown {
  voice: CouncilVoice;
  /** The empire's own figure for the voice, as the top bar shows it. */
  empire: number;
  /** Everything in play, together: the head's own total for the voice, rounded once. */
  together: number;
  /** What does not come from In play: the empire's figure less `together`, the sum of the rows below it. */
  other: number;
  sections: BreakdownSection[];
  /** The keys of the pieces that pay or cost the voice: they stay lit. */
  lit: ReadonlySet<string>;
}

/** The sheet's words. */
export const BREAKDOWN_WORDS = {
  heading: (voice: string) => `Where your ${voice} comes from`,
  inPlay: 'In play',
  together: 'Everything in play, together',
  aloneNote: 'Each piece alone. Pieces that work together pay more together, so these need not add up to the line above.',
  notCards: 'Not cards',
  peopleAsk: 'What your people ask',
  realmAsks: 'What your realm asks',
  ledger: 'Open the Ledger',
  /** Renown each turn, by the family of great people it favours (stage 7). */
  byFamily: 'By family',
  byFamilyNote: 'All your renown each turn, split by the great people it favours. Not added in again.',
  favouring: {
    scholar: 'Favouring scholars',
    artist: 'Favouring artists',
    engineer: 'Favouring engineers',
    merchant: 'Favouring merchants',
    general: 'Favouring generals',
  } satisfies Record<Family, string>,
  favouringNone: 'Favouring no family',
  close: 'Close',
  ledgerClass: {
    tiles: 'The land and its resources',
    buildings: 'Buildings',
    deck: 'Cards off their chairs',
    religion: 'Your towns’ faith',
    people: 'Great people’s works',
    trade: 'Trade',
    wonders: 'Wonders',
    other: 'Technologies and the rest',
  } satisfies Record<LedgerClass, string>,
} as const;

/** The voice's plain name, for the sheet's heading. */
export const VOICE_WORDS: Readonly<Record<CouncilVoice, string>> = {
  food: 'food',
  production: 'production',
  gold: 'gold',
  science: 'science',
  culture: 'culture',
  faith: 'faith',
  happiness: 'happiness',
  authority: 'authority',
  renown: 'renown',
};

/**
 * Rounds a list of exact amounts so the rounded list adds up to `target`: each
 * is floored, and what is left goes one at a time to the largest fractions
 * first. So the sheet adds up to the figure the top bar shows.
 */
export function roundToTotal(amounts: readonly number[], target: number): number[] {
  const out = amounts.map((amount) => Math.floor(amount));
  let rest = target - out.reduce((sum, value) => sum + value, 0);
  if (out.length === 0) return out;
  const order = amounts
    .map((amount, index) => ({ index, fraction: amount - Math.floor(amount) }))
    .sort((a, b) => b.fraction - a.fraction);
  let at = 0;
  while (rest !== 0) {
    const step = rest > 0 ? 1 : -1;
    const pick = step > 0 ? order[at % order.length]! : order[order.length - 1 - (at % order.length)]!;
    out[pick.index]! += step;
    rest -= step;
    at += 1;
  }
  return out;
}

/**
 * Renown each turn on a board, summed by the family of great people each line
 * favours: the recurring half of `explainRenown`, in `FAMILIES` order, then the
 * lines that favour none. A family that earns nothing is left out.
 */
function renownByFamily(board: GameState, seat: number): [string, number][] {
  const sums = new Map<Family | null, number>();
  for (const line of explainRenown(board, seat)) {
    if (!line.perTurn) continue;
    sums.set(line.family, (sums.get(line.family) ?? 0) + line.amount);
  }
  const rows: [string, number][] = [];
  for (const family of FAMILIES) {
    const amount = sums.get(family) ?? 0;
    if (Math.abs(amount) >= 1e-9) rows.push([BREAKDOWN_WORDS.favouring[family], amount]);
  }
  const none = sums.get(null) ?? 0;
  if (Math.abs(none) >= 1e-9) rows.push([BREAKDOWN_WORDS.favouringNone, none]);
  return rows;
}

/**
 * **Every source of one voice** (frame IH): the pieces in play that pay or cost
 * it, then what does not come from In play, so the sheet adds up to the
 * empire's figure.
 *
 * What does not come from In play is read on the board with none of it (the
 * "without" board of the totals line): the Ledger's classes for a yield
 * (`explainLedger`), the meter's own lines for happiness and authority
 * (`explainHappiness`, `explainAuthority`), and for renown the recurring half
 * of `explainRenown`, summed by the family each line favours (stage 7). For
 * renown a last section splits the whole figure by family, which is where a
 * card that moves renown from one family to another shows. Those rows and the line for
 * everything in play add up to the empire's figure, because the totals line is
 * the books with everything less the books with none.
 */
export function inPlayBreakdown(
  state: GameState,
  seat: number,
  layout: InPlayLayout,
  reading: InPlayReading,
  voice: CouncilVoice,
): InPlayBreakdown {
  const lit = new Set<string>();
  const pieceRows: BreakdownRow[] = [];
  // A charter's figure is in no sum: it is not a row here.
  const entries = [...layoutEntries(layout), ...layout.crest].filter((entry) => entry.kind !== 'charter');
  for (const entry of entries) {
    const figure = reading.plates.get(entry.key)?.find((plate) => plate.voice === voice);
    if (figure === undefined) continue;
    lit.add(entry.key);
    pieceRows.push({ label: entry.name, ...(entry.sub === null ? {} : { note: entry.sub }), amount: figure.amount, alone: true });
  }

  // The board with none of it in force, and what it reads for this voice.
  const worlds = cardImpactWorlds(state, seat, { kind: 'pieces', pieces: allPieces(layout) });
  const none = worlds?.without ?? state;
  const rest: { asks: boolean; label: string; amount: number }[] = [];
  if (voice === 'renown') {
    for (const [label, amount] of renownByFamily(none, seat)) rest.push({ asks: false, label, amount });
  } else if (voice === 'happiness' || voice === 'authority') {
    const lines = voice === 'happiness' ? explainHappiness(none, seat) : explainAuthority(none, seat);
    for (const line of lines) {
      if (line.value === 0) continue;
      rest.push({ asks: line.part === 'cost', label: line.source, amount: line.value });
    }
  } else {
    const ledger = explainLedger(none, seat).find((row) => row.key === voice);
    for (const cls of LEDGER_CLASSES) {
      const amount = ledger?.byClass[cls] ?? 0;
      if (Math.abs(amount) < 1e-9) continue;
      rest.push({ asks: false, label: BREAKDOWN_WORDS.ledgerClass[cls], amount });
    }
  }

  // Everything in play is the head's own figure, rounded once; the rest is
  // rounded to what is left of the empire's figure, so the rows add up to it.
  const empire = roundYield(reading.books[voice]);
  const together = roundYield(reading.total[voice]);
  const rounded = roundToTotal(rest.map((row) => row.amount), empire - together);
  const sections: BreakdownSection[] = [
    { heading: BREAKDOWN_WORDS.inPlay, rows: [{ label: BREAKDOWN_WORDS.together, amount: together }, ...pieceRows] },
  ];
  const notCards: BreakdownRow[] = [];
  const asks: BreakdownRow[] = [];
  rest.forEach((row, index) => (row.asks ? asks : notCards).push({ label: row.label, amount: rounded[index]! }));
  if (notCards.length > 0) sections.push({ heading: BREAKDOWN_WORDS.notCards, rows: notCards });
  if (asks.length > 0) {
    sections.push({ heading: voice === 'authority' ? BREAKDOWN_WORDS.realmAsks : BREAKDOWN_WORDS.peopleAsk, rows: asks });
  }
  // Renown's family split, over everything: the rows are another way of
  // cutting the same figure, so they are not added in again.
  if (voice === 'renown') {
    const families = renownByFamily(state, seat);
    const split = roundToTotal(families.map(([, amount]) => amount), empire);
    const rows: BreakdownRow[] = families.map(([label], index) => ({ label, amount: split[index]!, alone: true }));
    if (rows.length > 0) sections.push({ heading: BREAKDOWN_WORDS.byFamily, note: BREAKDOWN_WORDS.byFamilyNote, rows });
  }
  return { voice, empire, together, other: empire - together, sections, lit };
}

/**
 * **Where each chair beyond the government's own came from**, by chair index:
 * the name of the card, Doctrine or building whose rider opened it, or the
 * commission that won it. Built in the order the council lays its chairs out
 * (`chairLayoutUnder`): the government's chairs, the typed chairs a card adds
 * (economic, military, civic), then the Wildcard chairs the cards add, then
 * those the commissions won. A rider that closes chairs (Scutage) closes the
 * last ones first, as the layout does. Nothing is said when the data cannot
 * place every chair: a typed chair closed, or a layout that does not add up.
 */
export function chairSources(state: GameState, seat: number): Map<number, string> {
  const out = new Map<number, string>();
  const player = playerById(state, seat);
  if (player === undefined) return out;
  const sc = player.statecraft;
  let base = slotLayout(sc.government as GovernmentId).length;
  const riders = liveEffects(state, seat).filter((entry) => entry.effect.kind === 'slotRider');
  const nameOf = (card: CardId): string => (isBuildingId(card) ? buildingDef(card).name : anyCardDef(card).name);
  const typed: string[] = [];
  const wild: string[] = [];
  let closed = 0;
  for (const slot of ['economic', 'military', 'civic', 'wildcard'] as const) {
    for (const rider of riders) {
      const effect = rider.effect;
      if (effect.kind !== 'slotRider' || (effect.slot ?? 'wildcard') !== slot) continue;
      const groups =
        effect.count === 'wonders'
          ? Math.min(effect.max ?? Infinity, Math.floor(wondersHeldBy(state, seat) / Math.max(1, effect.per ?? 1)))
          : 1;
      const chairs = Math.floor((effect.extra ?? 1) * groups);
      if (chairs < 0 && slot !== 'wildcard') return out;
      if (chairs < 0) closed -= chairs;
      for (let n = 0; n < chairs; n += 1) (slot === 'wildcard' ? wild : typed).push(nameOf(rider.card));
    }
  }
  for (const id of commissionCollection(sc).fulfilled) {
    for (const reward of orderDef(id).commission?.reward ?? []) {
      for (let n = 0; n < Math.floor(reward.wildcardChairs ?? 0); n += 1) wild.push(chipName(orderDef(id).name));
    }
  }
  // The chairs closed go from the end: the last Wildcard chairs added, then the government's own.
  const kept = wild.slice(0, Math.max(0, wild.length - closed));
  base -= Math.max(0, closed - wild.length);
  const grants = [...typed, ...kept];
  if (base + grants.length !== sc.slots.length) return out;
  grants.forEach((name, index) => out.set(base + index, name));
  return out;
}
