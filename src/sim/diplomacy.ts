import { allyBy, dropPactProposals, pactBetween, pactProposal } from './pacts';
import { INDEPENDENT_RULES } from './independentData';
import { spurnTown } from './independents';
import { addWagerCount } from './wagerMilestoneData';
/**
 * The verbs of war and peace: declaring, suing, annexing, razing — and the two
 * consequences that are nobody's command (the routes a declaration drops, and
 * the armies a peace sends home).
 *
 * `wars.ts` is the register and its readings; this is everything that *changes*
 * it. The split is a layering one and it is the whole reason both files exist:
 * `atWar` is asked by the movement evaluator, the combat planner and the raid
 * gate, so it may import nothing that imports them, while every verb here has
 * to reach `arriveOnTile`, the trade rules and the city rules. Nothing in the
 * simulation imports this module except the reducer and the turn pipeline.
 *
 * Every gate is a `…Error` and every mechanism is a `…At`
 * -------------------------------------------------------
 * `foundingError`'s bargain, kept for five more verbs: the sentence a greyed
 * button shows and the sentence a refused command returns are the same string
 * from the same function, so an offered button is a command the reducer takes.
 * The mechanisms validate nothing and are only ever called behind their gate.
 *
 * Peace is a **standing offer on both sides**, closed by the second signature
 * -------------------------------------------------------------------------
 * Turns are simultaneous, so a peace cannot be a handshake between two seats
 * that are both still acting: `proposePeace` writes a flag that stands until it
 * is withdrawn, refused (`refusePeaceOffer`) or the war ends.
 *
 * What closes the war is the **second signature**, inside its own command
 * (§12's ruling, 2026-09-07): the moment both flags stand the pair settles
 * through `settlePeacePair` — terms, close, truce, expulsions, in that order —
 * so a player who signed is at peace *now* rather than at the turn's end, which
 * is Civ's rule and the one an audience needs (a bot answering a paper at the
 * table has to be able to say "the war is over" in the same breath).
 *
 * `settlePeace` stays as the end-of-turn sweep over every pair whose flags met
 * without a command between them — a save written before this rule, a fixture
 * that used the writers directly. It is a broom of the same kind as
 * `pruneTruces`: with nothing left standing it closes nothing and changes no
 * outcome, which is exactly what makes it safe to keep.
 *
 * Expulsion happens at **peace**, never at declaration (the user's ruling,
 * 2026-09-03: *"once war starts, units are not expelled, but they are expelled
 * after a peace deal"*). So a war opens the borders and a peace closes them, and
 * the armies standing on the wrong side of a border that has just closed are
 * walked out through `arriveOnTile` — the one seam a piece may come to rest at.
 */

import { isWonder } from './buildingData';
import { arriveOnTile } from './arrival';
import { type City, allocateEntityId, cityById, playerById, realPlayers, isBarbarian, isIndependentSeat } from './state';
import type { GameState, Unit } from './state';
import {
  availableCopies,
  capitalCityOf,
  lendableCopies,
  payOccasionRiders,
  refreshCityDerived,
  resourceCopies,
  settleProductionWindfall,
  tileOwnerField,
  tileOwnerPlayerId,
} from './cities';
import {
  // Bot batch BP7: a razed town takes its wonder's chair with it.
  buildingOpensChairs,
  refitSlots,
} from './statecraft/council';
import { payWindfallGrants, windfallPayout } from './statecraft/evaluator';
import { recordScalingOccasion, settleCultureWindfall } from './statecraft/draft';
// Batch DT7: the two bans in the deal and war gates.
import { cardFaithfulPeace, cardHoldingRule } from './statecraft/evaluator';
import { settleResearchWindfall } from './tech';
import { handOverCity, updateElimination } from './combat';
import {
  type DealEndReport,
  type DealProposal,
  type DealTerms,
  cancelDealsBetween,
  dealIsOngoing,
  dealsBetween,
  lentCopiesToPlayer,
  lendsLuxuryToAnother,
  loanedCopies,
  loanedResources,
  openDeal,
  proposalById,
  seatsMayBargain,
  termsAreEmpty,
} from './deals';
import { patronLendsStrategics } from './independentData';
import { isResourceId, resourceDef } from './resourceData';
import { RULES } from './rulesData';
import { seatPeople } from './leaderData';
// The ability register, asked rather than a technology named: `openBordersError`
// is the one reader of the `openBorders` verb, and it prints the tech's own name
// so a greyed row says what would ungrey it.
import { ABILITY_TECH, techDef, techsGrant } from './techData';
import { type Cell, canStopOn, moveProfile } from './pathfind';
import { clearFaithBought, getTileAt, tileIndex, tileNeighbors } from './map';
import type { Tile } from './map';
import { type RouteEndReport, cancelRoutesAt, cancelRoutesBetween, routesBetween } from './trade';
import { isCivilian, unitDef } from './unitData';
import {
  HIDDEN,
  isVisibleTo,
  recomputeAllVisibility,
  recomputeVisibilityFor,
} from './visibility';
import {
  type WarSpoils,
  type WarState,
  atWar,
  closeWar,
  hasPeaceOffer,
  openWar,
  refusePeaceOffer,
  setPeaceOffer,
  truceTurnsLeft,
  warBetween,
  warSpoils,
} from './wars';
import { bumpEconomy } from './slate';

// --- what the verbs report --------------------------------------------------

/**
 * A war opening, as the world hears it.
 *
 * News to **every seat** — the worksheet's section 1 settles that ("public to
 * all seats; everyone hears a declaration"), and it is why this carries the two
 * empires rather than a "you" and a "them": the reducer has no opinion about
 * who is watching, exactly as `CombatOutcome` has none.
 */
export interface WarDeclaredReport {
  /** Who declared. */
  byId: number;
  /** Who was declared on. */
  onId: number;
  /** `state.turn` at the declaration, so a screen can say "since". */
  turn: number;
  /** The defence ally who is now at war with whoever declared. */
  joinedId?: number;
}

/** A war ending, and the truce it bought. `a < b`, the register's own key. */
interface PeaceReport {
  a: number;
  b: number;
  /** Absolute turn the truce runs to. Nothing counts down (`wars.ts`). */
  truceUntilTurn: number;
}

/**
 * One piece walked out of ground it may no longer stand on.
 *
 * A *difference* that stops existing the instant the command returns —
 * `ArrivalReport`'s argument exactly: by the time this is read the piece is
 * simply somewhere else, and no diff of two boards can say it was sent home
 * rather than having marched.
 */
interface ExpulsionReport {
  unitId: number;
  ownerId: number;
  /** The empire whose ground it was standing on. */
  fromOwnerId: number;
  /** Where it was. */
  from: Cell;
  /** Where it ended up — the same hex when nowhere legal was found. */
  to: Cell;
  /**
   * True when the search found nowhere at all and the piece was left standing.
   *
   * The honest failure rather than a deletion: a unit ringed by mountains,
   * water and other empires' fields is a board state a peace deal did not
   * create and must not destroy an army over. It is reported so an interface
   * can say so, and it is the one case where a peace leaves somebody's soldier
   * inside somebody else's borders.
   */
  stranded: boolean;
}

/** Everything one peace did, as the pipeline and the reducer both report it. */
export interface PeaceOutcome {
  peace: PeaceReport;
  expulsions: ExpulsionReport[];
  /**
   * What the terms on the paper moved, when there was a paper.
   *
   * Absent for a white peace, which is what P1 could make and still the common
   * one — so a peace with nothing on the table reports exactly what it always
   * did. `ExpulsionReport`'s argument in a second currency: the coin is spent,
   * the town has changed hands and the row is open by the time anybody reads
   * this, and no diff of two boards could say which peace did it.
   */
  execution?: DealExecution;
}

// --- declaring --------------------------------------------------------------

/**
 * Why this empire cannot declare war on that one, or `null` when it can.
 *
 * **THE** gate: the Diplomacy screen greys its button with this sentence and
 * the reducer refuses with it, so an offered button is a command that is taken.
 * Six clauses, in the order a player meets them:
 *
 *   · **not yourself** — there is no civil war in this game;
 *   · **not the wild.** A barbarian is not a party to anything: it has no seat
 *     at a table, nothing to sign and no peace to break, and `atWar` already
 *     answers *true* for it without a row. Declaring on it would be writing a
 *     row that means nothing and can never be closed;
 *   · **not an empire that is gone.** Eliminated seats keep their row in
 *     `state.players` (nothing is ever removed — see `realPlayers`), so this is
 *     the clause that stops a war with a ghost;
 *   · **not one you are already at war with**, which is the ordinary
 *     idempotence refusal every verb in this codebase makes;
 *   · **not through a truce.** The one thing a finished war leaves behind (the
 *     worksheet, section 1: no history, no grudges, ten turns of quiet), and
 *     the sentence prints the figure `truceTurnsLeft` gives the screen, so the
 *     refusal and the countdown beside the seat's name cannot disagree;
 *   · **not across Canossa** (batch DT7): if either seat holds it and the other
 *     seat's capital follows the holder's religion, neither may declare.
 *
 * There is deliberately **no cost and no casus belli** — declaring is free in
 * v1 (the worksheet, section 2) — and deliberately no "have you met them"
 * clause, because this game has no meeting relation to ask: what a seat has
 * *seen* is `citySightings`, which is a memory of towns rather than a
 * recognition of empires, and inventing a met-ness here would be inventing a
 * rule the worksheet did not ask for.
 */
