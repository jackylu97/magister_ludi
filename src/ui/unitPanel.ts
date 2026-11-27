/**
 * The unit sheet: who is selected, what shape they are in, and what they can do
 * about it.
 *
 * It shares the right-hand slot with the city screen and the two are mutually
 * exclusive — selecting a unit closes an open city and opening a city drops the
 * selection (see `src/ui/controls.ts`), so this panel simply renders whatever
 * `getUnit` returns and hides itself when that is nothing. Escape reaches it the
 * same way it always did: the last layer Escape backs out of is the selection,
 * and losing the selection is what closes this.
 *
 * Where the verbs live
 * --------------------
 * Found City used to sit in the bottom-left context card, beside a readout of
 * the ground under the pointer. That card describes; it does not act. A unit's
 * orders belong to the unit, so they are here, as an *actions list* rather than
 * one hard-coded button — sleep, disband and the rest are the same shape and
 * will slot in beside it. Milestone 5 filled the first of those slots: Fortify
 * arrived as one more entry in the list and the list learned nothing about it.
 *
 * Fortify differs from Found City in one deliberate way. Founding is only
 * *listed* for units that could ever found, because a warrior will never grow
 * the ability; fortifying is listed for everything that can fight and merely
 * *disabled* when it cannot be done right now, because "already fortified" and
 * "your turn is over" are temporary and the button will work again next turn.
 * A permanently useless button and a momentarily unavailable one should not
 * look the same.
 *
 * Every action is enabled by exactly the rule the reducer applies, and titled
 * with the reason when it is not: the caller hands over a blocker string (for
 * founding, `foundingError` by way of `controls.foundCityBlocker`), so a
 * disabled button and a rejected command can never disagree.
 *
 * Built and torn down from the simulation on every render, like the city panel:
 * the state is the truth and a selection is at most a few dozen elements.
 */

import { fortifyBonus, isCivilian, isCombatant, isFortified, isRanged } from '../sim/combat';
import { type ActionPreviewCell, bindActionPreview, pinnedPreviewKey, releasePreviewPin } from './actionPreview';
import { type FindSitesRow, findSitesRow, improvementSites } from './improvementSites';
import { improvementOpenTo } from '../sim/improvements';
import { IMPROVEMENT_IDS, type ImprovementId, improvementDef } from '../sim/improvementData';
import { buildsImprovements, chargesLeft, isBuilder } from '../sim/improvements';
import { isApostle, isInquisitor, isProphet } from '../sim/religion';
import { stripRefs } from '../sim/statecraft';
import type { GreatPersonView, ProphetRow, ProphetVerb } from './controls';
import { getTileAt } from '../sim/map';
import type { Game } from '../sim/game';
import { explainAuthority, meterStanding } from '../sim/meters';
import { inZoneOfControl, pathTurns } from '../sim/pathfind';
import { cityAt, tileOwnerPlayerId } from '../sim/cities';
import type { GameState, Unit } from '../sim/state';
import type { TileYield } from '../sim/terrainData';
import { isExplorer, trades, unitDef, unitHp, unitMaxHp } from '../sim/unitData';
// The empire's live share of a piece's maximum health — iron's ten points (R2).
import { unitHealthBonus } from '../sim/resourceEffects';
// What a unit heals at the end of this turn: the list the turn phase adds.
import { type UnitHealLine, explainUnitHeal, foldUnitHeal, unitHealRefusal } from '../sim/healing';
import { unitUpkeep, unitUpkeepOf } from '../sim/upkeep';
import type { ImprovementOption } from './controls';
import { cityDisplayName } from './cityDisplay';
import { describeTile, knowsCity, tileYieldLineNodes, tileYieldNodes } from './tileReadout';
import { YIELD_GLYPH, shownDeltaKeys, signedFigure, yieldDeltaFigures } from './figures';
import { createInfoCard } from './infoCard';
import { setDescriptorText } from './keywords';
import type { RouteReading } from './tradeLines';
import { setYieldText, yieldFigureNodes } from './yieldMark';
import { element } from './dom';
import { seatName } from '../sim/leaderData';
// A unit's rank and experience (batch WC3). The panel prints both and draws
// the rank's own mark, the one the board's badge carries at its corner.
import { experienceOf, nextRankOf, rankName, rankOf, rankStrength, rankThreshold } from '../sim/ranks';
import { rankMarkDataUri } from '../art/rankMarks';
// A piece's line traits (Scientific batch S10): the name after the type, and
// the labelled lines in the strength and range lists.
import { type UnitLedgerLine, type UnitTraitLedger, foldUnitLedger, unitTraitLedger } from './unitTraits';
import { cardUnitStat } from '../sim/statecraft';

/** The three voices a route's hover card prints, in the order the panel reads them. */
const DELTA_KEYS = ['food', 'production', 'gold'] as const;

/** "Chop +20⚙" with the cogwheel drawn — the axe's one-row payout. */
function chopLabel(production: number): DocumentFragment {
  const fragment = document.createDocumentFragment();
  fragment.append(document.createTextNode('Chop '));
  fragment.append(yieldFigureNodes(signedFigure(production), 'production'));
  return fragment;
}

/**
 * "+1🌾 +1🕯" — a yield delta in every voice that shows (`shownDeltaKeys`),
 * with each mark **drawn**.
 *
 * The marks come from `src/ui/yieldMark.ts`, the one printer every yield glyph
 * on this interface goes through (the context card, the city panel, the top
 * bar), because a player should not have to learn that a sheaf on one panel is
 * the same thing as a sheaf on another. `null` for an empty delta, and the
 * caller decides what to do about it — which is nothing, since an improvement
 * worth no yield is still worth building for the resource it opens.
 */
function yieldDeltaNodes(delta: TileYield): DocumentFragment | null {
  const keys = shownDeltaKeys(delta);
  if (keys.length === 0) return null;
  const fragment = document.createDocumentFragment();
  keys.forEach((key, index) => {
    if (index > 0) fragment.append(document.createTextNode(' '));
    fragment.append(yieldFigureNodes(signedFigure(delta[key]), key));
  });
  return fragment;
}

/**
 * "Requires Mining\nA mine needs Mining" — a greyed-for-tech row's hover card,
 * unlock first.
 *
 * `techName` is `null` for every row that is not tech-blocked at all (a
 * pressable row, or one the ground itself is refusing), in which case this
 * hands back `undefined` and the button falls through to its usual
 * `blocked ?? hint`. The two lines are never a substitute for one another:
 * the headline is what a player scanning the sheet wants first, and the
 * reducer's own sentence stays underneath it for the player who wants the
 * exact reason — the same one the command would refuse with.
 */
function techHoverTitle(techName: string | null, blocked: string | null): string | undefined {
  if (techName === null) return undefined;
  return `Requires ${techName}\n${blocked}`;
}

