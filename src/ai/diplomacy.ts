/**
 * **The seat's diplomatic policy: who it fights, and what it signs.**
 *
 * `bot.ts` answers *what would this seat like to do next?* about its own board —
 * its towns, its pieces, its purse. This module answers the four questions that
 * are about somebody *else*, and it is a module of its own for the reason
 * `plan.ts` is: they are one subject with one vocabulary, they are asked in one
 * place in the policy's order, and the file that owns them can be read on its
 * own by whoever is tuning them.
 *
 * The four, in the order they are asked (`diplomacyDecision`):
 *
 *   · **A paper somebody put to me.** Answered before anything else, because a
 *     proposal is another empire waiting on this one — and because acceptance is
 *     the only decision here that can be taken away by a rival's next command.
 *   · **A war I am already in.** Sue for peace below the seat's floor **or when
 *     this war's own exchange has turned against it and the army that would
 *     march no longer clears the bar it declares at** (§14, 2026-09-15), sign a
 *     paper the warscore says is fair — or one the exchange says it can no
 *     longer argue with — and press on otherwise.
 *   · **A war I could start.** The **fielded** army ratio against a threshold, a
 *     town in reach, a strike force to send, a road to send it down and what the
 *     expedition would cost at the other end; no second war while one runs
 *     unless the advantage clears a higher bar, and a target three empires are
 *     already fighting read at the army it raised rather than the one it has
 *     left. Every one of them printed. The force and the road are §13.1's, the
 *     rest §14's, and the readings behind them are `src/ai/campaign.ts`',
 *     shared with the march.
 *   · **A bargain I could offer.** One 1:1 luxury swap: a kind I hold twice for
 *     a kind I hold none of.
 *
 * **The audience** (§12, 2026-09-07) added three readings beside them, and not
 * a fifth question: `answerProposal` and `answerPeaceOffer` are the first two
 * arms asked about **one** paper rather than about everything this seat could
 * say, so the client driving a bot seat can answer a player at the table
 * (`answerAudience`, `driver.ts`); and `counterTerms` is the pure read behind
 * *"what would make this work?"* — the same bar, filled instead of refused.
 *
 * Three disciplines hold, and they are the same three the rest of `src/ai/`
 * keeps:
 *
 *   · **It never reimplements a rule.** Every command goes to the simulation's
 *     own gate first — `declareWarError`, `proposePeaceError`, `proposeDealError`,
 *     `answerDealError` — so a refusal from this file is a bug, not a strategy.
 *     The truce, the "one paper at a time" rule and the idempotence of a
 *     standing offer are all *theirs*, and none of them is restated here.
 *   · **Every decision is monotone**, which is what keeps `driveSeat`'s loop
 *     finite: a declaration makes `declareWarError` say "already at war", an
 *     offer makes `proposePeaceError` say "already stands", and answering a
 *     proposal takes it off the table. Nothing here can be proposed twice about
 *     the same thing.
 *   · **A score is the fold of its terms** (`decision.ts`). Every number below
 *     is built as a `ValueTerm[]` and folded by `appraise`, never computed and
 *     then described.
 *
 * **The warscore is a comparison of standing, not a history.** The doc asks for
 * "the difference in units/cities lost as well as the difference in military
 * strength", and the state carries no register of losses to difference against
 * `declaredTurn` — a bot is a pure function of the board (`bot.ts`' creed) and
 * has no memory between calls. So the losses are read off the two facts the
 * board does carry: **soldiers raised and no longer standing** (`unitsGained`
 * against what is on the map) and **towns standing in somebody's hands that were
 * taken by force** (`City.captured`). Both are lifetime readings rather than
 * war-scoped ones, and in a two-empire war they say very nearly the right thing;
 * in a three-way they can credit a seat for a town it took from somebody else.
 * That is the doc's "dumb logic" said out loud, and the honest fix is a register
 * in the state, which is a schema decision nobody has taken.
 *
 * Peace also considers recent losses to this opponent. `warLedger.ts` reads
 * the saved loss records for the current war, within their retained
 * window. `explainStanding` applies the existing unit and town weights.
 * Barbarian losses and other wars do not enter this exchange.
 *
 * Every peace decision reads `explainPeaceScore`. From batch WC2 it also took
 * off this seat's war weariness; since weariness was removed (2026-11-23) it is
 * the warscore itself.
 */

import { pactBetween } from '../sim/pacts';
import { pactDecision } from './pacts';
import { courtOf, independentTown } from '../sim/independents';
import { type AiConfig, aiConfigFor } from './aiConfig';
import { campaignRoad, campaignTarget, canStorm, fieldSoldiersOf, garrisonAt, strikeForce } from './campaign';
import { readDealRefusal, readRefusedDealCooldown } from './dealMemory';
import { readWarExchange } from './warLedger';
import {
  type Appraisal,
  type BotCandidate,
  type BotDecision,
  type ValueTerm,
  appraise,
  foldTerms,
  nest,
} from './decision';
import { type ValueContext, explainCountStep } from './value';
import type { CountKind } from '../sim/statecraftData';
import { explainMeterCall, explainYields, voiceWeight } from './prices';
import { dealIncomeValue, tradeCityValue, tradeResourcePrices } from './tradeValue';

import { buildingCityStat, foldBuildingCityStat } from '../sim/buildingEffects';
import { availableCopies, controlledResources, lendableCopies, lentCopyPercent, resourceCopies } from '../sim/cities';
import { cityBaseStrength, foldCityLines, explainCityStrength } from '../sim/combat';
import { explainTerrainDefense } from '../sim/terrainData';
import { readEmpireRates } from '../sim/readings';
import type { Command } from '../sim/commands';
import {
  type DealProposal,
  type DealTerms,
  dealIsOngoing,
  dealPartnerSeats,
  proposalsFor,
  termsAreEmpty,
  loanedCopies,
  loanedCopiesOf,
  loanedResources,
} from '../sim/deals';
import {
  annexCityError,
  answerDealError,
  bargainSeatError,
  dealSideError,
  declareWarError,
  luxuryLendingBan,
  declinePeaceError,
  proposeDealError,
  proposePeaceError,
  razeCityError,
} from '../sim/diplomacy';
import type { Hex } from '../sim/hex';
import { getTileAt, tileHex, wrappedDistance } from '../sim/map';
// The settler's own reading of a town's ground, for `war.targetValueWeight`.
import { explainSite } from '../sim/sites';
import { type ResourceId, resourceDef, resourceIsVisibleTo } from '../sim/resourceData';
import type { City, GameState, Player, Unit } from '../sim/state';
import { playerById, realPlayers, cityById } from '../sim/state';
import { type UnitTypeId, isCombatant, unitDef } from '../sim/unitData';
import { hasPeaceOffer, peaceTermsOn, warBetween } from '../sim/wars';
import { round as round1 } from './decision';
import { seatName, seatPeople } from '../sim/leaderData';
import { turnsToFill } from '../sim/cities';
import { authorityOf, happinessOf } from '../sim/meters';
import { foldEmpireRates } from '../sim/yields/empire';
import { foldCity } from '../sim/yields/town';
import { pacificationTurnsLeft, unrestTarget } from '../sim/unrest';

/**
 * The one entry point: what this seat wants to say to somebody else, or `null`
 * when it has nothing to say.
 *
 * Called from `nextBotDecision` after the purse and **before** the board, which
 * is deliberate: a declaration changes what every piece of this empire is
 * looking at, and a surprise war is legal (the ruling, section 2), so a seat
 * that declares this turn gets to march on the same turn it declared.
 */
export function diplomacyDecision(
  state: GameState,
  player: Player,
  ctx: ValueContext,
): BotDecision | null {
  const answered = answerProposals(state, player, ctx);
  if (answered !== null) return answered;
  const peace = peaceDecision(state, player, ctx);
  if (peace !== null) return peace;
  // A town of ours in unrest that nobody can come and hold (batch WC1). Before
  // a declaration, because it is the aftermath of a war already fought.
  const razed = razeDecision(state, player, ctx);
  if (razed !== null) return razed;
  const annexed = annexDecision(state, player, ctx);
  if (annexed !== null) return annexed;
  const war = declareDecision(state, player, ctx);
  if (war !== null) return war;
  const pact = pactDecision(state, player, rivalsOf(state, player));
  if (pact !== null) return pact;
  return swapDecision(state, player, ctx);
}

// --- who counts -------------------------------------------------------------

/**
 * Every empire this seat could have diplomacy with: a real seat, not itself, not
 * the wild, not eliminated.
 *
 * `realPlayers` is the register for "who counts" (CLAUDE.md), and the wild falls
 * out of it by construction rather than by a hand-rolled `!barbarian` — a
 * barbarian has no seat at any table and `atWar` already answers *true* for it
 * without a row.
 */
function rivalsOf(state: GameState, player: Player): Player[] {
  const list: Player[] = [];
  for (const other of realPlayers(state)) {
    if (other.id === player.id) continue;
    if (other.eliminated) continue;
    list.push(other);
  }
  return list;
}

/**
 * Whom this seat may weigh a war on: its rivals, then every independent town it
 * has met and is not the patron of. A town is held to the same bar as a rival,
 * so its walls and its two units have to be far outmatched.
 */
function warTargets(state: GameState, player: Player): Player[] {
  const list = rivalsOf(state, player);
  // The army marches on one enemy at a time, and a town left alone for ten turns
  // makes peace, so a war beside another war would come to nothing.
  const busy = state.wars.some((war) => war.a === player.id || war.b === player.id);
  if (busy) return list;
  for (const town of state.independents ?? []) {
    if (town.patron === player.id || courtOf(town, player.id) === undefined) continue;
    const seat = playerById(state, town.seat);
    if (seat) list.push(seat);
  }
  return list;
}

/**
 * The standing army, as the user's own sentence puts it: *"the sum of combat
 * strength of all units"*.
 *
 * The roster's own figure (`UnitDef.combatStrength`) rather than a fought
 * strength: `planCombat` prices terrain, fortification and an aura for one blow
 * on one hex, and a *war* is not a hex. What is wanted here is how much army
 * there is, which is what the roster says.
 */
export function armyStrength(state: GameState, playerId: number): number {
  let strength = 0;
  for (const unit of state.units) {
    if (unit.ownerId !== playerId) continue;
    const def = unitDef(unit.type);
    if (!isCombatant(def)) continue;
    strength += def.combatStrength;
  }
  return strength;
}

/**
 * Soldiers this empire raised that are no longer standing — the losses proxy.
 *
 * `Player.unitsGained` is the sim's record of every unit `realiseItem` brought
 * into being (trained, bought, granted or levied), so this reads *raised, minus
 * alive*. It counts a piece the creditors took and a piece an enemy killed the
 * same way, and it misses the units an empire opened with — which is why it
 * is called a proxy in the module docblock and not a casualty list.
 *
 * Until batch BP2 this read `Player.unitsBuilt`, which counts only the settler
 * and the worker (it sets their price), so it read nought for every soldier.
 */
function soldiersLost(state: GameState, player: Player): number {
  let raised = 0;
  for (const [type, count] of Object.entries(player.unitsGained ?? {})) {
    if (!isCombatant(unitDef(type as UnitTypeId))) continue;
    raised += count ?? 0;
  }
  let standing = 0;
  for (const unit of state.units) {
    if (unit.ownerId !== player.id) continue;
    if (isCombatant(unitDef(unit.type))) standing += 1;
  }
  return Math.max(0, raised - standing);
}

/**
 * **The strength that could actually march** — the fielded reading of an army
 * (ruled 2026-09-15, `docs/flags.md` (nnnnn): *"the ratio counts fielded
 * strength — pieces spare of the garrisons every town is owed — never the whole
 * roster"*).
 *
 * `armyStrength` is every combatant this empire owns, and it was the whole of
 * the declaration's numerator: an empire of five towns each holding a spearman
 * read as five spearmen of advantage and had none to send. The force's own
 * reading (`strikeForce`) already knows how many pieces are spare of the
 * garrisons; what this adds is the strength those pieces are worth.
 *
 * **Which** pieces stay home is not decided anywhere — a garrison is a count,
 * not a roster — so the strength that marches is the field army's own scaled by
 * the share of it that is spare. That is an estimate and is printed as one; the
 * alternative, picking the weakest `owed` pieces to leave behind, would be this
 * file inventing a doctrine the march does not follow.
 */
function fieldedStrength(force: { soldiers: Unit[]; spare: number }): number {
  let strength = 0;
  for (const unit of force.soldiers) strength += unitDef(unit.type).combatStrength;
  if (force.soldiers.length === 0) return 0;
  return (strength * force.spare) / force.soldiers.length;
}

/**
 * **What this empire raised**, in strength — the dogpile's reading of a target.
 *
 * `soldiersLost`' twin from the other end: that one counts the pieces
 * `Player.unitsGained` says were raised and are no longer standing, this one
 * prices *everything* the record ever counted. It is a lifetime proxy with a
 * lifetime proxy's faults (it never forgets a piece the creditors took, and it
 * misses the units an empire opened with), and it is used in exactly one
 * place: a target three empires are already fighting is not cheap because its
 * army is thin — it is the same target it was before they started, and this is
 * the only figure on the board that remembers what that was.
 */
function raisedStrength(player: Player): number {
  let strength = 0;
  for (const [type, count] of Object.entries(player.unitsGained ?? {})) {
    const def = unitDef(type as UnitTypeId);
    if (!isCombatant(def)) continue;
    strength += def.combatStrength * (count ?? 0);
  }
  return strength;
}