export function declareWarError(
  state: GameState,
  playerId: number,
  targetId: number,
): string | null {
  const actor = playerById(state, playerId);
  if (!actor) return `No player with id ${String(playerId)}`;
  const target = playerById(state, targetId);
  if (!target) return `No player with id ${String(targetId)}`;
  if (target.id === actor.id) return 'You cannot declare war on yourself';
  if (actor.barbarian === true || isBarbarian(state, target.id)) {
    return 'The wild keeps no treaties — there is nothing to declare';
  }
  if (target.eliminated) return `The ${seatPeople(state, target.id)} are gone`;
  if (atWar(state, actor.id, target.id)) return `You are already at war with the ${seatPeople(state, target.id)}`;
  const left = truceTurnsLeft(state, actor.id, target.id);
  if (left > 0) {
    return left === 1
      ? `The peace with the ${seatPeople(state, target.id)} holds for one more turn`
      : `The peace with the ${seatPeople(state, target.id)} holds for ${String(left)} more turns`;
  }
  const friendship = pactBetween(state, actor.id, target.id);
  if (friendship) {
    const people = seatPeople(state, target.id);
    return friendship.notice === undefined
      ? `You are friends with the ${people}. Give notice first`
      : `Your friendship with the ${people} ends after turn ${String(friendship.untilTurn)}`;
  }
  // **Canossa bars the empire whose capital follows**, and not its holder (the deck
  // rework of 2026-12-24). It comes after "already at war", so a war already running
  // goes on.
  const theirs = cardFaithfulPeace(state, target.id, actor.id);
  if (theirs !== null) {
    return `You cannot declare war on the ${seatPeople(state, target.id)}: they hold ${theirs} and your capital follows their religion`;
  }
  return null;
}

/** What a war between two empires would end, counted without ending anything. */
export interface WarConsequences {
  /** Live deals between the two (`dealsBetween`). */
  deals: number;
  /** Proposals standing between the two, either way round. */
  proposals: number;
  /** Caravans running between the two (`routesBetween`). */
  routes: number;
}

/**
 * **What a declaration would end**, read off the same lists `declareWarAt`
 * empties, without touching them: the deals and the standing proposals
 * between the pair (`cancelDealsBetween`'s rows) and the caravans running
 * between them (`cancelRoutesBetween`'s, by `routesBetween`). Pure. The
 * Declare war card names these before the act (Quiet Table, build stage 1),
 * so the card and the act cannot disagree about what a war breaks.
 */
export function warConsequences(state: GameState, x: number, y: number): WarConsequences {
  if (x === y) return { deals: 0, proposals: 0, routes: 0 };
  return {
    deals: dealsBetween(state, x, y).length,
    proposals: state.dealProposals.filter((row) => (row.by === x && row.to === y) || (row.by === y && row.to === x)).length,
    routes: routesBetween(state, x, y).length,
  };
}

/**
 * Opens the war and drops the trade between the two. **Validates nothing** —
 * `declareWarError` is the gate.
 *
 * The routes go **on the declaration** rather than on the first blow (the
 * worksheet, section 5), and they go in one breath with the row rather than in
 * the reducer, for `captureCity`'s reason exactly: this is the one place a war
 * starts, so a consequence that had to be remembered by a caller is a
 * consequence somebody forgets.
 *
 * **Nobody is expelled here.** That is the ruling, said out loud because it is
 * the surprising half: a declaration *opens* the borders, so the columns
 * standing in each other's fields are now standing in enemy territory legally,
 * and it is the peace that sends them home (`settlePeace`).
 *
 * Any standing peace offers go with the war row itself (`WarState.offers`), so
 * a second war between the same pair opens with nobody suing — which is exactly
 * right, and is a property of where the offers live rather than of a line here.
 */
export function declareWarAt(
  state: GameState,
  playerId: number,
  targetId: number,
): { report: WarDeclaredReport; routesEnded: RouteEndReport[]; dealsEnded: DealEndReport[] } {
  openWar(state, playerId, targetId);
  dropPactProposals(state, playerId, targetId);
  // War on an independent town is war on that town alone. No empire's deals or
  // declaration riders have anything to do with it.
  if (isIndependentSeat(state, targetId)) {
    spurnTown(state, playerId, targetId);
    return {
      report: { byId: playerId, onId: targetId, turn: state.turn },
      routesEnded: cancelRoutesBetween(state, playerId, targetId),
      dealsEnded: [],
    };
  }
  // **Every bargain between the two goes with the caravans** (the ruling, 9b:
  // deals auto-cancel on declaration), in the same breath and for the same
  // reason: this is the one place a war starts, and a consequence a caller had
  // to remember is a consequence somebody forgets. The standing proposals go
  // too — a paper nobody may sign is not a paper.
  const dealsEnded = cancelDealsBetween(state, playerId, targetId);
  // The lent seams have just gone home and the tributes have just stopped, so
  // both empires' towns are being priced off a different list of luxuries than
  // they were a line ago — the mid-turn register's entry for the deal verbs.
  if (dealsEnded.length > 0) {
    reseatEmpire(state, playerId);
    reseatEmpire(state, targetId);
  }
  // A declaration pays the attacker. Only riders that name either side also pay the defender.
  payDeclarationRiders(state, playerId);
  payDeclarationRiders(state, targetId, true);
  const routesEnded = cancelRoutesBetween(state, playerId, targetId);
  const joinedId = joinDefence(state, playerId, targetId, routesEnded, dealsEnded);
  return {
    report: { byId: playerId, onId: targetId, turn: state.turn, ...(joinedId !== null && { joinedId }) },
    routesEnded,
    dealsEnded,
  };
}

/**
 * **The defence alliance answers an attack**: the ally of the empire attacked is
 * at war with the attacker. It joins only if it could declare that war itself,
 * so a friendship or a truce with the attacker keeps it out. Its own ally is not
 * called, so one war never becomes a chain, and it is paid nothing for a
 * declaration it did not make.
 */
function joinDefence(
  state: GameState,
  attackerId: number,
  targetId: number,
  routesEnded: RouteEndReport[],
  dealsEnded: DealEndReport[],
): number | null {
  const ally = allyBy(state, targetId, 'defence');
  if (ally === undefined || declareWarError(state, ally, attackerId) !== null) return null;
  openWar(state, ally, attackerId);
  dropPactProposals(state, ally, attackerId);
  const ended = cancelDealsBetween(state, ally, attackerId);
  if (ended.length > 0) {
    reseatEmpire(state, ally);
    reseatEmpire(state, attackerId);
  }
  dealsEnded.push(...ended);
  routesEnded.push(...cancelRoutesBetween(state, ally, attackerId));
  return ally;
}

/**
 * Pays one empire's riders on the moment it declared a war.
 *
 * `payBattleRiders`' twin one system over, and deliberately its shape rather
 * than a line that only reads `payout.timed`: a declaration has no figure of its
 * own (the base is nought), and everything a card may hang on the moment —
 * coins, a gifted column, an army made whole, ten turns of fury — is composed by
 * `windfallPayout` and delivered by `payWindfallGrants`. A second `declareWar`
 * rider that granted culture or beakers would need no edit here, which is the
 * whole reason it is written this way today.
 */
function payDeclarationRiders(state: GameState, playerId: number, defending = false): void {
  const player = playerById(state, playerId);
  if (!player) return;
  const payout = windfallPayout(state, playerId, 'declareWar', 0, 0, defending ? { warDefender: true } : {});
  if (
    payout.grants.length === 0 &&
    payout.units.length === 0 &&
    !payout.healAll &&
    payout.timed.length === 0
  ) {
    return;
  }
  const seat = capitalCityOf(state, playerId);
  const at = seat ? { col: seat.col, row: seat.row } : undefined;
  payout.tellUnits = true;
  for (const city of payWindfallGrants(state, player, payout, at)) {
    settleProductionWindfall(state, city);
  }
  settleCultureWindfall(state, player);
  settleResearchWindfall(state, player);
}