interface UnitPanelOptions {
  signal?: AbortSignal;
  /** The element the panel lives in. Emptied and rebuilt on every render. */
  container: HTMLElement;
  getGame: () => Game;
  /** The selected unit, re-read every render, or null for none. */
  getUnit: () => Unit | null;
  /**
   * Why the selected unit cannot found a city where it stands: `null` when it
   * can, a sentence when it cannot, `undefined` when there is no unit at all.
   * The shape `controls.foundCityBlocker()` already answers in.
   */
  foundCityBlocker: () => string | null | undefined;
  onFoundCity: () => void;
  /**
   * Why the selected unit's standing order cannot be cancelled — the same
   * three-valued shape as `foundCityBlocker`, answered by
   * `controls.cancelOrderBlocker()`.
   */
  cancelOrderBlocker: () => string | null | undefined;
  onCancelOrder: () => void;
  /**
   * Why the selected unit cannot dig in — the same three-valued shape again,
   * answered by `controls.fortifyBlocker()`.
   */
  fortifyBlocker: () => string | null | undefined;
  onFortify: () => void;
  /**
   * Why the selected unit cannot be told to fortify until healed — the same
   * three-valued shape again, answered by `controls.fortifyUntilHealedBlocker()`.
   */
  fortifyUntilHealedBlocker: () => string | null | undefined;
  onFortifyUntilHealed: () => void;
  /**
   * Why the selected unit cannot be told to sleep — the same three-valued shape
   * again, answered by `controls.sleepBlocker()`.
   */
  sleepBlocker: () => string | null | undefined;
  onSleep: () => void;
  /**
   * Why the selected unit cannot be told to range ahead — the same
   * three-valued shape again, answered by `controls.autoExploreBlocker()`.
   */
  autoExploreBlocker: () => string | null | undefined;
  /** Flips auto-explore for the selected unit — the toggle's one handler. */
  onAutoExplore: () => void;
  /**
   * Why the selected unit cannot be waved off this turn — the same
   * three-valued shape again, answered by `controls.skipBlocker()`.
   */
  skipBlocker: () => string | null | undefined;
  onSkip: () => void;
  /** Whether the selected unit has already been skipped this turn. */
  isUnitSkipped: () => boolean;
  /**
   * The improvements the selected unit could build where it stands, filtered
   * to the ones the ground takes and the empire has unlocked, with their
   * figures: `controls.improvementOptions()`.
   *
   * A list rather than a blocker, because this verb is six verbs. See
   * `improvementOptionsFor` in `controls.ts` for which rows are listed.
   */
  improvementOptions: () => ImprovementOption[];
  onPreview?: (cells: readonly ActionPreviewCell[]) => void;
  onBuildImprovement: (id: ImprovementId) => void;
  /**
   * Why the selected worker cannot clear the feature it is standing in — the
   * same three-valued shape as `foundCityBlocker`, answered by
   * `controls.chopBlocker()`.
   *
   * A blocker rather than a list, unlike the improvements, because there is only
   * ever one feature on a hex: nothing to choose between, everything to explain.
   */
  chopBlocker: () => string | null | undefined;
  /**
   * What clearing would pay, where it lands, and what it would *finish* —
   * `controls.chopPreview()`. `completes` is the name of the item the timber
   * would settle on the spot (Entry XVIII), or `null` when the queue is empty,
   * unaffordable or held; it is the settlement check's own answer, never a
   * comparison this panel makes. `label` is `chopBaseFor`'s own words for the
   * figure — plain when nothing is scaling it, "Forest 20 · +30% for 6
   * technologies" once something is — and it is what the row's hover line
   * prints instead of the bare number, so a chop that reads richer than it
   * used to never says less than the reducer will actually pay.
   */
  chopPreview: () => {
    production: number;
    cityName: string;
    completes: string | null;
    label: string;
  } | null;
  /**
   * The technology a greyed Chop row is waiting on, or `null` —
   * `controls.chopTechName()`. It is a name read off the same data the
   * reducer's refusal reads, never parsed out of `chopBlocker`'s sentence.
   */
  chopTechName: () => string | null;
  onChop: () => void;
  /**
   * Why the selected worker cannot take the improvement under it back off the
   * hex — the same three-valued shape as `chopBlocker`, answered by
   * `controls.removeImprovementBlocker()`.
   */
  removeImprovementBlocker: () => string | null | undefined;
  /**
   * The improvement standing under the selected piece, by name, or `null` —
   * `controls.removeImprovementName()`. It is what the row is *called*, so a
   * worker on a farm reads "Remove Farm" rather than a bare verb.
   */
  removeImprovementName: () => string | null;
  onRemoveImprovement: () => void;
  repairImprovementBlocker: () => string | null | undefined;
  onRepairImprovement: () => void;
  /**
   * Why the selected piece cannot survey the hill it stands on —
   * `controls.prospectBlocker()`. `chopBlocker`'s shape.
   */
  prospectBlocker: () => string | null | undefined;
  /**
   * The technology a greyed Survey row is waiting on, or `null` —
   * `controls.prospectTechName()`. Never parsed out of the blocker's sentence.
   */
  prospectTechName: () => string | null;
  onProspect: () => void;
  /**
   * Why the selected unit cannot pillage — the same three-valued shape as
   * `foundCityBlocker`, answered by `controls.pillageBlocker()`.
   */
  pillageBlocker: () => string | null | undefined;
  onPillage: () => void;
  /**
   * The things the selected prophet's or apostle's charges could do —
   * `controls.prophetRows()`, already carrying each row's blocker and its
   * sentence. Empty for every other piece on the board.
   *
   * A list rather than four blockers, for the rites' reason: the rules decide
   * which rows are live and this panel only prints them. Unlike the rites,
   * nothing here is hidden — all four rows always stand, greyed with whatever
   * the reducer would refuse them with, because every one of them is a fact
   * about the *empire's faith* rather than about the hex the piece is on, and a
   * verb that vanished would be one a player never learns exists.
   */
  prophetRows: () => ProphetRow[];
  onProphetAct: (verb: ProphetVerb) => void;
  /**
   * Who the selected piece is, if it is a great person, and what its two verbs
   * would do — `controls.greatPersonView()`, or `null` for every other piece.
   *
   * **One object rather than the six accessors** every other verb on this sheet
   * takes, and the exception is the sheet's own doing: a great person changes
   * the *header* as well as the actions list — the name, the family, the
   * epigram — so this panel is answering one question about who is selected
   * rather than six about what the ground allows.
   */
  greatPerson: () => GreatPersonView | null;
  onGreatPersonAct: () => void;
  onGreatPersonWork: () => void;
  /**
   * Why this seat cannot start any route at all — the same three-valued shape as
   * `foundCityBlocker`, answered by `controls.startRouteBlocker()`.
   *
   * A blocker rather than a list, unlike the improvements, and after the
   * 2026-08-28 ruling it is a blocker about the **empire** rather than about the
   * piece: *which* pair is not a question this sheet asks any more — it hands
   * that to the Trade screen, which greys each row with `routeStartable`'s own
   * sentence. The only thing worth saying here is that there is no capacity to
   * start one at all, in the user's own words.
   */
  startRouteBlocker: () => string | null | undefined;
  /**
   * Opens the Trade screen with this trader as the **chooser** — every Start on
   * the screen will send this piece rather than whichever one happens to be
   * first idle. Optional for `onOpenTrade`'s reason: a page without a Trade
   * screen simply does not offer the row.
   */
  onStartRoute?: () => void;
  /**
   * The selected caravan's live route, or `null` — `controls.routeReading()`.
   * Everything about a routed piece on this sheet comes from it.
   */
  routeReading: () => RouteReading | null;
  /** "2 of 3 routes" for this seat — `controls.routeSlotsLine()`. */
  routeSlotsLine: () => string;
  onCancelRoute: () => void;
  /**
   * Opens the Trade screen — the third door to it, and the one a player reaches
   * from the piece rather than from the bar.
   *
   * It is on a *routed* caravan's sheet for a reason this panel already knows:
   * a routed caravan's sheet is its route and nothing else, so the one question
   * it cannot answer is "and what about my other three". Optional, because this
   * panel is built by a page that may not have a Trade screen (the row is simply
   * not offered).
   */
  onOpenTrade?: () => void;
  /**
   * Why the selected unit cannot be let go — the same three-valued shape as
   * `foundCityBlocker`, answered by `controls.disbandBlocker()`.
   *
   * A blocker rather than a list, and never hidden: Fortify's reading rather
   * than the improvements' one, because every refusal it can give is temporary
   * (your turn is over, end the route first) and a verb that vanished would be
   * one a player never learns exists.
   */
  disbandBlocker: () => string | null | undefined;
  /**
   * Lets the selected unit go — **after asking**.
   *
   * The confirm card is the caller's (`main.ts` raises it with
   * `disbandPrompt`), not this panel's and not `controls`': this file draws
   * rows, and a modal is a surface the page owns. See `disbandPrompt` above for
   * the words.
   */
  onDisband: () => void;
  /** Drops the selection — the × button and, through `controls`, Escape. */
  onClose: () => void;
}

export interface UnitPanel {
  render(): void;
}

/** One row of the actions list. Everything a future verb will need. */
interface UnitAction {
  preview?: () => readonly ActionPreviewCell[];
  /**
   * Set on a row whose click pins its preview on the map instead of doing a
   * job: the "Find … sites" rows. The value names the row across rebuilds of
   * this sheet (`PreviewPinOptions.key`), so it includes the unit's id, and a
   * pin never outlives the selection it was made for.
   */
  pin?: string;
  /**
   * The row's name. A `DocumentFragment` for the two rows that quote a yield —
   * the improvement deltas and the chop's payout — because a yield's mark is a
   * masked element now rather than a character (`src/ui/yieldMark.ts`), and a
   * string cannot carry one. Everything else is still a plain label.
   */
  label: string | DocumentFragment;
  /** The keyboard shortcut that does the same job, worn on the button. */
  key?: string;
  /**
   * A small figure printed at the right of the row, beside the shortcut's slot.
   *
   * For a verb whose refusal is a *quantity* — the route ledger's "2 of 2
   * routes" — where the number is the argument and hiding it in the hover makes
   * the greying something a player has to interrogate.
   */
  note?: string;
  /** Why it cannot be taken, or `null` when it can. */
  blocked: string | null;
  /** What it is for, shown when nothing is blocking it. */
  hint: string;
  /**
   * Overrides the hover text `blocked ?? hint` would otherwise show.
   *
   * Only the greyed-for-tech rows set this: their card leads with the unlock
   * ("Requires Mining") ahead of the reducer's own sentence, which is one
   * fact more than `blocked` alone says. `undefined` everywhere else, which
   * keeps `blocked ?? hint`'s usual meaning intact.
   */
  title?: string;
  /**
   * A **hover card** for a row whose sentence is longer than a `title` should
   * be, or absent for the rows whose whole meaning is their label.
   *
   * The rites' (user, 2026-08-27): "Rite of Plenty" says nothing at all about
   * what a rite of plenty *does*, and the augur has one charge and five names to
   * spend it on. A `title` was the wrong instrument — a native
   * tooltip arrives a second late, on top of whatever else is up, and cannot
   * rule a clause list — so the rows that need paragraphs get the same
   * `.info-card` the build list and the star chart raise, and the rest keep the
   * one-line `title` they have always had.
   */
  card?: () => Node;
  /**
   * A short second line under the label, or absent. The Fortify button's
   * "+X HP" (the user, 2026-11-21): what the unit heals at the end of this
   * turn. `faint` is for a hurt unit that heals nothing, whose reason is on
   * the row's card.
   */
  figure?: HealFigure;
  run?: () => void;
}

/**
 * **The "+X HP" on the Fortify button**: what a hurt unit heals at the end of
 * this turn, or `null` for a unit at full health, which shows no figure.
 *
 *   · `text` is "+X HP", where X is the fold of `explainUnitHeal`
 *     (`sim/healing.ts`), the same list the `healUnits` phase adds. So the
 *     figure is the health the turn will give, if nothing changes first.
 *   · `faint` is true when X is zero: the unit is hurt and heals nothing.
 *     `reason` then says why, in `unitHealRefusal`'s words.
 *   · `lines` are the labelled lines, for the row's card.
 *
 * Pure and exported, so a test can hold the figure against the phase.
 */
export interface HealFigure {
  text: string;
  faint: boolean;
  reason: string | null;
  lines: readonly UnitHealLine[];
}

export function healFigure(state: GameState, unit: Unit): HealFigure | null {
  const bonus = unitHealthBonus(state, unit.ownerId);
  if (unitHp(unit, bonus) >= unitMaxHp(unit, bonus)) return null;
  const lines = explainUnitHeal(state, unit);
  const amount = foldUnitHeal(lines);
  return {
    // "+0 HP" rather than `signedFigure`'s bare "0": the user asked for a
    // figure in one shape, and a nought that heals is still a heal figure.
    text: amount === 0 ? '+0 HP' : `${signedFigure(amount)} HP`,
    faint: amount <= 0,
    reason: amount > 0 ? null : (unitHealRefusal(state, unit) ?? 'It heals nothing this turn.'),
    lines,
  };
}

/**
 * **The Experience stat's figure** (batch WC3): the experience a piece has
 * earned over the threshold of its next rank ("5/10" is five earned of the ten
 * Elite needs), or what it has earned alone once it holds the highest rank.
 *
 * Pure and exported, for `marchDestination`'s reason: a figure that is merely
 * wrong throws nothing.
 */
export function experienceFigure(unit: Unit): string {
  const earned = experienceOf(unit);
  const next = nextRankOf(unit);
  return next === null ? String(earned) : `${earned}/${rankThreshold(next)}`;
}

/**
 * **What a piece's rank brings to every fight**, as the notes line says it:
 * "+3 Veteran", the fortified note's shape one fact over, or `null` for a piece
 * without a rank (batch WC3). The figure is the rank's own strength line, the
 * one the combat forecast prints under the piece's strength.
 */
export function rankNote(unit: Unit): string | null {
  const rank = rankOf(unit);
  return rank === null ? null : `${signedFigure(rankStrength(rank))} ${rankName(rank)}`;
}