/** How many real empires are already at war with this one. The wild does not count. */
function warsAgainst(state: GameState, playerId: number): number {
  let count = 0;
  for (const other of realPlayers(state)) {
    if (other.id === playerId || other.eliminated) continue;
    if (warBetween(state, playerId, other.id) !== undefined) count += 1;
  }
  return count;
}

/** Towns in this empire's hands that were taken by force. See the docblock. */
function townsTaken(state: GameState, playerId: number): number {
  let count = 0;
  for (const city of state.cities) {
    if (city.ownerId === playerId && city.captured) count += 1;
  }
  return count;
}

// --- the warscore -----------------------------------------------------------

/**
 * How this war is going for `player`, in points: **positive is winning**.
 *
 * Six lines and no more, which is the doc's whole specification — their losses
 * against mine, their conquests against mine, their army against mine — every
 * weight in `data/ai.json` and every line printed. See the module docblock for
 * what "losses" is actually read off, and why.
 *
 * The warscore is an exact mirror between the two empires, and it is read for
 * more than peace: `campaignEnemy` (`bot.ts`) stops a seat campaigning once it
 * reads under `war.sueFloor`.
 */
export function explainWarScore(
  state: GameState,
  player: Player,
  enemy: Player,
  ai: AiConfig,
): Appraisal {
  const { unitLossWeight, cityWeight, strengthWeight } = ai.war;
  const theirLosses = soldiersLost(state, enemy);
  const myLosses = soldiersLost(state, player);
  const theirTaken = townsTaken(state, enemy.id);
  const myTaken = townsTaken(state, player.id);
  const mine = armyStrength(state, player.id);
  const theirs = armyStrength(state, enemy.id);
  return appraise([
    {
      label: `${theirLosses} of their soldiers raised and no longer standing × ${unitLossWeight}`,
      value: theirLosses * unitLossWeight,
    },
    {
      label: `${myLosses} of ours × ${unitLossWeight}`,
      value: myLosses * unitLossWeight,
      op: 'sub',
    },
    {
      label: `${myTaken} town${myTaken === 1 ? '' : 's'} in our hands taken by force × ${cityWeight}`,
      value: myTaken * cityWeight,
    },
    {
      label: `${theirTaken} in theirs × ${cityWeight}`,
      value: theirTaken * cityWeight,
      op: 'sub',
    },
    {
      label: `our army stands at ${mine} strength × ${strengthWeight}`,
      value: mine * strengthWeight,
    },
    { label: `theirs at ${theirs} × ${strengthWeight}`, value: theirs * strengthWeight, op: 'sub' },
  ]);
}

/**
 * **The war as this seat weighs a peace**: the warscore itself.
 *
 * Every peace decision reads this: the sue arm and the tribute it offers
 * (`peaceDecision`), the answer to a paper (`readPeaceOffer`,
 * `answerPeaceOffer`), and the table's counter (`counterRefusal`,
 * `counterTerms`). `campaignEnemy` (`bot.ts`) reads the warscore directly.
 *
 * From batch WC2 this reading also took off what the seat's own war weariness
 * cost it. War weariness was removed by the user's ruling of 2026-11-23
 * (`docs/flags.md`, "Eight simpler rules"), and its two weights went with it.
 * The function stays so that the peace readers keep one name to ask.
 */
export function explainPeaceScore(
  state: GameState,
  player: Player,
  enemy: Player,
  ai: AiConfig,
): Appraisal {
  return explainWarScore(state, player, enemy, ai);
}

// --- how this war is actually going -----------------------------------------

/**
 * **The army advantage, as the declaration reads it** — the fielded ratio with
 * this seat's appetite, against the bar it would have declared at.
 *
 * Lifted out of `explainDeclaration` because the peace now asks the same
 * question from the other end (the 2026-09-15 addendum: a seat sues when the
 * exchange has run against it *and its advantage no longer clears the
 * declaration bar*), and a bar restated is a bar that drifts — `owedForPeace`'s
 * own argument, one register over.
 *
 * The **base** bar rather than the second-war one: `war.secondWarMultiple` asks
 * what it takes to *open* another war, and a seat already in this one is not
 * opening anything. Reading the raised bar here would have every seat at war
 * with two empires suing to both of them on the same turn.
 *
 * And the bar is **capped at `war.declareThreshold`**, which is the one place
 * this reading is not the declaration's word for word. A peaceful seat's own bar
 * says *I declare only at an advantage nobody could mistake for a fair fight*
 * (4.5, and the tall and the zealot put it out of reach entirely); read as a
 * *peace* bar it would say *I have lost this war* about every war a peaceful
 * empire is winning two to one, and the measurement said so out loud — the siege
 * bench's balanced seat, eleven soldiers against five, sued on turn three. The
 * warlike bar is the honest line for "is there still an army here": it is the
 * advantage at which somebody would have started this.
 */
function explainAdvantage(
  state: GameState,
  player: Player,
  enemy: Player,
  ai: AiConfig,
): { score: number; bar: number; clears: boolean; term: ValueTerm } {
  const warlike = ai.military.aggression > 0;
  const own = warlike ? ai.war.declareThreshold : ai.war.declareThresholdPeaceful;
  const bar = Math.min(own, ai.war.declareThreshold);
  const appetite = 1 + Math.max(0, ai.military.aggression);
  const mine = fieldedStrength(strikeForce(state, player, ai));
  const theirs = armyStrength(state, enemy.id);
  const score = (mine / Math.max(1, theirs)) * appetite;
  return {
    score,
    bar,
    clears: score >= bar,
    term: {
      label:
        `${round1(mine)} of ours could march against their ${round1(theirs)}, which with this seat's ` +
        `appetite reads ${round1(score)} against the ${round1(bar)} it would have declared at`,
      value: 0,
    },
  };
}

/**
 * **What this war has cost against what it has taken**, folded into one ratio —
 * the addendum's own sentence (*"how many units it's lost to you vs how many
 * it's killed"*), with the towns each way beside the pieces.
 *
 * The counts are `warLedger.ts`' (see its docblock for the window and what it
 * cannot see); the **weights** are the warscore's own — `war.unitLossWeight` a
 * piece and `war.cityWeight` a town — so a seat does not hold two opinions about
 * what a town is worth against a spearman. The ratio is *what this war has cost
 * us* over *what it has cost them*, so above one is a war going badly and below
 * one is a war going well, which is the direction `war.peaceExchange` is written
 * in.
 */
interface WarStanding {
  /** The ratio above: our cost over theirs. Above one is losing. */
  ratio: number;
  /** The exchange has run against this seat past `war.peaceExchange`. */
  bleeding: boolean;
  /** This seat is taking more than it is giving — the reason it declines a peace. */
  ahead: boolean;
  /** Its army advantage no longer clears the bar it would have declared at. */
  outArmed: boolean;
  /** Town captures against this opponent inside the recent-loss window. */
  won: number;
  /** The lines, for the feed. */
  terms: ValueTerm[];
  /** The sentence a decision prints. */
  note: string;
}

function explainStanding(
  state: GameState,
  player: Player,
  enemy: Player,
  ai: AiConfig,
): WarStanding {
  const advantage = explainAdvantage(state, player, enemy, ai);
  const exchange = readWarExchange(state, player, enemy);
  const ours =
    exchange === null ? 0 : exchange.lost * ai.war.unitLossWeight + exchange.given * ai.war.cityWeight;
  const theirs =
    exchange === null ? 0 : exchange.killed * ai.war.unitLossWeight + exchange.won * ai.war.cityWeight;
  const ratio = ours / Math.max(1, theirs);
  const note =
    exchange === null
      ? 'no war'
      : `since turn ${exchange.since}, we lost ${exchange.lost} units to ${seatName(state, enemy.id)} and they lost ${exchange.killed} to us` +
        (exchange.won + exchange.given > 0
          ? `, with ${exchange.won} town${exchange.won === 1 ? '' : 's'} taken and ${exchange.given} lost`
          : '');
  return {
    ratio,
    // The losses must be a real share of the army (`war.bleedShare`), or a town. Two
    // soldiers lost out of forty, with no kill yet, reads as a ratio of six
    // (2026-12-28).
    bleeding: ours > 0 && ratio >= ai.war.peaceExchange && exchange !== null &&
      (exchange.given > 0 ||
        exchange.lost >= ai.war.bleedShare * (fieldSoldiersOf(state, player.id).length + exchange.lost)),
    // **By `war.aheadMargin`** (E1a): one is the old strict comparison; above
    // one the seat wants a clearer lead before it calls the exchange its own.
    ahead: theirs > ours * Math.max(0, ai.war.aheadMargin),
    outArmed: !advantage.clears,
    won: exchange === null ? 0 : exchange.won,
    note,
    terms: [
      {
        label: `${note}; loss ratio ${round1(ratio)}, peace threshold ${round1(ai.war.peaceExchange)}`,
        value: 0,
      },
      advantage.term,
    ],
  };
}

// --- what a paper is worth --------------------------------------------------

/**
 * **What a paper's reading reads of a seat's context** (bot batch BP13): the
 * board, the seat, its sheet, what one more step of a counted line pays it
 * (`explainCountStep`), and its price of a coin (`voiceWeight`). The functions
 * below read a context through this and nothing else, so another seat can ask
 * a seat's own reading of a paper (`receiverReader`) without that seat's book.
 */
interface PaperReader {
  state: GameState;
  playerId: number;
  ai: AiConfig;
  countStep(count: CountKind, step: number): Appraisal;
  goldWeight(): number;
  resourcePrice: ReturnType<typeof tradeResourcePrices>;
}

/** A seat's own context, as a paper reader: the reading the seat itself takes. */
function contextReader(ctx: ValueContext): PaperReader {
  return {
    state: ctx.state,
    playerId: ctx.playerId,
    ai: ctx.ai,
    countStep: (count, step) => explainCountStep(count, step, ctx),
    goldWeight: () => voiceWeight(ctx, 'gold'),
    resourcePrice: tradeResourcePrices(ctx.state, ctx.playerId, ctx.ai),
  };
}

/**
 * Use the receiver's resource prices and last-copy rule for every recipient.
 * Ignoring positive card rewards makes this preview conservative. It avoids
 * building another full planning context just to check a trade.
 */
function receiverReader(state: GameState, receiver: Player): PaperReader {
  const ai = aiConfigFor(receiver.persona, receiver.id);
  return {
    state,
    playerId: receiver.id,
    ai,
    resourcePrice: tradeResourcePrices(state, receiver.id, ai),
    countStep: () => appraise([]),
    // Read only beside a counted step that pays something (`dealCoinTerm`), and
    // `countStep` above pays nothing, so this is never asked.
    goldWeight: () => 1,
  };
}

/** Price each side in gold, using the effects on the empire reading it. */
function explainSide(
  terms: DealTerms,
  ctx: PaperReader,
  outgoing: boolean,
  what: string,
  given: DealTerms = {},
): Appraisal {
  const ai = ctx.ai;
  const lines: ValueTerm[] = [];
  const gold = terms.gold ?? 0;
  if (gold !== 0) lines.push({ label: `${gold} coin ${what}`, value: gold });
  const perTurn = terms.goldPerTurn ?? 0;
  if (perTurn !== 0) {
    const rate = dealIncomeValue(ai);
    lines.push({
      label: `${perTurn} coin a turn ${what} × ${rate} (this seat's price for a turn's tribute)`,
      value: perTurn * rate,
    });
  }
  let priced: DealTerms = {};
  for (const { id, copies } of loanedCopies(terms)) {
    lines.push(nest(`${resourceDef(id).name} ${what}`, ctx.resourcePrice(
      id, copies, outgoing, outgoing ? priced : given, outgoing ? {} : priced,
    )));
    const row = resourceTerms(id, copies);
    priced = {
      luxuries: [...(priced.luxuries ?? []), ...(row.luxuries ?? [])],
      strategics: [...(priced.strategics ?? []), ...(row.strategics ?? [])],
    };
  }
  const lent = terms.luxuries ?? [];
  if (outgoing && lent.length > 0) {
    for (const line of lendingTerms(lent.length, ctx)) lines.push(line);
  }
  if (terms.openBorders === true) {
    // **Priced since the audience** (§12): it read as nought while nothing could
    // ask for one, and a term worth nothing is a term a counter can neither put
    // on the table nor take off it. One figure both ways — what an army may walk
    // through is the same fact read from two sides.
    lines.push({
      label: `a right of way ${what} — at this seat's price for passage`,
      value: ai.war.openBordersPrice,
    });
  }
  for (const cityId of terms.cities ?? []) {
    const city = ctx.state.cities.find((row) => row.id === cityId);
    if (city !== undefined) {
      lines.push(nest(`${city.name} ${what}`, tradeCityValue(ctx.state, ctx.playerId, city, ctx.ai)));
    }
  }
  return appraise(lines);
}

/**
 * **A per-turn figure in points, as coin over a deal's life**, one printed
 * term whose parts fold to its value: the points ÷ this seat's price of a coin
 * (`voiceWeight`), times its price for a turn's tribute
 * (`dealIncomeValue`), the rate `explainSide`
 * already turns a tribute into coin by. `sign` is −1 for a term that takes
 * away from what leaves.
 */