/**
 * Re-seats every town of one empire, because something empire-wide has just
 * changed what its hexes are worth.
 *
 * The **17th entry in the mid-turn register** (`refreshCityDerived`), and the
 * one whose subject is neither a city nor a tile: a lent luxury moves a
 * signature that pays across a whole empire, so the towns that have to be told
 * are all of them and on both sides of the table. `settleResearchWindfall`
 * takes the same shape one system over and for the same reason — a technology
 * is not a city either.
 *
 * Every deal verb calls it for both seats: acceptance, expiry, and the
 * declaration that cancels one.
 */
function reseatEmpire(state: GameState, playerId: number): void {
  for (const city of state.cities) {
    if (city.ownerId !== playerId) continue;
    refreshCityDerived(state, city);
  }
}

// --- the terms vocabulary ---------------------------------------------------

/**
 * Why this empire cannot hand over this half of a bargain, or `null` when it
 * can.
 *
 * **THE** gate on a set of terms, asked twice for every bargain — once of each
 * side — and asked again at acceptance, because a paper written six turns ago
 * may name a mine that has since been pillaged or coin that has since been
 * spent. That double asking is the whole reason this is a function rather than
 * five clauses inside a verb: the proposal's refusal, the acceptance's refusal
 * and the screen's greyed row are one sentence from one place.
 *
 * The clauses, in the order a player meets them:
 *
 *   · **coin they have** — a lump is checked against the treasury *now*, and
 *     again at acceptance, because that is the only moment it actually moves.
 *     A tribute is not: an empire may promise more per turn than it earns and
 *     go into arrears for it, which is a real decision the creditors already
 *     price (`upkeep.ts`);
 *   · **resources they can lend**: each side names a resource once per offer.
 *     A luxury row lends one copy. A strategic row lends a number of copies,
 *     a whole number from 1 to the giver's `lendableCopies` (the ruling of
 *     2026-11-23, "Strategic resources are traded in a quantity").
 *     `lendableCopies` excludes copies the giver borrowed, already lent or
 *     needs for units. A separate offer can lend another available copy of
 *     the same luxury;
 *   · **no law against lending**: a seat under The Forbidden Silks may name no
 *     luxury (`luxuryLendingBan`, batch DT7);
 *   · **a right of way both may write** — the mutual technology gate below;
 *   · **towns they own, in a peace** — a city may change hands only in a peace
 *     deal (the ruling, 9b), never in an ordinary bargain, and never a seat of
 *     government: an empire that could sign its own palace away could sign
 *     itself out of existence at the table.
 */
export function dealSideError(
  state: GameState,
  giverId: number,
  receiverId: number,
  terms: DealTerms,
  /** True in a peace deal, where towns may be ceded. See the clause. */
  citiesAllowed: boolean,
): string | null {
  const giver = playerById(state, giverId);
  if (!giver) return `No player with id ${String(giverId)}`;
  const receiver = playerById(state, receiverId);
  if (!receiver) return `No player with id ${String(receiverId)}`;

  const gold = terms.gold ?? 0;
  if (!Number.isInteger(gold) || gold < 0) return 'A payment must be a whole number of coins';
  // Asked only of a payment that exists. A treasury may be *in arrears* — the
  // creditors are already taking pieces off it (`upkeep.ts`) — and a clause
  // that compared a zero against a negative balance would refuse a side of a
  // bargain that promises no coin at all.
  if (gold > 0 && gold > giver.gold) {
    return giverId === receiverId
      ? 'There is not that much in the treasury'
      : `The ${giver.name} do not have that much coin`;
  }
  const perTurn = terms.goldPerTurn ?? 0;
  if (!Number.isInteger(perTurn) || perTurn < 0) {
    return 'A tribute must be a whole number of coins a turn';
  }

  // A strategic row off the wire must be an object before anything reads its
  // fields (`readTerms` in `commands.ts` checks only that the list is a list).
  for (const row of (terms.strategics ?? []) as unknown[]) {
    if (typeof row !== 'object' || row === null || Array.isArray(row)) {
      return 'A strategic resource on loan needs a name and a number of copies';
    }
  }
  const seen: string[] = [];
  for (const { id, copies } of loanedCopies(terms)) {
    if (!isResourceId(id)) return `There is no such thing as ${String(id)}`;
    const kind = resourceDef(id).kind;
    if (terms.luxuries?.includes(id) && kind !== 'luxury') return `${resourceDef(id).name} is not a luxury`;
    if (terms.strategics?.some((row) => row.id === id) && kind !== 'strategic') {
      return `${resourceDef(id).name} is not a strategic resource`;
    }
    // **A count of copies** (the ruling of 2026-11-23, "Strategic resources
    // are traded in a quantity"): a whole number, at least one. A luxury row
    // is always one copy (`loanedCopies`), so this refuses only a strategic row.
    if (!Number.isInteger(copies)) return `A loan of ${resourceDef(id).name.toLowerCase()} must be a whole number of copies`;
    if (copies < 1) return `A loan of ${resourceDef(id).name.toLowerCase()} must lend at least one copy`;
    if (kind === 'luxury') {
      const banned = luxuryLendingBan(state, giverId);
      if (banned !== null) return banned;
      if (lendsLuxuryToAnother(state, giverId, receiverId, id)) {
        const card = cardHoldingRule(state, giverId, 'oneBorrowerPerLuxury');
        if (card !== null) return `Under ${card}, the ${giver.name} already lend ${resourceDef(id).name} to another empire`;
      }
    }
    if (seen.includes(id)) return `${resourceDef(id).name} is named twice`;
    seen.push(id);
    // **Copies it owns, not copies it holds** (the ruling of 2026-11-17: a
    // borrowed luxury cannot be lent on). `lendableCopies` counts the empire's
    // own copies that are not lent already, and no more than `availableCopies`
    // (batch R1, ruling 4: "only trade away available copies"). So an empire
    // cannot lend the same copy twice, lend one a unit is using, or lend one
    // somebody lent it. Before the ruling this asked `availableCopies`, which
    // counts the copies lent in.
    const lendable = lendableCopies(state, giverId, id);
    if (lendable < 1) {
      const name = resourceDef(id).name.toLowerCase();
      if (resourceCopies(state, giverId, id) === 0) return `The ${giver.name} have no ${name} to lend`;
      if (availableCopies(state, giverId, id) < 1) {
        return `The ${giver.name} have no ${name} to spare — every copy is already spoken for`;
      }
      // Hattusa's copy (`netCopies`) is neither on loan nor from the ground.
      if (kind === 'strategic' && patronLendsStrategics(state, giverId) && !lentCopiesToPlayer(state, giverId)[id]) {
        return `The ${giver.name} have ${name} only as the patron of a town, and that copy cannot be lent to another empire`;
      }
      return `The ${giver.name} have ${name} only on loan, and a borrowed ${kind === 'luxury' ? 'luxury' : 'strategic resource'} cannot be lent to another empire`;
    }
    // A row of several copies asks for that many free copies. The sentence
    // has no figure, as the coin sentence above has none: the chip prints it.
    if (lendable < copies) {
      return `The ${giver.name} do not have that many free copies of ${resourceDef(id).name.toLowerCase()} to lend`;
    }
  }

  if (terms.openBorders === true) {
    const refusal = openBordersError(state, giverId, receiverId);
    if (refusal !== null) return refusal;
  }

  const towns = terms.cities ?? [];
  if (towns.length > 0 && !citiesAllowed) {
    return 'Towns change hands only in a peace';
  }
  const capital = capitalCityOf(state, giverId);
  const namedTowns: number[] = [];
  for (const cityId of towns) {
    const city = cityById(state, cityId);
    if (!city) return `No city with id ${String(cityId)}`;
    if (city.ownerId !== giverId) return `${city.name} is not theirs to give`;
    if (namedTowns.includes(cityId)) return `${city.name} is named twice`;
    namedTowns.push(cityId);
    if (capital?.id === city.id) return `${city.name} is a seat of government and cannot be given`;
  }
  return null;
}

/**
 * **Why this empire may not lend a luxury in a deal**, or `null` when it may (batch
 * DT7, the `noLuxuryLending` rule of The Forbidden Silks).
 *
 * The one place the sentence is written. `dealSideError` refuses with it, and the
 * Deal panel greys each luxury row with it. It is asked of the seat that would give
 * the luxury, whichever seat wrote the paper, and in a peace as in a bargain. A
 * deal already signed is not asked again, so it runs out (reading 16).
 */