/**
 * What the far end of a standing order is *called* — "Uruk", "Forest (14, 9)",
 * "(14, 9)".
 *
 * A route is a list of coordinates, and a sheet that printed the last pair of
 * them would be asking the player to hold a map in their head. So the hex is
 * named the way every other surface in this interface names one: a town if this
 * seat knows there is a town there, otherwise the ground, with the coordinates
 * kept beside it because two forests look identical in a sentence.
 *
 * Two rules are borrowed rather than restated, which is the whole reason this is
 * a function and not three lines inside `render`:
 *
 *   · **`knowsCity`** (`tileReadout.ts`) decides whether the town may be named
 *     at all: a town on ground this seat has explored. "Marching to Uruk" about a
 *     town on unexplored ground would tell the player about the map, and the
 *     banners' rule is the one already written down for this question.
 *   · **`describeTile`** names the ground, so a hex reads the same here as it
 *     does in the context card under the pointer.
 *
 * Pure, and exported for the test that pins those two borrowings: the failure
 * this guards against is a sentence that is merely wrong, which no thrown error
 * would ever catch.
 */
/**
 * What this piece costs the treasury every turn, as the sheet says it.
 *
 * **Three sentences, and they are three different facts** (Entry XLI), which is
 * why this asks `upkeep.ts`' two readers rather than the one that folds them:
 *
 *   · `No upkeep` — the *type* is exempt. A settler, a worker, an augur, a
 *     prophet, a great person, the scout and a caravan. Said out loud rather
 *     than left blank, because "this army costs nothing to keep" is exactly the
 *     thing a player is deciding between a scout and a warrior about;
 *   · `Free — granted` — the type pays, but this *piece* never did
 *     (`Unit.freeUpkeep`): captured, converted, or handed over by a windfall, a
 *     wonder, a ruin or a call. A fact about the board that the roster cannot
 *     say and nothing else on the sheet reveals;
 *   · `Upkeep 2💰 a turn` — everything else, at the age of the technology that
 *     unlocked it.
 *
 * The type's question is asked **first**. A settler with `freeUpkeep` set is
 * still a settler, and "Free — granted" on one would teach a rule that is not
 * there — that an ordinary settler costs something.
 *
 * Pure and exported, for `marchDestination`'s reason: a sentence that is merely
 * wrong throws nothing.
 */
export function upkeepNote(unit: Unit): string {
  if (unitUpkeep(unit.type) === 0) return 'No upkeep';
  if (unit.freeUpkeep === true) return 'Free — granted';
  return `Upkeep ${unitUpkeepOf(unit)}${YIELD_GLYPH.gold} a turn`;
}

/**
 * The Disband row's hint: what letting this piece go is *for*.
 *
 * The user's ruling of 2026-08-29 asked for "an indicator of the current upkeep
 * on the unit", and this is the second half of it — `upkeepNote` above says what
 * the piece costs, and this says what stopping paying it is worth, on the row
 * that would stop paying it. The two are the same figure asked twice on purpose:
 * a player deciding whether to let a warrior go is comparing a standing cost
 * with a one-time loss, and the number belongs beside both.
 *
 * `unitUpkeepOf`, never `unitUpkeep`: a captured or granted piece costs nothing
 * (`Unit.freeUpkeep`), and a row promising it saves two gold a turn would be the
 * sheet inventing a saving the treasury will never see.
 */
export function disbandHint(unit: Unit): string {
  const gold = unitUpkeepOf(unit);
  if (gold <= 0) return 'Let this unit go · it costs nothing to keep';
  return `Let this unit go · saves ${gold} gold a turn`;
}

/**
 * The question the confirm card asks before a piece is let go, and the sentence
 * under it.
 *
 * Pure and exported for `marchDestination`'s reason — a sentence that is merely
 * wrong throws nothing — and written here rather than in `confirmCard.ts`
 * because the card is a shape and this is what the *unit sheet* asks with it.
 *
 * Two sentences and no more. The first is the fact a player cannot undo ("for
 * good"); the second is the reason they are here at all, in `disbandHint`'s own
 * figure, so the card and the row it rose from cannot disagree about what the
 * piece costs.
 */
export function disbandPrompt(unit: Unit): { title: string; body: string } {
  const gold = unitUpkeepOf(unit);
  const keeping =
    gold <= 0 ? 'It costs nothing to keep.' : `It costs ${gold} gold a turn to keep.`;
  return {
    title: `Disband the ${unitDef(unit.type).name}?`,
    body: `It leaves the board for good. ${keeping}`,
  };
}

/**
 * The opening of a build row's hint: what the build spends. The figure is the sim's
 * (`ImprovementOption.charges`). A tended work under The Wildwood Compact spends
 * nothing, and a Polder spends two, so "a charge" is not always true.
 */
export function workChargeWords(charges: number): string {
  if (charges === 0) return 'No charge spent';
  return charges === 1 ? 'Spend a charge' : `Spend ${charges} charges`;
}

/** Show free repair on owned ground. A damaged site outside the borders can still qualify for a new build. */
export function workerImprovementRows(state: GameState, unit: Unit, builds: ImprovementOption[]): {
  repair?: ImprovementId;
  builds: ImprovementOption[];
} {
  const damaged = getTileAt(state.map, unit.col, unit.row)?.damagedImprovement;
  if (!damaged || tileOwnerPlayerId(state, unit.col, unit.row) !== unit.ownerId) return { builds };
  return { repair: damaged.id, builds: builds.filter((build) => build.id !== damaged.id) };
}

/**
 * A build row's plain-text form (`UnitAction.hint`): what the build spends and
 * the change to the hex's yield, "Spend a charge: farm on this tile · +2🌾
 * +1🕯". Every figure is the option's, so every voice that shows is in it
 * (`yieldDeltaFigures`). On hover the sheet raises `improvementCard` instead,
 * which prints the same change through `improvementChangeWords`.
 */
export function improvementHint(option: Pick<ImprovementOption, 'name' | 'charges' | 'delta'>): string {
  const figures = yieldDeltaFigures(option.delta);
  const spends = `${workChargeWords(option.charges)}: ${option.name.toLowerCase()} on this tile`;
  return figures === '' ? spends : `${spends} · ${figures}`;
}

/**
 * The first line of a build row's hover card: the change to the hex's yield,
 * "+2🌾 +1🕯 on this hex", or a plain sentence when nothing changes.
 */
export function improvementChangeWords(delta: TileYield): string {
  const figures = yieldDeltaFigures(delta);
  return figures === '' ? 'No change to this hex’s yield' : `${figures} on this hex`;
}

export function marchDestination(
  state: GameState,
  playerId: number,
  cell: { col: number; row: number },
): string {
  const where = `(${cell.col}, ${cell.row})`;
  const tile = getTileAt(state.map, cell.col, cell.row);
  // An order aimed off the map is not a thing the reducer will take, so this is
  // a hand-edited save or a stale path; the coordinates are still the truth.
  if (!tile) return where;

  const city = cityAt(state, tile.col, tile.row);
  if (city && knowsCity(state, playerId, tile)) {
    return cityDisplayName(state, city);
  }

  const { terrain, feature, hills } = describeTile(tile);
  // The feature is what the eye sees first — a march into a forest is a march
  // into a forest whatever the soil under it is — and the hills are the one
  // fact about bare ground worth a word, being what the route will cost.
  const ground = feature ?? (hills ? `${terrain} hills` : terrain);
  return `${ground} ${where}`;
}