function dealCoinTerm(label: string, perTurn: Appraisal, sign: 1 | -1, ctx: PaperReader): ValueTerm {
  const rate = dealIncomeValue(ctx.ai);
  const coin = Math.max(Number.EPSILON, ctx.goldWeight());
  const parts: ValueTerm[] = [
    nest('what it pays this seat’s cards a turn, in points', perTurn),
    { label: `÷ ${round1(coin)} points a coin`, value: coin, op: 'div' },
    { label: `× ${round1(rate)}, this seat’s price for a turn’s tribute`, value: rate, op: 'mul' },
  ];
  if (sign < 0) parts.push({ label: '× −1, taken off what leaves', value: -1, op: 'mul' });
  return { label, value: foldTerms(parts), parts };
}

/**
 * **What lending `copies` luxuries pays this seat back**, as negative terms on
 * the giving side (Commerce batch T9). See `explainSide`.
 */
function lendingTerms(copies: number, ctx: PaperReader): ValueTerm[] {
  const terms: ValueTerm[] = [];
  const kept = lentCopyPercent(ctx.state, ctx.playerId) / 100;
  if (kept > 0) {
    terms.push({
      label: `less ${round1(kept * 100)}% of each copy, which this seat still counts while it is lent`,
      value: -kept * copies * ctx.ai.war.luxuryGoldBaseline * ctx.ai.war.luxuryDuplicateShare,
    });
  }
  const step = ctx.countStep('copiesLent', copies);
  if (step.total > 0) {
    terms.push(dealCoinTerm('less what the copies lent pay this seat’s cards, over a deal', step, -1, ctx));
  }
  return terms;
}

/**
 * **A new deal partner, as this seat's cards count one** (Commerce batch T9,
 * The Treaty Ports), or `null`. Only a paper that leaves a deal row makes a
 * partner (`dealIsOngoing`: a lump of coin alone leaves none), and only an
 * empire the seat holds no live deal with yet is new (`dealPartnerSeats`).
 * Priced as what one more partner pays the seat's counted lines a turn
 * (`explainCountStep` on `dealPartners`), in coin over a deal's life.
 */
function newPartnerTerm(
  state: GameState,
  player: Player,
  partner: number | undefined,
  take: DealTerms,
  give: DealTerms,
  ctx: PaperReader,
): ValueTerm | null {
  if (partner === undefined || !dealIsOngoing(take, give)) return null;
  if (dealPartnerSeats(state, player.id).includes(partner)) return null;
  const step = ctx.countStep('dealPartners', 1);
  if (step.total <= 0) return null;
  return dealCoinTerm('a new deal partner, which this seat’s cards count, over a deal', step, 1, ctx);
}

function tradeSupply(state: GameState, playerId: number, id: ResourceId): number {
  // A strategic copy assigned to an army cannot supply another recruit.
  return resourceDef(id).kind === 'strategic'
    ? availableCopies(state, playerId, id)
    : resourceCopies(state, playerId, id);
}

function resourcesForTrade(state: GameState, playerId: number): ResourceId[] {
  const luxuries = luxuryLendingBan(state, playerId) === null ? controlledResources(state, playerId, 'luxury') : [];
  return [...luxuries, ...controlledResources(state, playerId, 'strategic')];
}

/** Keep luxury and strategic quantities in their simulation term shapes. */
function resourceTerms(id: ResourceId, copies: number): DealTerms {
  return resourceDef(id).kind === 'strategic' ? { strategics: [{ id, copies }] } : { luxuries: [id] };
}

/** Keep one free copy and offer at most the configured strategic reserve. */
function proposedCopies(state: GameState, playerId: number, id: ResourceId, ai: AiConfig, promised = 0): number {
  const spare = Math.min(tradeSupply(state, playerId, id) - promised - 1,
    lendableCopies(state, playerId, id) - promised);
  const bundle = resourceDef(id).kind === 'strategic' ? Math.max(1, Math.floor(ai.war.strategicReserveCopies)) : 1;
  return Math.max(0, Math.min(bundle, spare));
}

/**
 * Read what arrives and what leaves from this empire's perspective. Counted
 * card rewards are added separately. Resource premiums use the actual supply
 * and economy; last-copy protection remains a separate hard refusal.
 */
function explainPaper(
  state: GameState,
  player: Player,
  take: DealTerms,
  give: DealTerms,
  ctx: PaperReader,
  partner?: number,
): { appraisal: Appraisal; taken: number; given: number } {
  const side = explainSide(take, ctx, false, 'to us', give);
  const partnerTerm = newPartnerTerm(state, player, partner, take, give, ctx);
  const gained = partnerTerm === null ? side : appraise([...side.terms, partnerTerm]);
  const lost = explainSide(give, ctx, true, 'from us');
  return {
    appraisal: appraise([
      { label: 'what we take', value: gained.total, parts: gained.terms },
      { label: 'what we give', value: lost.total, op: 'sub', parts: lost.terms },
    ]),
    taken: gained.total,
    given: lost.total,
  };
}

/**
 * The seam a paper asks for that this empire holds only one copy of, or `null`.
 *
 * **A hard clause rather than a price**, and that is what makes the ruled swap
 * rule exact: the ruling is *"accept trades for 1:1 luxuries for copies that it
 * has duplicates of"*, which is a sentence about what may leave rather than
 * about what it is worth. Priced instead, a big enough pile of coin would always
 * buy an empire's only silk — and the happiness it pays goes with it.
 *
 * `resourceCopies` counts **net** copies — tiles, less what is already promised
 * elsewhere, plus what somebody lent us (flags (tt)) — which is the same reading
 * `dealSideError` gates the term with, so "we hold two" here and "they may lend
 * it" there cannot disagree. Two amber with one already out on a bargain reads
 * as one, and this refuses the second the way it refuses an only copy.
 */
function asksOurLastCopy(
  state: GameState,
  player: Player,
  asked: DealTerms,
): ResourceId | null {
  // The seat keeps at least one free copy after the paper: a row of several
  // strategic copies asks that many (the ruling of 2026-11-23).
  for (const { id, copies } of loanedCopies(asked)) {
    if (tradeSupply(state, player.id, id) - copies < 1) return id;
  }
  return null;
}

/** Ordinary exchanges of spare luxuries are accepted even if their premiums differ. */
function spareLuxurySwap(state: GameState, a: number, b: number, give: DealTerms, take: DealTerms): boolean {
  const single = (terms: DealTerms) => terms.luxuries?.length === 1 &&
    (terms.gold ?? 0) === 0 && (terms.goldPerTurn ?? 0) === 0 &&
    (terms.strategics?.length ?? 0) === 0 && (terms.cities?.length ?? 0) === 0 && !terms.openBorders;
  return single(give) && single(take) && give.luxuries![0] !== take.luxuries![0] &&
    tradeSupply(state, a, give.luxuries![0]!) >= 2 &&
    tradeSupply(state, b, take.luxuries![0]!) >= 2;
}

// --- answering a paper somebody put to us -----------------------------------

/** A seat's reading of a bargain put to it: its three clauses and the figures behind them. */
interface DealVerdict {
  /** The paper is worth something, something arrives, and it asks for no last copy. */
  accepting: boolean;
  appraisal: Appraisal;
  /** What arrives, in coin. */
  arriving: number;
  /** What leaves, in coin. */
  given: number;
  /** The seam it asks for that this seat holds one copy of, or `null`. */
  lastCopy: ResourceId | null;
}

/**
 * **The receiver's reading of a bargain** (`answerProposal`'s three clauses,
 * split out in bot batch BP13): the paper must not cost more than it brings,
 * something must arrive, and it must not ask for a seam this seat holds once.
 * `player` is the seat the paper is put to; `paper.give` is what the writer
 * hands over, so it is what arrives.
 *
 * Two callers ask it: the receiver answering (`answerProposal`, on its own
 * context), and the writer before it writes (`writeSwap`, on the receiver's
 * reader, `receiverReader`). Both run this same code, so a bot puts a paper to
 * another bot only when the receiver's own reading takes it.
 */
function dealVerdict(
  state: GameState,
  player: Player,
  paper: { by: number; give: DealTerms; take: DealTerms },
  reader: PaperReader,
): DealVerdict {
  const read = explainPaper(state, player, paper.give, paper.take, reader, paper.by);
  const lastCopy = asksOurLastCopy(state, player, paper.take);
  const duplicateSwap = spareLuxurySwap(state, player.id, paper.by, paper.take, paper.give);
  const accepting = (read.appraisal.total >= 0 || duplicateSwap) && read.taken > 0 && lastCopy === null;
  return { accepting, appraisal: read.appraisal, arriving: read.taken, given: read.given, lastCopy };
}

/**
 * **Why a paper to this receiver would meet the papers already standing with
 * it**, or `null` (bot batch BP13). A receiver answers its papers in the order
 * they were put (`answerProposals`), so a paper from another seat that asks
 * for the same kind of it is answered first and may leave it one copy, which
 * its own last-copy clause then refuses to lend; and a paper that offers it
 * the kind this one offers may arrive first, so this one would arrive with
 * nothing new. Counted as the receiver counts copies (`resourceCopies`).
 */
function standingRefusal(
  state: GameState,
  receiver: Player,
  wanted: ResourceId,
  offered: ResourceId,
  others: readonly DealProposal[],
  wantedCopies: number,
): string | null {
  const them = seatPeople(state, receiver.id);
  let asked = 0;
  for (const row of others) {
    // Copies, not papers: another seat's paper may ask for several.
    asked += loanedCopiesOf(row.take, wanted);
    if (loanedResources(row.give).includes(offered)) {
      return `another empire's paper already offers the ${them} ${resourceDef(offered).name.toLowerCase()}`;
    }
  }
  if (asked > 0 && tradeSupply(state, receiver.id, wanted) - asked - wantedCopies < 1) {
    return `another empire's paper already asks the ${them} for ${resourceDef(wanted).name.toLowerCase()}, and they would be left one copy`;
  }
  return null;
}

/** The receiver's reason for a paper it would send back, in the words `answerProposal` prints. */
function verdictReason(verdict: DealVerdict): string {
  if (verdict.lastCopy !== null) return `it asks for the only ${resourceDef(verdict.lastCopy).name.toLowerCase()} they hold`;
  if (verdict.arriving <= 0) return 'nothing on the table arrives worth anything to them';
  return 'it costs them more than it brings';
}

/**
 * The standing proposals put to this seat, answered — accepted when the paper
 * pays and declined when it does not.
 *
 * **Both answers are commands and both are logged**, which is the whole reason
 * this arm can print its reasoning: a decline is a decision the feed can show,
 * where "did not declare" and "did not sue" are simply absences.
 *
 * The bar is three clauses: the paper must not cost more than it brings,
 * something must actually arrive, and it must not ask for a seam this empire
 * holds only one copy of. The second refuses a bargain that hands over nothing
 * of value — an empire that swapped a kind it lacked for a kind it lacked would
 * be signing a paper for the sake of signing — and the third is the ruled swap
 * rule (see `asksOurLastCopy`).
 */
function answerProposals(
  state: GameState,
  player: Player,
  ctx: ValueContext,
): BotDecision | null {
  for (const row of proposalsFor(state, player.id)) {
    if (row.to !== player.id) continue;
    return answerProposal(state, player, row, ctx);
  }
  return null;
}

/**
 * **One paper, answered.** `answerProposals`' body, split out so the audience
 * can ask about the paper a player has just put on the table without walking
 * the seat's whole diplomacy (§12: the answer is dispatched at once, and the
 * question is *this* bargain rather than "what would you like to say next").
 *
 * The two callers ask the same question at two moments — the seat's own sitting
 * (which answers the first paper it finds) and `answerAudience` (which names
 * one) — and both get the same decision, which is what makes an answer at the
 * table and an answer at the sitting the same policy rather than two.
 */
export function answerProposal(
  state: GameState,
  player: Player,
  row: DealProposal,
  ctx: ValueContext,
): BotDecision {
  const verdict = dealVerdict(state, player, row, contextReader(ctx));
  const { appraisal: paper, arriving, lastCopy, accepting } = verdict;
  const read = { given: verdict.given };
  const refusal = answerDealError(state, player.id, row.id, accepting);
  // A decline is always legal for the seat that was asked, so a refusal here is
  // only ever the acceptance's — the coin was spent, the mine was pillaged.
  // Answered by declining, with the rules' own sentence on the row.
  const verb: Command =
    refusal === null && accepting
      ? { type: 'acceptDeal', playerId: player.id, dealId: row.id }
      : { type: 'declineDeal', playerId: player.id, dealId: row.id };
  const them = seatPeople(state, row.by);
  const candidates: BotCandidate[] = [
    {
      label: `sign the ${them}' paper`,
      score: paper.total,
      chosen: verb.type === 'acceptDeal',
      terms: paper.terms,
    },
  ];
  if (verb.type === 'declineDeal') {
    candidates.push({
      label: 'send it back',
      score: 0,
      chosen: true,
      terms: [
        {
          label:
            refusal !== null
              ? `the rules refuse the signing: ${refusal}`
              : lastCopy !== null
                ? `it asks for the only ${resourceDef(lastCopy).name.toLowerCase()} this empire holds`
                : arriving <= 0
                  ? 'nothing on the table arrives worth anything here'
                  : 'it costs more than it brings',
          value: 0,
        },
      ],
    });
  }
  return {
    kind: 'deal',
    command: verb,
    subject: them,
    summary:
      verb.type === 'acceptDeal'
        ? `Signs the ${them}' bargain — it brings ${round1(arriving)} coin of value against ${round1(read.given)} given.`
        : `Sends the ${them}' bargain back — ` +
          (refusal !== null
            ? refusal
            : lastCopy !== null
              ? `it asks for the only ${resourceDef(lastCopy).name.toLowerCase()} this empire holds.`
              : `it is worth ${round1(paper.total)} to this empire.`),
    candidates,
  };
}