export function luxuryLendingBan(state: GameState, giverId: number): string | null {
  const card = cardHoldingRule(state, giverId, 'noLuxuryLending');
  if (card === null) return null;
  return `Under ${card}, the ${seatPeople(state, giverId)} cannot lend luxuries in deals`;
}

/**
 * Why these two empires may not write a right of way, or `null`.
 *
 * The **one** reader of the `openBorders` ability, so no rule in the simulation
 * names the technology (`ABILITY_TECH`, `techData.ts`). The gate is **mutual**
 * and that is the ruling read plainly: a treaty is a document, and it takes
 * scribes on both sides of the table — so an empire that has learned to write
 * still cannot open its border to one that has not, whichever way the passage
 * runs.
 *
 * The sentence names the technology, because a greyed row that does not say
 * what would ungrey it is a rule a player cannot learn.
 */
export function openBordersError(
  state: GameState,
  x: number,
  y: number,
): string | null {
  const one = playerById(state, x);
  const two = playerById(state, y);
  if (!one || !two) return 'There is nobody to open a border with';
  const gate = ABILITY_TECH.get('openBorders');
  const named = gate === undefined ? 'the writing of treaties' : techDef(gate).name;
  if (!techsGrant(one.techsResearched, 'openBorders')) {
    return `Open borders are written down, and the ${one.name} have not learned ${named}`;
  }
  if (!techsGrant(two.techsResearched, 'openBorders')) {
    return `Open borders are written down, and the ${two.name} have not learned ${named}`;
  }
  return null;
}

/** What executing a bargain actually moved, for the sentences that report it. */
export interface DealExecution {
  /** Every lump of coin that changed hands, in the order it moved. */
  payments: { fromId: number; toId: number; gold: number }[];
  /** Every town that changed hands. */
  cededCities: { cityId: number; name: string; fromId: number; toId: number }[];
  /** The row this bargain opened, or `null` when nothing was left standing. */
  dealId: number | null;
}

/**
 * Moves everything a bargain moves **once**, and opens the row for everything
 * it leaves standing. Validates nothing — the gates are above, asked in full.
 *
 * The order is the ruling and not a convenience: coin, then towns, then the
 * row. The coin first because a treasury is the simplest thing on the table and
 * a town changing hands cannot alter it; the towns before the row because a
 * lent seam is priced off ground somebody owns, and the empire that is about to
 * receive one may be about to receive the hill it stands on as well.
 *
 * Both empires are re-seated at the end, once, however many terms moved — the
 * mid-turn register's rule (`reseatEmpire`).
 */
function settleDealAt(
  state: GameState,
  byId: number,
  toId: number,
  give: DealTerms,
  take: DealTerms,
): DealExecution {
  const execution: DealExecution = { payments: [], cededCities: [], dealId: null };
  payLump(state, byId, toId, give.gold ?? 0, execution);
  payLump(state, toId, byId, take.gold ?? 0, execution);
  if (state.wagerBook) {
    // A lump exchanged for goods, a city or passage is a purchase for one seat
    // and sale proceeds for the other. A gift of coin has no purchase price.
    const purchase = (buyer: number, seller: number, gold: number, goods: DealTerms): void => {
      if (gold <= 0 || !(loanedResources(goods).length || goods.cities?.length || goods.openBorders)) return;
      addWagerCount(state, buyer, 'purchases', gold);
      addWagerCount(state, seller, 'purchases', -gold);
    };
    purchase(byId, toId, give.gold ?? 0, take);
    purchase(toId, byId, take.gold ?? 0, give);
  }
  cedeTowns(state, byId, toId, give.cities ?? [], execution);
  cedeTowns(state, toId, byId, take.cities ?? [], execution);
  if (dealIsOngoing(give, take)) {
    execution.dealId = openDeal(state, allocateEntityId(state), byId, toId, give, take).id;
  }
  reseatEmpire(state, byId);
  reseatEmpire(state, toId);
  // **Only when a town actually moved.** A ceded city can be the last one an
  // empire had, and that verdict has exactly one implementation wherever it is
  // reached from — but a bargain of coin and seams moves nobody off the board,
  // and asking the question anyway would let a treaty close a seat that a
  // fixture, a scenario or a hand-edited save happened to leave empty.
  if (execution.cededCities.length > 0) updateElimination(state);
  return execution;
}

/**
 * One lump across the table, through the treasuries and nothing else.
 *
 * The payer pays what its treasury holds, up to the promised sum. A bargain is
 * checked when it is accepted, so the two are the same there. A peace offer is
 * different: it stands for many turns, and the payer can spend the promised
 * gold before the other side signs. Without this limit one signature took 1,424
 * gold from a treasury of 743 (the six-seat recorded game, 2026-12-15).
 */
function payLump(
  state: GameState,
  fromId: number,
  toId: number,
  promised: number,
  execution: DealExecution,
): void {
  if (promised <= 0) return;
  const from = playerById(state, fromId);
  const to = playerById(state, toId);
  if (!from || !to) return;
  const gold = Math.min(promised, Math.max(0, from.gold));
  if (gold <= 0) return;
  from.gold -= gold;
  to.gold += gold;
  // The banks are a line of the meters too — see `collectYields` (batch M3).
  bumpEconomy(state);
  execution.payments.push({ fromId, toId, gold });
}

/**
 * Hands towns over, in the order the paper named them.
 *
 * The handover is the **capture machinery's own** (`handOverCity`, `combat.ts`)
 * with the combat half left behind: the flag moves, the territory follows it
 * for free (`state.tileOwner` holds city ids), the queue and the pinned
 * citizens go with the old owner's intent, and the town arrives a **puppet** —
 * consistent with a conquest, and the same decision its new owner is offered
 * there. What a treaty does not do is batter the walls, earn a triumph, raise a
 * bead or count toward anybody's conquests: nobody stormed anything.
 *
 * Routes and sightings are treated exactly as a capture treats them — which is
 * to say left alone. A caravan whose road ends in a town that has changed hands
 * is running to a foreign city, and that is as true of a ceded town as of a
 * stormed one; a rule that dropped it here and not there would be two answers
 * to one question.
 *
 * Both seats' eyes move, so both are named — `recomputeVisibilityFor`'s own
 * argument, the same one `expelFrom` makes two functions down.
 */
function cedeTowns(
  state: GameState,
  fromId: number,
  toId: number,
  cityIds: readonly number[],
  execution: DealExecution,
): void {
  let moved = false;
  for (const cityId of cityIds) {
    const city = cityById(state, cityId);
    if (!city || city.ownerId !== fromId) continue;
    handOverCity(state, city, toId);
    execution.cededCities.push({ cityId: city.id, name: city.name, fromId, toId });
    moved = true;
  }
  if (moved) recomputeVisibilityFor(state, [fromId, toId]);
}

// --- bargains outside a war -------------------------------------------------

/**
 * Why these two empires cannot bargain **at all** right now, or `null`.
 *
 * The seat half of `proposeDealError`, split out because the Diplomacy screen
 * needs exactly this and not the rest: a panel with nothing typed into it yet
 * must be able to say "you are at war with them" without also saying "there is
 * nothing on the table", which is a note about the player's own half-written
 * paper rather than about whether a table exists.
 *
 * Two of the five clauses are this system's own: a bargain is refused while
 * there is a war on (terms belong in a peace — section 4), and one paper at a
 * time, so the other side is never answering a question that has changed under
 * them.
 */
export function bargainSeatError(
  state: GameState,
  playerId: number,
  targetId: number,
): string | null {
  const actor = playerById(state, playerId);
  if (!actor) return `No player with id ${String(playerId)}`;
  const target = playerById(state, targetId);
  if (!target) return `No player with id ${String(targetId)}`;
  if (target.id === actor.id) return 'You cannot bargain with yourself';
  if (!seatsMayBargain(state, actor.id, target.id)) {
    if (target.independent !== undefined) {
      return `${target.name} makes no deals. Finish its quests to gain envoys there`;
    }
    return 'The wild keeps no treaties — there is nobody to talk to';
  }
  if (target.eliminated) return `The ${seatPeople(state, target.id)} are gone`;
  if (atWar(state, actor.id, target.id)) {
    return `You are at war with the ${seatPeople(state, target.id)} — terms belong in a peace`;
  }
  if (state.dealProposals.some((row) => row.by === actor.id && row.to === target.id)) {
    return `You already have an offer standing with the ${seatPeople(state, target.id)}`;
  }
  return null;
}