export function createUnitPanel(options: UnitPanelOptions): UnitPanel {
  const {
    container,
    getGame,
    getUnit,
    foundCityBlocker,
    onFoundCity,
    cancelOrderBlocker,
    onCancelOrder,
    fortifyBlocker,
    onFortify,
    fortifyUntilHealedBlocker,
    onFortifyUntilHealed,
    sleepBlocker,
    onSleep,
    autoExploreBlocker,
    onAutoExplore,
    skipBlocker,
    onSkip,
    isUnitSkipped,
    improvementOptions,
    onBuildImprovement,
    chopBlocker,
    chopPreview,
    chopTechName,
    onChop,
    removeImprovementBlocker,
    removeImprovementName,
    onRemoveImprovement,
    repairImprovementBlocker,
    onRepairImprovement,
    prospectBlocker,
    prospectTechName,
    onProspect,
    pillageBlocker,
    onPillage,
    prophetRows,
    onProphetAct,
    greatPerson,
    onGreatPersonAct,
    onGreatPersonWork,
    // `startRouteBlocker`, `onStartRoute` and `onCancelRoute` stay on
    // `UnitPanelOptions` unread by this file since batch R2: the route verbs
    // moved to the Trade sheet, and dropping the fields would be a change to
    // `main.ts`'s wiring for nothing. See `actionsFor`.
    routeReading,
    routeSlotsLine,
    onOpenTrade,
    disbandBlocker,
    onDisband,
    onClose,
  } = options;

  /**
   * The hover card this sheet's longer rows raise — the same component and the
   * same `info-card` dress the build list and the star chart use, so a clause
   * reads identically wherever a player meets one. One per panel, appended to
   * the body once at construction; `render` puts it away before it rebuilds.
   */
  const info = createInfoCard({ signal: options.signal, className: 'info-card' });
  let showingPreview = false;
  function clearPreview(): void {
    if (!showingPreview) return;
    showingPreview = false;
    options.onPreview?.([]);
  }
  options.signal?.addEventListener('abort', () => {
    releasePreviewPin(document);
    clearPreview();
  }, { once: true });

  /**
   * How many more turns the unit's standing order will take, as an estimate the
   * panel is honest about calling one (hence the `~`).
   *
   * One line, because the arithmetic belongs to the movement evaluator and not
   * to the panel that prints it: `pathTurns` re-walks the stored waypoints
   * through the very `stepCost` the turn change will spend the points with, so
   * the terrain, the mover's abilities and any enemy picket the route slides
   * along are all priced once. The panel used to keep its own copy of that loop,
   * which is exactly the sort of second implementation a new movement rule
   * silently leaves behind. Deriving it rather than storing it on the unit is
   * deliberate; a cached number would be one more thing that can be wrong.
   */
  function turnsRemaining(unit: Unit): number {
    return pathTurns(getGame().state, unit, unit.path ?? []);
  }

  /**
   * "Authority 8/10 → 10/10" — what founding *here* would cost, before it is
   * spent.
   *
   * Entry VIII's pre-decision delta, and the one-evaluator rule doing the work:
   * both halves are `explainAuthority`, once as things stand and once with this
   * very tile handed to it as a prospect, so the projection cannot promise a
   * price the reducer will not charge.
   *
   * Only shown when founding here is actually legal, which is exactly when the
   * Found City button is enabled: a projection for a site the reducer would
   * refuse is a number about a city that will never exist.
   */
  function authorityDelta(unit: Unit): string | null {
    if (!unitDef(unit.type).foundsCity) return null;
    if (foundCityBlocker() !== null) return null;
    const { state } = getGame();
    const tile = getTileAt(state.map, unit.col, unit.row);
    if (!tile) return null;
    const now = meterStanding(explainAuthority(state, unit.ownerId));
    const after = meterStanding(explainAuthority(state, unit.ownerId, { site: tile }));
    return `Authority ${now.cost}/${now.gain} → ${after.cost}/${after.gain}`;
  }

  /**
   * A statistic and its label: the value in the mono face because it is a
   * number, the label in the specimen's mono eyebrow. Hit points go vermilion
   * once the unit is hurt, because a wounded unit is the one fact on this panel
   * that changes what the player should do next.
   */
  /**
   * **A piece's traits, as labelled lines** (Scientific batch S10): the strength
   * list and the range list, each its row's figure, the trait's line and a
   * total, then each trait's rule in the describers' words.
   *
   * A list is printed only when a trait adds a line to it, so a Repeating
   * Crossbow archer shows no strength list (the trait gives none) and still
   * shows its rule. A unit's figures are lists in this game (hard rule 5), so
   * the trait is one labelled line, as terrain or a general is in a fight.
   */
  function traitLedgerNode(ledger: UnitTraitLedger): HTMLElement {
    const block = element('div', 'unit-ledger');
    const list = (heading: string, lines: readonly UnitLedgerLine[]): void => {
      if (lines.length < 2) return;
      block.append(element('p', 'unit-ledger-heading', heading));
      const rows = element('ul', 'unit-ledger-lines');
      lines.forEach((line, index) => {
        const row = element('li', index === 0 ? undefined : 'is-trait');
        row.append(element('span', 'unit-ledger-label', line.label));
        row.append(element('span', 'unit-ledger-figure', index === 0 ? String(line.amount) : signedFigure(line.amount)));
        rows.append(row);
      });
      const total = element('li', 'is-total');
      total.append(element('span', 'unit-ledger-label', 'Total'));
      total.append(element('span', 'unit-ledger-figure', String(foldUnitLedger(lines))));
      rows.append(total);
      block.append(rows);
    };
    list('Strength', ledger.strength);
    if (ledger.range !== null) list('Range', ledger.range);
    for (const words of ledger.words) {
      const line = element('p', 'unit-trait-words');
      line.append(element('span', 'unit-trait-source', words.source));
      const clauses = element('span', 'unit-trait-clauses');
      setDescriptorText(clauses, words.clauses.map((clause) => clause.text).join('; '));
      line.append(clauses);
      block.append(line);
    }
    return block;
  }

  function stat(label: string, value: string, alarm: boolean): HTMLElement {
    const box = element('div', alarm ? 'unit-stat is-alarm' : 'unit-stat');
    box.append(element('span', 'unit-stat-value', value));
    box.append(element('span', 'unit-stat-label', label));
    return box;
  }

  /**
   * A great person's verb, as the hover card says it: what it does, why it
   * cannot be done, and the legacy that attaches whichever way you choose.
   *
   * The legacy is on **both** cards on purpose. It is the half of a recruit that
   * does not depend on the decision — *they served you; their legacy remains* —
   * so a player weighing burst against ground should see it twice and stop
   * weighing it. A `deferred` clause is marked in the words, because a `title`
   * attribute is text the platform draws and cannot be struck through the way
   * the card that dealt this name struck it.
   */
  function verbTitle(
    view: GreatPersonView,
    verb: { verb: string; blocked: string | null; preview: string },
    when: 'now' | 'forever',
  ): string {
    // The verb's own words head the card, stripped for the same reason the
    // legacy below is: a `title` is text the platform draws.
    const lines = [
      verb.blocked ?? `${stripRefs(verb.verb)} · ${view.name} · ${when} — ${verb.preview}`,
    ];
    for (const clause of view.legacy) {
      // **Stripped**: a `title` is text the platform draws, so a keyword's mark
      // would print as brackets. The same clause is drawn as a descriptor on
      // the great person's own card.
      lines.push(`Legacy: ${stripRefs(clause.text)}${clause.deferred ? ' (not built yet)' : ''}`);
    }
    return lines.join('\n');
  }

  /**
   * What this unit can do. One entry per verb, in the order they are offered.
   *
   * Founding is only listed for units that could ever found — `foundsCity` in
   * `data/`, never a comparison against the string "settler" — so a warrior's
   * sheet does not carry a button that will refuse it for the rest of the game.
   */
  function actionsFor(unit: Unit): UnitAction[] {
    const actions: UnitAction[] = [];
    // Read once, at the top, because it decides two things: whether the two
    // verbs are offered at all, and whether the *builder's* rows are.
    const person = greatPerson();

    // **A routed caravan's sheet is its route**, and nothing else.
    //
    // The move verbs are gone on purpose rather than by omission: a caravan
    // carrying a route walks itself (`marchTraders` re-aims it at each end
    // every turn), so Cancel Orders would drop a path the resolution writes
    // straight back, and Sleep would be an order to stand still that the
    // shuttle overrules. Offering either would be the sheet promising control
    // the rules do not give — the opposite of the greyed-Fortify reading, and
    // for the opposite reason: those verbs are not *momentarily* unavailable,
    // they have stopped applying to this piece for as long as it is carrying a
    // route.
    //
    // **Cancel Route is gone too** (ruling, 2026-08-28: "a routed caravan's
    // sheet offers nothing to do"). The command still exists in the reducer —
    // nothing about `cancelRoute` changed — but the sheet stopped offering the
    // button: a piece with a route has nothing left to be told, and the one
    // fact left to say about it is said as a note under the route line
    // (`render`, below), not as a verb here. `onCancelRoute` stays on
    // `UnitPanelOptions` unread by this file, because `main.ts` still wires it
    // and dropping the field would be a change to a file outside this fence.
    // **Every route verb is one link now** (batch R2, `docs/flags.md` item (iii):
    // *"trade routes should be entirely sent/managed on the trade route
    // screen"*). This sheet used to carry three of them — two on a laden cart
    // and one on an idle one — and each was a decision about the *empire's*
    // caravans taken from a sheet about one piece. They live on the Trade sheet
    // now: cancelling is the Running tab's, and hiring is the Recommended tab's
    // Send. What is left here is the door.
    //
    // The row is offered to a caravan whether or not it is carrying a route and
    // whether or not a slot is free — it is a link to a screen, not a thing done
    // to this piece, so it has nothing to be blocked by.
    const route = trades(unitDef(unit.type)) ? routeReading() : null;
    if (trades(unitDef(unit.type)) && onOpenTrade) {
      actions.push({
        label: 'Open the trade sheet',
        // The capacity beside the verb, not only in the hover: a player deciding
        // whether the sheet is worth opening is deciding on this figure.
        note: routeSlotsLine(),
        blocked: null,
        hint: `Every caravan and every partner · ${routeSlotsLine()}`,
        run: onOpenTrade,
      });
    }
    // **A caravan's sheet is its route and the door beside it — routed or not**
    // (R4, 2026-09-09: *"never ask for orders on a trader unit"*). The early
    // return used to be about the *route*, so a cart whose route had ended fell
    // through to the ordinary sheet and was offered the three civilian verbs
    // below — all of them about positioning a piece that is not positioned by
    // hand, on the one row of the roster whose every real verb is on another
    // screen. It is about the piece now: `trades` is asked once, above, and the
    // whole class takes the link.
    //
    // **Disband survives the cut**, and it is the one verb here that is about
    // this wagon rather than about the empire's routes: a cart standing idle
    // costs upkeep, and letting it go is the only thing the Trade sheet cannot
    // do. A routed one still never reaches it — `disbandError` refuses a piece
    // carrying a route, and the sheet has always matched that gate by returning
    // before the row.
    if (trades(unitDef(unit.type))) {
      if (!route) {
        const blocker = disbandBlocker();
        actions.push({
          label: 'Disband',
          blocked: blocker === undefined ? 'No unit selected' : blocker,
          hint: disbandHint(unit),
          run: onDisband,
        });
      }
      return actions;
    }
    if (unitDef(unit.type).foundsCity) {
      // `undefined` means "no unit selected", which cannot happen while a unit
      // is being rendered — but it is a different value from `null` ("no
      // blocker"), and collapsing the two would disable the button for exactly
      // the case it should be enabled in.
      const blocker = foundCityBlocker();
      // The price rides on the button as well as on the sheet: the found-city
      // flow is where the authority is actually spent.
      const price = authorityDelta(unit);
      actions.push({
        label: 'Found City',
        key: 'B',
        blocked: blocker === undefined ? 'No unit selected' : blocker,
        hint: price ? `Found a city here · ${price}` : 'Found a city here',
        run: onFoundCity,
      });
    }
    // Offered to anything that can fight, whether or not it can fortify *now*:
    // unlike Found City, this is a verb the unit will have again next turn, so a
    // button that is merely disabled (and says why) is the honest version.
    if (isCombatant(unitDef(unit.type))) {
      const state = getGame().state;
      const blocker = fortifyBlocker();
      const blocked = blocker === undefined ? 'No unit selected' : blocker;
      // A dug-in unit that woke (an enemy came into sight, it was attacked, or
      // it healed) is still dug in but has no orders (`Unit.dugIn`), so its
      // button is live and reads as the verb again. Pressing it keeps the
      // trench and stops the asking.
      const awake = unit.dugIn === 'awake';
      const dug = isFortified(unit) && !awake;
      // **"+X HP" under the label** (the user, 2026-11-21): what a hurt unit
      // in its trench heals at the end of this turn, from the list the turn
      // phase adds (`healFigure`). Only while it is dug in, and only while it
      // is hurt; "+0 HP" is faint, and the card says why.
      const heal = isFortified(unit) ? healFigure(state, unit) : null;
      // What ends the quiet, said on the card (the rulings of 2026-11-21).
      const waits =
        unit.dugIn === 'untilHealed'
          ? 'It waits here until it is at full health, an enemy comes into sight or it is attacked.'
          : dug
            ? 'It asks for orders again if an enemy comes into sight or attacks it.'
            : undefined;
      actions.push({
        label: dug ? `${signedFigure(fortifyBonus(unit))} fortified` : 'Fortify',
        key: 'F',
        blocked,
        hint: awake
          ? 'Stay dug in, keep the defence bonus and stop asking for orders. An enemy already in sight does not wake it again.'
          : 'Dig in: defence grows each turn the unit stays put. It asks for orders again if an enemy comes into sight or attacks it.',
        ...(heal === null
          ? {}
          : { figure: heal, card: () => healCard(dug ? 'Fortified' : 'Fortify', heal, blocker ?? null, waits) }),
        run: onFortify,
      });
      // **Fortify until healed** (the user, 2026-11-21), beside Fortify. Listed
      // for a hurt unit, and for one already waiting so its state shows, like
      // "Sleeping". Greyed with `fortifyUntilHealedError`'s own sentence when
      // the order cannot be given now, Fortify's reading.
      const hurt = healFigure(state, unit);
      const waiting = unit.dugIn === 'untilHealed';
      if (hurt !== null || waiting) {
        const untilBlocker = fortifyUntilHealedBlocker();
        // The second sentence is the brief's: a unit that heals nothing this
        // turn still waits, and the title says so with the reason.
        const nothing =
          hurt !== null && hurt.reason !== null
            ? `\nThis turn it heals nothing. ${hurt.reason} It waits all the same.`
            : '';
        actions.push({
          label: waiting ? 'Fortified until healed' : 'Fortify until healed',
          key: 'U',
          blocked: untilBlocker === undefined ? 'No unit selected' : untilBlocker,
          hint: `Dig in here and stop asking for orders until the unit is at full health.${nothing}`,
          run: onFortifyUntilHealed,
        });
      }
    }
    // Fortify's civilian half, and it sits in Fortify's slot for that reason:
    // the two are the same gesture ("stay here, stop asking") worn by the two
    // halves of the roster, they are mutually exclusive by `sleepError` and
    // `fortifyError`, and a sheet that offered both to anybody would be a sheet
    // asking the player to know which one their piece is allowed. Listed for
    // every civilian whether or not it can sleep *now*, which is Fortify's
    // reading exactly: "already asleep" is a state worth showing, not a row
    // worth hiding.
    if (isCivilian(unitDef(unit.type))) {
      const blocker = sleepBlocker();
      actions.push({
        label: unit.sleeping === true ? 'Sleeping 💤' : 'Sleep',
        key: 'Z',
        blocked: blocker === undefined ? 'No unit selected' : blocker,
        hint: 'Sleep here — stops blocking End Turn until enemies come near',
        run: onSleep,
      });
    }
    // The ranging order (2026-08-30): every combatant and the scout, whether
    // or not it can set out *now* — Fortify's reading, and the same
    // kind-not-name test the reducer refuses with (`autoExploreError`), so the
    // row and the refusal cannot disagree. A toggle rather than a pair of
    // verbs: while the piece is ranging, the same slot reads Stop.
    if (isCombatant(unitDef(unit.type)) || isExplorer(unitDef(unit.type))) {
      const blocker = autoExploreBlocker();
      const ranging = unit.autoExplore === true;
      actions.push({
        label: ranging ? 'Stop exploring' : 'Auto-explore',
        blocked: blocker === undefined ? 'No unit selected' : blocker,
        hint: ranging
          ? 'Call the piece back — it stands where it is, awaiting orders'
          : 'Seek out unexplored land until there is none',
        run: onAutoExplore,
      });
    }
    // Offered to every unit, not only combatants or builders: any piece with
    // moves left can be told to sit this turn out. Not Fortify's cousin —
    // fortifying is a standing order the reducer grants a bonus for, skipping
    // is silence the interface keeps to itself (`controls.ts`'s `skipUnit`
    // docblock) — so both are always separate rows rather than one verb
    // wearing two labels.
    {
      const blocker = skipBlocker();
      const skipped = isUnitSkipped();
      actions.push({
        label: skipped ? 'Waiting This Turn' : 'Skip Turn',
        key: 'Space',
        blocked: blocker === undefined ? 'No unit selected' : blocker,
        hint: 'Do nothing this turn — stops asking to be ordered',
        run: onSkip,
      });
    }
    // The builder's verbs, one per improvement a spade can lay here.
    //
    // Which rows are here and which are greyed is `improvementOptionsFor`'s
    // rule (`controls.ts`), not this panel's. A row is listed when the ground
    // takes it and the empire has unlocked it, and it is greyed with the
    // reducer's own refusal when the worker has no charges or no movement left.
    // A worker in a town gets no spade rows at all, and this loop writing
    // nothing is that answer.
    //
    // The label carries the change to the hex's yield, all six voices, from the
    // hex's own fold with the work in place (`explainImprovementPreview`). So a
    // charge is spent against a number rather than against a hope. A greyed row
    // carries it too: every listed row is one the ground takes, so the figure
    // is one the empire can collect. The hover card (`improvementCard`) prints
    // the hex's whole breakdown once the work stands, and the refusal under it.
    // The rows are shown only to a piece whose charges are for building
    // (`buildsImprovements`, tidy batch Z1). A great person, a prophet, an
    // apostle, an inquisitor and an augur all carry charges, but each spends
    // them on an act of its own, and the reducer refuses them every verb in
    // this block. So their sheets show no improvement rows and no axe. Before
    // Z1 this test named the pieces one by one and missed the apostle, whose
    // sheet offered farms the build command then took.
    /**
     * Who is ever offered the survey row: the same pieces `prospectError` will
     * accept — a worker, or the empire's eyes. A piece whose charges buy some
     * other act is not offered it, as the improvement rows one line down.
     */
    const canSurvey = buildsImprovements(unit) || isExplorer(unitDef(unit.type));
    if (buildsImprovements(unit)) {
      const { repair, builds } = workerImprovementRows(getGame().state, unit, improvementOptions());
      if (repair) {
        const blocked = repairImprovementBlocker();
        actions.push({
          label: `Repair ${improvementDef(repair).name}`,
          blocked: blocked === undefined ? 'No unit selected' : blocked,
          hint: 'Restore this work. Uses the remaining movement and costs no charge.',
          run: onRepairImprovement,
        });
      }
      for (const option of builds) {
        const delta = yieldDeltaNodes(option.delta);
        let label: string | DocumentFragment = option.name;
        if (delta) {
          const row = document.createDocumentFragment();
          row.append(document.createTextNode(`${option.name} `), delta);
          label = row;
        }
        actions.push({
          label,
          blocked: option.blocked,
          hint: improvementHint(option),
          preview: improvementDef(option.id).showBuildSites
            ? () => improvementSites(getGame().state, unit.ownerId, option.id) : undefined,
          card: () => improvementCard(unit, option),
          run: () => onBuildImprovement(option.id),
        });
      }
      for (const id of IMPROVEMENT_IDS) {
        const def = improvementDef(id);
        if (!def.showBuildSites || builds.some(option => option.id === id) ||
            !improvementOpenTo(getGame().state, unit.ownerId, id)) continue;
        // The row's whole job is its preview, so a click pins the rings on the
        // map: the player has to move the pointer off the row to read them. An
        // empty list greys the row with the reason (`findSitesRow`). The worker
        // stands where the work is refused whenever this row is shown, so its
        // card says why, in the rules' own sentence.
        const row = findSitesRow(getGame().state, unit.ownerId, id, unit);
        actions.push({
          label: row.label,
          blocked: row.blocked,
          hint: row.hint,
          card: () => sitesCard(row, def.name),
          preview: row.blocked === null ? () => improvementSites(getGame().state, unit.ownerId, id) : undefined,
          pin: `${unit.id}:find:${id}`,
        });
      }
      // The axe sits beside the improvements because it is the same worker
      // spending the same charge — but it is one row rather than six, and it is
      // *greyed* rather than hidden when the ground refuses. That is Fortify's
      // reading and it is deliberate: "there is no forest here" is a fact about
      // this hex this turn, and the worker will be standing somewhere else
      // tomorrow. Hiding it would make the verb something a player has to
      // discover by wandering into a wood.
      //
      // The payout rides on the label whenever there is one to quote, greyed row
      // included, for the reason a greyed Mine still quotes its 2⚙: the number
      // is the argument.
      const chop = chopPreview();
      const chopBlocked = chopBlocker();
      actions.push({
        label: chop ? chopLabel(chop.production) : 'Chop',
        blocked: chopBlocked === undefined ? 'No unit selected' : chopBlocked,
        // The completion rides on the end of the hint when there is one, because
        // "this chop finishes the granary" is a different decision from "this
        // chop pays twenty hammers" — it is the argument, and it is why the
        // clause is loud (`!`) rather than parenthetical. `chop.label` carries
        // the figure now, in `chopBaseFor`'s own words, so a tech-scaled chop
        // says *why* it pays more than the roster's raw number rather than
        // only quoting the folded total.
        hint: chop
          ? `Spend a charge: clear this tile · ${chop.label} → ${chop.cityName}` +
            (chop.completes ? ` · completes ${chop.completes}!` : '')
          : 'Spend a charge: clear the feature on this tile',
        title: techHoverTitle(chopTechName(), chopBlocked ?? null),
        run: onChop,
      });
      // Taking one back off, and this row follows the *improvements'* reading
      // rather than the axe's: it is shown only when there is something under
      // the worker to name. A "Remove" button on bare ground would be a verb
      // with no object — the label's whole job is to say which thing is about to
      // go — and every other refusal (somebody else's borders, a spent worker)
      // greys the row with the reducer's own sentence instead, because those are
      // arguments about a farm the player can see.
      const removing = removeImprovementName();
      if (removing) {
        const removeBlocked = removeImprovementBlocker();
        actions.push({
          label: `Remove ${removing}`,
          blocked: removeBlocked === undefined ? 'No unit selected' : removeBlocked,
          hint: `Spend the turn: take the ${removing.toLowerCase()} off this tile, leaving bare ground`,
          run: onRemoveImprovement,
        });
      }
    }
    /**
     * The survey, and it is **outside** the builder block on purpose: a scout
     * reads a hillside as well as a worker does (`prospectError` asks
     * `buildsImprovements || isExplorer`, of the data and never of a type name), so a row
     * gated on being a builder would have hidden half the act.
     *
     * *Greyed* rather than hidden when the ground refuses, which is the axe's
     * reading and Fortify's before it: "this is not a hill" is a fact about this
     * hex this turn, and the piece will be standing somewhere else tomorrow.
     * Hiding it would make the verb something a player discovers by wandering
     * onto high ground.
     *
     * No payout on the label, unlike the axe's, and that is the act itself
     * rather than an omission: what a survey buys is an *answer*, and a label
     * that quoted the assay would be advertising the consolation prize as the
     * reason to spend the turn.
     */
    if (canSurvey) {
      const prospectBlocked = prospectBlocker();
      actions.push({
        label: 'Survey',
        blocked: prospectBlocked === undefined ? 'No unit selected' : prospectBlocked,
        hint: 'Spend the turn: ask this hill what is under it',
        title: techHoverTitle(prospectTechName(), prospectBlocked ?? null),
        run: onProspect,
      });
    }
    // The prophet's four verbs, in the order a player meets them: the one that
    // founds first, then the two that spend a charge on the faith it founded,
    // then the one that takes a draft back. Every one of them is offered and
    // merely *greyed* when the rules refuse it — Fortify's reading rather than
    // the improvements' — because all four are facts about the empire's religion
    // rather than about this hex, and a row that vanished would be a verb a
    // player only discovers by standing somewhere else.
    //
    // The rite over the realm left the prophet on 2026-11-26: the great rite
    // needs no prophet and is started from the Faith sheet. The
    // **inquisitor** and the **apostle** share this block
    // rather than opening ones of their own: their acts carry the same
    // greyable, blocker-bearing row a prophet's deeds do (`ProphetVerb`), and
    // `prophetRows` is what answers for all three.
    if (isProphet(unit) || isApostle(unit) || isInquisitor(unit)) {
      for (const row of prophetRows()) {
        actions.push({
          label: row.name,
          blocked: row.blocked,
          hint: row.says,
          // Proclaim and Purge raise a card, and it is the rite card's argument
          // exactly: the other rows are one legible act each ("found your
          // religion here"), and these two reach a whole region out of the whole
          // piece. A sentence that long has to be readable somewhere the row's
          // width does not clip it.
          card:
            row.verb === 'proclaim' || row.verb === 'purge' || row.verb === 'buildMission'
              ? () => prophetCard(row)
              : undefined,
          preview: row.previewCells,
          run: () => onProphetAct(row.verb),
        });
      }
    }
    // The great person's two verbs, and they are **two** rather than a list for
    // the reason the augur's Consecrate is one: the family decides *which* act
    // and *which* work (`greatPersonActAt`, `workOf`), so the player is choosing
    // between the burst and the ground rather than between five gifts. That
    // choice is the whole of what a recruit puts to you (`docs/great-people.md`)
    // — which is why both rows carry the number they would pay and the town or
    // the hex it would land on, and why neither is ever hidden: "your nearest
    // city is three hexes away" is a fact about where the piece is standing this
    // turn, not a verb it will never have.
    //
    // **The labels are the family's own two verbs** (the user, 2026-09-09:
    // `Act` and `Work` were *"not informative enough"*). They used to be those
    // two words and nothing else, on the argument that the simulation named no
    // verb per family and the interface must not invent a vocabulary the rules
    // do not have. The answer was not to invent one here but to *write it down*
    // where every other player-facing word lives — the family's data row — so a
    // scholar now offers `Write a Treatise` and `Found an Academy`, the same
    // two words the ceremony and the Compendium print. No literal in this file.
    //
    // `stripRefs`, because a button is a thing that acts when it is pressed and
    // the keyword ruling keeps links to descriptors.
    if (person) {
      actions.push({
        label: stripRefs(person.act.verb),
        blocked: person.act.blocked,
        hint: `Spend ${person.name} now — ${person.act.preview}`,
        title: verbTitle(person, person.act, 'now'),
        run: onGreatPersonAct,
      });
      actions.push({
        label: stripRefs(person.work.verb),
        blocked: person.work.blocked,
        hint: `Spend ${person.name} here, forever — ${person.work.preview}`,
        title: verbTitle(person, person.work, 'forever'),
        run: onGreatPersonWork,
      });
    }
    // Pillage is offered to anything that can fight, and merely *disabled* when
    // there is nothing here to burn — Fortify's reading rather than the
    // improvements' one, because "there is nothing to pillage" is a fact about
    // this hex this turn, and a soldier will meet the verb again tomorrow.
    // No hotkey in v1: the actions panel is the whole of it.
    if (unitDef(unit.type).category === 'military') {
      const blocker = pillageBlocker();
      actions.push({
        label: 'Pillage',
        blocked: blocker === undefined ? 'No unit selected' : blocker,
        hint: 'Burn the improvement here and take the salvage',
        run: onPillage,
      });
    }
    // Only offered while there is something to cancel: a permanently disabled
    // "Cancel Orders" on every unit that has never been given one would be a
    // button that means nothing, exactly as Found City is on a warrior. The
    // label is the plural the Orders line above uses, so the button reads as the
    // answer to that line rather than as a verb about something else.
    if (unit.path && unit.path.length > 0) {
      const blocker = cancelOrderBlocker();
      actions.push({
        label: 'Cancel Orders',
        blocked: blocker === undefined ? 'No unit selected' : blocker,
        hint: 'Stop here and forget the rest of the route',
        run: onCancelOrder,
      });
    }
    // **Last, always, and on every sheet.** The one verb here that cannot be
    // undone goes at the bottom, below everything a player came to this sheet
    // to do, so nothing they reach for by muscle memory sits under the pointer
    // on the way to it. It is offered rather than hidden for Fortify's reason:
    // every refusal `disbandError` can give is temporary (your turn is over;
    // end the route first), and the row is where a player learns that a piece
    // costs something to keep — the figure is in the hint.
    //
    // A **routed** caravan's sheet does not reach here at all (the early return
    // above: "a routed caravan's sheet is its route and nothing else"), which
    // matches the gate exactly — a piece carrying a route may not be let go
    // until the Trade screen has ended it.
    {
      const blocker = disbandBlocker();
      actions.push({
        label: 'Disband',
        blocked: blocker === undefined ? 'No unit selected' : blocker,
        hint: disbandHint(unit),
        run: onDisband,
      });
    }
    return actions;
  }

  /**
   * What a rite *is*, on the card that rises beside the row.
   *
   * Five names on an augur's sheet with nothing but their titles was the
   * playtest's complaint (user, 2026-08-27), and it is the same complaint the
   * build list answered with a hover card: a player deciding how to spend three
   * charges is comparing five things they cannot read.
   *
   * Every word comes from the simulation and none is written here:
   *
   *   · **what it does now** — `RiteOption.preview`, the reducer's own targeted
   *     sentence ("+1 pop to Uruk"), so the card promises exactly the number the
   *     command will pay and names the town it will land in.
   *   · **what it leaves behind** — `describeCard`, the one function that turns
   *     a `CardEffect` into words, which is why a rite and a belief and an Order
   *     read identically. A UI copy of the effect text would be the second
   *     description this codebase spends whole modules avoiding.
   *   · **the flavour**, last and in the flavour's own voice.
   *
   * **No duration line**, and that is the one place this card differs from the
   * Religion screen's reference. A clause is an ordinary `CardEffect` and knows
   * nothing about the rite it hangs on, so that screen has to print
   * `RiteDef.duration` beside the clauses or it promises Omen Reading's science
   * for ever — but `ritePreview` already ends with "20 turns of blessing", and a
   * card that said the number twice on six lines would be the city panel's
   * doubled Empire row in miniature.
   *
   * A rite has **no price** to print. It is not bought — the augur is, once, out
   * of the faith bank (`purchase.exclusive`), and a rite spends one of the three
   * charges that came with the piece. So the card says what the charge buys and
   * the sheet's own Charges line says how many are left; a coin figure here
   * would be inventing a bank.
   */
  /**
   * What a prophet's charge would do, on the card that rises beside the row.
   *
   * `riteCard`'s shape one piece over, and the same rule: every word comes from
   * the simulation. `ProphetRow.says` is `proclaimSays`' sentence — the reducer's
   * own numbers, and the towns themselves once `proclaimPreview` lands — so this
   * only prints it; a UI copy of "sixty pressure is about six citizens" would be
   * the second description of a rule this codebase spends whole modules
   * avoiding.
   *
   * The price line is the one thing on the card that is not about the act, and
   * it is here for the rite card's reason: this is the screen where a player
   * decides what to do with the most expensive piece a faith buys, and the row
   * itself now spends its whole width on what the act *does*. It is
   * `ProphetRow.cost` rather than a sentence written here, because the price is
   * one word for the whole agent (Entry LVIII) and the sheet is the one surface
   * that has to say it before the piece is spent.
   */
  function prophetCard(row: ProphetRow): Node {
    const card = element('div', 'unit-card');
    card.append(element('h4', 'unit-card-title', row.name));
    card.append(element('p', 'unit-card-payoff', row.says));
    card.append(element('p', 'unit-card-clause', row.cost));
    if (row.blocked !== null) card.append(element('p', 'unit-card-blocked wanting', row.blocked));
    return card;
  }

  /**
   * What a build would make of this hex, on the card that rises beside its row
   * (batch W1, `docs/flags.md` item (lllllll)). The user, 2026-11-11:
   * *"please have the tooltip show the proper yields"*.
   *
   * Every figure is the simulation's:
   *
   *   - **the change**, `ImprovementOption.delta`, which is the label's figure;
   *   - **the hex once the work stands**, the fold of `ImprovementOption.lines`,
   *     and those lines under it. Both are printed by the board's own hover card
   *     printers (`tileYieldNodes`, `tileYieldLineNodes`), so this card says
   *     what that hover card will say after the build. A belief or an Order
   *     that pays on the hex has a line of its own, under its own name;
   *   - **what it spends**, `workChargeWords`.
   *
   * A greyed row's refusal is the last line, as on a prophet's card, so the
   * row raises this card rather than `refusalCard`.
   */
  /**
   * The card of a "Find … sites" row: why the worker's own hex refuses the work
   * (a refusal, so in the refusal ink), each town's sites with the nearest town
   * first, then how to pin the rings. An empty list ends with the row's own
   * refusal instead, so this card stands in for `refusalCard` on a greyed row.
   */
  function sitesCard(row: FindSitesRow, name: string): Node {
    const card = element('div', 'unit-card');
    card.append(element('h4', 'unit-card-title', `${name} sites`));
    if (row.here !== null) card.append(element('p', 'unit-card-blocked wanting', `This hex: ${row.here}`));
    for (const town of row.towns) card.append(element('p', 'unit-card-clause', `${town.name}: ${town.words}`));
    if (row.blocked === null) card.append(element('p', 'unit-card-clause', row.hint));
    else card.append(element('p', 'unit-card-blocked wanting', row.blocked));
    return card;
  }

  function improvementCard(unit: Unit, option: ImprovementOption): Node {
    const state = getGame().state;
    const card = element('div', 'unit-card');
    card.append(element('h4', 'unit-card-title', option.name));
    const payoff = element('p', 'unit-card-payoff');
    setYieldText(payoff, improvementChangeWords(option.delta));
    card.append(payoff);
    const tile = getTileAt(state.map, unit.col, unit.row);
    if (tile) {
      const figures = tileYieldNodes(state, unit.ownerId, tile, option.lines);
      const total = element(
        'p',
        'unit-card-clause',
        figures.length === 0 ? 'Then this hex yields nothing' : 'Then this hex yields ',
      );
      total.append(...figures);
      card.append(total);
      const rows = tileYieldLineNodes(state, unit.ownerId, tile, option.lines);
      if (rows.length > 0) {
        const lines = element('ul', 'yield-lines');
        lines.append(...rows);
        card.append(lines);
      }
    }
    card.append(element('p', 'unit-card-clause', workChargeWords(option.charges)));
    if (option.blocked !== null) card.append(element('p', 'unit-card-blocked wanting', option.blocked));
    return card;
  }

  /**
   * What a route pays, line by line, on the card that rises beside it.
   *
   * The rite card's shape one subject over, and the same rule: every word comes
   * from the simulation. `RouteYieldLine.source` is already the sentence
   * `explainRouteYield` labels each line with ("Caravan from Uruk · 3
   * buildings"), so this only prints them — a UI copy of "one food per library"
   * would be the second description of the ruling this codebase spends whole
   * modules avoiding.
   *
   * The **slots** line is the one thing on the card that is not about this
   * route: it is what the route is spending, and this is the screen where a
   * player decides whether to keep spending it.
   */
  function routeCard(route: RouteReading): Node {
    const card = element('div', 'unit-card');
    card.append(element('h4', 'unit-card-title', `${route.fromName} ⇄ ${route.toName}`));
    const payoff = element('p', 'unit-card-payoff');
    // Pays the **destination** (2026-08-27: the origin's buildings set the
    // figure, the destination banks it) — "+3🌾 +2⚙ to Nippur". A route ending
    // abroad turns the preposition round (2026-09-03): the figures are what this
    // empire takes *from* the crossing, and the partner banks a coin of its own.
    setYieldText(
      payoff,
      route.foreign
        ? `${route.figures} from ${route.toName}`
        : `${route.figures} to ${route.toName}`,
    );
    card.append(payoff);
    for (const line of route.lines) {
      const clause = element('p', 'unit-card-clause');
      // A descriptor, like the rite card's lines above it: a route's source
      // labels come out of the simulation and may one day name a building, and
      // a `setYieldText` here would print the mark's brackets on the day one
      // does. Bold only — a hover card takes no pointer.
      setDescriptorText(
        clause,
        `${line.source} · ${DELTA_KEYS.filter((key) => line[key] !== 0)
          .map((key) => `${signedFigure(line[key])}${YIELD_GLYPH[key]}`)
          .join(' ')}`,
        { linked: false },
      );
      card.append(clause);
    }
    card.append(element('p', 'unit-card-clause', routeSlotsLine()));
    return card;
  }

  /**
   * The generic hover card for a greyed row with no richer card of its own —
   * `renderActions`' fallback. A rite's or a proclaim's card already folds its
   * `blocked` line in at the end (`riteCard`, `prophetCard`), so this is never
   * layered on top of one of those; it is what every plainer verb — an
   * improvement, the axe, Consecrate, a great person's Act or Work, Pillage,
   * Cancel Orders — raises once refused.
   */
  /**
   * The Fortify button's card while the unit is dug in and hurt: what it heals
   * at the end of this turn, line by line, then the row's refusal if it has one.
   *
   * Every figure is `healFigure`'s, which is the fold the `healUnits` phase
   * adds, and every label is the simulation's (`explainUnitHeal`). A unit that
   * heals nothing gets `unitHealRefusal`'s sentence in place of the lines.
   * `waits` is the extra sentence for a unit waiting to heal.
   */
  function healCard(title: string, heal: HealFigure, blocked: string | null, waits?: string): Node {
    const card = element('div', 'unit-card');
    card.append(element('h4', 'unit-card-title', title));
    card.append(element('p', 'unit-card-payoff', `${heal.text} at the end of this turn`));
    if (heal.reason !== null) card.append(element('p', 'unit-card-clause', heal.reason));
    for (const line of heal.lines) {
      // Stripped: a card's display label is plain text here, as on every
      // other card this sheet raises.
      card.append(element('p', 'unit-card-clause', `${stripRefs(line.label)} ${signedFigure(line.amount)}`));
    }
    if (waits !== undefined) card.append(element('p', 'unit-card-clause', waits));
    if (blocked !== null) card.append(element('p', 'unit-card-blocked wanting', blocked));
    return card;
  }

  function refusalCard(text: string): Node {
    const card = element('div', 'unit-card');
    card.append(element('h4', 'unit-card-title', 'Why not'));
    // `wanting` beside the class, and the class no longer carries its own ink:
    // a refusal on this sheet says the same thing as a refusal in the city queue
    // or under a star — "you have not got X" — and the user's ruling of
    // 2026-09-08 is that all of them read alike. `unit-card-blocked` keeps only
    // the layout it always owned.
    card.append(element('p', 'unit-card-blocked wanting', text));
    return card;
  }

  function renderActions(unit: Unit): HTMLElement {
    const box = element('div', 'unit-actions');
    box.append(element('h3', undefined, 'Actions'));
    const actions = actionsFor(unit);
    if (actions.length === 0) {
      box.append(element('p', 'hint', 'Nothing to do but move, for now.'));
      return box;
    }

    for (const action of actions) {
      const button = element('button', 'btn btn-second unit-action');
      button.type = 'button';
      button.disabled = action.blocked !== null;
      const label = element('span', action.figure ? 'unit-action-label has-figure' : 'unit-action-label');
      if (typeof action.label === 'string') label.textContent = action.label;
      else label.append(action.label);
      // The short second line under the label: the Fortify button's "+X HP".
      if (action.figure) {
        label.append(
          element('span', action.figure.faint ? 'unit-action-figure is-faint' : 'unit-action-figure', action.figure.text),
        );
      }
      button.append(label);
      if (action.note) button.append(element('span', 'unit-action-note', action.note));
      if (action.key) button.append(element('kbd', 'unit-action-key', action.key));
      // The hover, in one of two instruments and never both (ruling,
      // 2026-08-28: "a refusal should appear only on hover, and in a custom
      // hover card" — not the native `title`, which arrives a second late and
      // cannot rule a clause list, and not the paragraph this sheet used to
      // print under a greyed row). A blocked row always raises a card — its
      // own, if it has one, `refusalCard` otherwise — and carries no `title`
      // to double it. A live row raises its card if it has one, and otherwise
      // wears its `title` or its hint. Since batch W1 a live row with a card
      // carries no `title` either: the improvement rows and a prophet's
      // Proclaim and Purge each showed a native tooltip on top of the card.
      if (action.blocked !== null) {
        info.bind(button, action.card ?? (() => refusalCard(action.blocked!)));
      } else if (action.card) {
        info.bind(button, action.card);
      } else {
        button.title = action.title ?? action.hint;
      }
      if (action.preview && options.onPreview) {
        const read = action.preview;
        // A greyed row cannot be clicked, so it cannot hold a pin.
        const pin = action.pin !== undefined && action.blocked === null ? action.pin : undefined;
        if (pin !== undefined) builtPins.push(pin);
        bindActionPreview(button, () => {
          showingPreview = true;
          options.onPreview!(read());
        }, clearPreview, pin === undefined ? undefined : { key: pin, panel: container });
      }
      if (action.run) button.addEventListener('click', action.run);
      box.append(button);
    }
    return box;
  }

  /** The pin keys of the rows the last `draw` bound. */
  let builtPins: string[] = [];

  /**
   * Draws the sheet again. A pinned preview survives this when its row is
   * drawn again for the same unit: the new row takes the pin over and shows
   * the cells from the state as it is now. Otherwise the pin comes down, which
   * is how another unit selected, the sheet closing, or the row going away
   * (the worker now stands on a site, so the row is a build row) clears it.
   */
  function render(): void {
    const pinned = pinnedPreviewKey(document);
    if (pinned === null) clearPreview();
    builtPins = [];
    draw();
    if (pinned !== null && !builtPins.includes(pinned)) releasePreviewPin(document);
  }

  function draw(): void {
    const unit = getUnit();
    // The panel tears its DOM down and builds it again, which takes the anchor
    // out from under an open card with no `pointerleave` to follow — the city
    // panel's reason exactly (`infoCard.ts`).
    info.hide();
    container.replaceChildren();
    container.hidden = unit === null;
    if (!unit) return;

    const def = unitDef(unit.type);
    const owner = getGame().state.players[unit.ownerId];
    const whose = seatName(getGame().state, unit.ownerId);
    // The accent is the owner's colour, the same hex the seat chip and the city
    // banner wear. Only ever your own unit is selectable, so in practice this is
    // "your colour" — but it is read from the unit, not assumed.
    container.style.setProperty('--unit-color', owner?.color ?? 'var(--ink)');

    // A great person is the one piece on the board whose *name* is the thing
    // worth printing: every other sheet is headed by a type ("Warrior",
    // "Settler") because one warrior is every warrior, and there is exactly one
    // Archimedes in the world (`state.recruited`). So the roster's name takes
    // the heading and the family takes the line under it, where the owner's name
    // sits for everybody else — the family being what decides both verbs, and
    // therefore the one fact about the piece a player has to read before
    // pressing anything.
    const person = greatPerson();
    // **A ranked piece says so under its name** (batch WC3): "Veteran · Rome",
    // with the rank's own chevrons in front, the mark the board's badge carries
    // at its corner. The great person's family takes the same place for the
    // same reason, and the two never meet: a great person is a civilian and
    // never earns a rank.
    const rank = rankOf(unit);
    const header = element('div', 'unit-header');
    const title = element('div', 'unit-title');
    // **A line trait after the type's name** (Scientific batch S10): "Catapult ·
    // Onager". The type keeps its name, because the trait changes no row; the
    // trait is set in the charter sepia, because a charter technology gave it.
    const traits = person ? null : unitTraitLedger(getGame().state, unit);
    const heading = element('h2', undefined, person ? person.name : def.name);
    if (traits !== null) {
      for (const words of traits.words) heading.append(element('span', 'unit-trait', ` · ${words.name}`));
    }
    title.append(heading);
    const ownerLine = element(
      'span',
      'unit-owner',
      person ? `${person.family} · ${whose}` : rank !== null ? `${rankName(rank)} · ${whose}` : whose,
    );
    if (!person && rank !== null) {
      const mark = element('span', 'unit-rank-mark');
      mark.setAttribute('aria-hidden', 'true');
      mark.style.setProperty('--rank-mark', `url("${rankMarkDataUri(rank)}")`);
      ownerLine.prepend(mark);
    }
    title.append(ownerLine);
    header.append(title);

    const close = element('button', 'city-close', '×');
    close.type = 'button';
    close.title = 'Deselect (Esc)';
    close.addEventListener('click', onClose);
    header.append(close);
    container.append(header);

    const stats = element('div', 'unit-stats');
    // The **piece's** maximum, stamp and all — see `unitMaxHp`. A veteran shown
    // against the roster's sheet reads as wounded at full health.
    const healthBonus = unitHealthBonus(getGame().state, unit.ownerId);
    const maxHp = unitMaxHp(unit, healthBonus);
    const hp = unitHp(unit, healthBonus);
    stats.append(stat('Health', `${hp}/${maxHp}`, hp < maxHp));
    stats.append(
      stat('Moves', `${unit.movesLeft}/${def.movement}`, unit.movesLeft <= 0),
    );
    // Charges, and only for things that have them — the same rule the fighting
    // numbers below follow, and for the same reason: a warrior's sheet must not
    // carry a "0 charges" that reads as a statistic rather than as "this is not
    // a builder". It is the *scarcest* thing about a worker (three of them, and
    // then the piece is gone), so it sits with health and movement rather than
    // being left to be inferred from how many buttons the actions list has.
    if (isBuilder(unit)) {
      const left = chargesLeft(unit);
      // The same field, two vocabularies: a worker's charges are spadework and
      // an augur's are **rites** (`UnitDef.consecrates` is the marker, not the
      // type's name). One line rather than two blocks, because it is one number
      // — the scarcest thing about either piece.
      // The same field, **four** vocabularies now: a worker's charges are
      // spadework, an augur's are rites, a prophet's are *ministries* — the four
      // things one charge does to a faith — and a great person's is the one
      // thing they are, spent on the act or on the work and then gone.
      const ministry = isProphet(unit) || isInquisitor(unit);
      const label = person ? 'Service' : ministry ? 'Ministry' : 'Charges';
      const mark = person ? '✦' : ministry ? '☩' : '⚒';
      stats.append(stat(label, `${mark} ${left}/${def.charges ?? left}`, left <= 1));
    }
    // The fighting numbers, and only for things that fight: a settler's sheet
    // does not carry a strength of zero, which would read as a statistic rather
    // than as "this is not a soldier".
    if (isCombatant(def)) {
      // With a trait, the figure is the fold of the strength list below it, so
      // the box and the list cannot disagree (rule 5). Without one, the row's.
      const strength = traits === null ? def.combatStrength : foldUnitLedger(traits.strength);
      stats.append(stat('Strength', String(strength), false));
      if (isRanged(def)) {
        // The reach a ranged attack measures: the row's range and what the
        // empire's cards add (`combat.ts` measures it the same way). With a
        // trait it is the fold of the range list, which comes to the same.
        const range =
          traits !== null && traits.range !== null
            ? foldUnitLedger(traits.range)
            : (def.range ?? 0) + cardUnitStat(getGame().state, unit, 'range');
        stats.append(stat('Ranged', `${def.rangedStrength} · ${range}⌖`, false));
      }
      // **Experience**, toward the next rank (batch WC3): "5/10" is five earned
      // of the ten Elite needs, and a piece at the top rank shows what it has
      // with nothing over it. Every fighting piece carries it, at nought too,
      // so a player meets the system before the first promotion. The rank's
      // own strength is in the notes below, beside the trench's.
      const box = stat('Experience', experienceFigure(unit), false);
      box.title =
        'Experience from fights. A unit becomes a Veteran and then Elite, and each rank adds ' +
        'strength in every fight. Fights with barbarians only take a unit as far as Veteran.';
      stats.append(box);
    }
    container.append(stats);
    if (traits !== null) container.append(traitLedgerNode(traits));

    // The epigram: one line, the roster's own, in the display italic the offer
    // card set it in. It is *flavour* and it is here anyway, because it is the
    // only thing on this sheet that says who the piece was — and a player who
    // took Archimedes over Hypatia three turns ago has forgotten which is which.
    // **Labelled**, for the Compendium's stated reason (copy pass, 2026-08-28):
    // the Act and Work rows below it are two exact promises in the same column,
    // and an unlabelled sentence above them reads as a third.
    if (person && person.epigram.length > 0) {
      const line = element('p', 'unit-epigram');
      line.append(element('span', 'flavor-label', 'Flavour'));
      line.append(document.createTextNode(person.epigram));
      container.append(line);
    }

    // The standing states a player has to know before ordering anything.
    // Fortification first: it is the one they chose.
    const notes: string[] = [];
    // What the piece costs to keep, on every sheet including the ones that cost
    // nothing (`upkeepNote`'s three sentences). It leads the notes because it is
    // the only one that is true every turn whatever the player does — the rest
    // of this list is states the piece is passing through.
    notes.push(upkeepNote(unit));
    if (isFortified(unit)) {
      // What the dug-in unit does about orders, said beside the trench
      // (`Unit.dugIn`): waiting to heal, or awake and asking with the bonus kept.
      const order =
        unit.dugIn === 'untilHealed'
          ? ' until healed'
          : unit.dugIn === 'awake'
            ? ' · awaiting orders'
            : '';
      notes.push(`${signedFigure(fortifyBonus(unit))} fortified${order}`);
    }
    // The rank's strength, the trench's sentence one fact over: what the piece
    // brings to every fight on top of its own strength (batch WC3).
    const ranked = rankNote(unit);
    if (ranked !== null) notes.push(ranked);
    // Beside fortification and for its reason: a standing state the player chose
    // and would otherwise have to infer from the button's label. The mark is the
    // same one the button wears, so the sheet says one thing twice rather than
    // two things once.
    if (unit.sleeping === true) notes.push('Sleeping 💤');
    // The routed caravan's precedent one verb over: a standing state the
    // player chose, said in the same breath the toggle's Stop row implies it.
    if (unit.autoExplore === true) notes.push('Exploring.');
    // A board fact the player cannot see by looking, and the one rule that
    // turns a neighbouring enemy into a *cost*: stepping to another hex that
    // same piece also touches costs one extra movement point (Entry XXV, the toll of
    // 2026-08-28). Said here
    // rather than left to be discovered by losing a march to it — walking away
    // is still free, and that is the half the sentence is warning about.
    if (inZoneOfControl(getGame().state, unit)) {
      notes.push("In an enemy's zone of control — steps alongside it cost one more");
    }
    // A view-only note for a view-only state: the sim has no idea this unit
    // was skipped (see `controls.ts`), so this is the one place it is said.
    if (isUnitSkipped()) notes.push('Waiting this turn');
    if (unit.hasAttacked) notes.push('Has attacked');
    // What this settler's city would cost the empire's writ, quoted before the
    // spade goes in. Nothing at all for anything that cannot found, or standing
    // anywhere the reducer would refuse.
    const price = authorityDelta(unit);
    if (price) notes.push(price);
    if (notes.length > 0) {
      // Through `setYieldText` rather than as plain text: the upkeep note leads
      // this list and carries a 💰, and a coin printed as an emoji beside a row
      // of drawn marks is the retiral `yieldMark.ts` exists to finish.
      const note = element('p', 'unit-note');
      setYieldText(note, notes.join(' · '));
      container.append(note);
    }

    // **What this piece has been told to do**, which is the question a player
    // clicking a unit is asking (user, playtest batch two: "clicking a unit
    // should show its current orders"). It used to say only "En route", which
    // is the one fact the board already draws for itself — `setCommittedPath`
    // paints the whole route under the selected piece — and left the two facts
    // a route cannot carry unsaid: *where* it ends and *how long* it will be.
    //
    // Both come from somewhere that already knows: `marchDestination` names the
    // hex by the banners' own rule, and `turnsRemaining` is `pathTurns`, the
    // movement evaluator's arithmetic rather than a copy of it. It is the line
    // the Cancel Orders button below answers, and it is the only readout a unit
    // ordered at zero movement gets — such a piece walks nothing this turn, so
    // nothing on the board moves and this sentence is the whole confirmation
    // that the order was taken.
    // **What this caravan is carrying**, which is the Orders line's question
    // asked of a piece whose orders are not a march. It stands in the same slot
    // and takes precedence over it, because "marching to Nippur · ~3 turns" is
    // one leg of a shuttle that will turn round and come back: true, and the
    // small half of the truth.
    //
    // The figures are the fold of `explainRouteYield` and the hover card is its
    // lines, so the number on this sheet and the "Caravan from Uruk" rows in the
    // destination's yield breakdown are the same list read twice — never two
    // derivations that agree today.
    const route = trades(def) ? routeReading() : null;
    if (route) {
      const line = element('p', 'unit-orders');
      setYieldText(line, route.line);
      if (route.lines.length > 0) info.bind(line, () => routeCard(route));
      container.append(line);
      // The one sentence left to say about a routed caravan (ruling,
      // 2026-08-28): there is nothing to do here, and this is why — the piece
      // is spoken for until the route is cancelled from the Trade screen's own
      // row, or a war or a lost town ends it.
      container.append(element('p', 'unit-note', 'Busy until the route ends.'));
    }

    const orders = unit.path;
    if (!route && orders && orders.length > 0) {
      const target = marchDestination(getGame().state, unit.ownerId, orders[orders.length - 1]!);
      container.append(
        element(
          'p',
          'unit-orders',
          `Orders: marching to ${target} · ~${turnsRemaining(unit)} turns`,
        ),
      );
    }

    container.append(renderActions(unit));
  }

  return { render };
}