// --- a war already on -------------------------------------------------------

/**
 * Sue for peace, or sign the paper on the table — or `null` when every war this
 * seat is in is one it would rather go on fighting.
 *
 * Both halves are the same command (`proposePeace`), which is the shape the
 * simultaneous turn model gave peace: a bare offer means *sign whatever is on
 * the table* and an offer with terms writes a new paper, so "accept" and "sue"
 * differ only in whether this seat brings its own paper. `settleDiplomacy`
 * closes the war at the end of the turn once both flags stand.
 *
 * The candidate table carries **every** war this seat is in, so the wars it
 * decided to go on fighting are visible beside the one it sued over. That is the
 * only place a "decline" can be printed: declining a peace is not a command.
 */
function peaceDecision(
  state: GameState,
  player: Player,
  ctx: ValueContext,
): BotDecision | null {
  const ai = ctx.ai;
  const rows: BotCandidate[] = [];
  let taken: { command: Command; summary: string; enemy: Player } | null = null;

  for (const enemy of rivalsOf(state, player)) {
    if (warBetween(state, player.id, enemy.id) === undefined) continue;
    const score = explainPeaceScore(state, player, enemy, ai);
    const theirs = hasPeaceOffer(state, enemy.id, player.id);
    const mine = hasPeaceOffer(state, player.id, enemy.id);
    const owed = owedForPeace(score, ai);
    const label = `the ${seatPeople(state, enemy.id)}`;

    if (taken !== null) {
      rows.push({ label, score: score.total, chosen: false, terms: score.terms });
      continue;
    }

    if (mine) {
      rows.push({
        label: `${label} — our offer already stands`,
        score: score.total,
        chosen: false,
        terms: score.terms,
      });
      continue;
    }

    if (theirs) {
      // Their flag is up. What is on the table is *their* paper (or nothing at
      // all, which is a white peace), read from this seat's side.
      const reading = readPeaceOffer(
        state,
        player,
        enemy,
        score,
        ctx,
      );
      const { value, fair, winning, refusal, because, standing: how } = reading;
      if (fair && !winning && refusal === null) {
        // **The one row whose score is not the warscore alone**, and it is built
        // by `appraise` rather than described beside a number so the fold is the
        // computation (`decision.ts`): what signing is worth is the war as it
        // stands plus whatever the paper moves.
        const signing = appraise([
          nest('the war as it stands', score),
          { label: 'the paper, from our side', value: value.total, parts: value.terms },
        ]);
        rows.push({
          label: `${label} — sign what is on the table`,
          score: signing.total,
          chosen: true,
          terms: [...signing.terms, ...how.terms],
        });
        taken = {
          enemy,
          command: { type: 'proposePeace', playerId: player.id, targetId: enemy.id },
          summary: peaceAcceptanceSummary(state, enemy, reading),
        };
        continue;
      }
      rows.push({
        label: `${label} — their offer stands, and this seat will not sign`,
        score: score.total,
        chosen: false,
        terms: [...score.terms, ...how.terms, { label: because, value: 0 }],
      });
      continue;
    }

    // **Two reasons to put peace on the table**, and they are different
    // sentences (the 2026-09-15 addendum). The warscore is a comparison of
    // standing: their army against ours, their conquests against ours, as
    // careers. The exchange counts recent losses to this opponent, and
    // a seat can be ahead on standing and still be feeding pieces into a line it
    // cannot break — which is exactly the war the user was on the other side of.
    // So a seat also sues when the exchange has run against it *and* its army no
    // longer clears the bar it would have declared at. Both clauses at once,
    // because either alone is a seat that sues the moment it loses a skirmish.
    const standing = explainStanding(state, player, enemy, ai);
    const bleeding = standing.bleeding && standing.outArmed;
    // **The war's goal** (E1a, `war.goalTowns`): a seat that has taken as many
    // towns as it set out for, and is still ahead on the exchange, puts a white
    // peace up rather than fighting until the exchange turns — the audit's
    // finding that a winning seat had no reason to stop. Nought is no goal.
    const goalMet =
      ai.war.goalTowns > 0 && standing.won >= ai.war.goalTowns && standing.ahead;
    if (!mustStopProjection(player, enemy) && (score.total < ai.war.sueFloor || bleeding || goalMet)) {
      // Losing badly enough to bring coin: the tribute is the score, priced —
      // capped at `war.tributeShare` of the treasury (E1a; one is the whole purse).
      // **Not floored**, deliberately: a treasury is fractional in this game
      // (yields land whole, but a refund or a windfall can leave a tenth), the
      // rule accepted the whole fractional purse as a lump before this row
      // existed, and a floor here moved the standard-board digest — `× 1` is
      // bit-exact only if nothing else is done to it.
      const purse = player.gold * Math.max(0, ai.war.tributeShare);
      const tribute =
        score.total < ai.war.tributeFloor ? Math.min(purse, Math.floor(owed)) : 0;
      const offered =
        tribute > 0 ? { give: { gold: tribute } as DealTerms, take: {} as DealTerms } : undefined;
      const refusal = proposePeaceError(state, player.id, enemy.id, offered);
      if (refusal === null) {
        rows.push({
          label: `${label} — sue for peace`,
          score: score.total,
          chosen: true,
          terms: [
            ...score.terms,
            ...standing.terms,
            {
              label:
                tribute > 0
                  ? `${tribute} coin offered with it — the score says this empire owes ${round1(owed)}`
                  : `under the ${ai.war.sueFloor} this seat sues at, and with nothing to offer but a white peace`,
              value: 0,
            },
          ],
        });
        taken = {
          enemy,
          command: {
            type: 'proposePeace',
            playerId: player.id,
            targetId: enemy.id,
            ...(offered === undefined ? {} : { give: offered.give, take: offered.take }),
          },
          summary: bleeding
            ? `Sues the ${seatPeople(state, enemy.id)} for peace: ${standing.note}, and the army that would ` +
              `march no longer clears the bar this seat declares at` +
              (tribute > 0 ? `, so ${tribute} coin goes with the paper.` : ' — a white peace, nothing offered.')
            : goalMet && score.total >= ai.war.sueFloor
              ? `Offers the ${seatPeople(state, enemy.id)} a white peace: ${standing.won} town${standing.won === 1 ? '' : 's'} ` +
                `taken in the recent-loss period meets the goal of ${ai.war.goalTowns}, and the exchange is still favorable.`
              : `Sues the ${seatPeople(state, enemy.id)} for peace: the war reads ${round1(score.total)} for this ` +
                `empire, under the ${ai.war.sueFloor} it sues at` +
                (tribute > 0 ? `, and ${tribute} coin goes with the paper.` : ' — a white peace, nothing offered.'),
        };
        continue;
      }
      rows.push({ label: `${label} — cannot sue: ${refusal}`, score: 0, chosen: false, terms: [], rejected: refusal });
      continue;
    }

    rows.push({
      label: `${label} — fights on`,
      score: score.total,
      chosen: false,
      terms: [
        ...score.terms,
        ...standing.terms,
        { label: `over the ${ai.war.sueFloor} this seat sues at`, value: 0 },
      ],
    });
  }

  if (taken === null) return null;
  return {
    kind: 'war',
    command: taken.command,
    subject: seatName(state, taken.enemy.id),
    summary: taken.summary,
    candidates: rows,
  };
}

/**
 * **What the warscore says this empire owes for a peace**, in coin.
 *
 * One line, in one place, because three arms now read it — the sue arm, the
 * signing arm and the counter — and a bar restated is a bar that drifts. A seat
 * that is ahead owes nothing; a seat that is behind owes its losses priced at
 * `goldPerScorePoint`, which is the figure it will pay to stop.
 */
function owedForPeace(score: Appraisal, ai: AiConfig): number {
  return Math.max(0, -score.total) * ai.war.goldPerScorePoint;
}

/**
 * How this seat reads the peace offer standing against it — the arithmetic
 * behind "will it sign", in one place.
 *
 * Split out of `peaceDecision` for the audience (§12): the seat's own sitting
 * asks this about every war it is in, and `answerPeaceOffer` asks it about the
 * one paper a player has just put up, and both must be the same reading. The
 * `score` is handed in rather than taken because the caller that walks every war
 * has already read it and a second reading is a second chance to disagree.
 */
interface PeaceOfferReading {
  /** The paper on the table, from this seat's side. A white peace is nought. */
  value: Appraisal;
  /**
   * The paper is no worse than the score says this empire owes — **or** the war
   * itself has turned against this seat, which is a price of its own (the
   * 2026-09-15 addendum).
   */
  fair: boolean;
  /**
   * This seat presses on: the war reads over its ceiling, or the exchange is
   * running its way and it still out-arms them.
   */
  winning: boolean;
  /** What the war has cost against what it has taken. See `explainStanding`. */
  standing: WarStanding;
  /** The rules' own refusal of a bare signature, or `null`. */
  refusal: string | null;
  /** Why this seat will not sign, in its own words — the term and the sentence. */
  because: string;
  /** The condition that allows acceptance, shared by the audience and turn loop. */
  acceptanceReason: string;
}

function peaceAcceptanceSummary(state: GameState, enemy: Player, reading: PeaceOfferReading): string {
  return `Signs the peace the ${seatPeople(state, enemy.id)} put up: ${reading.acceptanceReason}. ` +
    `The offer is worth ${round1(reading.value.total)}.`;
}

/** Is this seat's army ready to take the enemy town it marches on? See `canStorm`. */
function aboutToTakeTown(state: GameState, player: Player, enemy: Player, ai: AiConfig): boolean {
  const target = campaignTarget(state, player, enemy);
  return target !== null && canStorm(state, player, target.city, ai);
}

/**
 * **Is this seat still pressing a war it wanted?** (2026-12-28)
 *
 * A seat that likes war (`military.aggression`) declared on a stronger reading of its
 * army, and then signed the first offer, four turns later, before that army had
 * arrived. For the first `war.pressTurns` turns of a war it now signs only for the
 * price of the town it marches on, as long as it still out-arms the enemy and its
 * losses are not against it.
 */
function pressesItsWar(
  state: GameState, player: Player, enemy: Player, standing: WarStanding, paper: number, ai: AiConfig,
): boolean {
  if (ai.military.aggression <= 0 || standing.outArmed || standing.bleeding) return false;
  const war = warBetween(state, player.id, enemy.id);
  if (war === undefined || state.turn - war.declaredTurn >= ai.war.pressTurns) return false;
  const target = campaignTarget(state, player, enemy);
  return target !== null && paper < tradeCityValue(state, player.id, target.city, ai).total;
}

/**
 * **Does this enemy win the game soon unless somebody stops it?** (2026-12-28) A seat
 * whose Projection is running wins when it ends, so a peace with it is a peace with
 * the winner. Seats used to declare war to stop a Projection and offer a peace on the
 * same turn. A seat whose own Projection ends first has no need to stop anybody. On the
 * same turn the lower seat wins (`settleProjections`).
 */
export function mustStopProjection(player: Player, enemy: Player): boolean {
  const theirs = enemy.work?.projection;
  if (theirs === undefined) return false;
  const ours = player.work?.projection;
  return ours === undefined || ours.endsTurn > theirs.endsTurn ||
    (ours.endsTurn === theirs.endsTurn && enemy.id < player.id);
}