/**
 * Why this empire cannot put this bargain to that one, or `null` when it can.
 *
 * A proposal is a **standing, revocable paper** rather than an act, exactly as
 * a peace offer is: nothing moves until the other seat accepts, and the seat
 * that wrote it may take it back. So the gate asks who may bargain at all, and
 * then asks `dealSideError` of each half — which is where every rule about what
 * a term may contain lives, once.
 *
 * Two clauses are this verb's own:
 *
 *   · **not at war.** Terms belong in a peace while there is a war on (section
 *     4), and an ordinary bargain struck across a battle line would be a second
 *     way to write the same paper with none of the peace's consequences;
 *   · **one paper at a time.** A second standing proposal from the same seat to
 *     the same seat is refused rather than silently replacing the first, so the
 *     other side is never answering a question that has changed under them.
 */
export function proposeDealError(
  state: GameState,
  playerId: number,
  targetId: number,
  give: DealTerms,
  take: DealTerms,
): string | null {
  const seats = bargainSeatError(state, playerId, targetId);
  if (seats !== null) return seats;
  const actor = playerById(state, playerId)!;
  const target = playerById(state, targetId)!;
  if (termsAreEmpty(give) && termsAreEmpty(take)) return 'There is nothing on the table';
  const mine = dealSideError(state, actor.id, target.id, give, false);
  if (mine !== null) return mine;
  return dealSideError(state, target.id, actor.id, take, false);
}

/** Writes the proposal. Validates nothing — `proposeDealError` is the gate. */
export function proposeDealAt(
  state: GameState,
  playerId: number,
  targetId: number,
  give: DealTerms,
  take: DealTerms,
): DealProposal {
  const row: DealProposal = {
    id: allocateEntityId(state),
    by: playerId,
    to: targetId,
    // The player can keep editing the draft after sending it.
    give: structuredClone(give),
    take: structuredClone(take),
    turn: state.turn,
    // An absolute turn, compared and never counted down. The diplomacy phase
    // takes an unanswered offer off at the end of its last turn.
    untilTurn: state.turn + RULES.war.offerTurns,
  };
  state.dealProposals.push(row);
  return row;
}

/**
 * Why this seat cannot answer that proposal, or `null` when it can.
 *
 * `accepting` decides which half of the question is asked: **declining is
 * always legal** for the seat that was asked — a paper you did not write can be
 * refused whatever has happened to the board since — while accepting
 * re-validates *both* halves from scratch. That second reading is the whole
 * point of the gate: the coin may have been spent, the mine may have been
 * pillaged, the town may have fallen, and a bargain that is no longer possible
 * must be refused rather than half-executed. Hard rule 1 read at its plainest.
 */
export function answerDealError(
  state: GameState,
  playerId: number,
  proposalId: number,
  accepting: boolean,
): string | null {
  const actor = playerById(state, playerId);
  if (!actor) return `No player with id ${String(playerId)}`;
  const row = proposalById(state, proposalId);
  if (!row) return 'That offer is no longer on the table';
  if (row.to !== actor.id) return 'That offer was not put to you';
  if (!accepting) return null;
  if (atWar(state, row.by, row.to)) {
    // The seat's people, never its palette colour (2026-11-18).
    const them = seatPeople(state, row.by);
    return `You are at war with the ${them} — terms belong in a peace`;
  }
  const theirs = dealSideError(state, row.by, row.to, row.give, false);
  if (theirs !== null) return theirs;
  return dealSideError(state, row.to, row.by, row.take, false);
}

/** Why this seat cannot take its own paper back, or `null`. */
export function withdrawDealError(
  state: GameState,
  playerId: number,
  proposalId: number,
): string | null {
  const actor = playerById(state, playerId);
  if (!actor) return `No player with id ${String(playerId)}`;
  const row = proposalById(state, proposalId);
  if (!row) return 'That offer is no longer on the table';
  if (row.by !== actor.id) return 'That offer is not yours to withdraw';
  return null;
}

/** Takes a proposal off the table, whoever ended it. Validates nothing. */
export function dropProposal(state: GameState, proposalId: number): void {
  state.dealProposals = state.dealProposals.filter((row) => row.id !== proposalId);
}

/**
 * Signs a proposal: executes it, opens the row, and takes the paper off the
 * table. Validates nothing — `answerDealError` is the gate.
 *
 * The paper is dropped **first**, so nothing downstream can see a proposal and
 * the bargain it became standing at the same moment.
 */
export function acceptDealAt(state: GameState, row: DealProposal): DealExecution {
  dropProposal(state, row.id);
  return settleDealAt(state, row.by, row.to, row.give, row.take);
}

// --- suing for peace --------------------------------------------------------

/**
 * Why this empire cannot put a peace offer on the table, or `null`.
 *
 * The offer is a **standing, revocable flag** and not an act: it says "we would
 * stop", it stands until it is withdrawn or the war ends, and nothing happens
 * until the other seat says the same thing (see the module docblock). So the
 * gate is only about whether there is a war to sue over and whether the offer
 * would change anything.
 *
 * An offer already standing is refused rather than logged, which is the same
 * bargain every idempotent verb in this codebase makes: a command that provably
 * does nothing is a command that should never have been sent, and refusing it
 * keeps the log a record of *changes*.
 *
 * **Terms are optional and change what "already standing" means** (schema 57).
 * A bare offer signs whatever paper is on the table — with nothing there, P1's
 * white peace exactly — so it is refused only when this seat has already signed.
 * An offer *with* terms is a new paper, and a new paper is always a change:
 * writing it voids every signature on the old one (`setPeaceOffer`), so it is
 * refused only when it is byte-for-byte the paper this seat already put up.
 * A peace is the one bargain where **towns may be ceded** (the ruling, 9b),
 * which is the single difference between this gate and `proposeDealError`'s.
 */
export function proposePeaceError(
  state: GameState,
  playerId: number,
  targetId: number,
  offered?: { give: DealTerms; take: DealTerms },
): string | null {
  const actor = playerById(state, playerId);
  if (!actor) return `No player with id ${String(playerId)}`;
  const target = playerById(state, targetId);
  if (!target) return `No player with id ${String(targetId)}`;
  if (target.id === actor.id) return 'You cannot make peace with yourself';
  if (actor.barbarian === true || target.barbarian === true) {
    if (target.independent !== undefined) {
      return `${target.name} signs no treaty. It makes peace when you leave it alone for ${INDEPENDENT_RULES.peaceTurns} turns`;
    }
    return 'The wild keeps no treaties — there is nobody to talk to';
  }
  const war = warBetween(state, actor.id, target.id);
  if (war === undefined) {
    return `You are not at war with the ${seatPeople(state, target.id)}`;
  }
  if (offered !== undefined) {
    const mine = dealSideError(state, actor.id, target.id, offered.give, true);
    if (mine !== null) return mine;
    const theirs = dealSideError(state, target.id, actor.id, offered.take, true);
    if (theirs !== null) return theirs;
  } else if (war.terms !== undefined && war.terms.by !== actor.id) {
    // An army or a second trade can take a promised copy before the peace is signed.
    for (const [giver, receiver, terms] of [[war.a, war.b, war.terms.a], [war.b, war.a, war.terms.b]] as const) {
      const loans: DealTerms = {};
      if (terms.strategics?.length) loans.strategics = terms.strategics;
      if (terms.luxuries?.length && cardHoldingRule(state, giver, 'oneBorrowerPerLuxury') !== null) {
        loans.luxuries = terms.luxuries;
      }
      if (!loans.strategics && !loans.luxuries) continue;
      const refusal = dealSideError(state, giver, receiver, loans, true);
      if (refusal !== null) return refusal;
    }
  }
  // The idempotence clause, asked last because the two above are about the
  // paper and this one is about the signature. `setPeaceOffer` answers whether
  // the write would change anything, so the gate and the writer cannot disagree
  // about what "already standing" means — it is asked of a throwaway copy of
  // the state so that a refusal leaves the board byte-identical (hard rule 1).
  if (!wouldChangePeaceOffer(state, actor.id, target.id, offered)) {
    return `Your offer to the ${seatPeople(state, target.id)} already stands`;
  }
  return null;
}

/**
 * Would this offer actually change the table?
 *
 * Asked of a **copy** of the two rows the write touches rather than of the real
 * state, because `setPeaceOffer` is the one place the answer lives and hard
 * rule 1 says a refused command leaves the state byte-identical. Copying one
 * war row is cheap — there are a handful in a whole game — and the alternative
 * is a second implementation of "is this the same paper" that could drift from
 * the writer it is guarding.
 */
function wouldChangePeaceOffer(
  state: GameState,
  playerId: number,
  targetId: number,
  offered?: { give: DealTerms; take: DealTerms },
): boolean {
  const war = warBetween(state, playerId, targetId);
  if (!war) return false;
  const probe: GameState = { ...state, wars: state.wars.map((row) => ({ ...row })) };
  return setPeaceOffer(probe, playerId, targetId, true, offered);
}