function readPeaceOffer(
  state: GameState,
  player: Player,
  enemy: Player,
  score: Appraisal,
  ctx: ValueContext,
): PeaceOfferReading {
  const ai = ctx.ai;
  const owed = owedForPeace(score, ai);
  const paper = peaceTermsOn(state, player.id, enemy.id);
  const value =
    paper === null
      ? appraise([{ label: 'a white peace: nothing changes hands', value: 0 }])
      : explainPaper(
          state,
          player,
          sideOf(paper, enemy.id, player.id),
          sideOf(paper, player.id, enemy.id),
          contextReader(ctx),
          enemy.id,
        ).appraisal;
  const fair = value.total >= -owed;
  const refusal = proposePeaceError(state, player.id, enemy.id);
  // **What this war has actually cost** (the 2026-09-15 addendum). The warscore
  // is a comparison of standing and says nothing about the price of the last
  // twenty turns; the exchange does, and it decides in both directions:
  //
  //   · a seat **takes** a peace it would otherwise have haggled over when the
  //     exchange has run against it or its advantage is gone — *"accepts an
  //     offered peace when the exchange is against it or the advantage is
  //     gone"*;
  //   · and it **holds** one it would otherwise have signed while it is winning
  //     the exchange and still out-arms them — *"declines peace while it is
  //     winning the exchange"*. Still out-arms them, because a seat that is
  //     ahead on kills and behind on army is a seat whose luck has run out.
  //
  // **A town is never bought with a bad month.** The exchange loosens what this
  // seat will *pay* to stop, and a paper asking for a town of ours is not a
  // price — it is the war's whole object, and a rule that handed one over for a
  // fortnight of bad luck would be a rule a player could farm: declare, take
  // three pieces, ask for the capital. So the loosening is scoped to papers that
  // move coin and seams; a paper asking for towns still has to be fair on the
  // warscore's own terms, which is where it was before this ruling.
  const standing = explainStanding(state, player, enemy, ai);
  const asksTowns = paper !== null && (sideOf(paper, player.id, enemy.id).cities ?? []).length > 0;
  // An army that can take the town in front of it finishes first (2026-12-28), but
  // losses against it still end the war, as the ruling above says.
  const storming = !standing.bleeding && aboutToTakeTown(state, player, enemy, ai);
  const pressing = pressesItsWar(state, player, enemy, standing, value.total, ai);
  const stopping = mustStopProjection(player, enemy);
  const holds = stopping || storming || pressing || (standing.ahead && !standing.outArmed);
  const yields = !stopping && !storming && (standing.bleeding || standing.outArmed) && !asksTowns;
  const winning = holds || (!yields && score.total > ai.war.acceptCeiling);
  return {
    value,
    fair: fair || yields,
    winning,
    standing,
    refusal,
    acceptanceReason: yields && standing.bleeding
      ? `recent losses to this opponent exceed the peace threshold; ${standing.note}`
      : yields && standing.outArmed
        ? 'the available army no longer has the required advantage over this opponent'
        : `the war score ${round1(score.total)} is at or below the acceptance threshold ${ai.war.acceptCeiling}`,
    because: holds
      ? stopping ? 'its Projection wins the game unless it is stopped'
        : standing.ahead && !standing.outArmed ? `this war is going its way — ${standing.note}`
        : storming ? 'its army can take the town in front of it'
        : 'its army is on the march, and the paper pays less than the town it marches on'
      : winning
        ? `the war reads over the ${ai.war.acceptCeiling} this seat presses on at`
        : refusal !== null
          ? `the rules refuse it: ${refusal}`
          : `the paper is worth ${round1(value.total)}, under the ${round1(-owed)} the score says it owes`,
  };
}

/**
 * **The answer to one peace paper**, put to this seat by that one — signed, or
 * sent home.
 *
 * `answerProposal`'s twin one register over, and the arm the audience asks
 * (§12): a peace offer is answered at the table by the client driving this seat,
 * so the question is *this* war rather than "what would you like to say next".
 * `null` when there is nothing to answer — no war, or no offer of theirs
 * standing — which leaves the paper exactly where it was.
 *
 * The refusal is a **command** now (`declinePeace`), which is the whole of what
 * §12 changed here: `peaceDecision` could only print "this seat will not sign"
 * as a candidate, because declining was not a thing a seat could say. It is, and
 * an envoy sent home is a decision the feed and the sheet can both show.
 */
export function answerPeaceOffer(
  state: GameState,
  player: Player,
  enemy: Player,
  ctx: ValueContext,
): BotDecision | null {
  if (warBetween(state, player.id, enemy.id) === undefined) return null;
  if (!hasPeaceOffer(state, enemy.id, player.id)) return null;
  const score = explainPeaceScore(state, player, enemy, ctx.ai);
  const reading = readPeaceOffer(state, player, enemy, score, ctx);
  const label = `the ${seatPeople(state, enemy.id)}`;

  if (reading.fair && !reading.winning && reading.refusal === null) {
    // The one row whose score is not the warscore alone — `peaceDecision`'s
    // own shape, and the fold is the computation (`decision.ts`).
    const signing = appraise([
      nest('the war as it stands', score),
      { label: 'the paper, from our side', value: reading.value.total, parts: reading.value.terms },
    ]);
    return {
      kind: 'war',
      command: { type: 'proposePeace', playerId: player.id, targetId: enemy.id },
      subject: seatName(state, enemy.id),
      summary: peaceAcceptanceSummary(state, enemy, reading),
      candidates: [
        {
          label: `${label} — sign what is on the table`,
          score: signing.total,
          chosen: true,
          terms: [...signing.terms, ...reading.standing.terms],
        },
      ],
    };
  }

  const refusal = declinePeaceError(state, player.id, enemy.id);
  if (refusal !== null) {
    // The rules will not let this seat send the envoy home either, which can
    // only mean the board moved under the question. The paper stands, as it did
    // before there was a verb for refusing one.
    return null;
  }
  return {
    kind: 'war',
    command: { type: 'declinePeace', playerId: player.id, targetId: enemy.id },
    subject: seatName(state, enemy.id),
    summary: `Sends the ${seatPeople(state, enemy.id)}' envoy home — ${reading.because}.`,
    candidates: [
      {
        label: `${label} — send the envoy home`,
        score: score.total,
        chosen: true,
        terms: [...score.terms, ...reading.standing.terms, { label: reading.because, value: 0 }],
      },
    ],
  };
}

/**
 * One side of a peace paper.
 *
 * `PeaceTerms.a`/`b` are keyed to the **war row's** two ids (`wars.ts`), whose
 * `a` is the lower of the pair — so whose half is whose is decided by that one
 * comparison and never by who wrote the paper. `whose` is the seat wanted and
 * `other` the seat across the table; both are needed because the key is the
 * pair rather than either seat alone.
 */
function sideOf(paper: { a: DealTerms; b: DealTerms }, whose: number, other: number): DealTerms {
  return whose < other ? paper.a : paper.b;
}

// --- the counter: what would make this work ---------------------------------

/**
 * A counter-offer, written from the **asker's** side exactly as a
 * `DealProposal` is: `give` is what the empire that asked hands over, `take`
 * what it asks for. So the sheet writes it straight into the draft the player
 * was already holding, and nothing has to be turned around on the way.
 */
interface CounterOffer {
  give: DealTerms;
  take: DealTerms;
  /** The countered paper, read from the **bot's** side. Its own reasons. */
  appraisal: Appraisal;
}

/**
 * The one sentence a seat says instead of countering, or `null` when it will
 * treat.
 *
 * The ruling's own clause (§12): *a war the bot is winning has no counter*.
 * It is its own reading rather than a field on `CounterOffer` because a refusal
 * has no terms to carry — there is no paper — and the sheet needs the sentence
 * whichever of the two questions was asked.
 */
export function counterRefusal(
  state: GameState,
  botSeat: number,
  askerSeat: number,
  ctx: ValueContext,
): string | null {
  const bot = playerById(state, botSeat);
  const asker = playerById(state, askerSeat);
  if (!bot || !asker) return null;
  if (warBetween(state, botSeat, askerSeat) === undefined) return null;
  const score = explainPeaceScore(state, bot, asker, ctx.ai);
  if (score.total <= ctx.ai.war.acceptCeiling) return null;
  return `The ${bot.name} will not treat while the war goes their way.`;
}

/**
 * **What this seat would sign** — the paper on the table, filled until it
 * clears the bot's own bar, or `null` when nothing on the board would fill it.
 *
 * The ruling's two questions (§12), and they are told apart by the paper rather
 * than by a flag: a paper that asks for *something* is the player saying "what
 * would make this work", so the counter fills the **asker's** side until the
 * reading clears; a paper that asks for **nothing** is "what would you give for
 * this", so the counter fills the **bot's** side down to even. That is not a
 * trick — the two buttons put two genuinely different papers on the table, and
 * a function that had to be told which button was pressed would be a function
 * that could be told the wrong one.
 *
 * The bar is the bot's own and is never restated here: `explainPaper` from the
 * bot's side, against `owedForPeace` in a war (`peaceDecision`'s arithmetic,
 * shared), plus `war.counterMarkup` over even so a counter is a paper the seat
 * will actually sign rather than one it merely tolerates. One relation, solved
 * either way round: **what arrives ≥ what leaves × (1 + markup) + the bar**.
 *
 * The filling order is the ruling's, and every step is capped by what
 * `dealSideError` would allow rather than by a rule invented here:
 *
 *   · **coin from the treasury**, which is what a lump is checked against;
 *   · **coin a turn**, capped at what that empire's books actually earn
 *     (`empireGold`) — a tribute nobody can pay is not a term, and an uncapped
 *     one would close every gap and the clause below would never be reached;
 *   · **a town** — a peace paper only, since that is the one bargain a town
 *     changes hands in (9b) — the asker's nearest the bot's own ground, refused
 *     by `dealSideError` if it is a seat of government;
 *   · and on the bot's own side, **a duplicate seam the asker lacks** — never a
 *     last copy, which is `asksOurLastCopy`'s hard clause read from the other
 *     direction.
 *
 * Pure: it reads the board and returns terms. Nothing is proposed here — the
 * sheet writes the counter into the player's draft, and the player sends it.
 */
export function counterTerms(
  state: GameState,
  botSeat: number,
  askerSeat: number,
  give: DealTerms,
  take: DealTerms,
  ctx: ValueContext,
): CounterOffer | null {
  const bot = playerById(state, botSeat);
  const asker = playerById(state, askerSeat);
  if (!bot || !asker) return null;
  const reader = ctx.playerId === botSeat ? contextReader(ctx) : receiverReader(state, bot);
  const ai = reader.ai;
  const peace = warBetween(state, botSeat, askerSeat) !== undefined;
  const score = peace ? explainPeaceScore(state, bot, asker, ai) : null;
  // The one seat that has no counter to give: a war it is winning.
  if (score !== null && score.total > ai.war.acceptCeiling) return null;
  const bar = score === null ? 0 : -owedForPeace(score, ai);
  const markup = 1 + Math.max(0, ai.war.counterMarkup);
  const rate = dealIncomeValue(ai);

  const counter: CounterOffer = {
    give: copyTerms(give),
    take: copyTerms(take),
    appraisal: appraise([]),
  };
  const askingForNothing = termsAreEmpty(counter.take) && !termsAreEmpty(counter.give);
  const read = explainPaper(state, bot, counter.give, counter.take, reader, askerSeat);

  if (askingForNothing) {
    // **What would you give for this?** — the bot's own side, down to even.
    let budget = (read.taken - bar) / markup - read.given;
    const coin = Math.min(bot.gold, Math.floor(budget));
    if (coin > 0) {
      counter.take.gold = coin;
      budget -= coin;
    }
    const income = Math.max(0, Math.floor(goldRate(state, botSeat)));
    const tribute = Math.min(income, Math.floor(budget / rate));
    if (tribute > 0) {
      counter.take.goldPerTurn = tribute;
      budget -= tribute * rate;
    }
    for (const id of resourcesForTrade(state, botSeat)) {
      // Never a last copy — `asksOurLastCopy` from the other side of the table.
      if (tradeSupply(state, botSeat, id) < 2) continue;
      // And only a copy of its own: a borrowed copy cannot be lent on (the
      // ruling of 2026-11-17), and the gate below would refuse the counter.
      if (lendableCopies(state, botSeat, id) < 1) continue;
      if (!resourceIsVisibleTo(id, asker.techsResearched) || tradeSupply(state, askerSeat, id) > 0) continue;
      const one = resourceTerms(id, proposedCopies(state, botSeat, id, ai));
      const price = explainSide(one, reader, true, 'from us').total;
      if (price > budget) continue;
      if (one.strategics) counter.take.strategics = [...(counter.take.strategics ?? []), ...one.strategics];
      else counter.take.luxuries = [...(counter.take.luxuries ?? []), id];
      budget -= price;
    }
    if (termsAreEmpty(counter.take)) return null;
    if (dealSideError(state, botSeat, askerSeat, counter.take, peace) !== null) return null;
  } else {
    // **What would make this work?** — the asker's side, up to the bar.
    let need = read.given * markup + bar - read.taken;
    const room = Math.max(0, asker.gold - (counter.give.gold ?? 0));
    const coin = Math.min(room, Math.max(0, Math.ceil(need)));
    if (coin > 0) {
      counter.give.gold = (counter.give.gold ?? 0) + coin;
      need -= coin;
    }
    if (need > 0) {
      const income = Math.max(0, Math.floor(goldRate(state, askerSeat)));
      const room2 = Math.max(0, income - (counter.give.goldPerTurn ?? 0));
      const tribute = Math.min(room2, Math.ceil(need / rate));
      if (tribute > 0) {
        counter.give.goldPerTurn = (counter.give.goldPerTurn ?? 0) + tribute;
        need -= tribute * rate;
      }
    }
    if (need > 0 && peace) {
      const town = nearestTownTo(state, askerSeat, botSeat, counter.give.cities ?? []);
      if (town !== null) {
        const towns = [...(counter.give.cities ?? []), town.id];
        const probe: DealTerms = { ...counter.give, cities: towns };
        if (dealSideError(state, askerSeat, botSeat, probe, true) === null) {
          counter.give.cities = towns;
          need -= tradeCityValue(state, botSeat, town, ai).total;
        }
      }
    }
    if (need > 0) return null;
    if (dealSideError(state, askerSeat, botSeat, counter.give, peace) !== null) return null;
  }

  if (asksOurLastCopy(state, bot, counter.take) !== null) return null;
  const settled = explainPaper(state, bot, counter.give, counter.take, reader, askerSeat);
  if (settled.appraisal.total < bar) return null;
  counter.appraisal = appraise([
    nest('the counter, from our side', settled.appraisal),
    { label: `the bar this seat signs at is ${round1(bar)}`, value: 0 },
    { label: `and a counter asks ${ai.war.counterMarkup} over even`, value: 0 },
  ]);
  return counter;
}