/** `proposePeaceError`'s mirror: why the offer cannot be taken back. */
export function withdrawPeaceError(
  state: GameState,
  playerId: number,
  targetId: number,
): string | null {
  const actor = playerById(state, playerId);
  if (!actor) return `No player with id ${String(playerId)}`;
  const target = playerById(state, targetId);
  if (!target) return `No player with id ${String(targetId)}`;
  if (warBetween(state, actor.id, target.id) === undefined) {
    return `You are not at war with the ${seatPeople(state, target.id)}`;
  }
  if (!hasPeaceOffer(state, actor.id, target.id)) {
    return `You have offered the ${seatPeople(state, target.id)} nothing to withdraw`;
  }
  return null;
}

/**
 * Why this seat cannot send the other's envoy home, or `null`.
 *
 * `withdrawPeaceError`'s mirror across the table (§12's ruling, 2026-09-07:
 * *"a refused peace comes off the table"*). Before it there was no way at all
 * to answer a peace offer with a no — a paper put up stood for ever, and a seat
 * that had decided to fight on simply left it lying there — which is a strange
 * thing to ask of a player and an impossible thing to ask of a bot answering at
 * a table.
 *
 * Two clauses and no more: there has to be a war, and there has to be an offer
 * of *theirs* to refuse. Refusing is otherwise always legal for the seat that
 * was asked, exactly as declining a bargain is (`answerDealError`): a paper you
 * did not write may be sent back whatever has happened to the board.
 */
export function declinePeaceError(
  state: GameState,
  playerId: number,
  targetId: number,
): string | null {
  const actor = playerById(state, playerId);
  if (!actor) return `No player with id ${String(playerId)}`;
  const target = playerById(state, targetId);
  if (!target) return `No player with id ${String(targetId)}`;
  if (target.id === actor.id) return 'You cannot refuse yourself';
  if (warBetween(state, actor.id, target.id) === undefined) {
    return `You are not at war with the ${seatPeople(state, target.id)}`;
  }
  if (!hasPeaceOffer(state, target.id, actor.id)) {
    return `The ${seatPeople(state, target.id)} have offered you nothing to refuse`;
  }
  return null;
}

/** Sends the other seat's envoy home. Validates nothing; the gate is above. */
export function declinePeaceAt(state: GameState, playerId: number, targetId: number): void {
  refusePeaceOffer(state, playerId, targetId);
}

/** Writes or clears one seat's offer. Validates nothing; the gates are above. */
export function setPeaceOfferAt(
  state: GameState,
  playerId: number,
  targetId: number,
  standing: boolean,
  offered?: { give: DealTerms; take: DealTerms },
): void {
  setPeaceOffer(state, playerId, targetId, standing, offered);
}

/**
 * **One war both sides have signed**: the terms, the close, the truce, and the
 * armies walked home. Validates nothing — the caller has established that both
 * flags stand.
 *
 * The whole sequence is a ruling and every step of the order is load-bearing:
 * the paper is honoured while the war is still on, the war is then closed and
 * the truce written, the row (if the bargain left anything standing) is opened,
 * and only then are the armies walked home. Three of those orderings say why —
 *
 *   · a **town ceded** must change hands before the expulsion, or the column
 *     standing in it would be walked out of ground its own empire is about to
 *     hold;
 *   · a **right of way** must be open before the expulsion, or a peace that
 *     bought passage would begin by sending home the very armies it just
 *     granted a road to;
 *   · **expulsion runs after the war row is gone and the truce is written**,
 *     because `moveProfile` reads `atWar` to decide which borders bar a piece,
 *     so a column walked out while the war was still open would be walked out
 *     into ground it is about to be barred from.
 *
 * — and the rest is the plain reading of what a peace deal is: you pay, and
 * then it is peace.
 *
 * Two callers and they are the same moment asked at two seams: the reducer, on
 * the command that puts the second signature on the table (`applyPeaceOffer`),
 * and the end-of-turn sweep below for a pair whose flags met without one.
 */
export function settlePeacePair(state: GameState, war: WarState): PeaceOutcome {
  const { a, b } = war;
  const paper = war.terms;
  // The terms are executed from `a`'s side, which is the register's own key
  // and not a proposer's — the paper is keyed to the pair (`PeaceTerms`), so
  // the settlement never has to know who wrote it.
  const execution = paper === undefined ? undefined : settleDealAt(state, a, b, paper.a, paper.b);
  // **What each side won**, read after the terms are honoured and before the
  // war's row is closed (Dominion batch D6; the triage's reading 31): a town
  // handed back at the table is no longer held, so it does not count.
  const spoils = [
    { side: a, other: b, won: warSpoils(state, war, a) },
    { side: b, other: a, won: warSpoils(state, war, b) },
  ];
  const truceUntilTurn = closeWar(state, a, b);
  const expulsions = [...expelFrom(state, a, b), ...expelFrom(state, b, a)];
  payPeace(state, spoils);
  return {
    peace: { a, b, truceUntilTurn },
    expulsions,
    ...(execution === undefined ? {} : { execution }),
  };
}

/**
 * **The peace pays** (Dominion batch D6): each side, in pair order, pays its
 * `peace` riders with what it won (War Reparations' towns, Danegeld's hexes)
 * and counts the end of the war for a commission (Commission: A Victor's
 * Peace's `warEnded`, with the towns it took). After the truce and the
 * expulsions, so the war is over when the riders pay.
 *
 * A side destroyed by the terms (its last town ceded) is paid nothing, and the
 * other side does not count the war's end again: `updateElimination` counted it
 * when the side was destroyed.
 */
function payPeace(state: GameState, spoils: { side: number; other: number; won: WarSpoils }[]): void {
  for (const { side, other, won } of spoils) {
    const player = playerById(state, side);
    if (!player || player.eliminated) continue;
    payOccasionRiders(state, player, 'peace', undefined, {
      takenPopulation: won.population,
      hexesPillaged: won.hexes,
    });
    if (playerById(state, other)?.eliminated === true) continue;
    recordScalingOccasion(state, side, 'warEnded', 1, { townsTaken: won.towns });
  }
}

/** Both flags on this war, and nothing else — the one reading of "signed". */
export function peaceIsSigned(war: WarState): boolean {
  return war.offers?.includes(war.a) === true && war.offers.includes(war.b);
}

/**
 * Closes every war both sides have signed, and sends the armies home.
 *
 * The end-of-turn phase (`settleDiplomacy` in `turn.ts`), and since §12's
 * ruling it is the **sweep** rather than the only door: a peace closes inside
 * the command that puts the second signature on it (`settlePeacePair`), so what
 * is left for this phase is a pair whose flags met without a command between
 * them — a save written before that rule, or a fixture that used the register's
 * own writers. With nothing standing it closes nothing, which is what makes it
 * safe to keep in the pipeline exactly where it was.
 *
 * Wars are walked in `state.wars` order — declaration order, which is an order
 * the state itself carries (`GameState.wars`) — so two peaces resolving in the
 * same resolution always resolve the same way, and the expulsions they produce
 * come out in the same order every replay.
 *
 * The **rows are collected before anything is closed**, because `closeWar`
 * rewrites `state.wars`; iterating an array while a callee filters it is the
 * one bug this shape cannot afford.
 */
export function settlePeace(state: GameState): PeaceOutcome[] {
  const signed = state.wars.filter((war) => peaceIsSigned(war));
  const outcomes: PeaceOutcome[] = [];
  for (const war of signed) outcomes.push(settlePeacePair(state, war));
  return outcomes;
}

// --- expulsion --------------------------------------------------------------

/**
 * Walks every piece of `moverId`'s that is standing in `holderId`'s territory
 * out to the nearest hex it may legally occupy.
 *
 * Deterministic three times over, because a teleport that picked a different
 * hex on a replay would be the end of the replay guarantee:
 *
 *   · **units in `state.units` order**, which is part of the state, so two
 *     pieces contending for the same refuge always resolve the same way (the
 *     first one takes it and the second finds it occupied, exactly as log order
 *     resolves two players reaching for a tile);
 *   · **hexes by ring, then by tile index** — a breadth-first walk out from
 *     where the piece stands, with each ring's candidates settled in map order,
 *     so "nearest" never depends on the order `mapNeighbors` happened to return;
 *   · **`canStopOn` decides**, which is the same evaluator an ordinary march
 *     ends on, so a piece is never put somewhere a player could not have
 *     marched it. It refuses the ground the piece is leaving too, since that
 *     ground is now barred to it.
 *
 * Only pieces the border rule actually binds are moved: a civilian may stand in
 * a neighbour's fields at peace (that is the whole of "civilians pass"), so
 * only combatants are sent home. The search is capped at `EXPULSION_RANGE`
 * rings — a piece with no refuge inside that is reported `stranded` and left
 * where it is, which is the honest failure (see `ExpulsionReport.stranded`).
 *
 * The piece comes to rest through `arriveOnTile`, the one seam for that
 * (`arrival.ts`), and its standing order is dropped: a path computed from a hex
 * the unit is no longer on is an order describing a march nobody made.
 */