/** Tribute uses the same net gold rate as the bot's solvency check. */
function goldRate(state: GameState, playerId: number): number {
  return readEmpireRates(state, playerId).goldPerTurn ?? 0;
}

/**
 * A half of a paper, copied — and **presence is the state** on the way, exactly
 * as it is in the register: a zero is left out rather than written, so a counter
 * that adds nothing to a line serialises as the paper it was handed.
 */
function copyTerms(terms: DealTerms): DealTerms {
  const copy: DealTerms = {};
  if ((terms.gold ?? 0) > 0) copy.gold = terms.gold;
  if ((terms.goldPerTurn ?? 0) > 0) copy.goldPerTurn = terms.goldPerTurn;
  if ((terms.luxuries ?? []).length > 0) copy.luxuries = [...terms.luxuries!];
  if (terms.strategics?.length) copy.strategics = terms.strategics.map((row) => ({ id: row.id, copies: row.copies }));
  if (terms.openBorders === true) copy.openBorders = true;
  if ((terms.cities ?? []).length > 0) copy.cities = [...terms.cities!];
  return copy;
}

/**
 * The town of `ownerId`'s nearest `nearId`'s own ground, or `null`.
 *
 * "Nearest the bot's ground" is the ruling's phrase and this is it read plainly:
 * the distance is to that empire's **towns**, falling back to its pieces when it
 * has none left standing — which is the case a peace paper naming a town is most
 * likely to arise in. Towns are walked in `state.cities` order and only a
 * *strictly* nearer one wins, so a tie is settled by the register's own order
 * and the same board always names the same town.
 */
function nearestTownTo(
  state: GameState,
  ownerId: number,
  nearId: number,
  exclude: readonly number[],
): City | null {
  const anchors: { col: number; row: number }[] = [];
  for (const city of state.cities) {
    if (city.ownerId === nearId) anchors.push({ col: city.col, row: city.row });
  }
  if (anchors.length === 0) {
    for (const unit of state.units) {
      if (unit.ownerId === nearId) anchors.push({ col: unit.col, row: unit.row });
    }
  }
  if (anchors.length === 0) return null;
  let best: { city: City; distance: number } | null = null;
  for (const city of state.cities) {
    if (city.ownerId !== ownerId) continue;
    if (exclude.includes(city.id)) continue;
    const tile = getTileAt(state.map, city.col, city.row);
    if (!tile) continue;
    const here = tileHex(tile);
    let distance: number | null = null;
    for (const anchor of anchors) {
      const from = getTileAt(state.map, anchor.col, anchor.row);
      if (!from) continue;
      const step = wrappedDistance(state.map, here, tileHex(from));
      if (distance === null || step < distance) distance = step;
    }
    if (distance === null) continue;
    if (best === null || distance < best.distance) best = { city, distance };
  }
  return best === null ? null : best.city;
}

// --- a war this seat could start --------------------------------------------

/**
 * **The bar a seat declares at, and its appetite**: the parts of the
 * declaration's first clause that are facts about the declaring seat. Shared by
 * `explainDeclaration` and `declarationLean`, so the two cannot disagree.
 *
 * **The second war is asked for a different advantage** (the 2026-09-15
 * ruling). A war already on is an army already pointed somewhere, and the ratio
 * cannot see it: the same soldiers cleared the bar against the first neighbour
 * and clear it again against the second. The multiple is a fact about this
 * empire rather than about the target, so it is read once here.
 */
function declarationBar(
  state: GameState,
  player: Player,
  ai: AiConfig,
): { bar: number; fighting: number; threshold: number; appetite: number } {
  const warlike = ai.military.aggression > 0;
  const bar = warlike ? ai.war.declareThreshold : ai.war.declareThresholdPeaceful;
  const fighting = warsAgainst(state, player.id);
  const threshold = fighting > 0 ? bar * Math.max(1, ai.war.secondWarMultiple) : bar;
  const appetite = 1 + Math.max(0, ai.military.aggression);
  return { bar, fighting, threshold, appetite };
}

/**
 * **The target's army, as a declaration reads it.**
 *
 * **The dogpile** (the 2026-09-15 ruling): a target two empires are already
 * fighting is not a cheaper target, it is the same target. So its strength
 * reads as what it raised rather than as what is left standing, and its other
 * wars buy the declaring seat nothing.
 */
function targetStrength(state: GameState, enemy: Player, ai: AiConfig): { theirs: number; piled: boolean } {
  let standing = armyStrength(state, enemy.id);
  const town = independentTown(state, enemy.id);
  const city = town && cityById(state, town.cityId);
  if (city) standing += ai.independents.townStrength * foldCityLines(explainCityStrength(state, city));
  const piled = warsAgainst(state, enemy.id) >= Math.max(1, ai.war.dogpileSeats);
  return { theirs: piled ? Math.max(standing, raisedStrength(enemy)) : standing, piled };
}

/**
 * **How close `rival` stands to declaring war on `target`**, from 0 to 1
 * (batch BP1, `docs/flags.md` (ooooooo) P1).
 *
 * It is the first clause of the rival's own declaration (`explainDeclaration`),
 * read with the rival's own sheet: the strength it could march, against the
 * target's army, times its appetite for a fight, over the bar it declares at. A
 * lean of 1 means the ratio already clears the bar. A tall or zealot neighbour,
 * whose bar cannot be reached, leans at very nearly nothing, and a warmonger with
 * an army as big as the target's leans at 1.
 *
 * `threatLevel` (`bot.ts`) counts a peaceful neighbour's soldiers near a town at
 * `threat.peaceShare` times this. The audit found every seat arming against
 * every peaceful neighbour it had met (`docs/audit/bot-pass-3-competitiveness.md`
 * §3.1), and this is the reading of a neighbour's intent the ruling asked for.
 *
 * What it leaves out, and why: the declaration's other clauses (a town in reach,
 * a strike force with something that shoots, a road, the cost at the other end,
 * the target's ground and its unrest) each need a search or a ring walk, and the
 * threat count is asked once a sitting for every neighbour. The ratio is the
 * clause that says how big the danger is; the others say whether the war can
 * start this turn. A person's seat has no persona and is read with the base
 * sheet, the balanced seat's bar.
 */
export function declarationLean(state: GameState, rival: Player, target: Player): number {
  const pact = pactBetween(state, rival.id, target.id);
  // A friend cannot declare before the friendship is over.
  if (pact && pact.notice === undefined) return 0;
  return warLean(state, rival, target);
}

/** The strength this seat could march with, past the garrisons its towns are owed. */
export function marchingStrength(state: GameState, player: Player): number {
  return fieldedStrength(strikeForce(state, player, aiConfigFor(player.persona, player.id)));
}

/** Could this seat's army walk or sail to a town of the other's that is near it? */
export function canMarchOn(state: GameState, player: Player, other: Player): boolean {
  const ai = aiConfigFor(player.persona, player.id);
  const target = nearestTownInReach(state, player, other, ai);
  return target !== null && campaignRoad(state, strikeForce(state, player, ai), target.city, ai) !== null;
}

/** Has this seat a town of the other's near enough to attack? */
export function hasWarInReach(state: GameState, player: Player, other: Player, ai: AiConfig): boolean {
  return nearestTownInReach(state, player, other, ai) !== null;
}

/** `declarationLean` as if the two were not friends: what a friendship is judged by. */
export function warLean(state: GameState, rival: Player, target: Player): number {
  const ai = aiConfigFor(rival.persona, rival.id);
  const { threshold, appetite } = declarationBar(state, rival, ai);
  if (!(threshold > 0)) return 1;
  const mine = fieldedStrength(strikeForce(state, rival, ai));
  const { theirs } = targetStrength(state, target, ai);
  const score = (mine / Math.max(1, theirs)) * appetite;
  return Math.min(1, Math.max(0, score / threshold));
}

/**
 * The declaration, or `null` — the policy the ruling asked for (section 8):
 * *"declare when army advantage × aggression clears a threshold and a target
 * city is in reach"*, with the two clauses §13.1 added after the user found the
 * ratio declaring wars nobody could fight.
 *
 * Five clauses, all printed:
 *
 *   · **the ratio** — this seat's standing army over the target's, which is the
 *     "army advantage"; a target with no army at all reads as a ratio against
 *     one, so an empire with a single warrior is not infinitely inviting;
 *   · **the appetite** — `1 + military.aggression`, the seat's taste for a
 *     fight. It *loosens* the bar rather than multiplying it to nothing, and
 *     that is a deliberate reading of the ruling: a bare multiplication by an
 *     aggression of zero could never express "a peaceful empire that declares
 *     only at overwhelming advantage", which is exactly the behaviour the flags
 *     ask of a wide seat. A seat that must never declare says so with an
 *     unreachable `declareThresholdPeaceful` instead (tall and zealot both do);
 *   · **the reach** — one of their towns within `war.reachRadius` of one of this
 *     seat's pieces. An empire cannot be invaded across an ocean by a policy
 *     that has no navy;
 *   · **the strike force** (§13.1) — `war.strikeForce` combat pieces *beyond*
 *     the garrisons every town of this empire is owed, at least one of which
 *     shoots or lays siege. This is the clause that stops the ratio declaring on
 *     the unarmed: one warrior against five is a ratio of five however few of
 *     the five could leave home, and a stack with nothing that shoots trades hit
 *     points with a wall for ever. **The persona bars are untouched** — balanced
 *     still wants 4.5, wide 3.2, the warmonger 1.4 — because the force is a
 *     different question from the advantage and answering it by raising a bar
 *     would have said neither thing clearly;
 *   · **the road** (§13.1) — one piece of that force has a `findPath` to the
 *     target town. Probed last and only for the candidate that has cleared
 *     everything else, because it is the one expensive question here and this
 *     arm is re-asked on every command the seat sends. See `campaignRoad` for
 *     what "to the town" means when a town's own hex is not a legal goal, and
 *     for the border the probe steps over.
 *
 * A target refused for the force or the road stays in the table with the
 * sentence that refused it, which is the whole point of printing them: *"no war
 * was declared"* is otherwise an absence a reader of the feed cannot tell from a
 * seat that never looked.
 *
 * The truce is not a clause here at all: `declareWarError` refuses through one
 * and its sentence carries the countdown, so a target inside a truce appears in
 * the table as a candidate the *rules* removed.
 */
function declareDecision(
  state: GameState,
  player: Player,
  ctx: ValueContext,
): BotDecision | null {
  const { best, road, rows, force, threshold } = explainDeclaration(state, player, ctx);
  if (best === null || road === null) return null;
  rows[best.row]!.chosen = true;
  return {
    kind: 'war',
    command: { type: 'declareWar', playerId: player.id, targetId: best.enemy.id },
    subject: seatName(state, best.enemy.id),
    summary:
      `Declares war on the ${seatPeople(state, best.enemy.id)}: the army ratio with this seat's appetite reads ` +
      `${round1(best.score)} against a bar of ${threshold}, ${force.spare} soldiers stand spare of the ` +
      `garrisons with something that shoots among them, and ${best.target.name} is ${road.steps} steps ` +
      'down a road one of them can walk.',
    candidates: rows,
    focus: { col: best.target.col, row: best.target.row },
  };
}

/**
 * **The declaration's whole table**, whether or not anything is declared — the
 * five clauses above, built once and read twice.
 *
 * Split out of `declareDecision` for one reason: a candidate the *force* or the
 * *road* removed is exactly what the ruling asked to be able to see, and a
 * `null` decision carries no candidates at all. The arm still prints its table
 * through the decision it returns (a declaration on one neighbour shows why the
 * others were passed over), and this is the seam a test — or a future sheet that
 * wants to say *why this empire is not at war* — reads the same rows from.
 */
export function explainDeclaration(
  state: GameState,
  player: Player,
  ctx: ValueContext,
): {
  rows: BotCandidate[];
  best: { enemy: Player; score: number; target: City; distance: number; row: number } | null;
  road: { piece: Unit; steps: number } | null;
  force: ReturnType<typeof strikeForce>;
  threshold: number;
} {
  const ai = ctx.ai;
  const { bar, fighting, threshold, appetite } = declarationBar(state, player, ai);
  // One reading for the whole table: what this empire could send is a fact about
  // *this* empire, not about which neighbour it is looking at.
  const force = strikeForce(state, player, ai);
  // **The ratio counts what could march**, not the roster: an empire whose army
  // is all garrison has no advantage over anybody, whatever the roster says.
  const mine = fieldedStrength(force);
  const wanted = Math.max(1, ai.war.strikeForce);
  // **The train** (E1a, `war.siegePiecesWanted`): how many of the spare pieces
  // must shoot or lay siege. One is the old clause — a single bow sufficed.
  const trainWanted = Math.max(0, ai.war.siegePiecesWanted);
  const forceTerm: ValueTerm = {
    label:
      `${force.spare} of ${force.soldiers.length} soldiers are spare of the garrisons ` +
      `(${wanted} wanted for a strike force)` +
      (force.siege === null
        ? `, and none of them shoots or lays siege (${trainWanted} wanted)`
        : `, and ${force.sieges} of them shoot${force.sieges === 1 ? 's' : ''} or lay${force.sieges === 1 ? 's' : ''} siege — ` +
          `${unitDef(force.siege.type).name} among them (${trainWanted} wanted)`),
    value: 0,
  };
  const hasForce = force.spare >= wanted && force.sieges >= trainWanted;
  const rows: BotCandidate[] = [];
  const clear: { enemy: Player; score: number; target: City; distance: number; row: number }[] = [];

  for (const enemy of warTargets(state, player)) {
    const label = `the ${seatPeople(state, enemy.id)}`;
    const refusal = declareWarError(state, player.id, enemy.id);
    if (refusal !== null) {
      rows.push({ label, score: 0, chosen: false, terms: [], rejected: refusal });
      continue;
    }
    const { theirs, piled } = targetStrength(state, enemy, ai);
    const ratio = mine / Math.max(1, theirs);
    const found = nearestTownInReach(state, player, enemy, ai);
    const far = enemy.independent !== undefined && found !== null && found.distance > ai.independents.townReach;
    const reach = far ? null : found;
    const lines: ValueTerm[] = [
      {
        label:
          `our ${round1(mine)} marching strength against their ${round1(theirs)}` +
          (piled ? ' — the army they raised, since two empires are already at them' : ''),
        value: ratio,
      },
      { label: `× ${round1(appetite)} — this seat's appetite for a fight`, value: appetite, op: 'mul' },
    ];
    // **What the war would gain** (E1a, `war.targetValueWeight`): the target
    // town's ground, read by the settler's own appraisal (`explainSite`) against
    // `weights.city`, so a rich neighbour is a dearer target than a poor one at
    // the same ratio. Off at nought — and not asked then, since the site
    // reading is a ring walk — so today's ratio-only order prints unchanged.
    if (reach !== null && ai.war.targetValueWeight > 0) {
      const tile = getTileAt(state.map, reach.city.col, reach.city.row);
      const worth = tile ? explainSite(state, player.id, tile, reach.city.id).total : 0;
      const lift = 1 + ai.war.targetValueWeight * (worth / Math.max(1, ai.weights.city));
      lines.push({
        label:
          `× ${round1(lift)} — ${reach.city.name}'s ground reads ${round1(worth)} against the ` +
          `${round1(ai.weights.city)} a town is worth, at a weight of ${ai.war.targetValueWeight}`,
        value: lift,
        op: 'mul',
      });
    }
    // Capture pauses production, science and culture for the fixed unrest
    // period. Discount the target by that delay, regardless of its garrison.
    if (reach !== null && ai.war.unrestDrag > 0) {
      const settle = unrestSettleTurns(reach.city.population);
      const drag = settle === null ? 0 : Math.max(0, 1 - ai.war.unrestDrag * settle);
      lines.push({
        label:
          settle === null
            ? `× 0 — ${reach.city.name} would never settle once taken, at the rules' own rates`
            : `× ${round1(drag)} — ${reach.city.name} would sit in unrest ${round1(settle)} turns once ` +
              `taken, making no production, science or culture, at a drag of ${ai.war.unrestDrag} a turn`,
        value: drag,
        op: 'mul',
      });
    }
    const appraisal = appraise(lines);
    const terms: ValueTerm[] = [
      { label: 'the army advantage, with appetite', value: appraisal.total, parts: appraisal.terms },
      {
        label:
          reach === null
            ? `no town of theirs within ${far ? ai.independents.townReach : ai.war.reachRadius} hexes of a town of ours`
            : `${reach.city.name} stands ${reach.distance} hexes from one of our towns`,
        value: 0,
      },
      {
        label:
          fighting > 0
            ? `(the bar is ${round1(threshold)} — ${round1(bar)} raised for the war already on)`
            : `(the bar is ${round1(threshold)})`,
        value: 0,
      },
      forceTerm,
    ];
    if (reach === null || appraisal.total < threshold || !hasForce) {
      rows.push({ label, score: appraisal.total, chosen: false, terms });
      continue;
    }
    rows.push({ label, score: appraisal.total, chosen: false, terms });
    clear.push({
      enemy,
      score: appraisal.total,
      target: reach.city,
      distance: reach.distance,
      row: rows.length - 1,
    });
  }

  // **The road is probed best-first and only for what is left**, which is what
  // keeps an arm asked four hundred times a turn affordable: everything above
  // this line is arithmetic over arrays, and a seat with no advantage or no
  // force never pays for a search at all.
  clear.sort((a, b) => b.score - a.score || a.enemy.id - b.enemy.id);
  let best: (typeof clear)[number] | null = null;
  let road: { piece: Unit; steps: number } | null = null;
  for (const candidate of clear) {
    const probe = campaignRoad(state, force, candidate.target, ai);
    if (probe === null) {
      rows[candidate.row]!.terms = [
        ...rows[candidate.row]!.terms,
        { label: `nothing of ours has a road to ${candidate.target.name}`, value: 0 },
      ];
      continue;
    }
    rows[candidate.row]!.terms = [
      ...rows[candidate.row]!.terms,
      {
        label: `${unitLabel(probe.piece)} has a road to ${candidate.target.name}, ${probe.steps} steps of it`,
        value: 0,
      },
    ];
    // **What the war would cost** (the 2026-09-15 ruling), asked last because it
    // is the only clause that needs the road's own length: the force that would
    // walk, weighed against the town it would walk at and dragged by the walk.
    const cost = explainExpedition(state, mine, candidate.target, probe.steps, ai);
    rows[candidate.row]!.terms = [...rows[candidate.row]!.terms, cost.term];
    if (!cost.worth) continue;
    best = candidate;
    road = probe;
    break;
  }

  return { rows, best, road, force, threshold };
}

/**
 * **What the war would cost, in one printed line** — the declaration's fifth
 * clause (ruled 2026-09-15, `docs/flags.md` (nnnnn): *"a cost term — the nearest
 * target town's own strength and the road's length against the force that would
 * walk it"*).
 *
 * The ratio is an army against an army, and a town is neither. A seat with twice
 * a neighbour's soldiers and nothing that can get through a palisade declares a
 * war it cannot finish, marches twenty hexes and feeds the walls one piece at a
 * time — which is the half of the user's complaint the ratio could never answer.
 *
 * Three readings, and every one of them is the simulation's own:
 *
 *   · **the town's own strength** — `cityBaseStrength` (the best piece its owner
 *     could raise, floored), the walls its buildings carry (`buildingCityStat`,
 *     the one place a building's non-yield facts are read) and what the ground
 *     under it is worth to whoever stands in the gate (`explainTerrainDefense`).
 *     The last is the garrison's line rather than the town's — the walls *are*
 *     the terrain for a blow on the city itself — and it is in here because the
 *     force has to go through both;
 *   · **the road**, as a drag of `war.roadDragPerStep` a step on the force that
 *     would walk it: a town four steps off and a town twenty steps off are not
 *     the same war, and the length of the probe's own road is the only thing
 *     this bot knows about the difference;
 *   · **the force**, which is `fieldedStrength` — what is spare of the
 *     garrisons, and nothing else.
 *
 * Under `war.expeditionOdds` the war is refused, and the row keeps the sentence
 * that refused it: a candidate removed silently is exactly what
 * `explainDeclaration` exists not to produce.
 */
function explainExpedition(
  state: GameState,
  marching: number,
  target: City,
  steps: number,
  ai: AiConfig,
): { term: ValueTerm; worth: boolean } {
  const walls = foldBuildingCityStat(buildingCityStat(target, 'defense'));
  const tile = getTileAt(state.map, target.col, target.row);
  let ground = 0;
  if (tile) {
    for (const line of explainTerrainDefense(tile.terrain, tile.feature, tile.hills)) {
      ground += line.amount;
    }
  }
  const town = Math.max(1, cityBaseStrength(state, target) + walls + ground);
  const drag = 1 + Math.max(0, steps) * Math.max(0, ai.war.roadDragPerStep);
  const odds = marching / (town * drag);
  const bar = ai.war.expeditionOdds;
  return {
    worth: odds >= bar,
    term: {
      label:
        `${round1(marching)} marching against ${target.name}'s ${round1(town)} of walls and ground, ` +
        `over ${steps} steps of road: odds of ${round1(odds)} against the ${round1(bar)} an expedition wants`,
      value: 0,
    },
  };
}

/** Read the fixed capture delay before the city has an unrest record. */
function unrestSettleTurns(population: number): number | null {
  return turnsToFill(unrestTarget(population), 1);
}

/**
 * Keep the optional razing policy for tuned bots. The default threshold is
 * longer than the current fixed unrest period, so default bots keep captured
 * cities. A tuned bot may raze a legal target only if no friendly soldier is
 * inside it or close enough to defend it, and its remaining unrest meets the
 * configured threshold. Soldiers do not change the unrest duration.
 */
function razeDecision(state: GameState, player: Player, ctx: ValueContext): BotDecision | null {
  const ai = ctx.ai;
  if (ai.war.razeUnrestTurns <= 0) return null;
  const rows: BotCandidate[] = [];
  let chosen: { city: City; left: number | null; row: number } | null = null;
  for (const city of state.cities) {
    if (city.ownerId !== player.id || city.unrest === undefined) continue;
    const label = city.name;
    const refusal = razeCityError(state, player.id, city.id);
    if (refusal !== null) {
      rows.push({ label, score: 0, chosen: false, terms: [], rejected: refusal });
      continue;
    }
    const held = garrisonAt(state, player.id, city);
    if (held > 0) {
      rows.push({ label, score: 0, chosen: false, terms: [], rejected: 'a soldier of ours holds it' });
      continue;
    }
    const centre = getTileAt(state.map, city.col, city.row);
    let coming: { unit: Unit; distance: number } | null = null;
    if (centre) {
      for (const unit of fieldSoldiersOf(state, player.id)) {
        const at = getTileAt(state.map, unit.col, unit.row);
        if (!at) continue;
        const distance = wrappedDistance(state.map, tileHex(centre), tileHex(at));
        if (distance > ai.war.razeReach) continue;
        if (coming === null || distance < coming.distance) coming = { unit, distance };
      }
    }
    if (coming !== null) {
      rows.push({
        label,
        score: 0,
        chosen: false,
        terms: [],
        rejected: `${unitLabel(coming.unit)} is ${coming.distance} hexes off and can come to hold it`,
      });
      continue;
    }
    // `null` is a town that is not settling at all, which waits out nothing.
    const left = pacificationTurnsLeft(state, city);
    if (left !== null && left < ai.war.razeUnrestTurns) {
      rows.push({
        label,
        score: 0,
        chosen: false,
        terms: [],
        rejected: `it settles in ${left} turns, under the ${ai.war.razeUnrestTurns} this seat waits out`,
      });
      continue;
    }
    // The score is the turns of unrest left, a finite figure even for a town
    // that is not settling, so the feed never prints an infinity.
    const score = left ?? ai.war.razeUnrestTurns;
    rows.push({
      label,
      score,
      chosen: false,
      terms: [
        {
          label:
            left === null
              ? 'it is not settling at all, and no soldier of ours is in reach'
              : `${left} turns of unrest left, and no soldier of ours is in reach`,
          value: score,
        },
      ],
    });
    if (chosen === null) chosen = { city, left, row: rows.length - 1 };
  }
  if (chosen === null) return null;
  rows[chosen.row]!.chosen = true;
  return {
    kind: 'war',
    command: { type: 'razeCity', playerId: player.id, cityId: chosen.city.id },
    subject: chosen.city.name,
    summary:
      `Pulls down ${chosen.city.name}: it is in unrest with no soldier of ours in it or within ` +
      `${ai.war.razeReach} hexes to hold it, and it would sit in unrest ` +
      `${chosen.left === null ? 'for good' : `${chosen.left} more turns`}, raising rebels.`,
    candidates: rows,
    focus: { col: chosen.city.col, row: chosen.city.row },
  };
}

/**
 * **Take a puppet into the empire proper**, when that is worth more than it
 * costs (2026-12-28). A puppet chooses its own builds and the seat can buy
 * nothing in it, and before this no bot ever annexed one.
 *
 * Both sides are read off a copy of the board with the flag gone, so every rule
 * and card that reads a puppet is counted: the authority and the happiness the
 * town asks for, at the meters' live prices, and any change in what the empire
 * makes. The gain is `war.annexShare` of what the town makes, the seat's estimate
 * of what its own choices add. A town in unrest makes too little to choose for,
 * so it waits.
 */
function annexDecision(state: GameState, player: Player, ctx: ValueContext): BotDecision | null {
  const rows: BotCandidate[] = [];
  let best: { city: City; row: number } | null = null;
  let before: { authority: number; happiness: number; rates: ReturnType<typeof foldEmpireRates> } | null = null;
  for (const city of state.cities) {
    if (city.ownerId !== player.id || city.puppet !== true) continue;
    const refusal = annexCityError(state, player.id, city.id) ?? (city.unrest !== undefined ? 'it is still in unrest' : null);
    if (refusal !== null) {
      rows.push({ label: city.name, score: 0, chosen: false, terms: [], rejected: refusal });
      continue;
    }
    before ??= {
      authority: authorityOf(state, player.id),
      happiness: happinessOf(state, player.id),
      rates: foldEmpireRates(state, player.id),
    };
    const taken: City = { ...city };
    delete taken.puppet;
    const after: GameState = { ...state, cities: state.cities.map((one) => (one.id === city.id ? taken : one)) };
    const rates = foldEmpireRates(after, player.id);
    const makes = foldCity(state, city);
    const worth = appraise([
      nest(
        `${round1(ctx.ai.war.annexShare * 100)}% of what it makes, for choosing its builds and buying in it`,
        appraise([
          nest('what it makes', explainYields(makes, ctx)),
          { label: `× ${round1(ctx.ai.war.annexShare * 100)}%`, value: ctx.ai.war.annexShare, op: 'mul' },
        ]),
      ),
      nest(
        'the meters it would ask for',
        explainMeterCall(
          {
            authority: authorityOf(after, player.id) - before.authority,
            happiness: happinessOf(after, player.id) - before.happiness,
          },
          ctx,
        ),
      ),
      nest('what the empire would make besides', explainYields(rateChange(before.rates, rates), ctx)),
    ]);
    rows.push({ label: city.name, score: worth.total, chosen: false, terms: worth.terms });
    if (worth.total > 0 && (best === null || worth.total > rows[best.row]!.score)) best = { city, row: rows.length - 1 };
  }
  if (best === null) return null;
  rows[best.row]!.chosen = true;
  return {
    kind: 'war',
    command: { type: 'annexCity', playerId: player.id, cityId: best.city.id },
    subject: best.city.name,
    summary: `Annexes ${best.city.name}: its own choices there are worth more than the authority and happiness it asks for.`,
    candidates: rows,
    focus: { col: best.city.col, row: best.city.row },
  };
}