function expelFrom(state: GameState, moverId: number, holderId: number): ExpulsionReport[] {
  const reports: ExpulsionReport[] = [];
  for (const unit of [...state.units]) {
    if (unit.ownerId !== moverId) continue;
    if (isCivilian(unitDef(unit.type))) continue;
    if (tileOwnerPlayerId(state, unit.col, unit.row) !== holderId) continue;
    const from: Cell = { col: unit.col, row: unit.row };
    const refuge = nearestRefuge(state, unit);
    if (refuge === null) {
      reports.push({
        unitId: unit.id,
        ownerId: moverId,
        fromOwnerId: holderId,
        from,
        to: from,
        stranded: true,
      });
      continue;
    }
    unit.col = refuge.col;
    unit.row = refuge.row;
    // An expelled column is a garrison that left — see `createUnit` (batch M3,
    // `slate.ts`).
    bumpEconomy(state);
    // The order it was under described a march from a hex it is no longer on.
    delete unit.path;
    arriveOnTile(state, unit, refuge);
    reports.push({
      unitId: unit.id,
      ownerId: moverId,
      fromOwnerId: holderId,
      from,
      to: { col: refuge.col, row: refuge.row },
      stranded: false,
    });
  }
  if (reports.some((report) => !report.stranded)) {
    // Both seats' eyes moved: the one whose columns left, and the one whose
    // ground they were lighting. Spelled out rather than refreshing the world,
    // which is `recomputeVisibilityFor`'s own argument.
    recomputeVisibilityFor(state, [moverId, holderId]);
  }
  return reports;
}

/**
 * How far out an expulsion will look for a hex a piece may stand on.
 *
 * A rule and not a tunable, which is why it is here and not in `rules.json`:
 * there is nothing to dial. It is large enough that a piece anywhere near the
 * edge of an empire finds ground on the first or second ring, and finite so a
 * pathological board cannot turn one peace deal into a full-map flood fill per
 * unit. A piece that finds nothing inside it is reported `stranded`, which is a
 * real outcome rather than a failure.
 */
const EXPULSION_RANGE = 6;

/**
 * The nearest hex this piece may legally come to rest on, or `null`.
 *
 * Breadth-first from the piece's own tile; each ring's candidates are settled in
 * ascending tile-index order so the answer is a function of the board alone.
 * See `expelFrom` for why every part of that matters.
 */
function nearestRefuge(state: GameState, unit: Unit): Tile | null {
  const start = getTileAt(state.map, unit.col, unit.row);
  if (!start) return null;
  const mover = moveProfile(state, unit);
  const seen = new Set<number>([tileIndex(state.map, start.col, start.row)]);
  let ring: Tile[] = [start];
  for (let step = 0; step < EXPULSION_RANGE; step++) {
    const next: Tile[] = [];
    for (const tile of ring) {
      for (const neighbor of tileNeighbors(state.map, tile)) {
        const index = tileIndex(state.map, neighbor.col, neighbor.row);
        if (seen.has(index)) continue;
        seen.add(index);
        next.push(neighbor);
      }
    }
    // Map order inside the ring, so nothing depends on the order neighbours
    // came back in — `findPath`'s determinism rule, one search over.
    next.sort(
      (x, y) =>
        tileIndex(state.map, x.col, x.row) - tileIndex(state.map, y.col, y.row),
    );
    for (const tile of next) {
      if (canStopOn(state, unit, tile, mover)) return tile;
    }
    ring = next;
    if (ring.length === 0) break;
  }
  return null;
}

// --- what to do with a town you took ----------------------------------------

/** Why this town cannot be annexed, or `null` when it can. */
export function annexCityError(
  state: GameState,
  playerId: number,
  cityId: number,
): string | null {
  const actor = playerById(state, playerId);
  if (!actor) return `No player with id ${String(playerId)}`;
  const city = cityById(state, cityId);
  if (!city) return `No city with id ${String(cityId)}`;
  if (city.ownerId !== actor.id) return `${city.name} is not yours`;
  if (city.puppet !== true) return `${city.name} is already part of your empire`;
  return null;
}

/**
 * Takes a puppet into the empire proper. Validates nothing.
 *
 * One line, and it is the whole verb: the two readings a puppet has are both
 * derived from the flag (`cityAuthorityCost`, `explainHappiness`), so deleting
 * it is the annexation. **Irreversible** by the plainest possible mechanism —
 * there is no verb that writes the flag back, and the only thing that ever sets
 * it is a fresh capture (the ruling, 9b).
 *
 * The town is re-seated because its meters just moved and the panel it would
 * otherwise lie to is this one — the mid-turn register's rule
 * (`refreshCityDerived`).
 */
export function annexCityAt(state: GameState, city: City): void {
  delete city.puppet;
  // The flag is read by both meters (`cityAuthorityCost` and the puppet's
  // relief in `explainHappiness`), so the annexation is a write the empire walks
  // fold — announced on the line that makes it (batch M3, `slate.ts`).
  bumpEconomy(state);
  refreshCityDerived(state, city);
}

/**
 * Why this town cannot be razed, or `null` when it can.
 *
 * **Immediate and with no window** (the ruling, 9b: "raze immediate"), so there
 * is deliberately no "you took this city recently" clause — a captor may pull
 * down anything they hold, whenever they hold it, and the price is that it is
 * gone.
 *
 * Two towns are safe from it and both are palaces:
 *
 *   · **your own capital** (`capitalCityOf`), because an empire that razed its
 *     own seat of government would be deleting the thing every meter in the
 *     game is anchored to;
 *   · **any empire's original capital** (`City.originalCapital`, written the
 *     moment it is founded), whoever holds it now. That is the user's ruling
 *     of 2026-09-15 (`docs/flags.md` (ggggg)), narrowing the orchestrator's
 *     "capitals are never razeable": a capital *re-seated* after the first one
 *     fell (`wasCapital` records those too) is razeable, because refusing it
 *     meant a warlord taking an empire's towns in order could raze none of
 *     them — every town was the capital on the day it fell. `capitalCityOf`
 *     cannot answer either question, because a seized palace stops reading
 *     as one the instant the flag changes hands.
 */
export function razeCityError(
  state: GameState,
  playerId: number,
  cityId: number,
): string | null {
  const actor = playerById(state, playerId);
  if (!actor) return `No player with id ${String(playerId)}`;
  const city = cityById(state, cityId);
  if (!city) return `No city with id ${String(cityId)}`;
  if (city.ownerId !== actor.id) return `${city.name} is not yours`;
  if (city.originalCapital === true || capitalCityOf(state, actor.id)?.id === city.id) {
    return `${city.name} is a seat of government and cannot be pulled down`;
  }
  return null;
}

/** What razing a town took with it, for the sentence somebody announces it in. */
export interface RazeReport {
  /** Who pulled it down. */
  ownerId: number;
  cityId: number;
  name: string;
  col: number;
  row: number;
  /** Hexes that went back to nobody's. */
  tilesReleased: number;
}

/**
 * Pulls a town down. Validates nothing — `razeCityError` is the gate.
 *
 * What it does, and what it deliberately does not:
 *
 *   · **the city is removed from the roster** and every hex it held goes back
 *     to unclaimed. `state.tileOwner` holds *city* ids (see `state.ts`), so
 *     releasing the ground is one sweep over the parallel array and no second
 *     register has to be told;
 *   · **the improvements stay.** Nothing regenerates a tile mid-game (CLAUDE.md's
 *     hardest mapgen rule), so the farms and the mines and the roads are still
 *     there for whoever settles the ash — which is also the honest picture: an
 *     army burns a town, not a valley;
 *   · **no ruin, no discovery, no rubble state.** A razed site is simply an
 *     empty hex. Adding a discovery here would be placing one after `newGame`,
 *     which is the one thing the discovery rules forbid;
 *   · **the pieces standing on it stay standing.** The hex is ordinary ground
 *     now and they are on it; a rule that scattered them would be a second
 *     expulsion mechanism with no ruling behind it;
 *   · **every route with an end here is dropped**, on both sides, because a
 *     caravan cannot arrive at a town that is not there;
 *   · **every seat's memory of it is forgotten** (`citySightings`), or an
 *     empire that once saw it would go on counting it among the foreign towns
 *     it has sighted (`sightedCities`) and among the towns that prove a
 *     meeting (`hasMetSeat`). No surface draws a town from this memory.
 *
 * `updateElimination` is asked at the end because razing can be the blow that
 * finishes an empire — a seat whose last town this was, with nothing left on
 * the board, is out — and that verdict has exactly one implementation.
 */
export function razeCityAt(
  state: GameState,
  city: City,
): { report: RazeReport; routesEnded: RouteEndReport[] } {
  const routesEnded = cancelRoutesAt(state, city.id);
  let tilesReleased = 0;
  for (let index = 0; index < state.tileOwner.length; index++) {
    if (state.tileOwner[index] !== city.id) continue;
    state.tileOwner[index] = null;
    // Nobody holds it now, so it is no longer a hex an empire bought (The Temenos).
    clearFaithBought(state.map.tiles[index]!);
    tilesReleased += 1;
  }
  const report: RazeReport = {
    ownerId: city.ownerId,
    cityId: city.id,
    name: city.name,
    col: city.col,
    row: city.row,
    tilesReleased,
  };
  // Read before the town goes: The Sack pays for a town taken by force, by the
  // population it had (Dominion batch D5). `capturedOn` and not `captured`,
  // because `captured` is also true for a town ceded at a peace.
  const sacked = city.capturedOn !== undefined ? city.population : null;
  state.cities = state.cities.filter((row) => row.id !== city.id);
  // **A town off the board** (batch M3, `slate.ts`): the ground it held is
  // released two lines up and the roster it was on is the one both meters walk.
  // Announced once, for both writes.
  bumpEconomy(state);
  // **A wonder's chair goes with its town** (bot batch BP7, The Forbidden City).
  // The council is seated again as an adoption seats it (`refitSlots`' `'reseat'`).
  if (city.buildings.some((id) => isWonder(id) || buildingOpensChairs(id))) {
    const owner = playerById(state, city.ownerId);
    if (owner !== undefined) refitSlots(state, owner, 'reseat');
  }
  state.citySightings = state.citySightings.map((list) =>
    list.filter((sighting) => sighting.cityId !== city.id),
  );
  // Every seat, and not only the two: a town lights the ground it holds for its
  // owner and it is a landmark on everybody else's remembered map, so the
  // cheapest honest answer is the whole world's eyes. It happens once, on a
  // verb a player issues by hand.
  recomputeAllVisibility(state);
  // **The Salted Earth's bead**, announced here rather than in the reducer for
  // the ten Triumph seams' reason: razing has one mechanism, and a bot that
  // burns a town earns what a player burning one would. After the town is off
  // the roster and before elimination is judged — the deed is done either way,
  // and an empire that razed its way out of the game still did the deed.
  // **The Sack** (Dominion batch D5): razing a town you captured is a moment
  // the cards pay on, with the town's population. Paid after the town is off
  // the roster, so its food and production land in the razer's nearest other
  // town.
  const razer = playerById(state, report.ownerId);
  if (sacked !== null && razer) {
    payOccasionRiders(state, razer, 'raze', { col: report.col, row: report.row }, { population: sacked });
  }
  updateElimination(state);
  return { report, routesEnded };
}

/**
 * Every empire that still counts, for a screen that lists relations.
 *
 * `realPlayers` with the reader's own seat and the fallen left out — the one
 * place that filter is written down, so the Diplomacy screen and any later
 * roster of relations cannot disagree about who is at the table.
 */
export function diplomaticSeats(state: GameState, playerId: number): number[] {
  const seats: number[] = [];
  for (const player of realPlayers(state)) {
    if (player.id === playerId || player.eliminated) continue;
    seats.push(player.id);
  }
  return seats;
}

/**
 * Has this seat **met** that one — is there anything in the world it knows them
 * by? (The user's ruling, 2026-09-03: *"the diplomacy screen should only show
 * players once you've met them (gain visibility of one of their units or their
 * land)"*.)
 *
 * **Remembered first, then read off the board.** A meeting is permanent (user,
 * 2026-09-04: *"meeting should be permanent, and only need to sight a unit or
 * tile the player owns once"*; schema 64), so the first clause is the stored
 * register `Player.metSeats`, written by `recordMeetings` (`visibility.ts`) the
 * first time this seat can see a piece or a hex of theirs. That closes the gap
 * this docblock used to name below: a column that walked past a scout and walked
 * away is an introduction, and it does not un-happen.
 *
 * The four derived clauses stay under it, and are not redundant. They are what
 * makes the register **backfill**: a game in progress when this landed has an
 * empty set and a board full of meetings, and each of these is a meeting the
 * board can still prove. Between them the two halves answer "have we met" the
 * same way in an old save and a new one, and the stored half is the only one
 * that can answer after the evidence walks away.
 *
 * Each derived clause is something the player can point at on their own chart:
 *
 *   · **a standing relation** — a war row, a truce, a bargain running, a paper
 *     on the table, a friendship, or a question about one. Two empires that have signed anything have met, and this
 *     clause is the load-bearing one rather than a nicety: a seat declared upon
 *     by an empire it never scouted must still be able to open the sheet and sue
 *     for peace, and a roster that hid the declarer would hide the peace with it;
 *   · **a remembered town of theirs** (`citySightings`) — the one memory of
 *     another empire this simulation keeps, and it carries `ownerId`, which is a
 *     recognition of an empire and not merely of a place;
 *   · **their land on your chart** — a tile you have explored that their towns
 *     own now. That is exactly what the board paints for you: the territory
 *     layer draws the *current* owner on any explored hex (`TerritoryLayer`,
 *     `cities3d.ts`), so this clause says "you have seen their border" in the
 *     same words the renderer does;
 *   · **one of their pieces under your eye**, right now.
 *
 * **The wild is the one seat the register never learns.** It is nobody's
 * acquaintance and appears on no roster (`realPlayers`), so `recordMeetings`
 * writes nothing for it in either direction; the derived clauses below still
 * answer for a raider under your eye, which is what a combat forecast wants.
 *
 * **This is not a rule of war.** The verbs of war stay unrestricted:
 * `declareWarError` has deliberately no met-ness clause (see its docblock), and
 * a bot may know things a human has not scouted.
 *
 * It became a rule of **trade** on 2026-09-03, and that is the one gate in the
 * reducer that asks it: a route may end in a foreign town only when the two
 * empires are at peace *and have met* (`routeStartable`, `trade.ts`). The
 * clause reads the same way it does on a screen — a partner you have never run
 * into is nobody you can send a caravan to — and it is still deliberately not
 * asked of a route already running: a running caravan is not re-litigated by
 * anything, and it was never the meeting that was fragile.
 */
export function hasMetSeat(state: GameState, playerId: number, otherId: number): boolean {
  if (playerId === otherId) return true;
  const seat = playerById(state, playerId);
  const other = playerById(state, otherId);
  if (!seat || !other) return false;

  // 0 · the register: met once, met for ever.
  if (seat.metSeats.includes(otherId)) return true;

  // 1 · anything signed, offered or fought between the two.
  if (warBetween(state, playerId, otherId) !== undefined) return true;
  if (truceTurnsLeft(state, playerId, otherId) > 0) return true;
  if (dealsBetween(state, playerId, otherId).length > 0) return true;
  // A friendship, or a question about one, which the asked side must be able to answer.
  if (pactBetween(state, playerId, otherId) !== undefined) return true;
  if (pactProposal(state, playerId, otherId) || pactProposal(state, otherId, playerId)) return true;
  for (const proposal of state.dealProposals) {
    if (proposal.by === playerId && proposal.to === otherId) return true;
    if (proposal.by === otherId && proposal.to === playerId) return true;
  }

  // An independent town is met when its town is seen. It has no other land or
  // people to be met by, so the sweeps below are skipped for it.
  if (other.independent !== undefined) {
    return (state.citySightings[playerId] ?? []).some((sighting) => sighting.ownerId === otherId);
  }

  // 2 · a town of theirs this seat remembers, under whatever flag it last flew.
  for (const sighting of state.citySightings[playerId] ?? []) {
    if (sighting.ownerId === otherId) return true;
  }

  // 3 · one of their pieces standing where this seat can see it now.
  for (const unit of state.units) {
    if (unit.ownerId !== otherId) continue;
    if (isVisibleTo(state, playerId, unit.col, unit.row)) return true;
  }

  // 4 · their border on this seat's chart. A map-wide loop asks the field (the
  // standing rule), hoisted here for the one sweep it lives in.
  const grid = state.visibility[playerId];
  if (!grid) return false;
  const owners = tileOwnerField(state);
  for (let index = 0; index < grid.length; index++) {
    if ((grid[index] ?? HIDDEN) === HIDDEN) continue;
    if (owners.at(index) === otherId) return true;
  }
  return false;
}