/** What two readings of an empire's books differ by, as a bag of yields. */
function rateChange(
  before: ReturnType<typeof foldEmpireRates>,
  after: ReturnType<typeof foldEmpireRates>,
): Record<string, number> {
  return {
    production: (after.productionPerTurn ?? 0) - (before.productionPerTurn ?? 0),
    gold: (after.goldPerTurn ?? 0) - (before.goldPerTurn ?? 0),
    science: (after.sciencePerTurn ?? 0) - (before.sciencePerTurn ?? 0),
    culture: (after.culturePerTurn ?? 0) - (before.culturePerTurn ?? 0),
    faith: (after.faithPerTurn ?? 0) - (before.faithPerTurn ?? 0),
  };
}

/** A piece as the feed names it: its row's name and where it stands. */
function unitLabel(unit: Unit): string {
  return `${unitDef(unit.type).name} (${unit.col},${unit.row})`;
}

/**
 * The nearest town of `enemy` to a town of `player`'s, inside the reach.
 *
 * Measured from the towns, because that is where a campaign marches from
 * (`campaignTarget`). It used to measure from any soldier, so a piece far from home
 * let a seat declare on an empire its army could not reach: in the games of
 * 2026-12-28 two rival wars in three had a target over nine hexes away. A seat with
 * no town measures from its soldiers.
 */
function nearestTownInReach(
  state: GameState,
  player: Player,
  enemy: Player,
  ai: AiConfig,
): { city: City; distance: number } | null {
  let best: { city: City; distance: number } | null = null;
  const anchors: Hex[] = [];
  for (const city of state.cities) {
    if (city.ownerId !== player.id) continue;
    const from = getTileAt(state.map, city.col, city.row);
    if (from) anchors.push(tileHex(from));
  }
  for (const unit of anchors.length > 0 ? [] : state.units) {
    if (unit.ownerId !== player.id) continue;
    if (!isCombatant(unitDef(unit.type))) continue;
    const from = getTileAt(state.map, unit.col, unit.row);
    if (from) anchors.push(tileHex(from));
  }
  for (const city of state.cities) {
    if (city.ownerId !== enemy.id) continue;
    const tile = getTileAt(state.map, city.col, city.row);
    if (!tile) continue;
    const here = tileHex(tile);
    for (const from of anchors) {
      const distance = wrappedDistance(state.map, here, from);
      if (distance > ai.war.reachRadius) continue;
      if (best === null || distance < best.distance) best = { city, distance };
    }
  }
  return best;
}

// --- a bargain this seat could offer ----------------------------------------

/**
 * Propose a resource swap only if both seats can spare the quantities and
 * accept its value. Human and bot recipients use the same checks. Standing
 * proposals reserve their offered copies until they are answered.
 */
function swapDecision(
  state: GameState,
  player: Player,
  ctx: ValueContext,
): BotDecision | null {
  // **The papers already standing** (bot batch BP13). A copy this seat has
  // offered in a paper still on the table is promised: two papers signed in
  // the same turn would lend both copies of a kind it meant to hold twice. And
  // a kind it has already asked for would arrive twice. Before BP13 the
  // receiver refused the second signing only when the rules did (the copy was
  // gone), and the seat kept no copy of its own.
  const standing = state.dealProposals.filter((row) => row.by === player.id);
  const promised = (id: ResourceId): number =>
    standing.reduce((count, row) => count + loanedCopiesOf(row.give, id), 0);
  // A spare is a kind held twice, of which one copy is its own and not yet
  // promised: a borrowed copy can be used and not lent (the ruling of
  // 2026-11-17), so a seat holding a kind only on loan offers none of it.
  const spare = resourcesForTrade(state, player.id).filter(
    (id) =>
      tradeSupply(state, player.id, id) - promised(id) >= 2 &&
      lendableCopies(state, player.id, id) - promised(id) >= 1,
  );
  if (spare.length === 0) return null;
  const asked = new Set(standing.flatMap((row) => loanedResources(row.take)));
  const rows: BotCandidate[] = [];
  const writer = contextReader(ctx);
  for (const enemy of rivalsOf(state, player)) {
    const seats = bargainSeatError(state, player.id, enemy.id);
    if (seats !== null) {
      rows.push({ label: `the ${seatPeople(state, enemy.id)}`, score: 0, chosen: false, terms: [], rejected: seats });
      continue;
    }
    // Use the same receiver valuation for a human or a bot.
    const reader = receiverReader(state, enemy);
    // The papers other seats have standing with this receiver: what they ask of
    // it leaves it, and what they offer it may arrive first.
    const others = state.dealProposals.filter((row) => row.to === enemy.id && row.by !== player.id);
    for (const wanted of resourcesForTrade(state, enemy.id)) {
      if (!resourceIsVisibleTo(wanted, player.techsResearched) || tradeSupply(state, player.id, wanted) > 0) continue;
      if (asked.has(wanted)) continue;
      for (const offered of spare) {
        if (!resourceIsVisibleTo(offered, enemy.techsResearched) || tradeSupply(state, enemy.id, offered) > 0) continue;
        const giveCopies = proposedCopies(state, player.id, offered, ctx.ai, promised(offered));
        const takeCopies = proposedCopies(state, enemy.id, wanted, reader.ai);
        if (giveCopies === 0 || takeCopies === 0) {
          rows.push({ label: `${resourceDef(offered).name} for ${resourceDef(wanted).name}`,
            score: 0, chosen: false, terms: [], rejected: 'The trade would leave a seat without a spare copy.' });
          continue;
        }
        // A single strategic copy is not an adequate luxury-swap proposal.
        if (resourceDef(offered).kind === 'strategic' && giveCopies === 1 && resourceDef(wanted).kind === 'luxury') continue;
        if (resourceDef(wanted).kind === 'strategic' && takeCopies === 1 && resourceDef(offered).kind === 'luxury') continue;
        const give = resourceTerms(offered, giveCopies);
        const take = resourceTerms(wanted, takeCopies);
        const label = `${resourceDef(offered).name} for the ${seatPeople(state, enemy.id)}' ${resourceDef(wanted).name.toLowerCase()}`;
        const crowded = standingRefusal(state, enemy, wanted, offered, others, takeCopies);
        if (crowded !== null) {
          rows.push({ label, score: 0, chosen: false, terms: [], rejected: crowded });
          continue;
        }
        const written = writeSwap(state, player, enemy, give, take, ctx, reader, writer);
        if (written.rejected !== undefined) {
          rows.push({ label, score: 0, chosen: false, terms: [], rejected: written.rejected });
          continue;
        }
        const paper = written.appraisal;
        rows.push({ label, score: paper.total, chosen: true, terms: paper.terms });
        return {
          kind: 'deal',
          command: {
            type: 'proposeDeal',
            playerId: player.id,
            targetId: enemy.id,
            give: written.give,
            take: written.take,
          },
          subject: seatName(state, enemy.id),
          summary:
            `Offers ${giveCopies} ${resourceDef(offered).name.toLowerCase()} to ${seatName(state, enemy.id)} for ` +
            `${takeCopies} ${resourceDef(wanted).name.toLowerCase()}` +
            (written.sweetener === null ? '.' : `. ${written.sweetener}.`),
          candidates: rows,
        };
      }
    }
  }
  return null;
}

/** A swap as it will be written this turn, or the sentence for why it is not. */
interface WrittenSwap {
  give: DealTerms;
  take: DealTerms;
  appraisal: Appraisal;
  /** The coin line's own words, when this is the second attempt. `null` for a plain swap. */
  sweetener: string | null;
  /** Set instead of the rest: the rules' refusal, or the memory's. */
  rejected?: string;
}

/**
 * The paper this seat would put to that seat about this swap — plain, sweetened,
 * or not at all.
 *
 * `swapDecision`'s body, split out because the three answers of the memory are
 * one question about one pair and the loop above is three nested walks: a
 * decision this shape is easier to read as *what do we write* beside *what could
 * we write about*.
 *
 * The memory's turn is printed in the sweetened paper's own terms — a `ValueTerm`
 * worth nothing, because the coin it names is already priced two lines above it
 * by `explainSide` and a figure counted twice is a score that does not fold.
 */
function writeSwap(
  state: GameState,
  player: Player,
  enemy: Player,
  give: DealTerms,
  take: DealTerms,
  ctx: ValueContext,
  reader: PaperReader,
  writer: PaperReader,
): WrittenSwap {
  const plain: WrittenSwap = { give, take, appraisal: appraise([]), sweetener: null };
  // **A player who refused this deal is not asked again for a while** (the
  // user's ruling of 2026-11-27, `docs/flags.md` part J). The same goods each
  // way is the same deal, whatever the copies and the coin, and a lapsed offer
  // counts as refused. Asked before the memory below, so a refused deal is not
  // sent back sweetened either.
  if (enemy.isHuman) {
    const cooldown = ctx.ai.war.refusedDealCooldownTurns;
    const refused = readRefusedDealCooldown(state, player.id, enemy.id, give, take, cooldown);
    if (refused !== null) {
      return {
        ...plain,
        rejected:
          `the ${seatPeople(state, enemy.id)} refused a deal for the same goods on turn ${refused}; ` +
          `not offered again before turn ${refused + cooldown}`,
      };
    }
  }
  const memory = readDealRefusal(
    state,
    player.id,
    enemy.id,
    give,
    take,
    ctx.ai.war.refusalMemoryTurns,
  );
  if (memory.sweetenedTurn !== null) {
    return {
      ...plain,
      rejected:
        `sweetened and sent back on turn ${memory.sweetenedTurn}; not written again ` +
        `while the ${seatPeople(state, enemy.id)}' holdings stand where they did`,
    };
  }
  let written = plain;
  if (memory.refusedTurn !== null) {
    const lastCopy = asksOurLastCopy(state, enemy, take);
    if (lastCopy !== null) {
      return {
        ...plain,
        rejected:
          `sent back on turn ${memory.refusedTurn}, and it asks for the only ` +
          `${resourceDef(lastCopy).name.toLowerCase()} they hold, which coin does not buy`,
      };
    }
    const counter = counterTerms(state, enemy.id, player.id, give, take, ctx);
    if (counter !== null && (counter.give.gold ?? 0) === (give.gold ?? 0) &&
      (counter.give.goldPerTurn ?? 0) === (give.goldPerTurn ?? 0)) {
      const extra = Math.ceil(explainSide(take, reader, true, 'from them').total * reader.ai.war.counterMarkup);
      if (extra > 0 && player.gold >= (counter.give.gold ?? 0) + extra) {
        counter.give.gold = (counter.give.gold ?? 0) + extra;
      }
    }
    const coin = (counter?.give.gold ?? 0) - (give.gold ?? 0);
    const tribute = (counter?.give.goldPerTurn ?? 0) - (give.goldPerTurn ?? 0);
    if (counter === null || coin + tribute <= 0) {
      return {
        ...plain,
        rejected: `sent back on turn ${memory.refusedTurn}, and this empire has nothing to sweeten it with`,
      };
    }
    const words =
      `the straight swap was refused on turn ${memory.refusedTurn}; sweetened by ${coin} gold` +
      (tribute > 0 ? ` and ${tribute} coin a turn` : '');
    written = { give: counter.give, take: counter.take, appraisal: appraise([]), sweetener: words };
  }
  const refusal = proposeDealError(state, player.id, enemy.id, written.give, written.take);
  if (refusal !== null) return { ...written, rejected: refusal };
  // **The receiver's own reading** (bot batch BP13): the paper goes only when
  // the code the receiver will answer with says it signs.
  const verdict = dealVerdict(state, enemy, { by: player.id, give: written.give, take: written.take }, reader);
  if (!verdict.accepting) {
    return { ...written, rejected: `${seatName(state, enemy.id)} would refuse: ${verdictReason(verdict)}` };
  }
  const own = dealVerdict(state, player, { by: enemy.id, give: written.take, take: written.give }, writer);
  if (!own.accepting) return { ...written, rejected: 'The proposed trade costs this empire more than it receives.' };
  const read = own.appraisal;
  const lines =
    written.sweetener === null
      ? read.terms
      : [...read.terms, { label: written.sweetener, value: 0 }];
  return { ...written, appraisal: appraise(lines) };
}

