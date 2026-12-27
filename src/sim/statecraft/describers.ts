/**
 * **The words** — every `describe…`, every word table, and the keyword refs.
 *
 * Hard rule 7 lives here: a card's rules are stated in a first-time player's
 * terms, through tables rather than through prose written beside each row, and
 * the tables stay together because the voice is a property of the *set*. A
 * named thing is a keyword ref (`ref()` → `[[kind:id|Name]]`), and every
 * printed clause goes through `setDescriptorText` or `stripRefs`.
 *
 * Split out of `statecraft.ts` in batch E3b (`docs/flags.md` item pp,
 * `docs/audit/evaluations.md` §4b step 9). It reads `evaluator.ts` for what a
 * card *is* and never the other way about: the words are downstream of the
 * vocabulary, which is why they are a file of their own rather than a section.
 * `../statecraft.ts` re-exports it, so no import path in the tree changed.
 */

import { buyingPowerWords } from '../purchaseDiscount';
import { WORK_BOONS, type WorkBoonId } from '../greatWorkData';
import { signedPlain as signed } from '../yieldFormat';

import {
  type BuildingCategory,
  type BuildingId,
  type CompletionGrant,
  BUILDING_IDS,
  buildingDef,
  buildingPlural,
  isBuildingId,
  isFaithHouse,
  isWonder,
} from '../buildingData';
import {
  type Family,
  type FamilyVerbKind,
  type LegacyRevocation,
  familyVerb,
  greatPersonDef,
  isGreatPersonId,
} from '../greatPeopleData';
import {
  type ImprovementDef,
  type ImprovementId,
  IMPROVEMENT_IDS,
  isUniqueImprovement,
  improvementDef,
  isGreatPersonWork,
  workForFamily,
} from '../improvementData';

import { beliefKeyword, beliefPoolOf, isBeliefId, isConsecrationId, isRiteId, riteDef } from '../religionData';
import { type ProjectId, isProjectId, projectBurstFor, projectDef, projectRenownFor } from '../projectData';
import { type CityYieldKey, resourceDef } from '../resourceData';
import { type HexMarkId, type HexMarkRule, RULES } from '../rulesData';
import { TILE_YIELD_KEYS, type TileYield, emptyTileYield, readTileYield, terrainDef } from '../terrainData';
import {
  type AmplifierTarget,
  type PressureRuleId,
  type PressureSourceKind,
  type CardBuildingYieldPercentEffect,
  type CommissionFigure,
  type CommissionGoal,
  type CommissionReward,
  type CommissionSpec,
  type CardPaysEffect,
  type GrantCount,
  type CardPeriodicEffect,
  type CardDefBase,
  type CardEffect,
  type CardFlagRuleId,
  type CardLevyEffect,
  type LevyUse,
  type CardId,
  type CardRule,
  type RiderBuildingTest,
  type CityScope,
  type CombatCondition,
  type CombatScale,
  type CombatScaleCount,
  type CountKind,
  type EmpireCondition,
  type FirstKind,
  type OccasionMeasure,
  type MeterRuleId,
  type OfferRiderScope,
  type OfferRuleId,
  type OnDraftGrant,
  type OnDraftWindfall,
  type OrderId,
  type CardKeyword,
  type RateSource,
  type ScalerPart,
  type ChairType,
  type TallyOccasion,
  type TileCondition,
  type UnitFilter,
  type WindfallGrantSpec,
  type WindfallOccasion,
  STATECRAFT,
  isOrderId,
  orderDef,
  onDraftUnitCount,
  charterImprovements,
  orderKeyword,
  scalerShape,
  type RenownShareRows,
  type CardCombatLineEffect,
} from '../statecraftData';
// Type-only: the route's medium, from the leaf that owns the word, so the card
// face and the gate cannot end up spelling it differently.
import type { RouteMode } from '../routes';
// Type-only, so no load-time edge: the acts of the clergy a card may price
// (Devotion batch DV7, `CHARGE_PRICE_WORDS`).
import type { ChargeVerbName } from '../religion';

import {
  BUILDING_UNLOCK_TECH,
  TECH_IDS,
  type TechAge,
  type TechId,
  type TechTrait,
  UNIT_UNLOCK_TECH,
  isCharterTech,
  isTechId,
  liveUnlocks,
  techColumn,
  techDef,
  techRuleEffects,
} from '../techData';
import { type ModelClass, type UnitTypeId, isUnitTypeId, unitDef, unitLine } from '../unitData';
// A rank's name as every surface prints it (Dominion batch D1). A leaf.
import { RANK_IDS, type RankId, rankName } from '../ranks';
import { SLOT_WORDS } from './council';
import { anyCardDef } from './evaluator';
import type { CardIdleReason } from './evaluator';
import { CITY_SCOPED_COUNTS, PERIODIC_FLOOR, PERIODIC_PROBE, VOICES, oneOfAKind } from './evaluator';

const METER = STATECRAFT.meter;

// --- words ------------------------------------------------------------------

/** One clause of a card, in words, for the screen and the offer cards. */
export interface CardClause {
  text: string;
  /** The card face can link to an item's full rules in the Compendium. */
  faceText?: string;
  /** True for a clause this build does not implement. Printed struck through. */
  deferred?: boolean;
  /**
   * Set on the one clause that is a card's keyword (batch DS8): its text is the
   * keyword's mark, `[[concept:scaler|Scaler]]`. `describeCard` puts it first.
   * A surface may style it apart; it still prints through the one renderer.
   * Since batch B1 a belief can carry one too (Faith house).
   */
  keyword?: CardKeyword;
}

/**
 * **Who a clause is about** — the subject every per-city phrase names (batch L1,
 * `docs/audit/legibility.md` §1b).
 *
 * The measurement that produced it: thirty-two generated faces said *"in this
 * city"* on a card that pays in **every** city, because the vocabulary's one
 * counted-line describer was written for a building — where "this city" is
 * exactly right — and every other class borrowed its words. A player meets most
 * of these at the draft, where a card is read **as the empire**, and "+1 science
 * per building in this city" on a Doctrine is a card that understates itself by
 * however many towns the realm holds.
 *
 * So the subject is a property of the **class**, decided once by `subjectOfCard`
 * and threaded down into the clause builders rather than guessed per arm:
 *
 *   · `'empire'` — an Order, a Doctrine, a government, a technology's own rules,
 *     a bead's boon, a great person's legacy, a pantheon or enhancer belief.
 *     A per-city clause says *"in every city"*, or names its scope where it has
 *     one ("in every coastal city", "in your capital");
 *   · `'follower'` — a follower belief, which applies city-locally to whoever
 *     holds a town that keeps the faith: *"in every city that follows your
 *     religion"*;
 *   · `'here'` — a building, a wonder, a rite, a consecration and a great
 *     person's work. Each **is** one town, so the clause is printed beside the
 *     town it is about and keeps *"in this city"*.
 *
 * The asymmetry in where the phrase lands is deliberate and is the whole reason
 * the subject is threaded rather than swapped in at the end: for `'here'` the
 * place trails the sentence ("+1 culture per 2 citizens in this city"), because
 * the count and the payout are the same one town and English says it once at the
 * end. For a realm it must **lead** ("+1 culture in every city per 2 citizens
 * there"), because a trailing "in every city" would attach to the count and
 * promise each town the empire's whole population.
 */
type ClauseSubject = 'empire' | 'follower' | 'here';

/**
 * The subject a card's own class reads it against. See `ClauseSubject`.
 *
 * The cascade is `anyCardDef`'s, in its order and for its reason: the id spaces
 * are disjoint and the cheaper guard should not have to prove it. It asks the
 * *tables*, which are frozen at load, so a card's subject cannot change inside a
 * game — and a class that is not one of the two town-scoped ones is the realm's,
 * which is the honest default for a vocabulary read at the draft.
 */
function subjectOfCard(id: CardId): ClauseSubject {
  if (isBeliefId(id)) return beliefPoolOf(id) === 'follower' ? 'follower' : 'empire';
  // A city project's effect is hung on the one town that finished it, as a
  // rite's is.
  if (isRiteId(id) || isConsecrationId(id) || isProjectId(id)) return 'here';
  // An empire building is 'here' too, but its unscoped clauses are not. See
  // `empireBuildingClauses`.
  if (isBuildingId(id)) return 'here';
  return 'empire';
}

/**
 * **An empire building's clauses**, each worded against its own subject.
 *
 * An empire building's effects are read once for the whole empire
 * (`liveEffects`' one-of-a-kind walk). So a clause with no scope is about every
 * city and must not say "this city": The Navy Royal's +40% gold and The Brazen
 * Head's +25% science are two such clauses. A clause scoped to the towns that
 * hold the building (the Forum, the Great Archive) keeps the building's own
 * words, as on any building.
 *
 * The effects are worded in runs of one subject, as `faithHouseClauses` does,
 * so two neighbouring clauses of one subject still fold into one sentence.
 */
function empireBuildingClauses(effects: readonly CardEffect[]): CardClause[] {
  const out: CardClause[] = [];
  let run: CardEffect[] = [];
  let runSubject: ClauseSubject = 'here';
  for (const effect of effects) {
    const subject: ClauseSubject = 'scope' in effect && effect.scope !== undefined ? 'here' : 'empire';
    if (subject !== runSubject && run.length > 0) {
      out.push(...describeEffects(run, runSubject));
      run = [];
    }
    runSubject = subject;
    run.push(effect);
  }
  if (run.length > 0) out.push(...describeEffects(run, runSubject));
  return out;
}

/**
 * The town a clause names when its row names none — the subject as a noun
 * phrase, and the one place `cityScopeWords`' default is overruled.
 *
 * A row that carries a `CityScope` says which towns it means and is printed in
 * its own words ("every coastal city", "your capital"): the ruling is only about
 * the **absent** scope, which `cityScopeWords` has always read as "every city"
 * and which is a lie on a building.
 */
function scopeWordsFor(subject: ClauseSubject, scope?: CityScope): string {
  if (scope !== undefined) return cityScopeWords(scope);
  if (subject === 'here') return 'this city';
  if (subject === 'follower') return 'every city that follows your religion';
  return 'every city';
}

// --- named things, marked in the words ---------------------------------------

/**
 * The classes of thing a clause may *name*, and they are exactly the
 * Compendium's shelves (`compendiumId` in `src/ui/compendium.ts`).
 *
 * Deliberately a string union in `src/sim/` rather than an import from the
 * interface: the address scheme is `section:id`, the sections are a fact about
 * the reference book, and the simulation may not depend on a screen. What keeps
 * the two honest is a test (`test/ui/compendium.test.ts`) that resolves every
 * mark a describer emits against a real entry — a kind that names no shelf, or
 * an id no row carries, fails there rather than shipping a dead link.
 */
export type RefKind =
  | 'unit'
  | 'building'
  | 'wonder'
  | 'improvement'
  | 'resource'
  | 'tech'
  | 'order'
  | 'doctrine'
  | 'belief'
  | 'rite'
  | 'greatPerson'
  | 'triumph'
  // The Compendium's bead entries are anchored `bead:<id>` already; the four
  // Æra V bead Orders are the first describers to name one (H3).
  | 'bead'
  // **A technology's rule, named** (batch L1, §2): the Rules shelf, anchored
  // `rule:<techId>`. It is not a `tech` ref — the technology has an entry of
  // its own, about what it *costs* and everything it hands over, and this one
  // is about the one rule that would not fit on the star chart's card. See
  // `techRuleWords.ts`, the only describer that emits one.
  | 'rule'
  // **A game term, defined on the Concepts shelf** (batch R2d), anchored
  // `concept:<id>`. The Compendium already anchors those pages and the
  // pamphlet already marks them; `suppliesWord` below is the one describer that
  // emits one.
  | 'concept';

/**
 * `[[building:granary|a Granary]]` — one named thing, marked inside a clause.
 *
 * **The whole of the keyword mechanism on this side of the wall** (user ruling,
 * 2026-08-28: *"keywords that are linked are shown in bold; only in places where
 * clicking doesn't result in an action; keep these to descriptors"*). A describer
 * that interpolates the name of a thing the Compendium has an entry for wraps it
 * here, and nothing else about the clause changes: `text` is still one string,
 * `CardClause` is still two fields, and every consumer that wants plain words
 * gets them from `stripRefs`.
 *
 * A mark and not a structured field, for the reason `YIELD_GLYPH` is a glyph and
 * not a node (`yieldMark.ts`'s docblock, one problem over): a clause is composed
 * out of a dozen small string helpers that hand pieces to each other, and giving
 * every one of them a node API would have meant rewriting the vocabulary to
 * describe a keyword rather than to describe a card. The string stays a string
 * all the way to the surface, and exactly one module (`src/ui/keywords.ts`)
 * knows how to draw it.
 *
 * The name carries the grammar. `ref('building', 'granary', 'a Granary')` and
 * `ref('building', 'granary', 'Granaries')` are the same link with different
 * words in it, which is what lets an article and a plural stay where they are
 * composed instead of leaking into this function.
 */
export function ref(kind: RefKind, id: string, name: string): string {
  return `[[${kind}:${id}|${name}]]`;
}

/**
 * The Concepts page that defines "supplies" (`src/ui/compendiumText.ts`).
 * `test/ui/keywords.test.ts` checks that every mark points at a page the
 * Compendium has, so this id and the page's cannot drift apart.
 */
const SUPPLIES_CONCEPT = 'supplies';

/**
 * **"Supplies", marked as the game term it is** (batch R2d,
 * `docs/plans/devotion-review-2026-10-28.md`). The user, 2026-10-28: *"we
 * should use the 'supplies' keyword across the game."*
 *
 * A building supplies a yield when it belongs to that yield's buildings, or
 * when its own row or a card puts that yield on it (`buildingSupplies`). Every
 * clause that means that test prints the verb through here, so the word links
 * to the Concepts page that says so. A clause about something else does not
 * mark it: the copies a resource deposit supplies, the happiness or authority
 * a building supplies to the two meters (the meters' own word for the side
 * that is not demand), and The Curia's ratified mirror ("faith buildings
 * supply science equal to their faith"), which puts nothing on the buildings
 * it reads.
 *
 * `one` picks the verb's number: "a building that supplies", "buildings that
 * supply".
 */
function suppliesWord(one: boolean): string {
  return ref('concept', SUPPLIES_CONCEPT, one ? 'supplies' : 'supply');
}

/**
 * **"Connected", marked as the game term it is** (the Expansionist build of
 * 2026-12-18). A connected town is your capital, or a town of yours that holds
 * your established trading post (the `connected` scope; the ruling of 2026-12-26). Every clause that
 * means that scope prints the word through here, so it links to the Concepts
 * page that says so.
 */
export function connectedWord(): string {
  return ref('concept', 'connected', 'connected');
}

/**
 * The mark, as a pattern. `kind:id|name`, with the name forbidden the three
 * characters that would let one mark swallow the next.
 */
export const REF_PATTERN = /\[\[([a-zA-Z]+):([A-Za-z0-9_]+)\|([^[\]|]*)\]\]/g;

/**
 * A clause with its marks taken back off — **the plain reading, and the one
 * every non-descriptor surface takes.**
 *
 * A `title` attribute, an announce line, a toast, the mono log and the
 * Compendium's search all want words rather than markup, and this is what they
 * ask. It is also the guarantee the ruling makes about the vocabulary itself:
 * `stripRefs(describeCard(id)[0].text)` is exactly the sentence that was printed
 * before any of this existed, so a mark can never change what a card *says*.
 */
export function stripRefs(text: string): string {
  // A fresh regex per call rather than `REF_PATTERN` itself: a global pattern
  // carries `lastIndex`, and a shared one is how two callers come to disagree
  // about the same string.
  return text.replace(new RegExp(REF_PATTERN.source, 'g'), (_match, _kind, _id, name: string) =>
    name,
  );
}

/**
 * A yield bag in words: "+2 gold, +1 culture" — or "+1 of every yield" where the
 * bag is one figure on all six (batch L1, §1c).
 *
 * The fold is the same ruling `everyVoiceFold` applies to six sibling rows, at
 * the one place a single row can say the same thing: six names in a row is a
 * list a reader has to check off, and "of every yield" is what the ratified
 * texts call it. All six or none — a bag paying five of them names its five.
 */
function bagWords(bag: Partial<Record<CityYieldKey, number>>): string {
  const first = bag[VOICES[0]!] ?? 0;
  if (first !== 0 && VOICES.every((key) => (bag[key] ?? 0) === first)) {
    return `${signed(first)} ${EVERY_YIELD}`;
  }
  const parts: string[] = [];
  for (const key of VOICES) {
    const value = (bag[key] ?? 0);
    if (value === 0) continue;
    parts.push(`${signed(value)} ${key}`);
  }
  return parts.join(', ');
}

/**
 * **Which roads a route row is about** — "every trade route you send", "every
 * trade route that ends in a city with a Printing House".
 *
 * One phrase for both clauses of the shape (the flat bag and the share) and for
 * both ends of a road, so a row that narrows its origin and a row that narrows
 * its destination read as the same kind of sentence. A row that names both is
 * two conditions on one caravan and says so.
 */
function routeWhose(effect: {
  origin?: CityScope;
  destination?: CityScope;
  eitherEnd?: CityScope;
  crossing?: 'domestic' | 'international';
  standingTurns?: number;
  minHexes?: number;
  mode?: RouteMode;
}): string {
  const parts: string[] = [];
  if (effect.origin !== undefined) parts.push(`sent from ${cityScopeWords(effect.origin)}`);
  // **Either town will do** (batch C8, Pilgrim Markets). Said as one clause
  // about the road rather than as two about its ends, because that is the
  // sentence the card prints and the one a player can check: look at both
  // towns, and one of them is enough. The scope's own "every city with a X"
  // reads as a promise about the realm here, so the article is swapped exactly
  // as the destination clause swaps it.
  if (effect.eitherEnd !== undefined) {
    const where = effect.eitherEnd.test === 'follows' ? 'a town that follows your religion' : cityScopeWords(effect.eitherEnd);
    const one = where.startsWith('every ') ? `${indefinite(where.slice(6))} ${where.slice(6)}` : where;
    parts.push(`with either end in ${one}`);
  }
  // **Which way the road runs** (batch C7, The Harbour Chain). A fact about the
  // road itself, so it sits with the term and the crossing rather than with
  // either end's scope — and it is said in a player's words ("run by sea"),
  // never as a mode.
  if (effect.mode !== undefined) {
    parts.push(effect.mode === 'sea' ? 'run by sea' : 'run overland');
  }
  // **How far apart the two towns are**, beside the term and for its reason: a
  // fact about the road rather than about either end. Said as the distance the
  // ends are apart, which is the figure a player can measure on the map — not as
  // the path a cart walks, which is a different number (see `routeHexes`).
  if (effect.minHexes !== undefined) {
    parts.push(
      `whose two cities are at least ${effect.minHexes} hex${effect.minHexes === 1 ? '' : 'es'} apart`,
    );
  }
  // **How long the road has been kept up**, in the plainest words there are: a
  // player is told the caravan has been running the same road, never that a
  // route has "matured". First among the narrowings, because it is a fact about
  // the road itself rather than about either of its ends.
  if (effect.standingTurns !== undefined) {
    parts.push(
      `you have kept up for at least ${effect.standingTurns} turn${effect.standingTurns === 1 ? '' : 's'}`,
    );
  }
  // **The crossing, in the plainest words there are** (hard rule 7): a player is
  // told the caravan ends in another empire's city or runs between two of their
  // own, never that a route is "international". Between the two ends, because
  // that is the order a road is read in — where it left, where it goes.
  if (effect.crossing !== undefined) {
    parts.push(
      effect.crossing === 'international'
        ? 'that ends in another empire’s city'
        : 'between two of your own cities',
    );
  }
  if (effect.destination !== undefined) {
    // **One town, not every town**: a caravan ends in exactly one place, so the
    // scope's own "every city with a Printing House" reads as a promise about
    // the realm rather than about the road. The article is swapped where the
    // phrase carries one; a scope that names a single town ("your capital")
    // already reads right and is left alone.
    const where = cityScopeWords(effect.destination);
    parts.push(`that ends in ${where.startsWith('every ') ? `${indefinite(where.slice(6))} ${where.slice(6)}` : where}`);
  }
  if (parts.length === 0) return 'every trade route you send';
  return `every trade route ${parts.join(' and ')}`;
}

/**
 * A short list in a sentence: "one, two and three".
 *
 * `bagWords`' comma one grade up, and its own helper because a *clause* read
 * aloud takes the conjunction where a ledger's label does not — "+1 movement,
 * +1 combat strength" is a label and "moves one further and hits one harder" is
 * a sentence. Two callers, both printing what a card hangs on a piece.
 */
function listWords(parts: readonly string[]): string {
  if (parts.length === 0) return '';
  if (parts.length === 1) return parts[0]!;
  return `${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1]}`;
}

/**
 * `listWords` with "or": "a Pasture, Camp or Plantation". A list of choices
 * written the way a person writes one, with commas and one "or" before the
 * last item.
 */
function orListWords(parts: readonly string[]): string {
  if (parts.length === 0) return '';
  if (parts.length === 1) return parts[0]!;
  return `${parts.slice(0, -1).join(', ')} or ${parts[parts.length - 1]}`;
}

/**
 * **What a mark and the rest of its chain pay together**, and how many marks
 * the chain holds (Expansionist batch E9, The Marl Pits' cap: two marks of
 * +1 food). Read off the rule book's table (`HexMarkRule.then`), so the cap a
 * card prints is the chain's own. A mark named twice ends the walk.
 */
function markChainYield(mark: HexMarkId): { marks: number; yields: TileYield } {
  const yields = emptyTileYield();
  const seen: HexMarkId[] = [];
  for (let next: HexMarkId | undefined = mark; next !== undefined && !seen.includes(next); ) {
    seen.push(next);
    const rule: HexMarkRule = RULES.improvements.hexMarks[next];
    const paid = readTileYield(rule.yields);
    for (const key of TILE_YIELD_KEYS) yields[key] += paid[key];
    next = rule.then;
  }
  return { marks: seen.length, yields };
}

/**
 * A loose list of effects, in words — `describeCard` for a caller that holds
 * effects rather than an id.
 *
 * The Bead Race is the one such caller: a boon's **cap** is a list of ordinary
 * `CardEffect`s on a row that is not a card table (`BeadBoon.effects`), and
 * `describeBeadBoon` has to print it in the same words an Order's would be
 * printed in. Exported rather than copied, because a second loop over
 * `describeEffect` is a second vocabulary the day an arm is added.
 *
 * **Repeated clauses collapse**: a row that says the same thing twice reads as
 * "+1 combat strength against barbarians ×2" rather than as the same sentence
 * printed twice. It was the presentation rule the deepening ladder needed, and
 * it outlived it (2026-09-04) because a *card* may still print a clause twice —
 * the *ledger* is where a player folds the arithmetic and it still shows one
 * labelled line per copy.
 */
export function describeEffects(
  effects: readonly CardEffect[],
  subject: ClauseSubject = 'empire',
): CardClause[] {
  const clauses: CardClause[] = [];
  for (let at = 0; at < effects.length; ) {
    // **A line and its double are one clause** (the ruling of 2026-12-03 on the
    // Orrery): see `describeDoubled`.
    const doubled = describeDoubled(effects, at, clauses, subject);
    if (doubled > 0) {
      at += doubled;
      continue;
    }
    // **Same-shape siblings fold before anything is worded** (batch L1, §1c).
    // The Founding Oath was six clauses of one figure on six voices, The
    // Laureate six tile lines that differ only in the work they name, and The
    // Compact of Chairs three sentences about three chairs — each of them a
    // *rule* a designer wrote as one sentence and the vocabulary printed as a
    // list. The fold is the describer's decision and nothing in the data moves:
    // the rows stay one effect per thing the evaluator has to do, and the words
    // say the thing once.
    const folded = describeFold(effects, at, clauses, subject);
    if (folded > 0) {
      at += folded;
      continue;
    }
    const joined = describeSharedGrant(effects, at, clauses, subject);
    if (joined > 0) {
      at += joined;
      continue;
    }
    describeEffect(effects[at]!, clauses, subject);
    at += 1;
  }
  return joinSharedCities(collapseClauses(clauses));
}

/**
 * The one scope test `wider` adds to `base`, or `null` when `wider` is not
 * `base` with exactly one more test. `base` may be absent (no scope), one test,
 * or an `all` list; `wider` must then be the one added test, or an `all` list
 * holding every test of `base` and one more.
 */
function addedScopeTest(base: CityScope | undefined, wider: CityScope | undefined): CityScope | null {
  if (wider === undefined) return null;
  const same = (a: CityScope, b: CityScope): boolean => JSON.stringify(a) === JSON.stringify(b);
  if (base === undefined) {
    if (wider.test !== 'all') return wider;
    return wider.of.length === 1 ? wider.of[0]! : null;
  }
  if (wider.test !== 'all') return null;
  const kept = base.test === 'all' ? base.of : [base];
  if (wider.of.length !== kept.length + 1) return null;
  if (!kept.every((test) => wider.of.some((part) => same(part, test)))) return null;
  const extra = wider.of.filter((part) => !kept.some((test) => same(part, test)));
  return extra.length === 1 ? extra[0]! : null;
}

/**
 * **A line and its exact double are one clause** (the user's ruling of
 * 2026-12-03 on the Orrery: "Let's add that phrase in regardless").
 *
 * Two effects next to each other that are the same in every field but the
 * scope, where the second scope is the first with one more test, pay twice
 * where that test holds. So the first line is said once, with "doubled in
 * one with …" after it: "+10% science in every city with an Orrery, doubled
 * in one with a mountain hex inside its borders". The phrase is attached to
 * that one clause, so a reader does not take it to double the clauses before
 * or after it.
 *
 * It is a rule and not a special case: it asks nothing about which card or
 * which shape, and it leaves the two effects apart when the first is worded as
 * more than one clause or as a part not built yet.
 *
 * Returns how many effects it consumed: two, or nought.
 */
function describeDoubled(
  effects: readonly CardEffect[],
  at: number,
  into: CardClause[],
  subject: ClauseSubject,
): number {
  const first = effects[at];
  const second = effects[at + 1];
  if (first === undefined || second === undefined || first.kind !== second.kind) return 0;
  const a = first as unknown as Record<string, unknown>;
  const b = second as unknown as Record<string, unknown>;
  const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
  keys.delete('scope');
  for (const key of keys) {
    if (JSON.stringify(a[key]) !== JSON.stringify(b[key])) return 0;
  }
  const added = addedScopeTest(a.scope as CityScope | undefined, b.scope as CityScope | undefined);
  if (added === null) return 0;
  const said: CardClause[] = [];
  describeEffect(first, said, subject);
  if (said.length !== 1 || said[0]!.deferred === true || said[0]!.keyword !== undefined) return 0;
  // "in one with a mountain hex inside its borders", "in a coastal one", "in
  // your capital", and a condition of time as itself: "while it is keeping a
  // rite".
  const each = eachWords(added);
  const where = each.startsWith('your ')
    ? `in ${each}`
    : each.startsWith('city while ')
      ? each.slice('city '.length)
      : each.startsWith('city ')
        ? `in one ${each.slice('city '.length)}`
        : (() => {
            const named = each.replace(/\bcity\b/, 'one');
            return `in ${indefinite(named)} ${named}`;
          })();
  into.push({ ...said[0]!, text: `${said[0]!.text}, doubled ${where}` });
  return 2;
}

/** The verbs a rider's sentence turns on: the words before one are the moment, and the words from it on are the grant. */
const GRANT_VERBS: readonly string[] = [' grants ', ' gives ', ' costs your empire ', ' heals ', ' pays '];

/** The longest sentence two moments are joined into. A longer one stays two clauses. */
const SHARED_GRANT_WORDS = 28;

/**
 * **Two moments that grant the same thing are one sentence** (the user,
 * 2026-11-22: "I'd also like to combine card effect clauses, the golden age
 * should probably just read 'Completing a wonder or great person grants +25%
 * production and +25% culture for 10 turns'").
 *
 * A row written as two `windfallRider` effects that differ only in their
 * moment printed the whole grant two times. This reads the two effects as they
 * would print alone. If each clause of the first matches a clause of the second
 * from its verb to its end, the two moments are joined with "or" and the grant
 * is said one time: "completing a wonder or gaining a great person grants …".
 *
 * It is a rule and not a special case: it asks nothing about which card or
 * which moment. It leaves the clauses apart when they differ anywhere after the
 * verb, when either is a part not built yet, and when the joined sentence
 * would run past `SHARED_GRANT_WORDS` words.
 *
 * Returns how many effects it consumed: two, or nought.
 */
function describeSharedGrant(
  effects: readonly CardEffect[],
  at: number,
  into: CardClause[],
  subject: ClauseSubject,
): number {
  const first = effects[at];
  const second = effects[at + 1];
  if (first?.kind !== 'windfallRider' || second?.kind !== 'windfallRider') return 0;
  const a: CardClause[] = [];
  const b: CardClause[] = [];
  describeEffect(first, a, subject);
  describeEffect(second, b, subject);
  if (a.length === 0 || a.length !== b.length) return 0;
  const joined: CardClause[] = [];
  for (let line = 0; line < a.length; line++) {
    const one = a[line]!;
    const other = b[line]!;
    if (one.deferred === true || other.deferred === true) return 0;
    const verb = GRANT_VERBS.find((word) => one.text.includes(word) && other.text.includes(word));
    if (verb === undefined) return 0;
    const grant = one.text.slice(one.text.indexOf(verb));
    if (other.text.slice(other.text.indexOf(verb)) !== grant) return 0;
    const moments = [one.text.slice(0, one.text.indexOf(verb)), other.text.slice(0, other.text.indexOf(verb))];
    if (moments[0] === moments[1]) return 0;
    const text = `${moments[0]} or ${moments[1]}${grant}`;
    if (stripRefs(text).split(' ').length > SHARED_GRANT_WORDS) return 0;
    joined.push({ ...one, text });
  }
  into.push(...joined);
  return 2;
}

/**
 * **How long a timed grant lasts, in one wording** (2026-11-22). A grant that
 * `renews` does not stack: a later moment starts the turns again. That is said
 * in three words after the length, in place of "for the next 10 turns, however
 * often it happens".
 */
function timedLengthWords(turns: number, renews: boolean): string {
  const length = `for ${turns} ${turns === 1 ? 'turn' : 'turns'}`;
  return renews ? `${length}, restarted each time` : length;
}

/** A plain figure and what it is of: "+3 happiness", "+30% production toward buildings", "+1 food, +1 gold". */
const PLAIN_GAIN = /^[+\-−]\d+(?:\.\d+)?%? [a-z][a-z ]*(?:, [+\-−]\d+(?:\.\d+)?%? [a-z][a-z ]*)*$/;

/** Where a clause starts to name its cities. */
const CITIES_TAIL = /,? in (?:every |your capital$|this city$)/;

/**
 * **Clauses next to each other that name the same cities are one sentence**:
 * The Senate Charter's "+3 happiness in every city with an Assembly Hall" and
 * "+30% production toward buildings, in every city with an Assembly Hall" read
 * "+3 happiness and +30% production toward buildings, in every city with an
 * Assembly Hall".
 *
 * It joins only plain gains (`PLAIN_GAIN`: a figure and what it is of) whose
 * words for the cities are the same to the letter, so the sentence says what
 * the two said. A clause with a count, a cap or a condition of its own before
 * the cities is left as it is.
 */
function joinSharedCities(clauses: readonly CardClause[]): CardClause[] {
  const split = (clause: CardClause): { gain: string; cities: string; comma: boolean } | null => {
    if (clause.deferred === true || clause.keyword !== undefined) return null;
    const at = clause.text.search(CITIES_TAIL);
    if (at <= 0) return null;
    const gain = clause.text.slice(0, at);
    const cities = clause.text.slice(at).replace(/^,? in /, '');
    // A gain on a kind of hex ("+1 gold on every floodplain hex") keeps its own clause.
    if (!PLAIN_GAIN.test(gain) || gain.includes(' on ') || cities.includes(' per ')) return null;
    return { gain, cities, comma: clause.text.startsWith(', in ', at) };
  };
  const out: CardClause[] = [];
  for (let at = 0; at < clauses.length; ) {
    const head = split(clauses[at]!);
    const gains: string[] = [];
    // The comma a gain had before its cities ("toward buildings, in every
    // city") stays, so the cities are still read as where the gain is paid.
    let comma = false;
    let run = 0;
    while (head !== null && at + run < clauses.length) {
      const next = split(clauses[at + run]!);
      if (next === null || next.cities !== head.cities) break;
      gains.push(next.gain);
      comma = comma || next.comma;
      run += 1;
    }
    if (head === null || run < 2) {
      out.push(clauses[at]!);
      at += 1;
      continue;
    }
    out.push({
      text: `${gains.slice(0, -1).join(', ')} and ${gains[gains.length - 1]}${comma ? ',' : ''} in ${head.cities}`,
    });
    at += run;
  }
  return out;
}

/**
 * A run of same-shape siblings said as one sentence, or 0 when none starts here.
 *
 * Four folds, each answering a face the length measurement caught
 * (`docs/audit/legibility.md` §1c). They are tried in order and the first that
 * matches consumes its run; a fold that does not match costs one comparison and
 * the effect is worded on its own, exactly as before. **Nothing here changes an
 * arithmetic**: every one of these is the *same* list of effects, read out loud
 * the way the row's ratified text already reads it.
 *
 * The runs must be **consecutive**, which is not a limitation but the rule: a
 * designer writes the six voices of one promise together, and effects that are
 * not adjacent are not one sentence.
 */
function describeFold(
  effects: readonly CardEffect[],
  at: number,
  out: CardClause[],
  subject: ClauseSubject,
): number {
  const base = effects[at];
  const extra = effects[at + 1];
  if (base?.kind === 'levy' && extra?.kind === 'levy' &&
      ((base.use === 'opus' && extra.use === 'wonder') || (base.use === 'wonder' && extra.use === 'opus'))) {
    const { use: _baseUse, ...baseTerms } = base;
    const { use: _extraUse, ...extraTerms } = extra;
    if (base.percentOfCost === undefined && JSON.stringify(baseTerms) === JSON.stringify(extraTerms)) {
      describeLevy(base, out, true);
      return 2;
    }
  }
  if (base?.kind === 'windfallRider' && base.occasion === 'capture' && !base.capturedWonder &&
      extra?.kind === 'windfallRider' && extra.capturedWonder && base.grant?.renown !== undefined) {
    const { capturedWonder: _wonder, ...rest } = extra;
    if (JSON.stringify(base) === JSON.stringify(rest)) {
      describeEffect(base, out, subject);
      out[out.length - 1]!.text += ', doubled if the city holds a wonder';
      return 2;
    }
  }
  return (
    everyVoiceFold(effects, at, out, subject) ||
    sharedCountFold(effects, at, out, subject) ||
    scopedHousesFold(effects, at, out) ||
    greatWorkRunFold(effects, at, out) ||
    slotPositionFold(effects, at, out) ||
    scaledCombatFold(effects, at, out)
  );
}

/**
 * **One figure on every voice** — The Founding Oath's six clauses as the one
 * sentence its ratified text is: *"Your capital pays +1 of every yield for each
 * building standing in it, at most 3."*
 *
 * The six rows are identical but for `to`, because that is what the evaluator
 * needs — a payout names one voice — and the reader needs the opposite: six
 * sentences that differ in one word are six things to hold in the head where one
 * would do. Every voice must be present and every field but the voice must
 * match, so a row paying five of the six still prints five clauses and says so.
 */
function everyVoiceFold(
  effects: readonly CardEffect[],
  at: number,
  out: CardClause[],
  subject: ClauseSubject,
): number {
  const head = effects[at];
  if (head === undefined || head.kind !== 'pays' || head.basis !== 'count') return 0;
  const paid = head.to;
  if (paid === undefined || !VOICES.includes(paid as CityYieldKey)) return 0;
  const voices: CityYieldKey[] = [];
  let run = 0;
  while (at + run < effects.length) {
    const next = effects[at + run];
    if (next === undefined || next.kind !== 'pays') break;
    const to = next.to;
    if (to === undefined || !VOICES.includes(to as CityYieldKey)) break;
    if (!sameBut(next, head, 'to')) break;
    voices.push(to as CityYieldKey);
    run += 1;
  }
  for (const voice of VOICES) if (!voices.includes(voice)) return 0;
  describePays(head, out, subject, EVERY_YIELD);
  return run;
}

/**
 * **One count, paid in two or more voices**: the Assembly Hall's two clauses
 * as one, "+1 science and +1 culture per wildcard Order you have seated".
 *
 * The rows are the same but for `to`, as `everyVoiceFold`'s are, and this fold
 * takes the runs that do not hold every voice. Each row is worded on its own
 * first, and the fold happens only when every sentence is its own figure
 * followed by the same words. A cap names its voice ("at most +45% gold"), so
 * the folded sentence says the cap once for all of them: "(at most +45%
 * each)".
 */
function sharedCountFold(
  effects: readonly CardEffect[],
  at: number,
  out: CardClause[],
  subject: ClauseSubject,
): number {
  const head = effects[at];
  if (head === undefined || head.kind !== 'pays' || head.basis !== 'count') return 0;
  if (head.where === 'hex' || head.to === undefined) return 0;
  // Where the cap stood in a sentence, while the sentences are compared.
  const CAP = '\u0000';
  let capFigure = '';
  const figures: string[] = [];
  const voices: string[] = [];
  let rest: string | undefined;
  let run = 0;
  while (at + run < effects.length) {
    const next = effects[at + run];
    if (next === undefined || next.kind !== 'pays' || next.to === undefined) break;
    if (voices.includes(next.to) || !sameBut(next, head, 'to')) break;
    const said: CardClause[] = [];
    describePays(next, said, subject);
    const figure = payoutWords(next);
    const text = said.length === 1 ? said[0]!.text : undefined;
    if (text === undefined || !text.startsWith(`${figure} `)) break;
    let tail = text.slice(figure.length);
    if (next.max !== undefined) {
      const most = payoutWords(next, next.max);
      const cap = ` (at most ${most})`;
      if (tail.split(cap).length !== 2) break;
      tail = tail.replace(cap, CAP);
      capFigure = most.slice(0, most.indexOf(' '));
    }
    if (rest === undefined) rest = tail;
    else if (tail !== rest) break;
    figures.push(figure);
    voices.push(next.to);
    run += 1;
  }
  if (run < 2 || rest === undefined) return 0;
  out.push({ text: `${listWords(figures)}${rest.replace(CAP, ` (at most ${capFigure} each)`)}` });
  return run;
}

/**
 * **Several bought buildings opened in the same cities, as one sentence**:
 * The House of Worship's four clauses as "every devout city may buy with faith
 * the Mosque (…), the Wat (…), the Gurdwara (…) and the Dar-e Mehr (…)".
 *
 * The fold takes a run of two or more `unlocksBuilding` rows that name the
 * same cities, where every building is bought and never built and is sold for
 * the same currency. The lead says the cities and the currency once, so three
 * sentences each building's own list would repeat are left out:
 *
 *   - "it is bought with faith and never built": the lead says "may buy with
 *     faith", as a charter's clause does (`charterBuildingClause`);
 *   - "it may be raised only in a city that keeps the faith that opened it":
 *     the cities the lead names are the cities this card opens the building
 *     in (`cardScopeOpensBuilding`);
 *   - the city of a fact about the building's own city ("in this city", or
 *     "in every city with a Dar-e Mehr" on the Dar-e Mehr): the fact stands in
 *     brackets after the building, so its city is the building's.
 */
function scopedHousesFold(effects: readonly CardEffect[], at: number, out: CardClause[]): number {
  const head = effects[at];
  if (head === undefined || head.kind !== 'unlocksBuilding' || head.scope === undefined) return 0;
  const scope = JSON.stringify(head.scope);
  const houses: string[] = [];
  const names: string[] = [];
  let run = 0;
  while (at + run < effects.length) {
    const next = effects[at + run];
    if (next === undefined || next.kind !== 'unlocksBuilding') break;
    if (next.scope === undefined || JSON.stringify(next.scope) !== scope) break;
    const id = next.building;
    if (buildingDef(id).purchaseOnly !== true || buildingBank(id) !== buildingBank(head.building)) break;
    const skip = new Set([boughtNotBuiltWords(id), FOLLOWING_ONLY_WORDS]);
    const own = ` in ${cityScopeWords({ test: 'hasBuilding', building: id })}`;
    const facts = describeBuildingRow(id)
      .filter((clause) => clause.deferred !== true && !skip.has(clause.text))
      .map((clause) => {
        for (const city of [' in this city', own]) {
          if (clause.text.endsWith(city)) return clause.text.slice(0, -city.length);
        }
        return clause.text;
      });
    names.push(theBuilding(id));
    houses.push(`${theBuilding(id)}${facts.length === 0 ? '' : ` (${facts.join('; ')})`}`);
    run += 1;
  }
  if (run < 2) return 0;
  out.push({
    text: `${cityScopeWords(head.scope)} may buy with ${buildingBank(head.building)} ${listWords(houses)}`,
    faceText: `${cityScopeWords(head.scope)} may buy ${listWords(names)} with ${buildingBank(head.building)}`,
  });
  return run;
}

/**
 * Are these two rows the same row but for one field?
 *
 * Key by key rather than by a stringify of the whole, because a row's key order
 * is however its author typed it and two rows that say the same thing in a
 * different order are still the same shape. The values are compared as JSON,
 * which is exact for the plain data a card row holds.
 */
function sameBut(a: object, b: object, skip: string): boolean {
  const left = a as Record<string, unknown>;
  const right = b as Record<string, unknown>;
  const keys = [...Object.keys(left)];
  for (const key of Object.keys(right)) if (!keys.includes(key)) keys.push(key);
  for (const key of keys) {
    if (key === skip) continue;
    if (JSON.stringify(left[key]) !== JSON.stringify(right[key])) return false;
  }
  return true;
}

/** The words a folded six-voice payout is said in. See `everyVoiceFold`. */
const EVERY_YIELD = 'of every yield';

/**
 * **A run over the great person's works** — The Laureate's five tile lines as
 * one: *"+3 on every hex carrying a great person's work — science on an Academy,
 * culture on a Landmark, …"*
 *
 * The rows differ in the work they name and in the voice it pays, and nothing
 * else; the head phrase is the condition they all share, which the vocabulary
 * already has a word for (`greatWork`). Gated on every member being a great
 * person's work rather than on the card's name, so a run over five *ordinary*
 * improvements — which would have no shared noun to lead with — prints as five
 * clauses and stays honest.
 */
function greatWorkRunFold(effects: readonly CardEffect[], at: number, out: CardClause[]): number {
  const parts: string[] = [];
  let amount: number | undefined;
  let run = 0;
  while (at + run < effects.length) {
    const next = effects[at + run];
    if (next === undefined || next.kind !== 'pays' || next.where !== 'hex') break;
    if ((next.basis ?? 'flat') !== 'flat' || next.scope !== undefined) break;
    if (next.percent !== undefined || next.basePercent !== undefined) break;
    if (next.wholePercent !== undefined) break;
    const on = next.on;
    if (on === undefined || on.test !== 'improvement' || !isGreatPersonWork(on.improvement)) break;
    const paid = VOICES.filter((voice) => (next[voice] ?? 0) !== 0);
    if (paid.length !== 1) break;
    const voice = paid[0]!;
    const figure = next[voice] ?? 0;
    if (amount === undefined) amount = figure;
    else if (figure !== amount) break;
    const name = improvementDef(on.improvement).name;
    parts.push(`${voice} on ${indefinite(name)} ${ref('improvement', on.improvement, name)}`);
    run += 1;
  }
  if (run < 3 || amount === undefined) return 0;
  out.push({
    text:
      `${signed(amount)} on every ${tileConditionWords({ test: 'greatWork' })} — ` +
      `${listWords(parts)}`,
  });
  return run;
}

/**
 * **A run over the chairs** — The Compact of Chairs' three sentences as the one
 * its ratified text is: *"The Order in your first military, economic and wildcard
 * slot each pay twice."*
 */
function slotPositionFold(effects: readonly CardEffect[], at: number, out: CardClause[]): number {
  const head = effects[at];
  if (head?.kind !== 'slotPosition' || head.slot === undefined || typeof head.position !== 'number' || head.position === -1 || head.whole) return 0;
  const slots: ChairType[] = [];
  let run = 0;
  while (at + run < effects.length) {
    const next = effects[at + run];
    if (next === undefined || next.kind !== 'slotPosition' || next.slot === undefined) break;
    if (next.position !== head.position || next.factor !== head.factor || next.whole) break;
    if (slots.includes(next.slot)) break;
    slots.push(next.slot);
    run += 1;
  }
  if (run < 2) return 0;
  out.push({
    text:
      `the Order in your ${ordinalWords(head.position)} ` +
      `${listWords(slots.map((slot) => SLOT_WORDS[slot].toLowerCase()))} chair each ` +
      `pays ${timesWords(head.factor)}`,
  });
  return run;
}

/**
 * **A flat strength line and the scale on it** — Border Wardens' two clauses as
 * one: *"+1 combat strength inside your territory, +1 more per military Order you
 * have seated (at most +3)."*
 *
 * The two rows are one rule a player reads in one breath, and split they read
 * worse than either half: the scaled clause repeated the whole condition after
 * the count, so the sentence ended on "inside your territory" a second time and
 * the *"more"* — the word that says this is an increment on the line above —
 * was nowhere. The fold requires the same fight (`when`, `class`, `vsClass`,
 * `side`), because two lines about different fights are two rules.
 */
function scaledCombatFold(effects: readonly CardEffect[], at: number, out: CardClause[]): number {
  const flat = effects[at];
  const scaled = effects[at + 1];
  if (flat === undefined || flat.kind !== 'combatLine' || flat.scaled !== undefined) return 0;
  if (scaled === undefined || scaled.kind !== 'combatLine' || scaled.scaled === undefined) return 0;
  if (JSON.stringify(flat.when) !== JSON.stringify(scaled.when)) return 0;
  if (JSON.stringify(flat.class) !== JSON.stringify(scaled.class)) return 0;
  if (JSON.stringify(flat.vsClass) !== JSON.stringify(scaled.vsClass)) return 0;
  if (flat.side !== scaled.side) return 0;
  const scale = scaled.scaled;
  const cap = scale.max === undefined ? '' : ` (at most ${signed(scale.max)})`;
  const first: CardClause[] = [];
  describeEffect(flat, first, 'empire');
  const lead = first[0]?.text;
  if (lead === undefined) return 0;
  out.push({
    text:
      `${lead}, ${signed(scaled.amount)} more per ` +
      `${countWords(scale.per, scaleNoun(scale))}${cap}`,
  });
  return 2;
}

/** Identical clauses, folded to one with a count. See `describeEffects`. */
function collapseClauses(clauses: readonly CardClause[]): CardClause[] {
  const out: CardClause[] = [];
  const seen = new Map<string, number>();
  const counts: number[] = [];
  for (const clause of clauses) {
    const key = `${clause.text} ${clause.deferred === true ? '1' : '0'}`;
    const at = seen.get(key);
    if (at !== undefined) {
      counts[at] = (counts[at] ?? 1) + 1;
      continue;
    }
    seen.set(key, out.length);
    counts.push(1);
    out.push({ ...clause });
  }
  for (let i = 0; i < out.length; i++) {
    const times = counts[i] ?? 1;
    if (times > 1) out[i] = { ...out[i]!, text: `${out[i]!.text} ×${times}` };
  }
  return out;
}

/**
 * One card's effects, in words.
 *
 * Here rather than in the interface because it is a reading of the vocabulary,
 * and the vocabulary is read in one file (`describeResourceSignature`'s
 * argument). Every text surface that names a card — the offer, the collection,
 * the slot hover — calls this, so they cannot describe the same card two ways.
 *
 * **One card, one face.** It took a level until the ruling of 2026-09-04, and
 * the parameter is gone with the ladder rather than left at a default nobody
 * passes: what the offer card promises, what the collection prints and what the
 * ledger pays are the row's own effects, read once.
 */
export function describeCard(id: CardId): CardClause[] {
  const def: CardDefBase = anyCardDef(id);
  // **The keyword** (batch DS8), read off the row's data. It is printed as the
  // card's first clause, and its tooltip carries the standing rule, so the
  // sentences below no longer repeat it. A belief can carry one too (batch B1,
  // Faith house).
  const keyword: CardKeyword | null = isOrderId(id) ? orderKeyword(id) : isBeliefId(id) ? beliefKeyword(id) : null;
  // **A Scaler's counted lines and their starting values are one sentence**:
  // "Gains +1 science and +1 culture each time you gain a military unit". The
  // starting value is not said; the figure on the card face shows it. Every
  // other row of the card keeps its own words.
  const scaler = keyword === 'scaler' ? scalerShape(def.effects) : null;
  const effects =
    scaler === null ? def.effects : def.effects.filter((_, at) => !scaler.rows.includes(at));
  // **The class becomes a word here, and only here** (batch L1): every clause
  // below is worded against the subject the card's own class reads it against.
  // See `ClauseSubject`.
  const clauses: CardClause[] =
    keyword === 'faithHouse'
      ? faithHouseClauses(effects, subjectOfCard(id))
      : isBuildingId(id) && buildingDef(id).empireBuilding === true
        ? empireBuildingClauses(effects)
        : describeEffects(effects, subjectOfCard(id));
  if (scaler !== null && scaler.parts.length > 0) clauses.unshift({ text: scalerWords(scaler.parts) });
  // **A technology's line traits** (Scientific batch S1) are not in `effects`,
  // and they are the whole of what Casting or Mechanics gives, so they are
  // printed here: one clause naming the trait and its line, then the trait's
  // own clauses.
  if (isTechId(id)) {
    for (const trait of techDef(id).traits ?? []) clauses.push(...describeTrait(trait));
  }
  // **A completion grant is not an effect, and it still has to be printed.** It
  // happens once, at the moment the stones go up, so it is a field on the
  // building row rather than a shape in the vocabulary (`CompletionGrant`) — but
  // it is half of what the Statue of Zeus and the Great Library *are*, and a
  // card that left it out would be a card that lies by omission. Printed here,
  // in this file, so the one description of a card is still one function.
  if (isBuildingId(id)) {
    const building = buildingDef(id);
    // **The two meter fields, for the same reason as the grant.** `happiness`
    // and `authorityCapacity` are older than this vocabulary and are read by
    // `buildingEffects.ts` rather than by an effect arm, so a card built out of
    // `def.effects` alone printed *nothing at all* for The Forbidden City (whose
    // whole sentence is five points of writ) and dropped four of Circus
    // Maximus's five points of cheer on the floor. They are said in the meters'
    // own words — the same two `describeEffect` arms print for a card that
    // raises either — so a wall a wonder raises and a wall an Order raises read
    // identically. This is the *one* description of a building, which is why the
    // city panel stopped printing its own copy of these two lines.
    if (building.happiness !== undefined && building.happiness !== 0) {
      clauses.push({ text: `${signed(building.happiness)} happiness` });
    }
    if (building.authorityCapacity !== undefined && building.authorityCapacity !== 0) {
      clauses.push({ text: `${signed(building.authorityCapacity)} authority capacity` });
    }
    const grants = building.onComplete ?? [];
    for (let i = 0; i < grants.length; i++) {
      const grant = grants[i]!;
      if (grant.grant === 'unit' && grant.unit === 'bestMelee') {
        let count = 1;
        while (i + count < grants.length) {
          const next = grants[i + count]!;
          if (next.grant !== 'unit' || next.unit !== grant.unit) break;
          count++;
        }
        if (count > 1) {
          clauses.push({ text: `on completion, ${count} ${grantedClassWords('melee', true)} join you` });
          i += count - 1;
          continue;
        }
      }
      clauses.push({ text: grantWords(grant) });
    }
  }
  // **A slot grant is not an effect, and it still has to be printed** — the
  // completion grant's argument one class over. It happens at a moment rather
  // than standing for as long as the card is held, so it is a field on the row
  // (`OrderDef.onSlot`); a card that left it out would be The Laureate reading
  // as five tile bonuses and no laureate.
  if (isOrderId(id)) {
    // **What drafting hands over** (Dominion batch D5): The Sword of State's
    // unit and The Cleruchy's settler, in a building grant's own words. The
    // unit grant's sentence ends "joins you", so the place is added after it.
    // A Boon (batch DS8) leads with "On draft:", and its keyword says that it
    // pays once and takes no chair. A card that also has effects keeps the
    // older lead, "when drafted".
    const drafted = orderDef(id).onDraft ?? [];
    const lead = keyword === 'boon' ? 'On draft: ' : 'when drafted, ';
    for (const text of onDraftClauses(drafted, lead)) clauses.push({ text });
    for (const grant of orderDef(id).onSlot ?? []) {
      if (grant.grant === 'greatPerson') {
        clauses.push({
          text: 'the first time this Order is seated, you are offered a great person',
        });
      }
    }
  }
  // **A commission is not an effect either** (batch C): its goal and reward
  // are a field on the row, met once, and they are the whole of the card.
  if (isOrderId(id)) {
    const spec = orderDef(id).commission;
    if (spec !== undefined) clauses.push(...describeCommission(spec));
    // **The deal gate** (Scientific batch S9, The Great Instrument): a card a
    // seat cannot be dealt once it knows a technology says so.
    if (orderDef(id).needsScaler === true) {
      clauses.push({ text: 'you can draw this Order if you own a Scaler' });
    }
    const known = orderDef(id).notDealtKnowing;
    if (known !== undefined) {
      clauses.push({ text: `not dealt to an empire that knows ${ref('tech', known, techDef(known).name)}` });
    }
    // **A charter that opens an improvement** (the Expansionist tended works):
    // the grant is the whole card, so it is printed as its clause. The keyword
    // says that drafting it is what opens the work and that it takes no chair
    // (batch DS8), so the clause says only what it opens.
    for (const work of charterImprovements(orderDef(id).charter)) {
      const row = improvementDef(work);
      const name = ref('improvement', work, row.name);
      const facts = workRowFacts(work);
      if (isUniqueImprovement(work)) {
        const sentences = [`Build ${name}`, ...facts.map(fact => fact.charAt(0).toUpperCase() + fact.slice(1))];
        clauses.push({ text: sentences.join('. ') + '.' });
      } else {
        clauses.push({ text: `opens the ${name} for your workers to build` });
        for (const fact of facts) clauses.push({ text: fact });
      }
      // **A row that marks an improved hex** (Expansionist batch E9, The
      // Burning Season): what the build does where a work already stands,
      // said from the mark's own row in the rule book.
      const mark = improvementDef(work).marksImproved;
      if (mark !== undefined) {
        const rule = RULES.improvements.hexMarks[mark];
        const hex = tileConditionWords(rule.while);
        clauses.push({
          text:
            `on ${indefinite(hex)} ${hex}, the work stays, and the hex gains ` +
            `${bagWords(readTileYield(rule.yields))} for the rest of the game while it stays improved; ` +
            'a hex takes this only once',
        });
      }
    }
    // **A charter that opens a technology** (Scientific batch S0 and S1): the
    // pick opens the research, and what knowing the technology gives is the
    // rest of the card, so its traits are printed here in the technology's
    // own words. Since batch S12 the Compendium has a page for each charter
    // technology, so the name is a keyword mark like any other technology's.
    // A retired charter may name a technology the tree never held (the
    // Metallurgists' Alloys), and says nothing here.
    const tech = orderDef(id).charter?.unlocks.tech;
    if (tech !== undefined && isTechId(tech)) clauses.push(...charterTechClauses(tech));
    // **A charter's rites are the whole of the card** (The Fast): taking it
    // teaches the rite, said with the rite's own sentence.
    for (const rite of orderDef(id).charter?.unlocks.rites ?? []) {
      const row = riteDef(rite);
      clauses.push({
        text: `your cities may keep ${ref('rite', rite, row.name)}${row.text ? `: ${row.text.charAt(0).toLowerCase()}${row.text.slice(1).replace(/\.$/, '')}` : ''}`,
      });
    }
    // **A charter that opens a building or a unit** (batch Z3): the grant is
    // the whole card, as the work's is. A retired charter may name a row that
    // was never drawn up (The Purple Works), and says nothing here.
    const building = orderDef(id).charter?.unlocks.building;
    if (building !== undefined && isBuildingId(building)) clauses.push(charterBuildingClause(building));
    const unit = orderDef(id).charter?.unlocks.unit;
    if (unit !== undefined && isUnitTypeId(unit)) clauses.push(charterUnitClause(unit));
  }
  // **What a rite does the moment it is said** (`RiteDef.atOnce`) — the
  // Devotion deck's offering and restoring, whose whole face is the instant.
  if (isRiteId(id)) {
    const { healing, unitBlessing } = riteDef(id);
    if (healing) clauses.push({ text: `your units within ${healing.range} hexes of this town heal ${healing.amount} health each turn` });
    if (unitBlessing) clauses.push({ text: `your units within ${unitBlessing.range} hexes when the rite starts gain +${unitBlessing.strength} strength until it ends` });
    const now = riteDef(id).atOnce;
    if (now?.hammersFromFaith === true) {
      clauses.push({
        text: 'the faith this rite costs goes into what the city is building, as production at the faith rate, never toward a wonder',
      });
    }
    if (now?.healFollowing === true) {
      clauses.push({
        text: 'every unit of yours standing in land that follows your religion is healed to full',
      });
    }
  }
  // **A revocation is not an effect, and it still has to be printed** — the
  // completion grant's and the slot grant's argument a third time. It is a
  // moment rather than a standing reading of the board, so it lives on the row
  // (`GreatPersonDef.revokedWhen`); and it is emphatically *not* struck through,
  // because it is a promise the game **does** make. A card that left it out
  // would be Archimedes reading as six free points of siege.
  if (isGreatPersonId(id)) {
    const { onSpend, revokedWhen: when } = greatPersonDef(id);
    if (onSpend) {
      if (onSpend.freeRerolls) clauses.push({ text: `when spent, gain ${onSpend.freeRerolls} free rerolls` });
      const noun = onSpend.orderDrafts === 1 ? 'Order draft' : 'Order drafts';
      clauses.push({ text: `when spent, open ${onSpend.orderDrafts} free ${noun}` });
    }
    if (when !== undefined) clauses.push({ text: REVOCATION_WORDS[when] });
  }
  for (const missing of def.deferred ?? []) {
    clauses.push({ text: `${missing} — not built yet`, deferred: true });
  }
  if (keyword !== null) clauses.unshift({ text: keywordMark(keyword), keyword });
  return clauses.map((clause) => ({ ...clause, text: markBuildingKinds(clause.text) }));
}

/**
 * **What a finished city project pays, in words** (the city projects of
 * 2026-12-20): its burst, its renown, and its effect with the turns it runs.
 * `cost` is what the town pays for the project now (`projectCost` in
 * `cities.ts`), because the burst and the renown are multiples of it. The
 * figures come from the same functions the settlement pays with
 * (`projectBurstFor`, `projectRenownFor`), so a card cannot promise a figure
 * the town does not get.
 *
 * Two surfaces print it: the project's card in the city panel and its
 * Compendium entry. The effect's clauses are `describeCard`'s, because the
 * effect is read as a card would be (`readCardDef` names the project).
 *
 * Empty for the Great Work project, which never completes.
 */
export function describeProjectCompletion(
  id: ProjectId,
  cost: number,
  /** The turns the effect runs: the rule book's, or the empire's (`projectEffectTurns`). */
  turns = Math.max(1, Math.floor(RULES.production.projects.effectTurns)),
): CardClause[] {
  if (projectDef(id).greatWork === true) return [];
  const clauses: CardClause[] = [];
  const burst = projectBurstFor(id, cost);
  if (burst !== null && burst.amount !== 0) {
    clauses.push({
      text:
        burst.yield === 'food'
          ? `${signed(burst.amount)} food to this city at once`
          : `${signed(burst.amount)} ${burst.yield} at once`,
    });
  }
  const renown = projectRenownFor(id, cost, RULES.production.projects.renownShare);
  if (renown.amount !== 0) {
    clauses.push({
      text:
        renown.family === null
          ? `${signed(renown.amount)} renown`
          : `${signed(renown.amount)} renown toward great ${renown.family}s`,
    });
  }
  const effect = describeCard(id);
  if (effect.length > 0) {
    clauses.push({ text: `for ${turns} turns, this city also gets:` });
    clauses.push(...effect);
  }
  return clauses;
}

/**
 * **The page of each kind of building a card can name** (the user,
 * 2026-11-22: "add sections to the buildings list that break down the types of
 * building by type ... so that it's clear what certain orders are referring
 * to"). Each is an entry on the Compendium's Buildings shelf that lists the
 * buildings of the kind, and these are the ids of those entries. The
 * Compendium builds the pages from the same table (`src/ui/compendium.ts`), so
 * a link made here always has a page.
 */
export const BUILDING_KIND_PAGES = {
  publicWork: 'setPublicWorks',
  empireBuilding: 'setEmpireBuildings',
  fortification: 'setFortifications',
  faithHouse: 'setFaithHouses',
  category: (category: BuildingCategory): string =>
    `set${category.charAt(0).toUpperCase()}${category.slice(1)}Buildings`,
  supplies: (voice: string): string => `setSupplies${voice.charAt(0).toUpperCase()}${voice.slice(1)}`,
} as const;

/** The seven categories a building row can have, as a card's text names them. */
const BUILDING_CATEGORY_WORDS: readonly BuildingCategory[] = [
  'food',
  'production',
  'gold',
  'science',
  'culture',
  'faith',
  'military',
];

/**
 * The words a card uses for a kind of building, each with the page it links
 * to. A fortification is linked only where a card counts fortifications
 * ("per fortification", "or fortification"): the same word also means a unit
 * that has dug in, which is not a building.
 */
const BUILDING_KIND_PATTERNS: readonly (readonly [RegExp, (found: string) => string])[] = [
  [/\bpublic works?\b/g, () => BUILDING_KIND_PAGES.publicWork],
  [/\bempire buildings?\b/g, () => BUILDING_KIND_PAGES.empireBuilding],
  [/(?<=\b(?:per|or) )fortifications?\b/g, () => BUILDING_KIND_PAGES.fortification],
  [
    new RegExp(`\\b(?:${BUILDING_CATEGORY_WORDS.join('|')}) buildings?\\b`, 'g'),
    (found) => BUILDING_KIND_PAGES.category(found.split(' ')[0] as BuildingCategory),
  ],
];

/**
 * **The kinds of unit a card can name, each with the filter that decides it**
 * (the user, 2026-11-22: "Unit classes yes"). The Compendium's Units shelf
 * opens with a page for each, and the page lists every unit that
 * `unitMatches` admits for the filter, which is the function every card effect
 * asks. The page's name is `filterWords` of the filter, so the page, the card
 * and the unit's own entry use one name.
 *
 * `words` is how a card's text says the kind, as a pattern for
 * `markBuildingKinds`. A longer phrase stands before a shorter one that it
 * contains.
 */
export const UNIT_KINDS: readonly { page: string; filter: UnitFilter; words: string }[] = [
  { page: 'setRangedAttackUnits', filter: { ranged: true }, words: 'units? with a ranged attack' },
  { page: 'setFiringShips', filter: { modelClass: 'navalRanged' }, words: 'ships that fire at a distance' },
  { page: 'setLightWarships', filter: { modelClass: 'navalLight' }, words: 'light warships?' },
  { page: 'setHeavyWarships', filter: { modelClass: 'navalHeavy' }, words: 'heavy warships?' },
  { page: 'setMountedArchers', filter: { modelClass: 'mountedRanged' }, words: 'mounted archers?' },
  { page: 'setMilitaryUnits', filter: { category: 'military' }, words: 'military units?' },
  { page: 'setCivilianUnits', filter: { category: 'civilian' }, words: 'civilian units?' },
  { page: 'setReligiousUnits', filter: { religious: true }, words: 'religious units?' },
  { page: 'setMeleeUnits', filter: { modelClass: 'melee' }, words: 'melee units?' },
  { page: 'setRangedUnits', filter: { modelClass: 'ranged' }, words: 'ranged units?' },
  { page: 'setMountedUnits', filter: { modelClass: 'mounted' }, words: 'mounted units?' },
  { page: 'setSiegeUnits', filter: { modelClass: 'siege' }, words: 'siege units?' },
  { page: 'setScouts', filter: { explores: true }, words: 'scout units?|scouts?' },
  { page: 'setShips', filter: { category: 'naval' }, words: 'ships' },
];

/** The pages of the two kinds of improvement a card can name. */
export const IMPROVEMENT_KIND_PAGES = {
  greatPersonWork: 'setGreatPersonWorks',
  uniqueImprovement: 'setUniqueImprovements',
} as const;

/** The words for the kinds of unit and of improvement, each with its page. */
const OTHER_KIND_PATTERNS: readonly (readonly [RegExp, RefKind, string])[] = [
  ...UNIT_KINDS.map((kind): readonly [RegExp, RefKind, string] => [
    new RegExp(`\\b(?:${kind.words})\\b`, 'g'),
    'unit',
    kind.page,
  ]),
  [/\bgreat(?: person[’']s|-person| people[’']s) works?\b/g, 'improvement', IMPROVEMENT_KIND_PAGES.greatPersonWork],
  [/\bunique improvements?\b/g, 'improvement', IMPROVEMENT_KIND_PAGES.uniqueImprovement],
];

/**
 * A clause with each kind of building it names made a link to that kind's
 * page: "per [[building:setPublicWorks|public work]] you hold". The project's
 * rule is that a named thing in a describer is a keyword ref, and a kind of
 * building is a named thing a player has to look up.
 *
 * Done in one place, on a finished clause, and not in each of the many arms
 * that word a kind: the words are the same everywhere, so one pass cannot miss
 * an arm. Text that is already inside a mark is left alone, and the plain
 * reading (`stripRefs`) is the sentence as it was before.
 */
export function markBuildingKinds(text: string): string {
  const marks = new RegExp(REF_PATTERN.source, 'g');
  let out = '';
  let from = 0;
  const plain = (part: string): string => {
    let marked = part;
    // Buildings first, then the kinds of unit and of improvement (the same
    // pass since 2026-11-22: "Unit classes yes").
    const patterns: (readonly [RegExp, (found: string) => string])[] = [
      ...BUILDING_KIND_PATTERNS.map(
        ([pattern, page]): readonly [RegExp, (found: string) => string] => [
          pattern,
          (found) => ref('building', page(found), found),
        ],
      ),
      ...OTHER_KIND_PATTERNS.map(
        ([pattern, kind, page]): readonly [RegExp, (found: string) => string] => [
          pattern,
          (found) => ref(kind, page, found),
        ],
      ),
    ];
    for (const [pattern, mark] of patterns) {
      // A part already marked by an earlier pattern is split again, so that no
      // pattern reads inside a mark.
      marked = marked
        .split(/(\[\[[^\]]*\]\])/)
        .map((piece) =>
          piece.startsWith('[[') ? piece : piece.replace(new RegExp(pattern.source, 'g'), mark),
        )
        .join('');
    }
    return marked;
  };
  for (const found of text.matchAll(marks)) {
    out += plain(text.slice(from, found.index)) + found[0];
    from = found.index + found[0].length;
  }
  return out + plain(text.slice(from));
}

/**
 * **The four keywords in words** (batch DS8): the name the card face prints.
 * Each is a mark on the Compendium's Concepts page of the same id, whose first
 * paragraph is the rule the keyword's tooltip shows.
 */
export const CARD_KEYWORD_WORDS: Readonly<Record<CardKeyword, string>> = {
  commission: 'Commission',
  charter: 'Charter',
  scaler: 'Scaler',
  boon: 'Boon',
  // Batch B1: the belief keyword.
  faithHouse: 'Faith house',
};

/**
 * **The words for an empire building** (the user, 2026-11-19: "lets label
 * these as empire buildings everywhere in the game. That name makes it clearer
 * that it's one per empire. Make sure the tech tree and compendium note this
 * and it's easy to tell what they are."). "Great house" was the old name.
 *
 * Which buildings count is the row's own mark, `BuildingDef.empireBuilding`
 * (`isEmpireBuilding`), never a list of names. The technology chart's unlock
 * lines print `label`, the city screen's build list prints `eyebrow`, a
 * building's Compendium page prints `entry`, and the In play screen's pieces
 * print `inTown`. The Concepts page the keyword links
 * to (`concept:empireBuilding`, `src/ui/compendiumText.ts`) says the rest.
 */
export const EMPIRE_BUILDING_WORDS = {
  /** The label beside a building's name. */
  label: 'Empire building',
  /** The city screen's build list: the small-caps word after the name, as a wonder's is. */
  eyebrow: 'empire building',
  /** The keyword the label links to, on a surface that can follow a link. */
  keyword: 'concept:empireBuilding',
  /**
   * The class's sentences on the building's own page, as one bullet: the limit
   * first, then the loss (the user's order, 2026-11-21).
   */
  entry: '[[concept:empireBuilding|An empire building]]: your empire can build only one. If you lose the city that holds it, you lose the building too.',
  /** An In play piece's line: which kind of thing it is, and where it stands. */
  inTown: (town: string): string => `Empire building, with ${town}`,
} as const;

/** A keyword as the mark a card prints: `[[concept:scaler|Scaler]]`. */
export function keywordMark(keyword: CardKeyword): string {
  return ref('concept', keyword, CARD_KEYWORD_WORDS[keyword]);
}

/**
 * Is this counted line asked of a town (`within: 'city'`, or a count only a town
 * can answer)? `isCityScopedCount`'s question, read here on the row.
 */
function townCount(effect: CardPaysEffect): boolean {
  return effect.within === 'city' || (effect.count !== undefined && CITY_SCOPED_COUNTS.includes(effect.count));
}

/**
 * **A Faith house belief's clauses** (batch B1): each effect in its own words,
 * except that a row opening a faith house says only what it opens and what the
 * house gives — "unlocks the Mosque: +2 production, +3 faith; +1 authority
 * capacity". The keyword printed before it says the rest: that the house is
 * bought with faith, never built, and stands only in a town that follows. So
 * the house's own two sentences about that are left out here, and nowhere else.
 */
function faithHouseClauses(effects: readonly CardEffect[], subject: ClauseSubject): CardClause[] {
  const out: CardClause[] = [];
  let run: CardEffect[] = [];
  const flush = (): void => {
    if (run.length > 0) out.push(...describeEffects(run, subject));
    run = [];
  };
  for (const effect of effects) {
    if (effect.kind !== 'unlocksBuilding' || !isFaithHouse(effect.building) || effect.scope !== undefined) {
      run.push(effect);
      continue;
    }
    flush();
    const house = effect.building;
    const skip = new Set([boughtNotBuiltWords(house), FOLLOWING_ONLY_WORDS]);
    const does = liveWords(describeBuildingRow(house).filter((clause) => !skip.has(clause.text)));
    out.push({ text: `unlocks ${theBuilding(house)}${does === '' ? '' : `: ${does}`}` });
  }
  flush();
  return out;
}

/**
 * **What a Scaler gains, and when** (batch DS8): "Gains +1 science and +1
 * culture each time you gain a military unit". One sentence for every counted
 * line of the card. A real cap stays in the sentence ("up to +15 each"). The
 * starting value is not said, because the card face shows it as the figure.
 *
 * The parts share one moment on every live row. A card whose parts watched two
 * moments would print one sentence for each.
 */
function scalerWords(parts: readonly ScalerPart[]): string {
  const groups: ScalerPart[][] = [];
  for (const part of parts) {
    const group = groups.find((one) => sameScalerMoment(one[0]!.line, part.line));
    if (group === undefined) groups.push([part]);
    else group.push(part);
  }
  return groups.map(scalerGroupWords).join('; ');
}

/** Do two counted lines watch the same moment, by the same step? */
function sameScalerMoment(a: CardPaysEffect, b: CardPaysEffect): boolean {
  return a.tally === b.tally && a.per === b.per && a.minPopulation === b.minPopulation;
}

function scalerGroupWords(parts: readonly ScalerPart[]): string {
  const head = parts[0]!.line;
  // The gains in one place share the place's words: "+1 culture and +1
  // production in your capital". A gain with a place comes before a gain with
  // none, so "in your capital" cannot be read as true of both.
  const places: { where: string; payouts: string[] }[] = [];
  for (const part of parts) {
    const where = part.line.tally === 'buildingCompleted' && part.line.where === 'empire'
      ? ' for your empire'
      : countPlace(part.line, 'empire').paidIn;
    const place = places.find((one) => one.where === where);
    if (place === undefined) places.push({ where, payouts: [payoutWords(part.line)] });
    else place.payouts.push(payoutWords(part.line));
  }
  places.sort((a, b) => Number(a.where === '') - Number(b.where === ''));
  const gains = places.map((place) => `${listWords(place.payouts)}${place.where}`);
  // The cap is on the count (`helpings`), so it is said as the gain it works
  // out to: "up to +15 science", or "up to +15 each" when every part stops at
  // the same figure.
  const capped = parts.filter((part) => part.line.max !== undefined);
  const figures = capped.map((part) => (part.line.amount ?? 0) * (part.line.max ?? 0));
  let cap = '';
  if (capped.length > 1 && capped.length === parts.length && figures.every((one) => one === figures[0])) {
    cap = `, up to ${signed(figures[0]!)} each`;
  } else if (capped.length > 0) {
    cap = `, up to ${listWords(capped.map((part) => payoutWords(part.line, part.line.max ?? 0)))}`;
  }
  return `Gains ${listWords(gains)} ${scalerMomentWords(head)}${cap}`;
}

/**
 * The moment a Scaler gains on, after "Gains +1 science": "each time you gain a
 * military unit". A moment that is an amount rather than an event (gold spent,
 * production put into wonders), or a step of more than one, reads "for every":
 * "for every 400 gold you have spent buying".
 */
function scalerMomentWords(line: CardPaysEffect): string {
  const tally = line.tally;
  if (tally === undefined) return '';
  if (line.alsoTallies?.length) {
    const moments = [tally, ...line.alsoTallies].map((event) => SCALER_MOMENT_WORDS[event]);
    return `each time ${moments.join(' or ')}`;
  }
  const per = line.per ?? 1;
  // The Changing Council (the ruling of 2026-12-03) counts each Order once.
  const once = line.eachOrderOnce === true ? ' it has not yet counted' : '';
  const moment = tally === 'sizeRecord' && line.minPopulation !== undefined
    ? `one of your towns grows past ${line.minPopulation - 1} citizens`
    // The Proceedings: the project by name, and how an act counts.
    : tally === 'projectHeld' && line.project !== undefined
      ? `one of your cities holds ${projectWords(line.project)} (a great person's act counts once for each city)`
    : SCALER_MOMENT_WORDS[tally] === null ? null : `${SCALER_MOMENT_WORDS[tally]}${once}`;
  if (moment === null || per > 1) return `for every ${countWords(per, TALLY_WORDS[tally])}`;
  return `each time ${moment}`;
}

/**
 * **Each moment a Scaler can watch, as the clause after "each time"** (batch
 * DS8). In the present tense, because the card gains at the moment. Null for a
 * moment that is an amount and not an event, which reads "for every" instead
 * (`scalerMomentWords`). The table is total over `TallyOccasion`, so a new
 * moment cannot reach a card face without words.
 */
const SCALER_MOMENT_WORDS: Readonly<Record<TallyOccasion, string | null>> = {
  barbarianKill: 'you kill a barbarian unit',
  wonderAnywhere: 'a wonder is finished anywhere in the world',
  greatPersonSpent: 'you spend a great person',
  unitLost: 'one of your units dies in battle',
  goldSpent: null,
  goldSpentOnBuildings: null,
  unitKilled: 'you kill an enemy unit',
  unitTrained: 'you train a unit',
  campCleared: 'you clear a barbarian camp',
  cityCaptured: 'you capture a city',
  wonderOrCapitalCaptured: 'you capture a city that holds a wonder or was a capital',
  hexClaimed: 'you claim a hex by an outpost, a cleared camp or buying',
  riteStarted: 'one of your cities starts a rite',
  foreignCityConverted: 'you convert a foreign city to your religion',
  rankEarned: 'one of your units earns a rank',
  hexPillaged: 'you pillage a hex',
  unitGained: 'you gain a unit',
  militaryGained: 'you gain a military unit',
  warEnded: 'you end a war',
  sizeRecord: 'one of your cities grows past its largest size',
  improvementBuilt: 'you build an improvement',
  uniqueImprovementBuilt: 'you build a unique improvement',
  publicWorkCompleted: 'you finish a public work',
  buildingCompleted: 'you finish a building',
  techCompleted: 'you complete a technology',
  charterTechCompleted: 'you complete a charter technology',
  // Batch R1, The Strongbox: a purchase of any kind with gold.
  commissionMet: 'you complete a commission',
  buildingPurchased: 'you buy a building with gold or faith',
  citizenSpent: 'one of your towns spends a citizen',
  pillageTrader: 'you plunder a trader',
  goldPurchase: 'you buy something with gold',
  projectHeld: 'one of your cities holds a city project',
  discoveryClaimed: 'you claim a discovery',
  faithPurchase: 'you buy something with faith',
  orderSeated: 'you seat an Order',
  draftRerolled: 'you reroll a draft',
  orderGained: 'you gain an Order',
  greatPersonGained: 'you gain a great person',
  wonderCompleted: 'you complete a wonder',
  wonderProduction: null,
};

/**
 * **What a technology charter's card says** (Scientific batches S1 and S4):
 * the research it opens, then everything knowing the technology gives.
 *
 * The first clause says only what the charter opens. Since batch DS8 the
 * Charter keyword carries the rule that drafting it is the whole of it, and
 * the technology's own Compendium page says that only an empire holding the
 * charter may research it. Each gift names the technology as the thing that
 * gives it ("Optics lets you build the Specularium"), because a charter gives
 * nothing until the research is done. The words are short so that the whole
 * card fits the card face (the ruling at the end of
 * `docs/plans/ui-critique-2026-10-16.md`: the long cards get shorter text and
 * keep their meaning). The gifts come in this order:
 *
 *   - the line traits (`charterTraitClause`, batch S1);
 *   - each building the technology names in its `unlocks`, in the building's
 *     own words (`describeBuildingRow`, as a card's `unlocksBuilding` clause
 *     prints it), batch S4;
 *   - each building and unit the technology opens before the tree does (its
 *     `unlocksBuilding` and `unlocksUnit` effects), batches S5 and DV2. An
 *     ordinary building opened early is named and not described;
 *   - each worker row whose `requiresTech` is the technology (the Physic
 *     Garden), batch S4;
 *   - the technology's own card effects (Herbals' happiness, Printing's trade
 *     route), batch S4.
 *
 * The technology's name is a keyword mark in every clause (batch S12), so a
 * reader can open its Compendium page from any of them.
 */
function charterTechClauses(tech: TechId): CardClause[] {
  const def = techDef(tech);
  const name = ref('tech', tech, def.name);
  const clauses: CardClause[] = [
    {
      text: `opens ${name} for you to research`,
    },
  ];
  for (const trait of def.traits ?? []) {
    clauses.push(charterTraitClause(name, trait));
  }
  for (const building of def.unlocks.buildings ?? []) {
    const does = liveWords(describeBuildingRow(building));
    clauses.push({
      text: `${name} lets you build ${theBuilding(building)}${does === '' ? '' : `: ${does}`}`,
    });
  }
  // **A building the tree opens later, opened early** (Scientific batch S5,
  // Surveying's Aqueduct; the triage's reading 29): an `unlocksBuilding`
  // effect on the technology, said with the node that opens it for everyone.
  //
  // **An ordinary building opened early is named and not described** (the
  // user's ruling of 2026-11-17, at the end of
  // `docs/plans/ui-critique-2026-10-16.md`: "drop the aqueduct description").
  // The building is in the tree for every empire, its name is a keyword link,
  // and its Compendium page prints what it does. What the card adds is only
  // the earlier date. A building that no ordinary technology opens exists
  // only through the charter, so it still prints its facts (the playthrough
  // note of 2026-09-05). A retired building has no page to link to, so it
  // prints its facts too.
  const early: BuildingId[] = [];
  for (const effect of def.effects ?? []) {
    if (effect.kind !== 'unlocksBuilding') continue;
    early.push(effect.building);
    const gate = BUILDING_UNLOCK_TECH.get(effect.building);
    const ordinary =
      gate !== undefined && !isCharterTech(gate) && buildingDef(effect.building).retired !== true;
    const does = ordinary ? '' : liveWords(describeBuildingRow(effect.building));
    const before = gate === undefined ? '' : ` before ${ref('tech', gate, techDef(gate).name)}`;
    clauses.push({
      text: `${name} lets you build ${theBuilding(effect.building)}${before}${does === '' ? '' : `: ${does}`}`,
    });
  }
  // **A unit the tree opens later, opened early** (Devotion batch DV2,
  // Scholasticism's Apostle): said like the early building above, with the
  // node that opens it for everyone. A piece that is only bought names its
  // bank, because no build queue takes it.
  const earlyUnits: UnitTypeId[] = [];
  for (const effect of def.effects ?? []) {
    if (effect.kind !== 'unlocksUnit') continue;
    earlyUnits.push(effect.unit);
    const row = unitDef(effect.unit);
    const gate = UNIT_UNLOCK_TECH.get(effect.unit);
    const before = gate === undefined ? '' : ` before ${ref('tech', gate, techDef(gate).name)}`;
    const bank = row.purchase?.exclusive === true ? row.purchase.currency : undefined;
    const how = bank === undefined ? 'train' : 'call';
    const paid = bank === undefined ? '' : ` with ${bank}`;
    clauses.push({
      text: `${name} lets you ${how} the ${ref('unit', effect.unit, row.name)}${paid}${before}`,
    });
  }
  for (const work of IMPROVEMENT_IDS) {
    const row = improvementDef(work);
    if (row.requiresTech !== tech) continue;
    const does = [bagWords(readTileYield(row.yields)), workGroundWords(row), workDoesWords(row)]
      .filter((part) => part !== '')
      .join('; ');
    clauses.push({
      text: `${name} lets your workers build the ${ref('improvement', work, row.name)}${does === '' ? '' : `: ${does}`}`,
      faceText: `Build ${ref('improvement', work, row.name)}${does === '' ? '' : `: ${does}`}`,
    });
  }
  const rest = (def.effects ?? []).filter(
    (effect) =>
      (effect.kind !== 'unlocksBuilding' || !early.includes(effect.building)) &&
      (effect.kind !== 'unlocksUnit' || !earlyUnits.includes(effect.unit)),
  );
  for (const clause of describeEffects(rest)) {
    if (clause.deferred === true) continue;
    clauses.push({ text: `with ${name}, ${clause.text}` });
  }
  return clauses;
}

/**
 * **One line trait on a charter's card**: "Mechanics gives the Onager trait:
 * Catapult and Trebuchet +1 range". `tech` is the technology's name, already a
 * keyword mark.
 *
 * The effects are the short lines the star chart prints
 * (`describeTraitLines`). Each line names every unit the trait reaches, and a
 * trait reaches exactly the units of its line (`UnitFilter.line`). So the
 * sentence does not also say that the trait stays through every upgrade: the
 * unit panel and the Compendium's technology page say that.
 *
 * A second line about the same units does not repeat their names: a figure
 * follows the first line as it is ("…; +1 range"), and a rule follows as
 * "they …".
 */
function charterTraitClause(tech: string, trait: TechTrait): CardClause {
  const reach = `${lineReachWords(trait.line)} `;
  const lines = describeTraitLines(trait).map((line, at) => {
    if (at === 0 || !line.text.startsWith(reach)) return line.text;
    const rest = line.text.slice(reach.length);
    return /^[+\-−]?\d/.test(rest) ? rest : `they ${rest}`;
  });
  return {
    text: `${tech} gives the ${trait.name} trait${lines.length === 0 ? '' : `: ${lines.join('; ')}`}`,
  };
}

/** The live clauses of a list, joined with semicolons. Struck halves are left out. */
function liveWords(clauses: readonly CardClause[]): string {
  return clauses
    .filter((clause) => clause.deferred !== true)
    .map((clause) => clause.text)
    .join('; ');
}

/**
 * **Where a worker row may stand, and how many a town may hold**, for a
 * charter's clause (Scientific batch S4, the Physic Garden). It says only
 * what the row's fields say plainly: a row whose whole ground is watered ground
 * (`validTerrain` empty, `freshwaterTerrain` set) needs fresh water, flat land
 * when it refuses hills, and `onePerTown` limits a town to one. Any other
 * ground rule is left to the Compendium's page for the row.
 */
function workGroundWords(row: ImprovementDef): string {
  const parts: string[] = [];
  const watered = (row.freshwaterTerrain ?? []).length > 0;
  if (row.validTerrain !== undefined && row.validTerrain.length === 0 && watered) {
    parts.push(row.requiresHills === false ? 'on flat land with fresh water' : 'on land with fresh water');
  } else if (row.validTerrain !== undefined && row.validTerrain.length > 0 && row.requiresHills === false) {
    // The Qanat (Scientific batch S5): land that refuses hills is flat land.
    parts.push('on flat land');
  }
  if (row.requiresAdjacentHighGround) parts.push('beside a hill or mountain');
  if (row.onePerTown === true) parts.push('one per city');
  return parts.join(', ');
}

/**
 * **What a worker row does beyond its yield**, for a charter's clause
 * (Scientific batch S5): the Qanat waters the farms beside it. Empty for every
 * other row. (Niter Beds supplied a resource until batch DS6 removed the row.)
 */
function workDoesWords(row: ImprovementDef): string {
  const parts: string[] = [];
  if (row.watersAllNeighbours) parts.push('all neighbouring hexes have fresh water');
  else if (row.watersBeside) parts.push('your farms beside it count as having fresh water');
  return parts.join('; ');
}

/**
 * **One line trait, in words** (Scientific batch S1): a clause that names the
 * trait, the line and the units the line reaches, then the trait's effects in
 * the ordinary clauses.
 *
 * Each effect names the trait's line in its `class`, so its own clause says
 * which units it reaches ("units of the Catapult line: +1 range") and reads
 * correctly on its own.
 *
 * The unit panel prints these sentences. The star chart and the Compendium's
 * technology page print the short lines of `describeTraitLines` instead (batch
 * TT3), and so does a charter's card, which has less room
 * (`charterTraitClause`).
 */
export function describeTrait(trait: TechTrait): CardClause[] {
  const line = unitDef(trait.line).name;
  return [
    {
      text: `the ${line} line (${lineReachWords(trait.line)}) gains the ${trait.name} trait and keeps it through every upgrade`,
    },
    ...describeEffects(trait.effects),
  ];
}

/**
 * The units a line reaches, as a player reads them: one name alone, two joined
 * by "and", more as the first and the last joined by "to" ("Spearman to
 * Pikeman").
 */
function lineReachWords(line: UnitTypeId): string {
  const names = unitLine(line).map((id) => unitDef(id).name);
  if (names.length <= 1) return names[0] ?? unitDef(line).name;
  if (names.length === 2) return `${names[0]} and ${names[1]}`;
  return `${names[0]} to ${names[names.length - 1]}`;
}

// --- the short lines a technology prints ---------------------------------------

/**
 * **A technology's own rules, as short lines** (batch TT3, `docs/flags.md` item
 * (kkkkkkk)). The star chart's node face, its hover card and the Compendium's
 * technology page print these, and `docs/tech-tree.md` lists them.
 *
 * The user asked for the whole tree to read like the improvement lines of
 * batch TT1 ("Farm +1🌾 on fresh water"): the thing first, then the figure, with
 * no "gain", "may", "now" or "newly created", and no full stop. So the effect an
 * Order prints as "newly created workers gain +1 charge" prints here as
 * "Workers +1 charge". The Order keeps its sentence, because a card face is
 * read as a sentence and has room for one.
 *
 * The effects are `techRuleEffects`: an effect that opens a building or a unit
 * is printed as an unlock and not as a rule. A struck half (`TechDef.deferred`)
 * comes last, in the card's own words, as `describeCard` prints it.
 */
export function describeTechRules(id: TechId): CardClause[] {
  const lines = describeEffectLines(techRuleEffects(id));
  const def = techDef(id);
  for (const text of onDraftClauses(def.onComplete ?? [], 'On completion: ')) lines.push({ text });
  if (def.repeatCostMultiplier) lines.push({ text: `Repeatable research. Each completion multiplies its next price by ${def.repeatCostMultiplier}. Yield bonuses add together.` });
  if (def.revealsCityQueues) lines.push({ text: 'See every enemy city production queue, without revealing nearby land or units.' });
  if (def.projectionCaptureBeads) lines.push({ text: `Gain ${def.projectionCaptureBeads} beads when you capture a rival Projection city.` });
  if (def.populationBead) lines.push({ text: `Gain a bead once when one of your cities reaches ${def.populationBead.population} population.` });
  // Aqua Regia's two capture beads, in the short form: the subject, then the
  // figure, with no full stop (`test/ui/techLines.test.ts`).
  if (def.captureBeads) {
    lines.push({ text: 'First city you capture +1 bead' });
    lines.push({ text: 'Each rival capital you capture +1 bead' });
  }
  for (const missing of techDef(id).deferred ?? []) {
    lines.push({ text: `${missing} — not built yet`, deferred: true });
  }
  return lines;
}

/**
 * **A line trait, as short lines** (batch TT3): one line for each of the
 * trait's effects, said of the units its line reaches. "Spearman to Pikeman +2
 * combat strength", "Archer to Crossbowman move after attacking".
 *
 * The trait's name and the rule that it stays through every upgrade are not in
 * the lines. The surface prints them beside the lines: the hover card under its
 * "Line traits" heading, the Compendium as each line's label.
 */
export function describeTraitLines(trait: TechTrait): CardClause[] {
  return describeEffectLines(trait.effects, lineReachWords(trait.line));
}

/**
 * Each effect as its short line (`effectLine`). An effect with no short form
 * prints its ordinary sentence with a capital letter, so nothing goes silent;
 * the register in `test/ui/techLines.test.ts` fails on it, so a new rule on a
 * technology gets its short form in the same batch.
 *
 * `who` replaces the subject the effect's own `class` would give.
 */
function describeEffectLines(effects: readonly CardEffect[], who?: string): CardClause[] {
  const lines: CardClause[] = [];
  for (const effect of effects) {
    const line = effectLine(effect, who);
    if (line !== null) {
      lines.push({ text: line });
      continue;
    }
    const said: CardClause[] = [];
    describeEffect(effect, said);
    for (const clause of said) lines.push({ ...clause, text: upperFirst(clause.text) });
  }
  return collapseClauses(lines);
}

/**
 * **One effect as a short line**, or `null` for a shape with no short form.
 *
 * Each arm answers only a row that carries nothing but the fields it names
 * (`onlyFields`). A row with one more field (a scope, a cap, a condition) is a
 * longer rule, so it falls back to the sentence rather than losing a fact.
 * Exported for the register test.
 */
export function effectLine(effect: CardEffect, who?: string): string | null {
  const subject = (filter: UnitFilter | undefined): string =>
    who ?? (filter === undefined ? 'All units' : upperFirst(filterWords(filter)));
  switch (effect.kind) {
    case 'percentYields': {
      if (!onlyFields(effect, ['yield', 'percent', 'stage'])) return null;
      return effect.yield === 'all' ? `All city yields ${signed(effect.percent)}%` : `${signed(effect.percent)}% ${effect.yield} in every city`;
    }
    case 'unitStat': {
      // The charge is still written once, when the worker is made, so the
      // short line means only workers trained after the technology lands. The
      // user's own example drops "newly created" (`docs/flags.md` (kkkkkkk)).
      if (!onlyFields(effect, ['stat', 'amount', 'class'])) return null;
      const noun =
        effect.stat === 'charges'
          ? Math.abs(effect.amount) === 1
            ? 'charge'
            : 'charges'
          : STAT_WORDS[effect.stat];
      return `${subject(effect.class)} ${signed(effect.amount)} ${noun}`;
    }
    case 'combatLine': {
      if (!onlyFields(effect, ['amount', 'side', 'when', 'class', 'scaled'])) return null;
      if (effect.side !== 'both' || effect.when.test !== 'always') return null;
      const scale = effect.scaled
        ? ` per ${countWords(effect.scaled.per, scaleNoun(effect.scaled))}` +
          (effect.scaled.max === undefined ? '' : ` (at most ${signed(effect.scaled.max)})`)
        : '';
      return `${subject(effect.class)} ${signed(effect.amount)} combat strength${scale}`;
    }
    case 'pressureRule':
      return effect.rule === 'siteRange' && onlyFields(effect, ['rule', 'delta'])
        ? `Holy site pressure range ${signed(effect.delta)} hexes`
        : null;
    case 'rule': {
      if (effect.rule === 'workBreach' && effect.percent !== undefined && onlyFields(effect, ['rule', 'percent', 'class'])) {
        return `${subject(effect.class)} remove ${effect.percent}% of the owner's unfinished Great Work stage per hit on a city funding it`;
      }
      if (effect.rule === 'closedBook' && effect.turns !== undefined && onlyFields(effect, ['rule', 'turns'])) {
        return `First to ${ref('tech', 'alchemy', techDef('alchemy').name)}: rivals without it cannot begin Projection for ${effect.turns} turns`;
      }
      if (!onlyFields(effect, ['rule', 'class']) || effect.class === undefined) return null;
      const words = LINE_RULE_WORDS[effect.rule] ?? FLAG_RULE_CLASS_WORDS[effect.rule];
      return words === undefined ? null : words(subject(effect.class));
    }
    case 'authority':
      return onlyFields(effect, ['amount']) ? `Authority capacity ${signed(effect.amount)}` : null;
    case 'routeRider':
      return onlyFields(effect, ['extra']) ? `Trade routes ${signed(effect.extra ?? 1)}` : null;
    case 'foundingRider': {
      if (effect.building !== undefined && onlyFields(effect, ['building'])) {
        return `New cities start with ${buildingWords(effect.building)}`;
      }
      // Cartography (the age IV build of 2026-11-27): "New cities +3 citizens,
      // +3 hexes". A claim is a hex the border would take next.
      if (!onlyFields(effect, ['population', 'claims'])) return null;
      const parts: string[] = [];
      const population = effect.population ?? 0;
      const claims = effect.claims ?? 0;
      if (population !== 0) parts.push(`${signed(population)} ${Math.abs(population) === 1 ? 'citizen' : 'citizens'}`);
      if (claims !== 0) parts.push(`${signed(claims)} ${Math.abs(claims) === 1 ? 'hex' : 'hexes'}`);
      return parts.length === 0 ? null : `New cities ${parts.join(', ')}`;
    }
    case 'rulePercent':
      // The Golden Roads (the age IV build of 2026-11-27). Said as the price of
      // a step, as `RULE_WORDS.roadStepCost` says it.
      return effect.rule === 'roadStepCost' && onlyFields(effect, ['rule', 'percent'])
        ? `Road step cost ${signed(effect.percent)}%`
        : null;
    case 'pays': {
      // The Golden Roads: "Trade routes +3 gold", a flat bag on every route.
      if (effect.where === 'route' && onlyFields(effect, ['where', ...VOICES])) {
        const bag = bagWords(Object.fromEntries(VOICES.map((key) => [key, effect[key] ?? 0])));
        return bag === '' ? null : `Trade routes ${bag}`;
      }
      // Improved Tools: "Farm, Mine and Quarry +1 food, +1 production", a flat
      // bag on every hex with one of the named improvements.
      const on = effect.on;
      if (
        effect.where === 'hex' &&
        on?.test === 'anyImprovement' &&
        onlyFields(effect, ['where', 'on', ...VOICES]) &&
        onlyFields(on, ['test', 'improvements'])
      ) {
        const names = on.improvements.map((id) => ref('improvement', id, improvementDef(id).name));
        const bag = bagWords(Object.fromEntries(VOICES.map((key) => [key, effect[key] ?? 0])));
        const list = names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]!}`;
        return bag === '' ? null : `${list} ${bag}`;
      }
      // Herbals: "+2 happiness per hex with a Physic Garden in your borders"
      // reads as the improvement line does, "Physic Garden +2 happiness".
      const tile = effect.tile;
      const plain =
        onlyFields(effect, ['where', 'basis', 'count', 'tile', 'to', 'amount']) &&
        effect.where === 'empire' &&
        effect.basis === 'count' &&
        effect.count === 'tilesInBorders' &&
        tile !== undefined &&
        tile.test === 'improvement' &&
        onlyFields(tile, ['test', 'improvement']);
      if (!plain || tile.test !== 'improvement') return null;
      const name = improvementDef(tile.improvement).name;
      return `${ref('improvement', tile.improvement, name)} ${payoutWords(effect)}`;
    }
    default:
      return null;
  }
}

/**
 * Whether a row carries no field but `kind` and these. A short line says only
 * what a plain row says, so any other field sends the row back to its sentence.
 */
function onlyFields(row: object, fields: readonly string[]): boolean {
  return Object.entries(row).every(
    ([key, value]) => value === undefined || key === 'kind' || fields.includes(key),
  );
}

/** The text with its first letter made capital: a short line starts as a heading does. */
function upperFirst(text: string): string {
  return `${text.charAt(0).toUpperCase()}${text.slice(1)}`;
}

/**
 * A family's verb, in the words the player reads — **the one describer for the
 * two buttons a great person offers.**
 *
 * The words themselves are the family's row (`FamilyVerbs`, `greatPeopleData.ts`);
 * what this adds is the mark. A work names the improvement it plants, and a named
 * thing in a describer is a keyword ref — so "Found an Academy" comes back as
 * `Found an [[improvement:academy|Academy]]` and the Compendium's entry links to
 * the thing it is talking about, exactly as a card's does.
 *
 * The name is marked **in place** rather than the whole phrase being wrapped,
 * because the grammar belongs to the sentence and only the noun is the entry: a
 * player pressing a link that spans a verb would be told what a Customs House is
 * when they clicked on "Build". The sync test holds that the noun is in there to
 * find (`test/sim/greatPeopleDocSync.test.ts`); a row that drifted comes back
 * unmarked rather than mismarked, which is the failure that cannot mislead.
 *
 * An **act** carries no mark at all. It pays a figure into a bank, and there is
 * no entry in the book called "a treatise".
 */
export function describeFamilyVerb(family: Family, verb: FamilyVerbKind): string {
  const words = familyVerb(family, verb);
  if (verb !== 'work') return words;
  const work = workForFamily(family);
  if (work === null) return words;
  const name = improvementDef(work).name;
  if (!words.includes(name)) return words;
  return words.replace(name, ref('improvement', work, name));
}

/**
 * **What a building row is worth, in one list** — its yields and every fact
 * beside them: `describeCard` for a building, plus the half of a building row
 * that was never in the card vocabulary at all.
 *
 * It exists because of the charters (the playthrough note of 2026-09-05: *"charter
 * orders should include a description of the building they unlock"*). A charter's
 * ratified text is "Unlocks the Chapel." and nothing else, so a player drafting
 * one was told the name of a thing and not one word about what it does — and the
 * describer that *could* have told them lived on the Compendium's page, which is
 * the one surface a player holding an offer card is not looking at.
 *
 * So the sentence is composed **here**, on the simulation's side, and the
 * Compendium reads the same function: the reference book and the card face cannot
 * come to disagree about the same row, and a re-cut building re-prints itself
 * everywhere in the same pass. Nothing is written into the card's `text` in the
 * data — the ratified text stays exactly as ratified (`CardDefBase.text`), and
 * the description composes at print time out of the building's own row.
 *
 * `describeCard` is the middle of it rather than a rival to it: a building **is**
 * a card, so its effects, happiness, authority capacity and completion grants are
 * already said in the vocabulary every other card is said in. What this adds is
 * the rest of the row — the flat voices, and the eight fields a building carries
 * that no card effect models (`ritePays`, `waters`, `crowdingRelief`,
 * `purchaseDiscount`, `healsAdjacent`, `cityHp`, `faithPurchases`, `purchaseOnly`)
 * — which the Compendium's shelf either printed as a *note* in the row's own prose
 * or did not print at all.
 *
 * The **gates** are deliberately not here: what ground a row wants
 * (`requiresSite`), which technology opens it, and the markers a reference page
 * annotates (one per empire, one per world, ends the game) are conditions of
 * *getting* the building rather than clauses of what it does, and the Compendium
 * states each of them in its own words beside the rows. This list answers one
 * question: **what do I have, once it stands?**
 *
 * Deferred halves sort to the end, so a face may print the live clauses and stop
 * at the first struck-through one.
 */
export function describeBuildingRow(id: BuildingId): CardClause[] {
  // The cycle guard, and the one reason this function is not simply a fold: a
  // card that unlocks a building prints this list inside its own clause, and a
  // building row may itself carry a card effect (`BuildingDef.effects`). The day
  // a row unlocks a row that unlocks it back, the honest answer is the name on
  // its own rather than a stack overflow at the moment a player opens an offer.
  if (DESCRIBING_BUILDINGS.has(id)) return [];
  DESCRIBING_BUILDINGS.add(id);
  try {
    return buildingRowClauses(id);
  } finally {
    DESCRIBING_BUILDINGS.delete(id);
  }
}

/**
 * **What a unit row does beyond its printed strength**, as clauses: its own
 * combat lines (`UnitDef.combatLines`) and its own card effects
 * (`UnitDef.effects`).
 *
 * The Compendium's unit page reads this (the user, 2026-11-21: no unique unit
 * showed its special ability). The page printed the row's figures and markers
 * only, so a pillage rider, a purchase rider or a strength line on the row
 * reached no reader. The effects are worded by `describeEffects`, the same
 * function that words a card, so the page and the ledger say the same thing.
 *
 * A combat line is worded from its fields and not from its `label`. The label
 * is the forecast card's short heading ("Against cities") and does not say the
 * side of the fight or the kind of attack.
 */
export function describeUnitRow(type: UnitTypeId): CardClause[] {
  const def = unitDef(type);
  const out: CardClause[] = [];
  for (const line of def.combatLines ?? []) {
    // The target: a city, a kind of unit, or any unit. A line with a model
    // class never pays against a city (`rowCombatLines`, `combat.ts`).
    const target =
      line.vsCity === true
        ? 'cities'
        : line.vsModelClass !== undefined
          ? filterWords({ modelClass: line.vsModelClass })
          : line.vsCity === false
            ? 'units'
            : '';
    const reach = line.vsKind === undefined ? '' : line.vsKind === 'ranged' ? ' at range' : ' in melee';
    const when =
      line.side === 'attack'
        ? target === ''
          ? 'when attacking'
          : `when attacking ${target}`
        : line.side === 'defend'
          ? target === ''
            ? 'when defending'
            : `when defending against ${target}`
          : target === ''
            ? ''
            : `against ${target}`;
    const tail = `${when}${reach}`.trim();
    out.push({ text: `${signed(line.amount)} combat strength${tail === '' ? '' : ` ${tail}`}` });
  }
  // **The unit's own name is taken out of its own lines** (the user,
  // 2026-11-21: "Capitalize 'for'?", and "could we make the voice more
  // direct"). A card that speaks of a kind of unit must name it: "for
  // mandekalus alone, pillaging pays +100%". On the unit's own page the reader
  // knows which unit it is, so the page says "Pillaging pays +100%". A line
  // that starts with the name keeps it ("Janissaries you gain start as
  // Veterans"), because the sentence has no other subject. Every line starts
  // with a capital.
  const own = unitPluralWords(def.name);
  for (const clause of describeEffects(def.effects ?? [])) {
    const text = clause.text
      .replace(`when buying ${own}`, 'when buying this unit')
      .replace(`for ${own} alone, `, '')
      .replace(` for ${own}`, '')
      .replace(`${own}: `, '');
    out.push({ ...clause, text: text.charAt(0).toUpperCase() + text.slice(1) });
  }
  return out;
}

/** See `describeBuildingRow`. Never read outside it. */
const DESCRIBING_BUILDINGS = new Set<BuildingId>();

function buildingRowClauses(id: BuildingId): CardClause[] {
  const def = buildingDef(id);
  const out: CardClause[] = [];
  // The six voices first, because that is what a building mostly *is* and the
  // first thing a player asks of one. Worded by `bagWords`, the same helper a
  // card's `cityYields` clause is worded by, so "+1 faith" is "+1 faith"
  // wherever it is read.
  const voices = bagWords({
    food: def.food,
    production: def.production,
    gold: def.gold,
    science: def.science,
    culture: def.culture,
    faith: def.faith ?? 0,
  });
  if (voices) out.push({ text: voices });
  if (def.sciencePerPop !== 0) {
    out.push({ text: `${signed(def.sciencePerPop)} science for every citizen` });
  }
  if (def.routeSlots !== undefined && def.routeSlots !== 0) {
    const slots = def.routeSlots;
    out.push({
      text: `${signed(slots)} trade ${slots === 1 || slots === -1 ? 'route' : 'routes'} for your empire`,
    });
  }
  if (def.productionBonus !== undefined) {
    // The card arm's own sentence for the same shape (`productionBonus`), minus
    // the scope a building cannot have: it stands in one town, so the town *is*
    // the scope.
    const bonus = def.productionBonus;
    // Which silhouette, where the row narrows to one — the Stable's horses. The
    // card arm's own `filterWords`, so a building and a card that say the same
    // thing print the same words; `modelClass` is the older spelling of the same
    // question and is read through the same predicate.
    const narrow = bonus.class !== undefined ? filterWords(bonus.class) : `${bonus.category}s`;
    out.push({ text: `${signed(bonus.percent)}% production toward ${narrow}` });
  }
  // What the card vocabulary already says about this row — its effects, the two
  // meter fields and anything finishing it hands over. Live clauses here; the
  // deferred halves are held back to the end of the list below.
  const card = describeCard(id);
  for (const clause of card) {
    if (clause.deferred !== true) out.push(clause);
  }
  // The eight row fields no card effect models. Each is read by exactly one rule
  // (`buildingEffects.ts` and the ledgers it feeds), and each was invisible to a
  // player until this list: a Keep's mending and a Chapel's rite were sentences
  // in a `note` and numbers in the simulation, with nothing joining them.
  if (def.cityStat !== undefined) {
    const stat = def.cityStat;
    out.push({
      text:
        stat.stat === 'defense'
          ? `${signed(stat.amount)} to the city’s defence strength`
          : `${signed(stat.amount)} to how far the city sees`,
    });
  }
  if (def.cityHp !== undefined && def.cityHp !== 0) {
    out.push({ text: `${signed(def.cityHp)} to how much punishment the city can take` });
  }
  // The writ a building supplies (`authorityCapacity`) is **not** printed here:
  // `describeCard` above already says it, in the meters' own words, beside the
  // happiness — the one description of a building's two meter fields. A second
  // push here printed "+1 authority capacity; +1 authority capacity for your
  // empire" on every card that unlocks a writ-paying house (the Assize Court's
  // charter, and the Mosque the day it was written, batch B3, 2026-09-08).
  // The Throne's placement half (`unitUpkeepRebate`), said as the promise rather
  // than as the field: what a player needs to know is that it follows the piece,
  // which is the whole of why the number is stamped and not read off the board.
  if (def.unitUpkeepRebate !== undefined && def.unitUpkeepRebate !== 0) {
    out.push({
      text: `every unit raised in this city costs ${def.unitUpkeepRebate} less gold a turn to keep, for as long as it lives`,
    });
  }
  if (def.demandRelief !== undefined && def.demandRelief !== 0) {
    out.push({ text: `this city’s citizens ask ${def.demandRelief}% less of you` });
  }
  if (def.purchaseDiscount !== undefined && def.purchaseDiscount !== 0) {
    const off = def.purchaseDiscount;
    out.push({
      text: off < 0 ? `Your gold buys ${buyingPowerWords(off)} more in this city` : `Purchases in this city cost ${off}% more gold`,
    });
  }
  if (def.healsAdjacent !== undefined && def.healsAdjacent !== 0) {
    out.push({
      text: `${signed(def.healsAdjacent)} healing for your units resting in this city or beside it`,
    });
  }
  if (def.riteDurationPercent) out.push({ text: `rites started in this city last ${def.riteDurationPercent}% longer` });
  if (def.ritePays !== undefined && def.ritePays !== 0) {
    out.push({ text: `a rite performed in this city pays ${signed(def.ritePays)} culture` });
  }
  if (def.waters === true) {
    out.push({ text: 'the city counts as standing beside fresh water' });
  }
  if (def.irrigates === true) {
    // `waters`' sibling and a **second** sentence, because they are the two
    // questions the two markers answer: one is about the town's own thirst and
    // this is about the fields it works. Said as what a farmer would say — the
    // water is carried out to the farms — rather than as the renewal it un-gates.
    out.push({ text: 'the farms this city works are watered as if they stood beside a river' });
  }
  if (def.faithPurchases !== undefined) {
    out.push({
      text:
        def.faithPurchases === 'civilian'
          ? 'settlers, workers and caravans may be bought with faith in this city'
          : 'units may be bought with faith in this city',
    });
  }
  if (def.purchaseOnly === true) {
    // **The bank the row names, or the treasury** (batch B3). The Gilded Hall is
    // sold by the treasury like everything else and says gold; a row carrying
    // `BuildingDef.purchase` is sold out of that bank and out of no other, and
    // the sentence has to say which or a player reads "bought" and reaches for
    // the wrong pool. `purchaseError` refuses the other bank in the same words.
    out.push({ text: boughtNotBuiltWords(id) });
  }
  if (def.followingOnly === true) {
    // The town clause, said as the belief that opened it would say it. Not "the
    // religion whose follower belief unlocks this row" — a player is told where
    // it may stand, which is the whole of the rule they can act on.
    out.push({ text: FOLLOWING_ONLY_WORDS });
  }
  // The renown a building pays is a fact about what it *is* (`BuildingRenown`),
  // and it is said in the card arm's words — "per turn" load-bearing, the family
  // trailing — so a renown building and a renown card read alike.
  if (def.renown !== undefined) {
    const renown = def.renown;
    out.push({
      text: `${signed(renown.perTurn)} renown per turn, favouring ${renown.family}s`,
    });
    if (renown.onComplete !== undefined && renown.onComplete !== 0) {
      out.push({ text: `${signed(renown.onComplete)} renown the turn it is finished` });
    }
  }
  // What it pays on the **ground its city works**, for the lines that stand from
  // the day it is raised. A tech-gated line belongs to the node that hands it
  // over and is announced there (`techGifts`), never here.
  for (const line of def.tileYields ?? []) {
    if (line.requiresTech !== undefined) continue;
    const add = bagWords(line.add);
    if (add) out.push({ text: `${add} on every ${tileConditionWords(line.on)}` });
  }
  for (const clause of card) {
    if (clause.deferred === true) out.push(clause);
  }
  return out;
}

/**
 * The bank that sells a `purchaseOnly` building row, as the row's own clause.
 * A function so that a charter's clause (`charterBuildingClause`), which
 * already says "buy … with gold" in its lead, can leave this sentence out
 * instead of saying the same thing twice.
 */
function boughtNotBuiltWords(id: BuildingId): string {
  return `it is bought with ${buildingBank(id)} and never built`;
}

/**
 * The town clause of a row that stands only where the faith is kept
 * (`BuildingDef.followingOnly`), said as the belief that opened it would say it.
 * A constant so that a Faith house belief (`faithHouseClauses`), whose keyword
 * already says this, can leave it out.
 */
const FOLLOWING_ONLY_WORDS = 'it may be raised only in a city that keeps the faith that opened it';

/** The bank that sells a `purchaseOnly` building: the row's own, or gold. */
function buildingBank(id: BuildingId): string {
  return buildingDef(id).purchase?.currency ?? 'gold';
}

/**
 * **What a charter that opens a building prints** (batch Z3). The Planters'
 * Charter's face was blank before this, because `describeCard` printed a
 * charter's grant only for a technology, a work or rites.
 *
 * Worded like the building clause of `charterTechClauses`: the building's name
 * as a keyword mark, then what it does in its own words (`describeBuildingRow`).
 * A row that is only bought says "buy … with" its bank instead of "build", so
 * the row's own "bought … never built" sentence is left out of the list.
 *
 * No gate is printed, because none applies: `cardUnlocksBuilding` opens a
 * chartered building from the moment of the pick, before the tree is asked.
 */
function charterBuildingClause(building: BuildingId): CardClause {
  const bought = buildingDef(building).purchaseOnly === true;
  const lead = bought
    ? `you may buy ${theBuilding(building)} with ${buildingBank(building)}`
    : `you may build ${theBuilding(building)}`;
  const skip = bought ? boughtNotBuiltWords(building) : null;
  const does = liveWords(describeBuildingRow(building).filter((clause) => clause.text !== skip));
  return {
    text: `${lead}${does === '' ? '' : `: ${does}`}`,
  };
}

/**
 * **What a charter that opens a unit prints** (batch Z3: Numidian Cavalry and
 * The Chartered Company).
 *
 * Worded like the early-unit clause of `charterTechClauses`: the unit's name as
 * a keyword mark, the verb and bank of a unit that only a purchase brings, and
 * the building that purchase needs where the row names one (`purchaseError`
 * asks for it). The verb is the first word of the row's own purchase verb
 * ("Hire a Company Guard"), because a mercenary is hired and a prophet is
 * called; a row with no verb is bought.
 *
 * Then the gate. `unlockedFor` (`tech.ts`) opens a charter's unit when the
 * empire knows an ordinary technology in the unit's column of the tree or
 * further right (`columnReached`). A column has no name a player knows, so
 * the clause names one technology of that column and adds "or any technology
 * as far along the tree" (see `columnGateTech`).
 *
 * The unit row's own `effects` are not printed. The game has no describer for
 * a unit row's effects, and the evaluator reads them only for a figure's
 * unique (`liveEffects`), so a line printed here would promise a rule that
 * does not apply.
 */
function charterUnitClause(unit: UnitTypeId): CardClause {
  const row = unitDef(unit);
  const purchase = row.purchase?.exclusive === true ? row.purchase : undefined;
  const verb = purchase === undefined ? 'train' : (purchase.verb?.split(' ')[0]?.toLowerCase() ?? 'buy');
  const bank = purchase === undefined ? '' : ` with ${purchase.currency}`;
  const where =
    purchase?.building === undefined ? '' : ` in a city that has ${buildingWords(purchase.building)}`;
  const gate = columnGateTech(row.column ?? 1, row.modelClass);
  const when =
    gate === null
      ? ''
      : `${where === '' ? '' : ','} when you know ${ref('tech', gate, techDef(gate).name)} or any technology as far along the tree`;
  return {
    text: `you may ${verb} the ${ref('unit', unit, row.name)}${bank}${where}${when}`,
  };
}

/**
 * **The technology to name for a column of the tree**, or `null` for a row
 * that is open from the start (`columnReached` answers yes at column 1 or
 * less).
 *
 * The gate is a column: any ordinary technology there or further right opens
 * the row. So the words name one technology of the nearest column that holds
 * any (`columnGateCandidates`), and say "or any technology as far along the
 * tree". The one named is a technology that opens a unit of the same kind
 * (`modelClass`) where the column has one, because a reader looks for it
 * there: The Saddle opens the Horseman, and the Horseman and the Numidian
 * Cavalry are both mounted. Otherwise it is the first of the column in file
 * order, which is the star chart's order.
 */
function columnGateTech(column: number, kind: ModelClass): TechId | null {
  const candidates = columnGateCandidates(column);
  const kin = candidates.find((tech) =>
    liveUnlocks(tech).units.some((other) => unitDef(other).modelClass === kind),
  );
  return kin ?? candidates[0] ?? null;
}

/**
 * **Every technology `columnGateTech` may name for a column**: the ordinary
 * technologies of the nearest column at or right of it, or none at column 1
 * or less. Exported for the test that checks each one opens the unit.
 *
 * The set is the one `columnReached` (`tech.ts`) counts, so the technology the
 * words name always opens the row in the game. `columnReached` skips a charter
 * technology, and so does this, with the same test (`isCharterTech`).
 * `TECH_IDS` holds no row a seat can never research: a technology row has no
 * retired marker, and `researchError` refuses a row as such only for a charter.
 */
export function columnGateCandidates(column: number): TechId[] {
  if (column <= 1) return [];
  const counted = TECH_IDS.filter((tech) => !isCharterTech(tech));
  let nearest = Infinity;
  for (const tech of counted) {
    const at = techColumn(tech);
    if (at >= column && at < nearest) nearest = at;
  }
  return counted.filter((tech) => techColumn(tech) === nearest);
}

/**
 * When a legacy stops being heeded, in words. See `LegacyRevocation`.
 *
 * "lost the turn …" leads every one of them, for `grantWords`' reason exactly:
 * that phrase is the whole difference between this clause and every other on the
 * card, all of which are true for as long as the empire holds it.
 */
const REVOCATION_WORDS: Record<LegacyRevocation, string> = {
  enemyEntersCapital: 'lost the turn an enemy soldier enters your capital’s territory',
  happinessNegative: 'lost the first turn your happiness goes negative',
  ageAdvanced: 'lost when the age it was earned in closes',
};

/**
 * **The one shape that pays a voice, in words** — batch E5's merged describer.
 *
 * `CardPaysEffect` collapsed eight kinds into one, and this is the eight arms
 * they had, chosen by (`where`, `basis`) instead of by eight names. The
 * sentences themselves are **unchanged**, down to the byte: a card's printed
 * text is what a player reads and what the Compendium prints, so the merge is
 * pinned by `test/sim/cardTextSnapshot.test.ts` rather than trusted.
 *
 * Its own function rather than a case body, because five clauses is more than a
 * `switch` arm should hold and the dispatch reads better as a walk of the two
 * dimensions than as a nest of `if`s inside `describeEffect`.
 */
function describePays(
  effect: CardPaysEffect,
  out: CardClause[],
  subject: ClauseSubject,
  voice?: string,
): void {
  const basis = effect.basis ?? 'flat';

  // A counted hex row prints in the hex arm below: its helpings multiply the bag,
  // so it has no `to` for `payoutWords` to read (batch DT13).
  if (basis === 'count' && effect.where !== 'hex') {
    if (effect.count === 'garrisonStrength' && effect.to !== undefined && (effect.amount ?? 1) === 1) {
      // The Legion Workshops: a share of each unit's strength, said whole.
      const parts = Math.max(1, effect.strengthShare ?? 1);
      const share = parts === 1 ? 'its strength' : `${SHARE_WORDS[parts] ?? `1/${parts}`} of its strength, rounded down`;
      out.push({ text: `each unit stationed in a city gives that city ${effect.to} equal to ${share}` });
      return;
    }
    if (effect.onCountedBuilding && effect.count === 'buildingsSupplying' && effect.voice) {
      out.push({ text: `Each building that supplies ${effect.voice} gains ${payoutWords(effect, 1, voice)}` });
      return;
    }
    // The cap is on the **count** (`helpings` in the evaluator), so it is
    // printed as the payout it works out to — "(at most +3 happiness)" — which
    // is how every ratified row states it and the only form a player can check
    // against the ledger. A bare "(at most 4)" beside "+2 production per …"
    // read as a cap of four production, which was wrong by half.
    const cap =
      effect.max === undefined ? '' : ` (at most ${payoutWords(effect, effect.max, voice)})`;
    const place = countPlace(effect, subject);
    // A count that names a building says the building's own name — "per
    // Barracks", "per Temple" — rather than a stem in the table, because one
    // shape serves every such row and a table entry could only name one of
    // them. The **town** the count is taken in rides in the noun, because
    // English puts it in different places in different nouns — "building
    // there", "combat unit standing there", "building there that supplies
    // science" — see `countNoun`.
    const words = countNoun(effect, place.counted);
    // A count whose noun carries no town of its own takes the place as a tail.
    const here = place.counted === '' || countNamesItsTown(effect) ? '' : ` ${place.counted}`;
    // **The counter's one condition, printed once.** A growing card pays for
    // what it has watched happen, and it only watches from a slot — so the
    // clause belongs beside the count rather than folded into five nouns, and
    // a card that left it unsaid would be a card that lies about its bench.
    const counted =
      effect.count === 'tally' ? ', counted while this Order is seated' : '';
    // A building's own counted line prints "in this city" and drops its scope
    // (`countPlace`), so a condition in that scope must be printed here, or
    // the line reads as a promise it keeps only some turns (batch R2c).
    const condition = subject === 'here' ? hereCondition(effect.scope) : '';
    // **Which roads a counted route line is about** (batch C7). The route arm
    // below never runs for a counted row — this branch answers and returns — so
    // the one narrowing that arm would have printed has to be printed here, or
    // The Harbour Chain's coin by the distance reads as a coin on every road.
    // Said in the same words `routeWhose` uses, so the two clauses of one card
    // cannot describe the same roads differently.
    //
    // **And the crossing** (Scientific batch S3, Books from the Ships): a
    // counted row narrowed to foreign or to home roads says which, in
    // `routeWhose`'s words for it, for the same reason.
    const roads: string[] = [];
    if (effect.where === 'route') {
      // **Where the road starts** (Magisterial batch MG4, the shared
      // Travelling Players): the first counted route line that narrows its
      // origin. `routeWhose`'s words, with "a city" for "every city", because
      // the clause is about each road, as its destination clause is.
      if (effect.origin !== undefined) {
        const where = cityScopeWords(effect.origin);
        roads.push(`sent from ${where.startsWith('every ') ? `${indefinite(where.slice(6))} ${where.slice(6)}` : where}`);
      }
      if (effect.mode !== undefined) roads.push(effect.mode === 'sea' ? 'run by sea' : 'run overland');
      if (effect.crossing !== undefined) {
        roads.push(
          effect.crossing === 'international'
            ? 'that end in another empire’s city'
            : 'between two of your own cities',
        );
      }
    }
    const medium = roads.length === 0 ? '' : `, on trade routes ${roads.join(' and ')}`;
    out.push({
      text:
        `${payoutWords(effect, 1, voice)}${place.paidIn} per ${countWords(effect.per, words)}` +
        `${here}${cap}${condition}${counted}${medium}`,
    });
    return;
  }

  if (effect.fromOthers !== undefined) {
    // Canossa and The Congress of Princes: a share of what other empires make.
    const share = `${effect.percent}% of the ${effect.to} of`;
    if (effect.fromOthers === 'allies') {
      const who = effect.where === 'city' ? scopeWordsFor(subject, effect.scope) : 'you';
      out.push({ text: `${who} ${who === 'you' ? 'gain' : 'gains'} ${share} each of your allies` });
    } else {
      const who = effect.where === 'city' ? `${scopeWordsFor(subject, effect.scope)} gains` : 'gain';
      out.push({
        text: `${who} ${share} each empire whose capital follows your religion`,
        // Two of these stand under the rule's own clause on one face, so the face says it shorter.
        faceText: `${who} ${share} empires whose capital follows your religion`,
      });
    }
    return;
  }

  if (basis === 'rate') {
    if (effect.fromRate === undefined) return;
    out.push({
      text: effect.percent === undefined
        ? `${payoutWords(effect)} per ${countWords(effect.per, RATE_WORDS[effect.fromRate])}`
        : `gain ${effect.to} equal to ${effect.percent}% of your ${RATE_WORDS[effect.fromRate].many}`,
    });
    return;
  }

  if (basis === 'mirror') {
    out.push({
      text:
        // The master list's ratified words (The Curia, 2026-08-28). The verb
        // is left unmarked: a mirror is a fact about the town and puts nothing
        // on the buildings, so it is not the "supplies" test (batch R2d).
        `${effect.category} buildings supply ${effect.to} equal to their ` +
        `${effect.from}, in ${scopeWordsFor(subject, effect.scope)}`,
    });
    return;
  }

  if (basis === 'share') {
    if (effect.where === 'hex' && effect.on !== undefined) {
      // The Book of Ingenious Devices.
      const share = effect.percent === 50 ? 'half its' : `${effect.percent}% of its`;
      out.push({ text: `every ${tileConditionWords(effect.on)} gains ${effect.to} equal to ${share} ${effect.from}, rounded down` });
      return;
    }
    if (effect.on !== undefined) {
      // The Deep Caves: the share reads the town's worked hexes of one kind.
      const share = effect.percent === 100 ? '' : `${effect.percent}% of `;
      out.push({
        text: `${scopeWordsFor(subject, effect.scope)} gains ${effect.to} equal to ${share}the ${effect.from} of each worked ${tileConditionWords(effect.on)}`,
      });
      return;
    }
    if (effect.fromEmpire) {
      out.push({ text: `${scopeWordsFor(subject, effect.scope)} gains ${effect.to} equal to ${effect.percent}% of your empire's ${effect.from}` });
      return;
    }
    // "Gained again as", which is the wording the rate conversions were
    // ratified in (Cuius Regio, 2026-09-02) and the only one that does not
    // read as though the town *loses* the harvest it sells: nothing is taken
    // away, a share of it is paid a second time in another voice.
    out.push({
      text:
        `${effect.percent}% of the ${effect.from} in ${scopeWordsFor(subject, effect.scope)} ` +
        `is gained again as ${effect.to}`,
    });
    return;
  }

  // --- the flat bag, at each of the four grounds ----------------------------

  if (effect.where === 'hex') {
    if (effect.on === undefined) return;
    const on = effect.on;
    const words = effect.ownYieldOnly ? `${signed(effect.science ?? effect.food ?? 0)} of the improvement's own yields` : bagWords(effect);
    // The scope trails the hex as a clause of its own, because a scoped tile
    // line is about *whose* ground: Petra's desert is the desert of one town,
    // and the sentence has to say so without turning the hex into a
    // possessive nobody can parse.
    const whose = effect.scope === undefined ? '' : `, in ${cityScopeWords(effect.scope)}`;
    // **And once for each of them**, where the row is paid per peak
    // (`perAdjacentMountain`). A tail rather than a word inside the hex's own
    // phrase: the condition already says *which* hexes ("every farm beside a
    // mountain") and this says how many helpings one of them is worth, which is
    // a different sentence and reads as one — "on every farm beside a mountain,
    // once for each mountain".
    const perPeak = effect.perAdjacentMountain === true ? ', once for each mountain' : '';
    // **And once for every neighbour that answers** (`perNeighbour`, first
    // printed in batch C2 for Mining Districts). The peaks' tail one field over
    // and the same sentence: the condition above says which hexes are paid and
    // this says how many helpings one of them is worth. The divisor rides in
    // `per` and the ceiling in `max`, exactly as a counted line's do, so the
    // whole clause reads "on every worked mine, once for every 2 adjacent hexes
    // with a Mine".
    const perAge = effect.perStandingTurns ? `, once for each ${effect.perStandingTurns} turns the improvement has stood` : '';
    const ring = effect.perNeighbour;
    const perRing =
      ring === undefined
        ? ''
        : `, once for every ${countWords(effect.per, {
            one: `adjacent ${tileConditionWords(ring)}`,
            many: `adjacent ${tileConditionWords(ring).replace(/\bhex\b/, 'hexes')}`,
          })}` + (effect.max === undefined ? '' : ` (at most ${effect.max})`);
    // **And once for each thing its own town counts** (batch DT13, the pair
    // hex/count). The town is the one working the hex, so the words say "its".
    // A count of the whole world (batch B1, Ecclesia's towns that follow) is not
    // the town's, so it carries no "in its town".
    const perTownCount =
      basis === 'count'
        ? `, for each ${countWords(effect.per, countNoun(effect, 'in its town'))}` +
          (countNamesItsTown(effect) || !townCount(effect) ? '' : ' in its town') +
          (effect.max === undefined ? '' : ` (at most ${effect.max})`)
        : '';
    if (words) {
      out.push({
        text: `${words} on every ${tileConditionWords(on)}${whose}${perPeak}${perRing}${perTownCount}${perAge}`,
      });
    }
    // The percentage is its own clause, because it is a share of a *different*
    // number: the flat is what the card pays and this is what the works pay
    // half again of. Said as "the works on" so a player knows which half moved.
    //
    // **No "more" after a signed percent** (batch L1, §1c): "+100%" and "more"
    // both signal an increase, and together they read as two of them — the user
    // read "pays +100% more" as a quadrupling. The sign carries the direction
    // and the noun carries what it is a share of.
    if (effect.percent !== undefined && effect.percent !== 0) {
      out.push({
        text:
          `the works on every ${tileConditionWords(on)} pay ` +
          `${signed(effect.percent)}%${whose}`,
      });
    }
    // The ground's share, its own clause for the works' reason exactly, and
    // "the ground of" so the player knows which half moved. A doubling reads
    // as a doubling rather than as "+100% more", because that is the sentence
    // The Old Ways was ratified in.
    if (effect.basePercent !== undefined && effect.basePercent !== 0) {
      out.push({
        text:
          effect.basePercent === 100
            ? `the ground of every ${tileConditionWords(on)} pays double${whose}`
            : `the ground of every ${tileConditionWords(on)} pays ` +
              `${signed(effect.basePercent)}%${whose}`,
      });
    }
    // The whole hex's share (Dominion batch D8, The Strategoi's citadels): its
    // own clause, said as "the yields of" because the share reaches all of
    // them, the lines other cards put on the hex included. A doubling reads as
    // doubled, as the card says it, and a share that takes it all away (Crop
    // Rotation, batch DT2) reads as yielding nothing, as that card says it. A share
    // taken over the others (batch DT19c) says so, as `buildingYieldPercent` does.
    if (effect.wholePercent !== undefined && effect.wholePercent !== 0) {
      const last = effect.appliedLast === true ? ', after every other change to the hex' : '';
      out.push({
        text:
          effect.wholePercent === 100
            ? `the yields of every ${tileConditionWords(on)} are doubled${last}${whose}`
            : effect.wholePercent === 200
            ? `the yields of every ${tileConditionWords(on)} are tripled${last}${whose}`
            : effect.wholePercent === -100
              ? `every ${tileConditionWords(on)} yields nothing${last}${whose}`
              : `the yields of every ${tileConditionWords(on)} are ` +
                `${signed(effect.wholePercent)}%${last}${whose}`,
      });
    }
    return;
  }

  if (effect.where === 'route') {
    // **All six voices since batch C8.** A caravan paid five and faith stayed
    // out of `RouteYieldLine` while nothing paid it; Pilgrim Markets does, so
    // the bag is read whole. This was a real gap and not only a missing card:
    // Mansa Musa's The Hajj has always printed "+2 faith" on a road and the
    // words dropped it here exactly as the fold dropped the figure.
    const words = bagWords({
      food: effect.food,
      production: effect.production,
      gold: effect.gold,
      science: effect.science,
      culture: effect.culture,
      faith: effect.faith,
    });
    // **The share, said in its own clause** — The Silk Exchange's doubled
    // beakers and songs. It is a sentence about what the road *already*
    // carries, so it cannot be folded into the flat's phrase; a row that says
    // both prints both, in the order the fold applies them.
    //
    // **Voices at one percentage are one clause** (batch L1, §1c): the row
    // carries a list because the fold multiplies voice by voice, and a player
    // reading two sentences that differ in one word is reading one rule twice.
    // The figure leads, and it drops the "more" the signed percent already
    // says — see the works' clause above.
    const shares: { percent: number; voices: string[] }[] = [];
    for (const share of effect.share ?? []) {
      if (share.percent === 0) continue;
      const voice = share.yield === 'all' ? 'everything' : share.yield;
      const held = shares.find((group) => group.percent === share.percent);
      if (held === undefined) shares.push({ percent: share.percent, voices: [voice] });
      else held.voices.push(voice);
    }
    for (const group of shares) {
      out.push({
        text: `${signed(group.percent)}% ${listWords(group.voices)} on ${routeWhose(effect)}`,
      });
    }
    if (!words) return;
    const whose = routeWhose(effect);
    out.push({ text: `${words} on ${whose}` });
    return;
  }

  const words = bagWords(effect);
  if (!words) return;
  if (effect.where === 'empire') {
    out.push({ text: `${words} to the empire` });
    return;
  }
  // The bilateral grant at the town scale: the payee is a foreign city holding
  // this empire's trading post, and no scope can say that because a scope narrows
  // the towns a line already reaches. So the phrase is the payee's own.
  if (effect.payee === 'host') {
    out.push({ text: `${words} in every foreign city holding your trading post` });
    return;
  }
  out.push({ text: `${words} in ${scopeWordsFor(subject, effect.scope)}` });
}

/**
 * **Where a counted line's town is said, and in which words** — the whole of the
 * subject rule at the one clause that needed it (batch L1, §1b).
 *
 * Two phrases, because a counted line names two towns and they are not always
 * the same one: `paidIn` trails the *payout* ("+1 science **in every city**")
 * and `counted` says where the *count* is taken ("per building **there**").
 *
 * The three readings a row can carry, and they are the three the evaluator
 * already distinguishes:
 *
 *   · `where: 'city'` — every town pays for its own. The realm leads and the
 *     count trails as "there", so a player reads the promise once per town;
 *   · `where: 'capital'` — one town pays for its own. "In your capital … there";
 *   · `where: 'empire'` with a town-scoped count — the realm pays once for the
 *     sum over its towns, so nothing leads and the count says "in your cities".
 *
 * A `'here'` subject short-circuits all three: the clause is printed beside the
 * town it is about, so it says "in this city" once, at the end, exactly as it
 * always has.
 */
/** The town-scoped counts whose words carry their own place. See `countPlace`. */
const SELF_PLACED_COUNTS: readonly CountKind[] = ['townsInRange', 'buildingsInRange', 'publicWorkKindsInRange', 'hexesFromCapital'];

interface CountPlace {
  /** Trails the payout. `" in every city"`, `" in your capital"`, `""`. */
  paidIn: string;
  /** The town the count is taken in. `"there"`, `"in your cities"`, `""`. */
  counted: string;
}

function countPlace(effect: CardPaysEffect, subject: ClauseSubject): CountPlace {
  // **Is *this line* asked of a town?** `isCityScopedCount`'s question on the
  // words' side of the wall, and the same two clauses: a count that can only
  // ever be asked of a town, or a line narrowing one that could be asked either
  // way (`within`).
  const cityScoped =
    effect.within === 'city' ||
    (effect.count !== undefined && CITY_SCOPED_COUNTS.includes(effect.count));
  // **Where the figure lands**, printed where the row narrows it: a capital line
  // said as a bare "+1 production" is a card that lies by omission, and so — at
  // the draft — is a per-town line that never says how many towns there are.
  const paidIn =
    effect.where === 'route' && effect.payTo === 'origin'
      ? ' in the town each trade route leaves'
      : effect.where === 'capital'
      ? ' in your capital'
      : effect.where === 'city' && subject !== 'here'
        ? ` in ${scopeWordsFor(subject, effect.scope)}`
        : '';
  if (!cityScoped) {
    // A city can be paid for the population of the whole empire.
    const counted = effect.where === 'city' && effect.count === 'population' && effect.admits === undefined
      ? 'in your empire'
      : '';
    return { paidIn, counted };
  }
  // The counts of the Expansionist build of 2026-12-18 that are measured from
  // the town but reach past it name their own place ("within 6 hexes", "from
  // your capital"), so "there" would say it twice.
  if (effect.count !== undefined && SELF_PLACED_COUNTS.includes(effect.count)) return { paidIn, counted: '' };
  if (subject === 'here') return { paidIn, counted: 'in this city' };
  // A route line is counted in the town the trade route left (Commerce batch
  // T2, The Grain Barges). Its clause names no town before the count, so
  // "there" would point at nothing. `tilesInBorders` says the same words in
  // its own noun.
  if (effect.where === 'route') return { paidIn, counted: 'in the origin city' };
  if (effect.where !== 'empire') return { paidIn, counted: 'there' };
  // A scope names which towns the empire's sum walks (The Acropolis' capital,
  // Dominion batch D4), so the words name them too.
  return {
    paidIn,
    counted: effect.scope === undefined ? 'in your cities' : `in ${scopeWordsFor(subject, effect.scope)}`,
  };
}

/** The one place an effect becomes a sentence. Every arm, no default silence. */
function describeEffect(
  effect: CardEffect,
  out: CardClause[],
  subject: ClauseSubject = 'empire',
): void {
  const kind = effect.kind;
  switch (kind) {
    // **The one shape that pays a voice** (batch E5). Eight arms until the
    // merge — `cityYields`, `tileYield`, `empireYields`, `routeYield`,
    // `mirrorYield`, `countScaled`, `yieldConversion`, `rateConversion` — and
    // the five clauses below are those eight sentences unchanged, chosen by the
    // row's own two dimensions rather than by eight names for them.
    case 'pays':
      describePays(effect, out, subject);
      return;
    case 'percentYields': {
      if (effect.yield === 'largest') {
        // The Staple Towns (the Expansionist build of 2026-12-18).
        out.push({
          text: `${signed(effect.percent)}% to the yield each city makes most of, in ${scopeWordsFor(subject, effect.scope)}`,
        });
        return;
      }
      const voice = effect.yield === 'all' ? 'all yields' : effect.yield;
      // A row that reaches the empire's own income too (batch DT19c, The Contented
      // City) is about more than towns, and it does not touch the bills.
      out.push({
        text:
          effect.empireIncome === true
            ? `${signed(effect.percent)}% ${voice} income, before maintenance`
            : `${signed(effect.percent)}% ${voice} in ${scopeWordsFor(subject, effect.scope)}`,
      });
      return;
    }
    case 'greatWorkBonus': {
      if (effect.from !== undefined && effect.count === undefined) {
        // The Athanor of Prague: the points made from one yield.
        const more = effect.percent === 100 ? 'count twice' : `count ${effect.percent}% more`;
        out.push({ text: `Great Work points made from ${effect.from} in ${cityScopeWords(effect.scope)} ${more}` });
        return;
      }
      const count = effect.count === undefined ? '' : ` per ${countWords(effect.per, countNoun({ kind: 'pays', where: 'empire', basis: 'count', count: effect.count, admits: effect.admits, tile: effect.tile }, ''))}`;
      const cap = effect.max === undefined ? '' : ` (at most ${signed(effect.percent * effect.max)}%)`;
      const scope = effect.scope === undefined ? '' : `, in ${cityScopeWords(effect.scope)}`;
      out.push({ text: effect.currency ? `Your ${effect.currency} buys ${effect.percent}% more Great Work points${count}${cap}${scope}` : `${signed(effect.percent)}% to Great Work points sent by your towns${count}${cap}${scope}` });
      return;
    }
    case 'productionBonus': {
      if (effect.category === 'project') {
        // The Grove of Academus: a project is held, so the line says so.
        const what = effect.project === undefined ? 'city projects' : projectPlural(effect.project);
        const where = effect.scope === undefined ? 'your cities hold' : `${cityScopeWords(effect.scope)} holds`;
        out.push({ text: `${where} ${what} ${effect.percent}% faster` });
        return;
      }
      if (effect.buildingFilter === 'capitalHas') {
        // The Apoikia (the Commerce Doctrines of 2026-12-16) names a shelf, and
        // says the percentage as production, as its card does.
        out.push({
          text:
            effect.buildingCategory === undefined
              ? `Your other towns build buildings your capital already has ${effect.percent}% faster`
              : `Your other towns gain ${signed(effect.percent)}% production toward ${effect.buildingCategory} buildings your capital holds`,
        });
        return;
      }
      if (effect.buildingFilter === 'newestAge') {
        out.push({ text: `+${effect.percent}% production toward ${effect.category === 'wonder' ? 'wonders' : 'buildings'} of your current age` });
        return;
      }
      if (effect.buildingFilter === 'defensive') {
        out.push({ text: `Towns build fortifications ${effect.percent}% faster` });
        return;
      }
      if (effect.buildingFilter === 'charterUnlocked') {
        out.push({ text: `${signed(effect.percent)}% production toward buildings your charters unlock` });
        return;
      }
      if (effect.buildingFilter === 'earlierAges') {
        out.push({ text: `Towns build buildings of earlier ages ${effect.percent}% faster` });
        return;
      }
      // The named row beats the silhouette beats the category, because that is
      // the order of how specific they are: "toward Temples", "toward mounted
      // units", "toward buildings".
      // The plural is composed off the **plain** name and then marked, exactly
      // as `countNoun` does it: pluralising a marked string would put the `s`
      // after the closing brackets.
      const what = effect.publicWork === true
        ? // The Curator of Waters (batch DT6): the class the cards read.
          'public works'
        : effect.empireBuilding === true
        ? // The class, ahead of the category and behind the named row: a rider
          // that says "empire buildings" is narrower than one that says
          // "culture buildings" and wider than one that names the Forum.
          'empire buildings'
        : effect.empireBuilding === false
        ? // The other half of the same question — "ordinary" is the word the
          // ratified text uses for a building that is not one of the realm's
          // single great houses, and the line has to say it or a card that
          // exempts them reads as if it did not.
          'ordinary buildings'
        : effect.building
        ? ref(
            isWonder(effect.building) ? 'wonder' : 'building',
            effect.building,
            // **A one-of-a-kind row has no plural.** A discount on Temples is a
            // discount on however many a realm raises, and a discount on The
            // Magnum Opus is a discount on the one — "The Magnum Opuses" is a
            // sentence about a thing that cannot exist. `oneOfAKind` is the same
            // line `liveEffects` divides its sources on, asked here for the
            // words rather than for the reading.
            oneOfAKind(effect.building)
              ? buildingDef(effect.building).name
              : buildingPlural(buildingDef(effect.building).name, 2),
          )
        : effect.supplies
          ? `buildings that supply ${effect.supplies}`
          : effect.buildingCategory
          ? `${effect.buildingCategory} buildings`
          : effect.modelClass
            ? `${effect.modelClass} units`
            : // The ordinary filter, which is the only one of the four that can
              // say "ships" — `filterWords` is the same table `unitStat` and
              // `combatLine` print through, so one card cannot call a hull one
              // thing and another card call it another.
              effect.class
              ? filterWords(effect.class)
              : `${effect.category}s`;
      // The scope trails as its own clause, exactly as a scoped `tileYield`'s
      // does: "+20% production toward wonders, in your capital" says *where* the
      // hammers are quicker without turning the category into a possessive.
      const whose = effect.scope === undefined ? '' : `, in ${cityScopeWords(effect.scope)}`;
      // **What one helping buys**, where the share is counted (The Great
      // Consecration). Through the count's own noun — the very table a `pays`
      // count, a counted wall and a counted trickle print through — so four
      // surfaces name one count one way. The ceiling is said in the figure a
      // player reads off the card, not in helpings: "at most +40%" is the
      // sentence, and "at most 8 helpings" is the plumbing.
      const counted =
        effect.count === undefined
          ? ''
          : ` per ${countWords(
              effect.per,
              countNoun(
                {
                  kind: 'pays',
                  where: 'empire',
                  basis: 'count',
                  count: effect.count,
                  // The towns a `citiesAdmitted` count counts (Expansionist
                  // batch E2). Every other count ignores it.
                  admits: effect.admits,
                  // The hexes a `tilesInBorders` count counts (batch DT6, The
                  // Gobelins).
                  tile: effect.tile,
                  category: effect.countCategory,
                },
                '',
              ),
            )}` +
            (effect.max === undefined
              ? ''
              : ` (at most ${signed(effect.percent * effect.max)}%)`);
      // The empire stage (Dominion batch D7, The Marian Reforms) multiplies what
      // the town's own bonuses made, and the words say so.
      const staged = effect.stage === 'empire' ? ", after the town's own bonuses" : '';
      // The Great Designs (Scientific batch S3): the bonus holds only while no
      // met empire knows the technology that opens what is being built.
      const ahead =
        effect.aheadOfMet === true
          ? ', while no empire you have met knows the technology that opens it'
          : '';
      // The Academy of Gondishapur and The Külliye (batch DT19c): the clause says
      // what the bonus leaves out, in the words of the row's text.
      const except = effect.skipsBeadRows === true ? ', except buildings that grant beads' : '';
      out.push({
        text: `${signed(effect.percent)}% production toward ${what}${except}${counted}${whose}${staged}${ahead}`,
      });
      return;
    }
    case 'rulePercent':
      out.push({
        text:
          RULE_WORDS[effect.rule](effect.percent, effect) +
          // A rate that names towns says which, for `cityYields`' reason: an
          // unqualified "of the stored food kept when a city grows" reads as a
          // law of the realm, and Common Table is a law of one congregation.
          // The damage a town takes names its towns itself, as its subject.
          (effect.scope === undefined || effect.rule === 'damageTaken'
            ? ''
            : `, in ${cityScopeWords(effect.scope)}`),
      });
      return;
    case 'happiness':
      out.push({
        // **A line hung on a building says so** (batch B2): the ledger prints it
        // as the building's, so the card must too, or a player reading "+1
        // happiness in every city with a Temple" would go looking for a line
        // that is filed under the temple. See `CardHappinessEffect.building`.
        //
        // **And a scope on a one-town line says so too** (the user's tree pass
        // of 2026-09-10): the Public Bath is worth its contentment only in a
        // connected town, and the evaluator has
        // always asked (`cityLocalHappiness`) — it was the words that were
        // silent, so the row printed a promise it kept conditionally. A town's
        // own line says it as a **condition** rather than as "in every
        // connected city", which on a building that stands in one place
        // would be a sentence about the realm.
        text:
          effect.building !== undefined
            ? `${buildingPluralName(effect.building)} supply ${signed(effect.amount)} happiness`
            : `${signed(effect.amount)} happiness` +
              (effect.per === 'city'
                ? ` in ${scopeWordsFor(subject, effect.scope)}`
                : effect.scope === undefined
                  ? ''
                  : subject === 'here'
                    ? ` while this city is ${scopeCondition(effect.scope)}`
                    : ` in ${cityScopeWords(effect.scope)}`),
      });
      return;
    case 'authority':
      out.push({
        text:
          `${signed(effect.amount)} authority capacity` +
          // **The scope replaces the noun rather than trailing after it**: "per
          // connected city" is the sentence, and "per city, in every connected
          // city" is that sentence said twice. Built off `cityScopeWords` — the one sentence-builder — with
          // its leading promise taken off, so an adjective still sits before the
          // noun ("per puppet city") and a qualifier after it.
          (effect.per === 'city' ? ` per ${eachWords(effect.scope)}` : '') +
          // **The ceiling in capacity**, which is the figure the card prints:
          // The Great Chancery pays two a town to a ceiling of twelve, and "at
          // most 6 cities" would be the arithmetic asking the player to do it.
          (effect.per === 'city' && effect.max !== undefined
            ? ` (at most ${signed(effect.max)})`
            : ''),
      });
      return;
    case 'happinessTierBoost':
      if (effect.points !== undefined) {
        out.push({ text: `${signed(effect.points)} percentage points to the bonus your positive happiness pays` });
      }
      if (effect.percent !== undefined) {
        const text = effect.percent === 100
          ? 'Your bonus from spare happiness is doubled'
          : `${signed(effect.percent)}% to the bonus from spare happiness`;
        out.push({ text });
      }
      return;
    case 'combatLine': {
      const each = signed(effect.amount);
      // "per adjacent friendly combat unit", never "per 1 adjacent friendly
      // combat units": a helping of one is the thing itself, and printing the
      // 1 is what made The Marshals read like a rounding error.
      const scale = effect.scaled
        ? ` per ${countWords(effect.scaled.per, scaleNoun(effect.scaled))}` +
          (effect.scaled.max === undefined ? '' : ` (at most ${signed(effect.scaled.max)})`)
        : '';
      // Who the line is for, when it is not for everybody — the Alhambra's
      // mounted +2 read as a bare "+2 combat strength" until `class` was
      // printed, which is a card that lies by omission.
      // Only the units a levy raised, where the row says so (Expansionist batch
      // E10, Watch and Ward): "for units raised by a levy".
      const who =
        effect.levied === undefined
          ? effect.class === undefined
            ? ''
            : ` for ${filterWords(effect.class)}`
          : ` for ${effect.class === undefined ? 'units' : filterWords(effect.class)} ${leviedWords(effect.levied)}`;
      // And who it is *against*, for the same reason: Lautaro's line read as a
      // flat "+3 combat strength" until the horses were printed.
      const against = effect.vsClass === undefined ? '' : ` against ${filterWords(effect.vsClass)}`;
      // A condition that takes an argument prints its own argument — see
      // `combatWhenWords`, the one place a condition is put into words. The
      // side of the fight is said with it (batch DS8): "when defending".
      const when = combatSideWords(effect.side, effect.when);
      const text = `${each} combat strength${who}${against}${scale} ${when}`.trim();
      out.push({
        text,
        // Class labels use wider type on the card. Keep the full term in the description.
        ...(effect.when.test === 'always' && effect.class !== undefined
          ? { faceText: markBuildingKinds(text.replace('combat strength', 'strength')) }
          : {}),
      });
      return;
    }
    case 'unitStat': {
      // A rank narrows the pieces too (The Keshik, Dominion batch D2): "mounted
      // units that are a Veteran or better".
      const who =
        (effect.class ? filterWords(effect.class) : effect.bought === true ? 'units' : 'all units') +
        (effect.bought === true ? ' you have bought' : '') +
        (effect.rank === undefined ? '' : ` that are ${rankOrBetter(effect.rank)}`);
      if (effect.enemyOccupant) {
        out.push({ text: `enemy units in your territory have ${signed(effect.amount)} movement, to a minimum of one` });
        return;
      }
      const where = WHERE_WORDS[effect.where ?? 'anywhere'];
      const amount = effect.amount;
      // The Commissariat: a heal that needs no rest.
      if (effect.stat === 'heal' && effect.always === true) {
        out.push({ text: `${who} heal ${amount} more each turn${where}, even when they move or attack` });
        return;
      }
      // **Charges are the one stat that is not a standing fact about a piece.**
      // Every other `unitStat` is asked of a unit that is already on the board —
      // `fullMovement`, `sightOf`, `healUnits` all read the card each time — but
      // `cardExtraCharges` is read exactly once, by `createUnit`, and the number
      // it hands over is written into `chargesLeft` and never revisited. So a
      // worker already standing in the field gains nothing when the Order is
      // slotted, and the sentence has to say so: "workers: +1 charge" promised a
      // fleet-wide refit that never happens. Said in the *card's* voice rather
      // than as a footnote, which is how the ratified text reads it.
      if (effect.stat === 'charges') {
        // The Wildwood Compact (batch DT12) is the first row to take a charge
        // away, and "gain -1 charge" is not how a person says that.
        if (amount < 0) {
          const fewer = amount === -1 ? '1 less charge' : `${-amount} fewer charges`;
          out.push({ text: `newly created ${who} have ${fewer}${where}` });
          return;
        }
        const charges = amount === 1 ? 'charge' : 'charges';
        out.push({ text: `newly created ${who} gain ${signed(amount)} ${charges}${where}` });
        return;
      }
      out.push({ text: `${who}: ${signed(amount)} ${STAT_WORDS[effect.stat]}${where}` });
      return;
    }
    case 'unitStamp': {
      // "**Newly created**", exactly as the `charges` arm above says it, and for
      // that arm's reason: a stamp is written at the birth, so a soldier already
      // standing in the field gains nothing when the Order is slotted. A sentence
      // that promised a fleet-wide refit would be a card that lies.
      const hp = (effect.hp ?? 0);
      const strength = (effect.strength ?? 0);
      const movement = (effect.movement ?? 0);
      // Where the stamp is written, when the row narrows it to one town — the
      // Terracotta Army's "units built in this city". The same sentence-builder
      // every other scoped clause uses, so a stamp and a yield say "in every
      // city with a Cathedral" the same way.
      // **Which pieces**, and **which till** (Mercenaries). The silhouette is
      // the roster's own word (`filterWords`) so "military units" and "mounted
      // units" are one clause; the bank trails, because a player reads *what is
      // stamped* first and *how it was paid for* second.
      // And **which levy raised it**, where the row narrows to levied pieces
      // (The Trained Bands, Expansionist batch E1).
      const who =
        (effect.class === undefined ? 'units' : filterWords(effect.class)) +
        (effect.levied === undefined ? '' : ` ${leviedWords(effect.levied)}`);
      const paid = effect.bought === undefined ? '' : ` bought with ${effect.bought}`;
      const born =
        effect.scope === undefined
          ? `${who}${paid}`
          : `${who}${paid} in ${cityScopeWords(effect.scope)}`;
      if (hp !== 0) {
        out.push({ text: `newly created ${born} gain ${signed(hp)} maximum health` });
      }
      if (strength !== 0) {
        out.push({ text: `newly created ${born} gain ${signed(strength)} combat strength` });
      }
      // The league a piece is born with, said in the same sentence as the other
      // two marks — "movement" is the word every allowance clause in the game
      // already uses (`unitStat`'s above), so a stamp and a standing bonus read
      // alike and a player can tell them apart only by "newly created", which is
      // exactly the difference.
      if (movement !== 0) {
        out.push({ text: `newly created ${born} gain ${signed(movement)} movement` });
      }
      // **What a unit is gained with** (Dominion batch D1): experience and a
      // starting rank. "You gain" rather than "newly created", because these two
      // are read when a town gains a unit (`realiseItem`) and never for a unit
      // from a ruin, which is a different set of units from the marks above.
      // A levied piece is already said to be raised, so "you gain" is left off.
      const gain = effect.levied === undefined ? ' you gain' : '';
      const gained =
        effect.scope === undefined
          ? `${who}${gain}${paid}`
          : `${who}${gain}${paid} in ${cityScopeWords(effect.scope)}`;
      if ((effect.experience ?? 0) > 0) {
        out.push({ text: `${gained} start with ${effect.experience} experience` });
      }
      if (effect.rank !== undefined) {
        out.push({ text: `${gained} start as ${rankName(effect.rank)}s` });
      }
      // **What is hung on the unit for a while** (Commerce batch T6,
      // Mercenary Contracts), with the turns it runs from the birth. An upkeep
      // waiver, the only thing hung today, is said whole. Anything else is
      // said in the hung effects' own words, as a landing's blessing is.
      const timed = effect.timed;
      if (timed !== undefined && timed.effects.length > 0) {
        const turns = Math.max(1, Math.floor(timed.turns));
        const waiver = timed.effects.every(
          (inner) => inner.kind === 'upkeepRebate' && inner.free === true,
        );
        if (waiver) {
          out.push({ text: `${born} cost no upkeep for ${turns} turns` });
        } else {
          const inner = describeEffects(timed.effects, subject)
            .filter((clause) => clause.deferred !== true)
            .map((clause) => clause.text);
          if (inner.length > 0) {
            out.push({ text: `newly created ${born} gain ${listWords(inner)} for ${turns} turns` });
          }
        }
      }
      return;
    }
    case 'rule': {
      // **A town that counts as holding a building** (Expansionist batch E12,
      // The Cura Aquarum). The towns come first, as the card says them, and the
      // building is named as a keyword.
      if (effect.rule === 'doubleGarrisonBonus' && effect.rank) {
        out.push({ text: `${rankName(effect.rank)} units in a garrison give twice the per-unit garrison bonuses of your other cards` });
        return;
      }
      if (effect.rule === 'holdsBuilding' && effect.building !== undefined) {
        out.push({
          text: `${scopeWordsFor(subject, effect.scope)} counts as having ${buildingWords(effect.building)}`,
        });
        return;
      }
      // **A counted lift of the one-to-a-realm limit** (Scientific batch S8,
      // The Second Seat): how many extra copies, of what, and in which towns.
      if (effect.rule === 'buildsEverywhere' && (effect.max !== undefined || effect.empireBuilding === true)) {
        out.push({ text: limitLiftWords(effect) });
        return;
      }
      // **A rule that shuts some towns' treasuries** (batch DT7, The Flying Money).
      // The towns are the row's scope, said as one town, because the ordinary
      // trailing "in every city" would read as the reverse of what the rule means.
      if (effect.rule === 'buysOnlyInScope' && effect.scope !== undefined) {
        const where = cityScopeWords(effect.scope).replace(/^every /, 'a ');
        out.push({ text: `units and buildings may be bought with gold only in ${where}` });
        return;
      }
      // **A rule with a figure** (Scientific batch S9): the Opus rules and the
      // prototypes, said whole. See `figureRuleWords`.
      const figured = figureRuleWords(effect);
      if (figured !== null) {
        out.push({ text: figured });
        return;
      }
      // **A rule about one building names it** (batch C7, Caravanserai Cities).
      // The stem in the table has a slot for the row's name rather than the
      // name baked in, so the words come from the building table exactly as
      // every other named thing in a describer does — and as a keyword ref, so
      // the Compendium links it.
      if (effect.building !== undefined) {
        out.push({ text: FLAG_RULE_BUILDING_WORDS(effect.rule, buildingWords(effect.building)) });
        return;
      }
      // **A rule about one work names it** (Scientific batch S5, The Studium
      // Generale), the building's case one table over.
      if (effect.improvement !== undefined) {
        out.push({ text: FLAG_RULE_IMPROVEMENT_WORDS(effect.rule, effect.improvement) });
        return;
      }
      // **A rule about several works names them** (Expansionist batch E9, The
      // Two Harvests). Said of one hex at a time, so the names need no plural.
      if (effect.rule === 'fieldsTended' && (effect.improvements ?? []).length > 0) {
        const works = effect.improvements!.map((id) => ref('improvement', id, improvementDef(id).name));
        const first = improvementDef(effect.improvements![0]!).name;
        const or = works.length === 1 ? works[0]! : `${works.slice(0, -1).join(', ')} or ${works[works.length - 1]}`;
        out.push({
          text: `${indefinite(first)} ${or} of yours also counts as tended land for your cards, but not as wild land`,
        });
        return;
      }
      // A rule of the whole realm reads as itself; a rule of one line of
      // soldiers is said **of that line**, because "mounted units: pillaging
      // costs your units no movement" is the plumbing showing through a sentence
      // that ought to be about horsemen. See `FLAG_RULE_CLASS_WORDS`.
      // A rule narrowed to some towns says which, at the end ("in every city
      // with a Temple"). Only the faith-purchase rules carry a scope.
      const inTowns = effect.scope === undefined ? '' : ` in ${scopeWordsFor(subject, effect.scope)}`;
      // Rally to the Standard (Dominion batch D12): the kind of unit and the
      // range belong inside the sentence, so it is said whole here.
      if (effect.rule === 'rallyToGeneral' && effect.range !== undefined) {
        const unit = effect.class === undefined ? 'unit' : filterWords(effect.class).replace(/s$/, '');
        out.push({
          text:
            `${indefinite(unit)} ${unit} you gain appears beside your nearest great general instead of in its city, ` +
            `if that general stands within ${effect.range} ${effect.range === 1 ? 'hex' : 'hexes'} of the city`,
        });
        return;
      }
      // The Limitanei (Dominion batch D13): the cap on the extra hexes is said
      // after the towns the row names. A cap of one is the same as "a town with
      // a garrison works one more hex" (batch DS2), so it is said that way.
      if (effect.rule === 'garrisonWorks' && effect.class === undefined && effect.rank === undefined) {
        if (effect.max === 1) {
          out.push({ text: `a city with a unit stationed there works one more hex${inTowns}` });
          return;
        }
        const cap = effect.max === undefined ? '' : `, at most ${effect.max} more`;
        out.push({ text: `${FLAG_RULE_WORDS[effect.rule]}${inTowns}${cap}` });
        return;
      }
      // The Gifts of the Faithful (Devotion batch DV3): faith buys only one
      // category of building, so the category leads the sentence. The faith
      // category is said as "religious", the cards' own word, so the sentence
      // does not say "faith" twice.
      if (effect.rule === 'faithBuysBuildings' && effect.buildingCategory !== undefined) {
        const kind = effect.buildingCategory === 'faith' ? 'religious' : effect.buildingCategory;
        out.push({ text: `${kind} ${FLAG_RULE_WORDS[effect.rule]}${inTowns}` });
        return;
      }
      if (effect.class === undefined && effect.rank === undefined) {
        out.push({ text: `${FLAG_RULE_WORDS[effect.rule]}${inTowns}` });
        return;
      }
      // A rank leads the line it narrows (The Varangian Guard's "Elite units",
      // Dominion batch D2).
      const ranked = effect.rank === undefined ? '' : `${rankName(effect.rank)} `;
      const who = `${ranked}${effect.class === undefined ? 'units' : filterWords(effect.class)}`;
      const narrowed = FLAG_RULE_CLASS_WORDS[effect.rule];
      out.push({
        text: `${narrowed ? narrowed(who) : `${who}: ${FLAG_RULE_WORDS[effect.rule]}`}${inTowns}`,
      });
      return;
    }
    case 'windfallRider': {
      // The occasion, narrowed where the row narrows it — "killing a barbarian
      // unit" rather than "killing a unit". See `occasionWords`.
      // The rider narrowed to **whose piece did it**, as a leading clause rather
      // than a suffix on each grant: the narrowing belongs to the rider and a
      // row may carry three of them (War Chief does), so a suffix would say it
      // three times. Glued to the occasion because every clause below opens
      // with the occasion — one seam, and a grant shape added later inherits
      // the narrowing without this arm being touched.
      // A rider that asks for a rank says the class inside the noun instead
      // (Veteran Colonies, the ruling of 2026-12-03): "disbanding a military
      // unit with a rank", which is shorter and reads as one rule.
      // A purchase rider with an empty filter pays for any unit at all (The
      // Bargain Tables), which is the noun of the occasion's own phrase.
      const anyUnitBought =
        effect.occasion === 'purchase' && effect.class !== undefined && Object.keys(effect.class).length === 0;
      const only =
        effect.class === undefined || effect.ranked === true || anyUnitBought ? '' : `for ${filterWords(effect.class)} alone, `;
      // **The four narrowings D2c added, in a parenthesis after the occasion.**
      //
      // A parenthesis and not a trailing clause, which is the whole of what
      // makes them readable: English narrows "killing a barbarian unit" from the
      // inside and none of these can go there, so glued on with a comma they ran
      // straight into the verb — *"completing a building, where it is a culture
      // building, and only the first of its kind grants +20 production"* is a
      // sentence with two main clauses and no join. The parenthesis is the same
      // aside the ceiling already uses ("at most +30 science") and it closes
      // before the verb arrives.
      //
      // They ride the **occasion** rather than each grant, for the leading
      // clause's stated reason: a row may carry several grants (The Master
      // Workshops carries two) and a suffix on each would say the narrowing
      // twice.
      const narrowings: string[] = [];
      if (effect.vsFewerTechs === true) narrowings.push('against an empire that knows fewer technologies than you');
      if (effect.buildingCategory !== undefined) {
        narrowings.push(`a ${effect.buildingCategory} building`);
      }
      if (effect.empireBuilding === true) narrowings.push('an empire building');
      if (effect.empireBuilding === false) narrowings.push('not an empire building');
      // The Apprentices (batch R1): no wonder and no Magnum Opus. On a building
      // completed the occasion's own phrase already says it, because a wonder
      // is not a building in the card's words, so the aside is for any other
      // occasion a row might name.
      if (effect.foreignTown === true) narrowings.push('in a foreign city');
      // The Psalter: the ten-turn credit of a kept rite is not a start.
      if (effect.excludeKeptRites === true) narrowings.push('not again while the town keeps it');
      if (effect.exceptWonders === true && effect.occasion !== 'buildingCompletion') {
        narrowings.push('not a wonder or the Magnum Opus');
      }
      // The Dedications (Scientific batch S8): the any-of filter, one phrase
      // with "or" between the tests.
      if (effect.anyOf !== undefined && effect.anyOf.length > 0) {
        narrowings.push(effect.anyOf.map(buildingTestWords).join(' or '));
      }
      // A first the occasion's own phrase can say (Devotion batch DV6) takes
      // the place of that phrase below, and needs no aside.
      const firstSaid =
        effect.first === undefined ? undefined : FIRST_OCCASION_WORDS[effect.occasion]?.[effect.first];
      if (effect.first !== undefined && firstSaid === undefined) narrowings.push(FIRST_WORDS[effect.first]);
      if (effect.oncePerBuildingKind) narrowings.push('the first time you complete each kind');
      if (effect.oncePerTurn === true) narrowings.push('at most once a turn');
      // Dominion batch D5: The New Code's ten turns. Copying the Enemy's "unit
      // you cannot build yet" narrows the noun, so it is said inside the
      // occasion's phrase below.
      if (effect.oncePerTurns !== undefined) {
        narrowings.push(`at most once every ${effect.oncePerTurns} turns`);
      }
      if (effect.defending === true) narrowings.push('only while it defends');
      // The Last Commission (Magisterial batch MG8): the rider pays only while
      // a town of yours builds the Magnum Opus.
      if (effect.whileRaisingOpus === true) narrowings.push('only while you are building the Magnum Opus');
      if (effect.whileFundingGreatWork === true) narrowings.push('only while a city funds the Great Work');
      // The Second Sitting (Magisterial batch MG10): the rider pays only for
      // a hand you paid culture for. Said inside the occasion's own phrase
      // where the moment has a hand, and in the parenthesis otherwise.
      const paidSaid =
        effect.paidHand === true ? PAID_HAND_OCCASION_WORDS[effect.occasion] : undefined;
      if (effect.paidHand === true && paidSaid === undefined) {
        narrowings.push('only for a hand you paid culture for');
      }
      // Land Speculation (Commerce batch T5): the tile test on the hex the
      // moment names. Said inside the occasion's own phrase where it has a
      // hex ("buying a hex carrying a resource"), and in the parenthesis
      // otherwise.
      const hexWords = effect.on === undefined ? undefined : tileConditionWords(effect.on);
      // **"A building" narrows the moment from the inside** (batch C3), the way
      // the family does and for the family's stated reason: "buying anything (a
      // building)" is a parenthesis undoing the word in front of it, where
      // "buying a building" is the sentence the card actually makes. Applied to
      // the occasion's own phrase rather than glued on, and an occasion with no
      // such phrase is left alone — which keeps a row written onto the wrong
      // occasion silent rather than wrong.
      const occasionSaid =
        (effect.occasion === 'purchase' && effect.grant?.fromOccasion === 'gold' && !effect.anyBuilding
          ? 'buying anything with gold' : undefined) ??
        (effect.occasion === 'buildingCompletion' && effect.grant?.freeRerolls
          ? 'finishing or buying a building' : undefined) ??
        (effect.eitherSide && effect.occasion === 'declareWar' ? 'entering a war' : undefined) ??
        (effect.whenDefending && effect.occasion === 'declareWar' ? 'an empire declaring war on you' : undefined) ??
        (effect.byRoute === true && effect.occasion === 'postEstablished'
          ? 'one of your trade routes opening a new trading post' : undefined) ??
        (effect.occasion === 'tech' && effect.charterTech === true ? 'completing a charter technology' : undefined) ??
        (effect.occasion === 'projectHeld' && effect.project !== undefined
          ? `one of your cities holding ${projectWords(effect.project)}` : undefined) ??
        firstSaid ??
        paidSaid ??
        occasionWords(
          effect.occasion,
          effect.vsBarbarians === true,
          effect.capturedWonder === true,
          effect.wonder === true,
          effect.family,
        );
      // Up Through the Ranks names the rank it pays for, inside the occasion's
      // own phrase (Dominion batch D1): "one of your units becoming an Elite".
      // An occasion with no rank in its phrase is left as it was.
      const said =
        effect.rank === undefined
          ? occasionSaid
          : effect.occasion === 'death' ? `losing one of your ${rankName(effect.rank)} units`
          : occasionSaid.replace(
              'earning a rank',
              `becoming ${indefinite(rankName(effect.rank))} ${rankName(effect.rank)}`,
            );
      // The size a town reaches (`atPopulation`), said inside the occasion's
      // own phrase where the table has one ("a city reaching 15 citizens for
      // the first time"), and in the parenthesis otherwise (Expansionist batch
      // E2, The Freedom of the City). Before E2 the narrowing was not printed.
      const sizedWords =
        effect.atPopulation === undefined ? undefined : AT_POPULATION_WORDS[effect.occasion];
      // The Devshirme: a size the town must have or pass.
      if (effect.populationAtLeast !== undefined) {
        narrowings.push(`with ${effect.populationAtLeast} or more citizens`);
      }
      if (effect.atPopulation !== undefined && sizedWords === undefined) {
        narrowings.push(`at ${effect.atPopulation} citizens`);
      }
      const sized =
        effect.atPopulation === undefined || sizedWords === undefined
          ? said
          : sizedWords(effect.atPopulation);
      // The Flood Festival names the improvement it pays for, inside the
      // occasion's own phrase, the way "a building" narrows "anything" above.
      // The Coming of the Water names the building it pays for, inside the
      // occasion's own phrase (Expansionist batch E3): "completing an Aqueduct".
      const built =
        effect.building === undefined
          ? sized
          : sized.replace(
              'a building',
              (() => {
                const name = buildingDef(effect.building).name;
                return `${indefinite(name)} ${ref('building', effect.building, name)}`;
              })(),
            );
      // A great person's work is founded rather than built (Scientific batch
      // S5, The Founding Gift: "a great scholar who founds an Academy"), and
      // the family whose piece lays it is said in front.
      const workFamily =
        effect.improvement === undefined ? undefined : improvementDef(effect.improvement).greatPerson;
      const named =
        effect.improvement === undefined
          ? built
          : built.replace(
              workFamily === undefined ? 'an improvement' : 'building an improvement',
              (() => {
                const name = improvementDef(effect.improvement).name;
                const work = `${indefinite(name)} ${ref('improvement', effect.improvement, name)}`;
                if (workFamily === undefined) return work;
                const who = workFamily === 'prophet' ? 'a prophet' : `a great ${workFamily}`;
                return `${who} founding ${work}`;
              })(),
            );
      // "killing a unit you cannot build yet" (Dominion batch D5, Copying the
      // Enemy), for the same reason "a building" narrows "anything".
      // "gaining a unit that no empire you have met can build" (Scientific
      // batch S3, Greek Fire), the same narrowing from the rivals' side.
      // "disbanding a military unit with a rank" (Veteran Colonies, the ruling
      // of 2026-12-03), the same narrowing of the noun, with the class.
      const rankedNoun =
        effect.class === undefined
          ? 'a unit with a rank'
          : `a ${filterWords(effect.class).replace(/\bunits\b/, 'unit')} with a rank`;
      const unbuilt =
        effect.fallenUnbuilt === true
          ? named.replace('a unit', 'a unit you cannot build yet')
          : effect.bought === true
            ? `${named} with a unit you have bought`
          : effect.unbuildableByMet === true
            ? named.replace('a unit', 'a unit that no empire you have met can build')
            : effect.ranked === true
              ? named.replace('a unit', rankedNoun)
              : named;
      // The town the moment happened in: "disbanding a unit in a city building
      // a wonder" (Dominion batch D7, the disband occasion), "a great
      // engineer's act in a city raising the Magnum Opus" (Expansionist batch
      // E5, The Master of Works).
      // A tile test the occasion's own phrase can say whole (Magisterial
      // batch MG9, The Landmark Bounds: "a great person laying a work") takes
      // the place of that phrase, where no improvement narrows it already.
      const hexSaid =
        effect.on === undefined || effect.improvement !== undefined
          ? undefined
          : ON_HEX_OCCASION_WORDS[effect.occasion]?.[effect.on.test];
      const onHex =
        hexWords === undefined
          ? unbuilt
          : hexSaid !== undefined
            ? hexSaid
            : unbuilt.includes('a hex')
              ? unbuilt.replace('a hex', `a ${hexWords}`)
              : `${unbuilt} on a ${hexWords}`;
      // One town of the class the scope names, with its adjectives in front
      // of the noun ("a devout city", Devotion batch DV4, The Psalter) and its
      // qualifiers after it ("a city building a wonder"). A scope that already
      // names one town ("your capital") is said as it is.
      const inTownWords = (scope: CityScope): string => {
        const each = eachWords(scope);
        return each.startsWith('your ') ? each : `${indefinite(each)} ${each}`;
      };
      const placed =
        effect.inTown === undefined
          ? onHex
          : effect.occasion === 'riteCompleted' && effect.inTown !== true
            ? onHex.replace('one of your cities completing', `${inTownWords(effect.inTown)} completing`)
          : effect.occasion === 'growth' && effect.inTown !== true
            ? onHex.replace('a city growing', `${inTownWords(effect.inTown)} growing`)
            : `${onHex} in ${effect.inTown === true ? 'one of your cities' : inTownWords(effect.inTown)}`;
      if (effect.buildingSupplies) narrowings.push(`buildings that supply ${effect.buildingSupplies}`);
      const occasion =
        only +
        (effect.anyBuilding === true ? placed.replace('anything', 'a building')
          : anyUnitBought ? placed.replace('anything', 'a unit') : placed) +
        (narrowings.length > 0 ? ` (${narrowings.join(', ')})` : '');
      // The **grant first**, then the riders on it. Rites of Blood pays fifteen
      // faith and the age multiplies it; leading with the multiplier said the
      // second half of a sentence whose first half had not been printed yet.
      const grant = effect.grant;
      // The Order count rides as a **suffix on the figure it multiplies**,
      // unlike the age, and the difference is what the two say: "pays once more
      // for each age you have reached" is a whole sentence about the payout,
      // while "for each Order you have seated" is a *rate*, and a rate read
      // as a separate clause repeats itself once per grant on the card ("a kill
      // grants +5 science", "a kill pays once per Order", "a kill grants +5
      // culture", …). War Chief carries two grants, so it would say it twice.
      const per = effect.perSlottedOrder === true ? ' for each Order you have seated' : '';
      // The age is a suffix on the figure too, when the rider grants a yield
      // or renown (Dominion batch D10). Take the City has two such riders, one
      // for science and one for culture. As a separate sentence, the age was
      // printed once for each rider, and the two copies were folded into
      // "×2" in the middle of the reward. A rider with no such figure
      // multiplies only the moment's own payout (Keeper of the Calendar's
      // ruin), so it keeps the separate sentence below. A heal is not
      // multiplied by the age, so it never takes the suffix.
      const ageOnFigure =
        effect.perAge === true &&
        ((grant?.yield !== undefined && grant.amount !== undefined) ||
          (grant?.renown !== undefined && grant.renown !== 0));
      const age = ageOnFigure ? ' for each age you have reached' : '';
      // A rider that pays only while the Opus is being built (The Last
      // Commission, Magisterial batch MG8) never falls back to the capital,
      // so its Opus town is named alone.
      const opusOnly = effect.whileRaisingOpus === true;
      if (grant?.yield !== undefined && grant.amount !== undefined) {
        if (grant.toGreatWork === true) {
          out.push({ text: `${occasion} adds ${grant.amount} Great Work points${age}${per}` });
          return;
        }
        if (grant.permanentTownYield) {
          out.push({ text: `${occasion} permanently adds ${signed(grant.amount)} ${grant.yield} per turn to that city` });
          return;
        }
        // A figure quoted in **turns** reads as turns, because that is the whole
        // sentence the card is making: "an extra turn of culture" is a promise
        // about the empire's own books, and printing the number the rate happens
        // to work out to today would be a card that says something different
        // every time it is looked at.
        if (grant.fromRate !== undefined) {
          const turns = grant.amount;
          // **A share of a turn reads as a share**, not as a fraction of one:
          // The Natural Philosophers pays a fifth of what the realm makes in a
          // year, and "0.2 extra turns of culture" is not a sentence anybody
          // has ever said out loud. Whole turns keep the words they had.
          const figure =
            Number.isInteger(turns)
              ? `${turns === 1 ? 'an extra turn' : `${turns} extra turns`} of ${grant.yield}`
              : `${Math.round(turns * 100)}% of a turn's ${grant.yield}`;
          out.push({ text: `${occasion} grants ${figure}${age}${per}` });
        } else if (grant.fromTowns !== undefined) {
          // The Master of Works (Expansionist batch E5): the other towns' own
          // turn of production, read when the moment comes.
          const towns = eachWords(grant.fromTowns).replace(/\bcity\b/, 'cities');
          const share = grant.amount === 1 ? '' : `${grant.amount} times `;
          out.push({
            text: `${occasion} grants ${grant.yield} equal to ${share}the production per turn of your other ${towns}${age}${grantDeliveryWords(grant, opusOnly)}${per}`,
          });
        } else if (grant.fromOccasion !== undefined) {
          // **A share of the moment reads as a share of the moment**, for the
          // reason the turn above it reads as turns: "culture equal to ten times
          // its population" is the promise the card makes, and printing whatever
          // it happened to come to on one occasion would be a card that says
          // something different every time it is read. A multiplier of one is
          // the bare measure ("culture equal to its strength"); a fraction reads
          // as a percentage, because "0.1 times the gold paid" is not a sentence
          // anybody has said out loud.
          // An occasion about the whole empire, or about the city that
          // finished a thing, says whose measure it is (Expansionist batch
          // E2): see `OCCASION_MEASURE_WORDS`.
          const measured = measuredWords(grant.yield, grant.amount, grant.fromOccasion, effect.occasion);
          // Two units are named here (The Condottieri), so "its" would not say which.
          const figure = effect.bought === true ? measured.replace('its strength', "the dead unit's strength") : measured;
          // The ceiling trails, because a player reads *what is paid* first and
          // *how much at most* second — the duration clause's own order, one
          // grant shape over.
          const cap = grant.max === undefined ? '' : `, at most ${Math.abs(grant.max)}`;
          // Where the food and hammers land, where the row says (Spolia's Opus
          // town, and Dominion batch D3's three).
          const where = grantDeliveryWords(grant, opusOnly);
          const lead = grant.capturedTechnology
            ? `${occasion} grants the cheapest technology the former owner knows and you do not. If there is none, you gain`
            : `${occasion} grants`;
          const later = grant.afterTurns === undefined ? '' : `, paid ${grant.afterTurns} turns later`;
          out.push({ text: `${lead} ${figure}${age}${where}${cap}${per}${later}` });
        } else if (grant.fromTownPopulation === true) {
          // The Journeymen (Scientific batch S6): each town paid by its own
          // citizens, so the town is named before the figure that reads it.
          const share = grant.amount === 1 ? '' : `${grant.amount} times `;
          out.push({
            text: `${occasion} grants ${townPopulationGrantWords(grant)} ${grant.yield} equal to ${share}its population${age}${per}`,
          });
        } else {
          // Once for each item a count finds (Dominion batch D5): Valhalla's
          // Monuments and The Mural Crown's great generals.
          const each = grant.perCount === undefined ? '' : ` for each ${grantCountWords(grant.perCount)}`;
          // The town comes before the age (Magisterial batch MG2, The
          // Overseers of Works), so the sentence reads "+100 production to
          // your capital for each age you have reached".
          out.push({
            text: `${occasion} grants ${signed(grant.amount)} ${grant.yield}${each}${grantDeliveryWords(grant, opusOnly)}${age}${per}`,
          });
        }
      }
      if (grant?.renown !== undefined && grant.renown !== 0) {
        // Renown reads as renown and never as a voice: it is the bucket a great
        // person comes out of, and a player who has read the Reliquary knows
        // exactly what the word buys.
        const favours =
          grant.renownFamily === undefined ? '' : `, favouring a great ${grant.renownFamily}`;
        // A share of the moment since Dominion batch D6 (Looted Art).
        const figure =
          grant.fromOccasion === undefined
            ? grant.fromRate === 'renownPerTurn' ? `${grant.renown} turns of renown` : `${signed(grant.renown)} renown`
            : measuredWords('renown', grant.renown, grant.fromOccasion, effect.occasion);
        out.push({ text: `${occasion} grants ${figure}${age}${favours}${per}` });
      }
      if (grant?.heal !== undefined) {
        // "**a further**" only where the occasion already pays a heal of its
        // own: pillaging heals `improvements.pillageHeal` to whoever struck the
        // works before a card has spoken, so a card that said "pillaging heals
        // 25" was quoting the base and promising nothing. A kill pays no heal at
        // all until The Oath-Bound says so, and "a further 15" there would have
        // been an increment on a number that does not exist.
        const further = OCCASIONS_THAT_HEAL.includes(effect.occasion) ? 'a further ' : '';
        out.push({
          text: `${occasion} heals ${further}${grant.heal}${per}`,
        });
      }
      // Dominion batch D3's four things a pillage can do besides pay.
      if (grant?.healFull === true) {
        out.push({ text: `${occasion} heals the unit fully${per}` });
      }
      if (grant?.strike !== undefined) {
        const hexes = grant.strike.range === 1 ? 'hex' : 'hexes';
        out.push({
          text:
            `${occasion} strikes every enemy city within ${grant.strike.range} ${hexes} ` +
            `with ${grant.strike.percent}% of the unit’s strength, and never takes it`,
        });
      }
      if (grant?.unrestBeside === true) {
        out.push({
          text: `${occasion} throws each enemy city beside the hex that has no garrison into unrest`,
        });
      }
      if (grant?.pillageBeside === true) {
        out.push({ text: `${occasion} also pillages every enemy improvement beside the hex` });
      }
      // Expansionist batch E3: a lasting mark on the land, said from the rule
      // book's own table so the figure and the hexes are the mark's.
      if (grant?.mark !== undefined) {
        const rule = RULES.improvements.hexMarks[grant.mark];
        const hexes = tileConditionWords(rule.while).replace(/\bhex\b/, 'hex');
        out.push({
          text:
            `${occasion} gives every ${hexes} in the borders of the city where it happens ` +
            `${bagWords(readTileYield(rule.yields))} for the rest of the game`,
        });
      }
      // Expansionist batch E9, The Marl Pits: the same, on the six hexes
      // beside the moment's hex. Where the mark has a chain, the cap is the
      // whole chain's yield, read off the same table.
      if (grant?.markBeside !== undefined) {
        const rule = RULES.improvements.hexMarks[grant.markBeside];
        const hexes = tileConditionWords(rule.while);
        const chain = markChainYield(grant.markBeside);
        const cap = chain.marks > 1 ? `, at most ${bagWords(chain.yields)} on one hex` : '';
        out.push({
          text:
            `${occasion} gives every ${hexes} beside it, inside your borders, ` +
            `${bagWords(readTileYield(rule.yields))} for the rest of the game${cap}`,
        });
      }
      // Magisterial batch MG9, The Landmark Bounds: the unowned hexes beside
      // the moment's hex join the nearest city.
      if (grant?.claimBeside === true) {
        out.push({ text: `${occasion} claims every unowned hex beside it for your nearest city` });
      }
      // Expansionist batch E10, Veteran Colonies: citizens in the town the
      // moment names. The town was already named in the occasion's own phrase
      // when the rider asks for one ("in one of your cities"), so the words
      // point back at it. A unit raised for free gives a citizen too, so the
      // words name no exception.
      if (grant?.citizens !== undefined && grant.citizens > 0) {
        // Batch DT13, The Censors: a grant to every town names them itself.
        const town =
          grant.toEveryTown === true
            ? grant.otherTownsOnly === true
              ? 'every other city of yours'
              : 'every city of yours'
            : grant.toEveryTown !== undefined
              ? cityScopeWords(grant.toEveryTown)
              : grant.toCapital ? 'your capital'
              : effect.inTown === undefined
                ? 'the city where it happens'
                : 'that city';
        const people = grant.citizens === 1 ? 'one more citizen' : `${grant.citizens} more citizens`;
        out.push({ text: `${occasion} gives ${town} ${people}${per}` });
      }
      if (grant?.timed !== undefined && grant.timed.effects.length > 0) {
        // Said in the **nested clauses' own words**, so a bill and a blessing
        // read alike and a shape added to the vocabulary is printed here without
        // this arm being touched. The duration trails, because a player reads
        // *what happens* first and *how long* second — a rite's label does the
        // same thing from the other end.
        // Through `describeEffects`, so two yields that share their cities are
        // one phrase: "+25% production and +25% culture in every city".
        const inner: CardClause[] = describeEffects(grant.timed.effects, subject);
        const turns = Math.max(1, grant.timed.turns);
        // **A bill and a blessing are the same shape and not the same
        // sentence.** Crassus hangs a penalty on the realm and The Triumphal Way
        // hangs a festival, so the verb is read off the nested clauses' own sign
        // rather than assumed: "costs your empire −1 happiness" is a double
        // negative, and "grants +5 happiness" is what the ratified text says.
        // A **percentage** is read the same way as a figure, and it has to be:
        // Hegemony hangs "+5% production in every city" on a capture, which is a
        // gift with no `amount` on it at all — and a clause read off nothing
        // defaults to the bill's sentence, so the row would have printed
        // "capturing a city costs your empire +5% production".
        //
        // **And a bag is read the same way as either** (batch GP1, 2026-09-09).
        // A `pays` row says its figure in the yield bag itself — Dinocrates'
        // "+3 production in every city" is `{ where: 'city', production: 3 }`,
        // with no `amount` and no `percent` anywhere on it — so a test that
        // knew only those two fields read the gift off nothing and printed
        // "completing a wonder costs your empire +3 production", which is the
        // exact double negative this comment already forbids one field over.
        // Three readings of "is this a gift", because the vocabulary has three
        // ways to write a figure and a shape added to it says so in one of them.
        const positiveBag = (nested: CardEffect): boolean =>
          VOICES.some((voice) => {
            const paid = (nested as Partial<Record<CityYieldKey, number>>)[voice];
            return typeof paid === 'number' && paid > 0;
          });
        const pays = grant.timed.effects.some(
          (nested) =>
            ('amount' in nested && typeof nested.amount === 'number' && nested.amount > 0) ||
            ('percent' in nested && typeof nested.percent === 'number' && nested.percent > 0) ||
            positiveBag(nested),
        );
        // **A window says it is a window** (batch C4, `WindfallGrantSpec.timed.
        // renews`). "for 5 turns" and "for the next 5 turns, however often it
        // happens" promise different things — one stacks and one does not — and
        // a player who was not told which would plan around the wrong one.
        const howLong = timedLengthWords(turns, grant.timed.renews === true);
        // A strength line for every unit names nobody, so the clause says who
        // gains it (The Marshalate).
        const army = grant.timed.effects.every(
          (nested) => nested.kind === 'combatLine' && nested.class === undefined && nested.levied === undefined,
        );
        out.push({
          text:
            `${occasion} ${pays && army ? 'grants all your units' : pays ? 'grants' : 'costs your empire'} ` +
            `${inner.map((clause) => clause.text).join('; ')} ${howLong}${per}`,
        });
      }
      // Scientific batch S8, The Invitations: a great person to call, the
      // words a commission's reward uses.
      if (grant?.greatPerson !== undefined) {
        const who = grant.greatPerson === 'any' ? 'a great person' : `a great ${grant.greatPerson}`;
        out.push({ text: `${occasion} grants ${who} to call${per}` });
      }
      if (grant?.healAll === true) {
        // A flag, so a sentence and not a figure — the ratified text is *heals
        // all*, and a number here would be a second, quieter rule.
        out.push({ text: `${occasion} heals every one of your units${per}` });
      }
      // Dominion batch D8, The Soldiers' Share: the heal and the rank around
      // the hex. One sentence when the two radii agree, as the card says it.
      if (grant?.healNearby) {
        out.push({ text: `${occasion} heals your units within ${grant.healNearby.range} hexes by ${grant.healNearby.amount} health` });
      }
      const healWithin = grant?.healWithin ?? 0;
      const rankWithin = grant?.rankWithin ?? 0;
      if (healWithin > 0 && healWithin === rankWithin) {
        out.push({
          text:
            `${occasion} fully heals every unit of yours within ${healWithin} hexes ` +
            `and raises each by one rank${per}`,
        });
      } else {
        if (healWithin > 0) {
          out.push({ text: `${occasion} fully heals every unit of yours within ${healWithin} hexes${per}` });
        }
        if (rankWithin > 0) {
          out.push({ text: `${occasion} raises every unit of yours within ${rankWithin} hexes by one rank${per}` });
        }
      }
      // Dominion batch D8, The Scourge of God: the effects hung on the unit
      // that acted, in the nested clauses' own words, as `timed` above.
      if (grant?.actorTimed !== undefined && grant.actorTimed.effects.length > 0) {
        const inner: CardClause[] = describeEffects(grant.actorTimed.effects, subject);
        const turns = Math.max(1, grant.actorTimed.turns);
        const howLong = timedLengthWords(turns, grant.actorTimed.renews === true);
        out.push({
          text:
            `${occasion} gives the unit ${inner.map((clause) => clause.text).join('; ')} ` +
            `${howLong}${per}`,
        });
      }
      if (grant?.unit === 'same') {
        out.push({ text: `${occasion} grants a second unit of the same kind; the copy does not create another copy` });
      }
      if (grant?.unit === 'randomMilitary') {
        out.push({ text: `${occasion} grants a random military unit${unitDeliveryWords(grant)}${per}` });
      }
      // Dominion batch D5's two unit kinds.
      // The Registan and The Devshirme.
      if (grant?.completeQueues !== undefined) {
        out.push({
          text:
            `${occasion} finishes what ${cityScopeWords(grant.completeQueues)} is working on${per}; ` +
            `wonders are excepted`,
        });
      }
      if (grant?.cardFromFormerOwner === true) {
        out.push({ text: `${occasion} grants a random card from the decks of the empire that held it${per}` });
      }
      // The Guarantor Powers' two for each independent town.
      if (grant?.unitCount !== undefined && (grant.unit === 'bestMelee' || grant.unit === 'bestRanged' || grant.unit === 'bestSiege')) {
        const line = grant.unit === 'bestMelee' ? 'melee' : grant.unit === 'bestRanged' ? 'ranged' : 'siege';
        const counted = grant.perCount === undefined ? '' : ` for every ${grantCountWords(grant.perCount)}`;
        out.push({
          text:
            `${occasion} grants ${grant.unitCount} ${grantedClassWords(line, grant.unitCount !== 1)}` +
            `${unitDeliveryWords(grant)}${counted}${per}, with no upkeep`,
        });
      } else if (grant?.unit === 'bestMelee') {
        out.push({
          text: `${occasion} grants ${grantedClassWords('melee')}${unitDeliveryWords(grant)}${grant.unitRank ? ` starting as ${indefinite(rankName(grant.unitRank))} ${rankName(grant.unitRank)}` : ''}${per}`,
        });
      }
      if (grant?.unit === 'bestSiege' && grant.unitCount === undefined) {
        out.push({ text: `${occasion} grants ${grantedClassWords('siege')}${unitDeliveryWords(grant)}${per}` });
      }
      if (grant?.unit === 'bestRanged' && grant.unitCount === undefined) {
        out.push({ text: `${occasion} grants ${grantedClassWords('ranged')}${unitDeliveryWords(grant)}${per}` });
      }
      if (grant?.unit === 'unlockedByTech') {
        out.push({
          text: `${occasion} grants one of each military unit it unlocks${unitDeliveryWords(grant)}${per}`,
        });
      }
      if (grant?.towardFallenTech !== undefined) {
        out.push({
          text:
            `${occasion} grants science toward the technology that unlocks that unit, ` +
            `equal to ${grant.towardFallenTech}% of its cost`,
        });
      }
      if (grant?.experienceAllMilitary) out.push({ text: `${occasion} gives each of your military units ${grant.experienceAllMilitary} experience` });
      if (grant?.lastingTownYieldsPerRank) out.push({
        text: `${occasion} permanently gives that town ${bagWords(grant.lastingTownYieldsPerRank)} per turn for each rank the unit holds`,
      });
      if (grant?.completeResearch) out.push({ text: `${occasion} completes your current technology` });
      if (grant?.orderDraft) out.push({ text: `${occasion} grants a free Order hand` });
      if (grant?.freeRerolls) out.push({ text: `${occasion} grants ${grant.freeRerolls} free reroll${grant.freeRerolls === 1 ? '' : 's'}` });
      if (grant?.freeDraft === true) {
        out.push({ text: `${occasion} deals you a free Order hand at once` });
      }
      if (grant?.pressure !== undefined && grant.pressure.amount !== 0) {
        // **The plain words** (hard rule 7): "pressure" is the ledger's word for
        // it, and what a player sees is their faith spreading to the towns near
        // where it happened. The range is said in hexes because it is the half a
        // player plans around — how close the fighting has to be.
        // A range of nought reaches only the city on the hex itself — The
        // Crusader Orders' captured town (batch S) — so it says that.
        //
        // **A lump for each citizen** (Devotion batch DV5, The Parishes): at
        // least the price of one convert for each citizen of the city on the
        // hex turns all of them, so the words say that. Any other share of the
        // moment says the figure it presses.
        const perConvert = Math.max(1, Math.floor(RULES.religion.pressurePerConvert));
        const turnsEveryone =
          grant.fromOccasion === 'population' &&
          grant.pressure.range <= 0 &&
          grant.pressure.amount >= perConvert;
        const reach =
          grant.pressure.range <= 0
            ? 'the city where it happens'
            : `every city within ${grant.pressure.range} hexes`;
        const scaled =
          grant.fromOccasion === undefined
            ? ''
            : `, with ${measuredWords('faith', grant.pressure.amount, grant.fromOccasion, effect.occasion)}`;
        // A majority lump (batch DT14, The Ribats) rides only a capture, so "it" is
        // the city the occasion names, and its figure is not one a player reads.
        if (grant.pressure.majority === true) {
          out.push({ text: `${occasion} converts it to your religion${per}` });
        } else {
          out.push({
            text: turnsEveryone
              ? `${occasion} turns every citizen of that city to your religion${per}`
              : `${occasion} spreads your religion to ${reach}${scaled || ` with ${grant.pressure.amount} pressure`}${per}`,
          });
        }
      }
      if (effect.percent !== undefined) {
        out.push({ text: `${occasion} pays ${signed(effect.percent)}%${per}` });
      }
      if (effect.perAge === true && !ageOnFigure) {
        // The multiplier is the age *number* (`highestAge`), so "once for each
        // age you have reached" is the exact reading and not a rounding of one:
        // ×1 in the first age, ×3 in the third. A rider that grants a yield or
        // renown says the age on that figure instead (see `ageOnFigure`).
        out.push({ text: `${occasion} pays once for each age you have reached` });
      }
      // A rider that multiplies only the *occasion's own* figure has no clause
      // to hang the suffix on, so it gets the sentence instead. Nothing on the
      // table reads this way today; it is here so the shape cannot ship silent.
      if (per !== '' && grant === undefined && effect.percent === undefined) {
        out.push({ text: `${occasion} pays again${per}` });
      }
      return;
    }
    case 'foundingRider': {
      // **The escort condition** (Dominion batch D1, The Armed Colony) is a
      // condition on the whole row, so every clause below says it at its end.
      const beside =
        effect.escort === undefined
          ? ''
          : `, when founded beside one of your ${filterWords(effect.escort)}`;
      const limit =
        (effect.maxCities === undefined ? '' : ` (first ${effect.maxCities} cities)`) + beside;
      if (effect.population !== undefined) {
        // "Citizens", never "population" (batch L1, §1b): the Compendium's word
        // for a town's people is the one every clause uses now, and a figure
        // quoted in it is a figure a player can point at on the city panel.
        const people = effect.population;
        out.push({
          text: `new cities start ${people} ${people === 1 ? 'citizen' : 'citizens'} larger${limit}`,
        });
      }
      if (effect.building !== undefined) {
        // The building's **name**, not its id: "a monument" is a lucky accident
        // of that row's spelling, and the next founding rider's would not be.
        out.push({
          text: `new cities are founded with ${buildingWords(effect.building)}${limit}`,
        });
      }
      if (effect.capitalPublicWorks === true) {
        // The Colonial Charters (the Expansionist build of 2026-12-18).
        out.push({ text: `new cities start with each public work your capital holds${limit}` });
      }
      if (effect.roads === true) {
        out.push({ text: `new cities are joined to your nearest city by road${limit}` });
      }
      if (effect.tradingPost === true) {
        out.push({ text: `new cities start with your trading post, so they are ${connectedWord()} at once${limit}` });
      }
      if (effect.claims !== undefined && effect.claims > 0) {
        const hexes = effect.claims === 1 ? 'hex' : 'hexes';
        out.push({
          text: `new cities claim ${effect.claims} more ${hexes} beside their borders at once${limit}`,
        });
      }
      if (effect.fromLargest !== undefined && effect.fromLargest > 0) {
        // The Great Colonies (Expansionist batch E2). A share with a common
        // name reads as that name ("a third"); any other reads as a rate.
        const share = SHARE_WORDS[effect.fromLargest];
        out.push({
          text:
            share === undefined
              ? `new cities start with one citizen for every ${effect.fromLargest} citizens of your largest city${limit}`
              : `new cities start with ${share} of the citizens of your largest city, rounded down${limit}`,
        });
      }
      if (effect.escort !== undefined && effect.rank !== undefined) {
        const rank = rankName(effect.rank);
        const first = effect.maxCities === undefined ? '' : ` (first ${effect.maxCities} cities)`;
        out.push({
          text: `a new city founded beside one of your ${filterWords(effect.escort)} makes that unit ${indefinite(rank)} ${rank}${first}`,
        });
      }
      if (effect.claimRadius !== undefined && effect.claimRadius > 1) {
        // The Staked Claims (Expansionist batch E4).
        out.push({
          text: `new cities claim every unowned hex within ${effect.claimRadius} hexes of them at once${limit}`,
        });
      }
      if (effect.unit !== undefined) {
        // The Frontier Militia (Expansionist batch E5), in the commission
        // reward's own words for a unit.
        const what =
          effect.unit === 'bestMelee'
            ? grantedClassWords('melee')
            : `${indefinite(unitDef(effect.unit).name)} ${ref('unit', effect.unit, unitDef(effect.unit).name)}`;
        out.push({ text: `new cities start with ${what} standing in them, free of upkeep${limit}` });
      }
      return;
    }
    case 'offerRider': {
      // The two halves of the hook, each said the way it reads. A named rule is
      // already a whole sentence; a widening is a figure, and a figure is a
      // thing a player has to be told — "+1 card in every Order hand".
      if (effect.rule !== undefined) {
        out.push({ text: OFFER_WORDS[effect.rule] });
        return;
      }
      if (effect.offer === undefined) return;
      if (effect.rerollsOnly) {
        const cards = effect.extra ?? 1;
        out.push({ text: `a hand you reroll deals ${cards} extra ${cards === 1 ? 'card' : 'cards'}` });
        return;
      }
      // **The third sentence this shape can make** (batch C3): a narrowed draft,
      // not a wider one. Read before the figure because a row carrying a family
      // deals no extra card at all — `explainOfferSize` skips it for the same
      // reason — so a figure printed here would be a promise nothing keeps.
      //
      // The fallback is said out loud. A player who reads "only great merchants"
      // and then draws an engineer has been lied to by the card, and the
      // fallback is the whole of the ruling this row exists under.
      if (effect.family !== undefined) {
        out.push({
          text:
            `${OFFER_DRAFT_WORDS[effect.offer]} shows only great ${effect.family}s, ` +
            `until there are none left to call`,
        });
        return;
      }
      const extra = (effect.extra ?? 1);
      // **What buys one helping**, where the rider is counted (Magisterial
      // batch MG6, The Hall of Wonders). The route rider's words for the same
      // three fields: the count's own noun, and the ceiling in cards because
      // that is the figure the card prints.
      const counted =
        effect.count === undefined
          ? ''
          : ` per ${countWords(
              effect.per,
              countNoun({ kind: 'pays', where: 'empire', basis: 'count', count: effect.count }, ''),
            )}` + (effect.max === undefined ? '' : ` (at most ${signed(extra * effect.max)})`);
      out.push({
        text: `+${extra} ${extra === 1 ? 'card' : 'cards'} in ${OFFER_DRAFT_WORDS[effect.offer]}${counted}`,
      });
      return;
    }
    case 'routeRider': {
      // A figure, and a figure is a thing a player has to be told — "+1 trade
      // route". `offerRider`'s widening half, read the same way.
      const extra = (effect.extra ?? 1);
      // **Where the slot is opened**, when the row opens one per town rather
      // than one per realm (Harbourmasters). The same sentence-builder every
      // other scoped clause uses, so a route and a yield say "in every coastal
      // city with a Harbour" the same way.
      const where =
        effect.scope === undefined ? '' : ` in ${scopeWordsFor(subject, effect.scope)}`;
      // **What buys one road**, where the rider is counted rather than scoped
      // (The Harbour Chain). The scope is read first in the evaluator, so it is
      // read first here too — a row asking both questions is asking one, and the
      // words say the one that pays. Through the count's own noun, and the
      // ceiling in roads because that is the figure the card prints.
      const counted =
        effect.scope !== undefined || effect.count === undefined
          ? ''
          : ` per ${countWords(
              effect.per,
              countNoun(
                {
                  kind: 'pays',
                  where: 'empire',
                  basis: 'count',
                  count: effect.count,
                  building: effect.building,
                  // The Merchant Guilds' merchants (Commerce batch T6).
                  family: effect.family,
                },
                '',
              ),
            )}` + (effect.max === undefined ? '' : ` (at most ${signed(extra * effect.max)})`);
      // **The sign is the figure's**, not the clause's (C1, The Scholars' Roads,
      // the first rider that *narrows* the realm's capacity): a hard-coded plus
      // printed "+-4 trade routes" the day a row bought its quality with fewer
      // roads. `signed` is the one place a figure's sign is written in this
      // file, and the plural still reads off the size rather than the sign, so
      // "−4 trade routes" and "+4 trade routes" are one sentence with one word
      // changed.
      out.push({
        text: `${signed(extra)} trade ${Math.abs(extra) === 1 ? 'route' : 'routes'}${counted}${where}`,
      });
      return;
    }
    case 'effectAmplifier': {
      if (effect.target === 'greatPersonUses') {
        const people = effect.family === undefined ? 'great people' : `great ${effect.family}s`;
        out.push({ text: `Your ${people} may take their action or build their work ${1 + Math.floor((effect.percent ?? 0) / 100)} times in any combination` });
        return;
      }
      // Two dials, one clause each, and a row that turns both says both — the
      // flat step first, because that is the order the arithmetic takes it in.
      //
      // **A family narrows the noun inside the sentence**, which is why the
      // table takes it rather than a qualifier being glued on the end: "a great
      // artist's act pays +100%" is the sentence, and "a great person's act pays
      // +100%, for artists" is that sentence apologising for itself.
      const who = effect.family;
      // **The School of Mines names its work** (Scientific batch S5): the
      // sentence is about the work standing on the deposit, so it is said
      // whole here with the work's name.
      if (effect.target === 'projectBurst' && effect.project !== undefined) {
        const burst = projectDef(effect.project).burst;
        const what = burst === undefined ? 'yield' : burst.yield;
        const percent = effect.percent ?? 0;
        out.push({
          text:
            `${projectWords(effect.project)} pays ${percent === 100 ? 'twice its' : `${signed(percent)}%`} one-time ${what}`,
        });
        return;
      }
      if (effect.target === 'routeYields' && effect.mode !== undefined) {
        out.push({ text: `your trade routes by ${effect.mode} pay ${signed(effect.percent ?? 0)}%` });
        return;
      }
      if (effect.target === 'depositWorkCopies' && effect.improvement !== undefined) {
        const name = improvementDef(effect.improvement).name;
        const copies =
          effect.amount === 1 ? 'one more copy of it' : `${signed(effect.amount ?? 0)} copies of it`;
        out.push({
          text: `each ${ref('improvement', effect.improvement, name)} of yours standing on a strategic resource supplies ${copies}`,
        });
        return;
      }
      // **The Casa da Índia** (Commerce batch T5): a share narrowed to a
      // luxury's yields is its own sentence, because "duplicate copies count"
      // would promise the happiness too.
      if (effect.target === 'luxuryDuplicates' && effect.yieldsOnly === true) {
        const percent = effect.percent ?? 0;
        out.push({
          text:
            percent === 100
              ? 'every copy of a luxury you hold pays its yields, not only the first'
              : `each further copy of a luxury you hold pays ${percent}% of its yields`,
        });
        return;
      }
      if (effect.amount !== undefined) {
        // Dominion batch D12, The Marshalate: a step paid once for each item a
        // count finds, with its cap, said after the step it scales.
        const each =
          effect.perCount === undefined ? '' : ` for each ${grantCountWords(effect.perCount)}`;
        const cap = effect.max === undefined ? '' : ` (at most ${signed(effect.max)})`;
        out.push({
          text: classNarrowed(
            familyNarrowed(`${AMPLIFIER_FLAT_WORDS[effect.target](effect.amount)}${each}${cap}`, who),
            effect.class,
          ),
        });
      }
      if (effect.percent !== undefined) {
        out.push({
          text: classNarrowed(
            familyNarrowed(
              // The War Academies raise the healing a pillage gives as well.
              effect.healing === true
                ? `your units gain ${signed(effect.percent)}% yields and healing from pillaging`
                : AMPLIFIER_WORDS[effect.target](effect.percent),
              who,
            ),
            effect.class,
          ),
        });
      }
      return;
    }
    case 'slotRider': {
      // A figure, and a figure is a thing a player has to be told — the route
      // rider's own reading one council over. "Free" is the word the design uses
      // for a chair a government did not have to pay for.
      //
      // Since batch DT9 it says what the chair is. A Doctrine's face prints this
      // beside "your last wildcard chair", and "free" named nothing the player
      // can find on the council screen.
      //
      // Since batch DT11 a figure below nought closes chairs (Scutage).
      const extra = effect.extra ?? 1;
      const size = Math.abs(extra);
      const count = size === 1 ? 'one' : size === 2 ? 'two' : String(size);
      const change = extra < 0 ? 'fewer' : 'more';
      const slot = effect.slot ?? 'wildcard';
      if (effect.count === 'citiesAdmitted') {
        out.push({
          text: `you have ${count} ${change} ${slot} ${size === 1 ? 'chair' : 'chairs'} for each ${eachWords(effect.admits)}`,
        });
        return;
      }
      if (effect.count === 'alliances') {
        out.push({ text: `you have ${count} ${change} ${slot} ${size === 1 ? 'chair' : 'chairs'} for each alliance you hold` });
        return;
      }
      const counted = effect.count === 'wonders' ? ` for every ${effect.per ?? 1} wonders you hold, up to ${effect.max} more` : '';
      out.push({ text: `you have ${count} ${change} ${slot} ${size === 1 ? 'chair' : 'chairs'}${counted}` });
      return;
    }
    case 'meterRule': {
      // Two shapes wear this hook and they read differently. A **switch** — a
      // rule of the meters suspended, carried as `value: 1` because the shape
      // has no boolean — is already a whole sentence in `METER_RULE_WORDS`, and
      // "borders keep growing … is 1" was that sentence with its plumbing left
      // showing. A **number** is a figure a player has to be told.
      // **A city price says which cities**, off the one sentence-builder, or the
      // row prints a promise it keeps in four towns out of twenty. The noun is
      // the scope's with its leading "every" taken off — "the authority a city
      // holding an empire building costs" — which is where English puts an
      // adjective and where `eachWords` already puts one for the writ's own
      // gains. "A city but your capital" is not English, so a scope that leaves
      // out the capital says "each" instead.
      const costNoun = effect.scope === undefined ? '' : eachWords(effect.scope);
      const costArticle = costNoun.includes('but your capital') ? 'each' : indefinite(costNoun);
      // **A share of the citizens' cost forgiven** (The Vici, Bread and
      // Circuses). Said as who pays less, and by how much: "citizens in a city
      // of 7 citizens or fewer cost no happiness", "citizens above 10 in a city
      // cost half their happiness".
      if (effect.rule === 'citizenRelief') {
        const percent = Math.min(100, effect.percent ?? 0);
        const above = effect.above ?? 0;
        const who = above > 0 ? `citizens above ${above} in a city` : 'citizens';
        const where = effect.scope === undefined || above > 0 ? '' : ` in ${indefinite(costNoun)} ${costNoun}`;
        const cost =
          percent >= 100 ? 'cost no happiness' : percent === 50 ? 'cost half their happiness' : `cost ${percent}% less happiness`;
        out.push({ text: `${who}${where} ${cost}` });
        return;
      }
      const words =
        effect.rule === 'cityCost' && effect.scope !== undefined
          ? `the authority ${costArticle} ${costNoun} costs`
          : METER_RULE_WORDS[effect.rule];
      if (METER_RULE_SWITCHES.includes(effect.rule)) {
        out.push({ text: words });
        return;
      }
      // A delta is a rise or a fall in a figure the player already knows, so it
      // is said that way — "the authority a captured city costs falls by 1" —
      // rather than as a bare signed number hanging off a noun phrase.
      const delta = effect.delta ?? 0;
      // A percentage on a town's price (The Universal Monarchy, Dominion batch
      // D4) is said the same way, as a rise or a fall. +100% is "doubles".
      if (effect.value === undefined && effect.percent !== undefined) {
        const percent = effect.percent;
        out.push({
          text:
            percent === 100
              ? `${words} doubles`
              : `${words} ${percent < 0 ? 'falls' : 'rises'} by ${Math.abs(percent)}%`,
        });
        return;
      }
      out.push({
        text:
          effect.value !== undefined
            ? `${words} is ${effect.value}`
            : `${words} ${delta < 0 ? 'falls' : 'rises'} by ${Math.abs(delta)}`,
      });
      return;
    }
    case 'conditionRule': {
      const inner: CardClause[] = [];
      for (const nested of effect.then) describeEffect(nested, inner, subject);
      out.push({
        text: `${CONDITION_WORDS[effect.when.test]}${conditionValue(effect.when)}${
          effect.when.test === 'atWar' && effect.when.withEmpire === true ? ' with another empire' : ''
        }: ${inner
          .map((clause) => clause.text)
          .join('; ')}`,
      });
      return;
    }
    case 'cityStat': {
      const stat = effect.stat === 'defense' ? 'city defence' : effect.stat === 'hp' ? 'maximum city hit points' : 'city sight';
      // **What buys one helping**, where the row is counted — Siegecraft's
      // citizens on the walls. The count's own noun, the same table a `pays`
      // count prints through, so one card counting townsfolk for hammers and
      // another counting them for walls read as the same sentence. A category
      // count (Devotion batch DV3, The Sacred Precincts) names the category,
      // and "there" says the buildings are the town's own, as The Painted
      // Chapels' line says it. A row counted across the empire (Magisterial
      // batch MG3, The Bulwark of Marvels) prints the empire's noun: "per
      // wonder you hold".
      const probe: CardPaysEffect = {
        kind: 'pays',
        where: 'city',
        basis: 'count',
        count: effect.count,
        ...(effect.within === 'empire' ? {} : { within: 'city' as const }),
        ...(effect.category === undefined ? {} : { category: effect.category }),
      };
      const each =
        effect.count === undefined
          ? ''
          : ` per ${countWords(effect.per, countNoun(probe, ''))}${effect.category === undefined ? '' : ' there'}`;
      // The cap, as the most the line can add (The Peace of God: 15 helpings
      // of +2 is "at most +30"). `max` counts helpings, as it does on a `pays`
      // row, so the figure printed is the amount times the helpings.
      const cap =
        effect.count === undefined || effect.max === undefined
          ? ''
          : ` (at most ${signed(effect.amount * effect.max)} ${stat})`;
      out.push({
        // **The subject, not "every city"** (batch L1): the Great Wall's five
        // points of defence stand in the town that holds the stones and a
        // Blessing of Arms in the town keeping the rite, and both said "every
        // city" until the class supplied the word. See `scopeWordsFor`.
        text: `${scopeWordsFor(subject, effect.scope)}: ${signed(effect.amount)} ${stat}${each}${cap}`,
      });
      return;
    }
    case 'metaRule':
      // Double Time (Dominion batch D7) is the second rule: how many times an
      // Order's turn effects happen.
      if (effect.rule === 'turnEffectRepeats') {
        out.push({
          text:
            effect.value === 2
              ? "your Orders' effects that happen at the end of a turn or every few turns happen twice"
              : `your Orders' effects that happen at the end of a turn or every few turns happen ${effect.value} times`,
        });
        return;
      }
      // The Age of Reason (Scientific batch S6) is the third rule: how many
      // times your Orders count a technology you complete.
      if (effect.rule === 'techCountsTwice') {
        out.push({
          text:
            effect.value === 2
              ? 'your Orders count each technology you complete twice'
              : `your Orders count each technology you complete ${effect.value} times`,
        });
        return;
      }
      if (effect.rule === 'scalersCountTwice') {
        const scaler = ref('concept', 'scaler', 'Scalers');
        const gain = effect.value === 2 ? 'twice as much' : `${effect.value} times as much`;
        out.push({ text: `your ${scaler} gain ${gain} each time` });
        return;
      }
      // The Immortals (Magisterial batch MG8) is the fourth rule: how many
      // times each legacy you hold is read.
      if (effect.rule === 'legaciesCountTwice') {
        out.push({
          text:
            effect.value === 2
              ? 'the legacy of each great person you have spent counts twice'
              : `the legacy of each great person you have spent counts ${effect.value} times`,
        });
        return;
      }
      // The Serapeum (batch DT9): how many times each god is read.
      if (effect.rule === 'godsCountTwice') {
        out.push({
          text:
            effect.value === 2
              ? 'each of your gods gives twice its effects'
              : `each of your gods gives its effects ${effect.value} times`,
        });
        return;
      }
      if (effect.rule === 'commissionsCountTwice') {
        out.push({
          text:
            effect.value === 2
              ? 'the lasting rewards of your commissions apply twice'
              : `the lasting rewards of your commissions apply ${effect.value} times`,
        });
        return;
      }
      if (effect.rule === 'ritesCountTwice') {
        // A rule for some towns says which: "in every city of 9 or fewer citizens".
        const where = effect.scope === undefined ? '' : ` in ${cityScopeWords(effect.scope)}`;
        out.push({ text: `your rites pay ${readingsWords(effect.value)}${where}` });
        return;
      }
      if (effect.rule === 'beliefYieldsCountTwice') {
        out.push({ text: `your beliefs pay their yields ${readingsWords(effect.value)}` });
        return;
      }
      // The Union of Lublin (batch DT9). The value says nothing.
      if (effect.rule === 'governmentsOfTier') {
        out.push({ text: 'you also gain the abilities of the other two governments of your tier' });
        return;
      }
      out.push({
        text: `a newly placed Order is locked for ${effect.value} turns instead of ${METER.sealTurns}`,
      });
      return;
    case 'unlocksBuilding': {
      // No longer struck through: buildings can be bought (Entry XXIX) and
      // `cardUnlocksBuilding` is read by `isUnlocked`, so The Gilded Court
      // really does hand the Gilded Hall over.
      //
      // **And it says what the building does** (the playthrough note of
      // 2026-09-05): a charter whose whole face read "Unlocks the Chapel" told a
      // player drafting it the name of a thing and nothing else, and the name of
      // a thing is not a reason to spend a slot on it. The clause is the
      // building's **own** description (`describeBuildingRow`) rather than a
      // sentence written onto the card, so the Compendium's shelf and this face
      // cannot disagree and a re-cut building re-prints itself here.
      //
      // Live clauses only: a deferred half is *struck through* where it is
      // printed, and there is no striking half of a sentence.
      const does = describeBuildingRow(effect.building)
        .filter((clause) => clause.deferred !== true)
        .map((clause) => clause.text)
        .join('; ');
      // The Forward Plans (Scientific batch S8): a row opened only in some
      // towns says which, before what the building does.
      const towns =
        effect.scope === undefined ? '' : ` in ${cityScopeWords(effect.scope).replace(/^every /, 'any ')}`;
      // **A card that opens three wonders** (The House of Salomon) has no room for
      // all of it, so the face leaves out the renown that every wonder pays and
      // names the wonder's own city in two words. The full text keeps both.
      const short = !isWonder(effect.building)
        ? undefined
        : describeBuildingRow(effect.building)
            .filter((clause) => clause.deferred !== true && !/^\+\d+ renown (?:per turn|the turn)/.test(clause.text))
            .map((clause) => clause.text.split(`every city with ${theBuilding(effect.building)}`).join('its city'))
            .join('; ');
      out.push({
        text: `unlocks ${theBuilding(effect.building)}${towns}${does === '' ? '' : ` — ${does}`}`,
        ...(short === undefined ? {} : { faceText: `unlocks ${theBuilding(effect.building)}${towns}${short === '' ? '' : `: ${short}`}` }),
      });
      return;
    }
    case 'unlocksUnit': {
      // `unlocksBuilding`'s clause one table over, and a rule from the day it
      // was written: `cardUnlocksUnit` is read by `isUnlocked`, so Holy Order
      // really does hand the Templars over and this face is not a promise.
      //
      // It names the **bank**, because the whole of what the row is is a piece
      // no queue will take — a clause that said only "unlocks the Knights
      // Templar" would leave a player looking for them in a build list.
      const def = unitDef(effect.unit);
      const marked = ref('unit', effect.unit, def.name);
      const bank = def.purchase?.currency;
      out.push({
        text: `unlocks the ${marked}${bank === undefined ? '' : `, called with ${bank}`}`,
      });
      return;
    }
    case 'pantheonSlots': {
      const slots = effect.amount;
      // The Seven Councils (batch DT15): room in the religion, not a god's place.
      if (effect.pool !== undefined) {
        const more = slots === 1 ? 'one more' : `${slots} more`;
        out.push({ text: `your religion may hold ${more} ${effect.pool} ${slots === 1 ? 'belief' : 'beliefs'}` });
        return;
      }
      out.push({ text: `${signed(slots)} pantheon ${slots === 1 || slots === -1 ? 'slot' : 'slots'}` });
      return;
    }
    case 'purchaseRider': {
      const percent = effect.percent;
      // What the rider rides on, in the row's own terms: a filter can name a
      // kind of unit and cannot name a building at all, so `on` supplies the
      // noun and `class` narrows it only where narrowing means anything.
      const on = effect.on ?? 'unit';
      const currency = effect.currency ?? (on === 'route' ? 'gold' : undefined);
      const power = currency
        ? `Your ${currency} buys ${buyingPowerWords(percent)} more`
        : `You gain ${buyingPowerWords(percent)} buying power`;
      if (on === 'everyPurchase') {
        const bank = effect.currency === undefined ? '' : ` with ${effect.currency}`;
        out.push({ text: percent < 0
          ? power
          : `Everything you buy${bank} costs ${percent}% more` });
        return;
      }
      // **Which shelf**, where the building half names one (The Tithe's
      // religious houses). `CardProductionBonusEffect.buildingCategory`'s own
      // phrase, so a card that discounts culture houses at the counter and a
      // card that speeds them in the queue read as one sentence.
      // `empireBuilding` names the class ahead of the shelf, exactly as the
      // production bonus' own phrase does, so a card that discounts the
      // ordinary shelves at the counter and a card that slows them in the queue
      // read as one sentence.
      const houses =
        effect.buildingFilter === 'newestAge' ? 'buildings of your current age' :
        effect.buildingFilter === 'earlierAges' ? 'buildings of earlier ages' :
        effect.suppliesAny !== undefined
          ? `buildings that supply ${effect.suppliesAny.join(' or ')}`
          : effect.empireBuilding === true
          ? 'empire buildings'
          : effect.empireBuilding === false
            ? 'ordinary buildings'
            : effect.buildingCategory === undefined
              ? 'buildings'
              : `${effect.buildingCategory} buildings`;
      const what =
        on === 'building'
          ? houses
          : // **The road, which is not a row on a shelf** (batch C7, The Factors'
            // Houses). It names what a player actually buys — the caravan —
            // rather than "a trade route", because the price is the cart's and
            // the sentence reads as a thing with a price on it. `class` is not
            // asked of it, exactly as it is not asked of a building, so the
            // filter's "all units" must not leak in here.
            on === 'route'
            ? 'hiring a caravan'
            : on === 'all'
              ? `${filterWords(effect.class)} and ${houses}`
              : filterWords(effect.class);
      // **Where the price is asked**, when it is not asked everywhere — a rider
      // that read as a realm-wide discount and paid only in the barracks towns
      // is a card that lies by omission. The one sentence-builder, trailing as
      // its own clause exactly as a scoped `productionBonus`' does.
      const where = effect.scope === undefined ? '' : `, in ${cityScopeWords(effect.scope)}`;
      // **Which bank**, where the row names one (Devotion batch DV3, The
      // Offering Chests): a discount on faith purchases says so, because the
      // same thing bought with gold pays in full.
      const bank = effect.currency === undefined ? '' : ` with ${effect.currency}`;
      // **A route takes a verb, not a plural** (batch C7). Every other subject
      // this arm prints is a *plural of things on a shelf* — "mounted units
      // cost −20% to buy" — and "hiring a caravan cost −15% to buy" is that
      // stem with the wrong number and a second verb for the same act. So the
      // road gets its own sentence, in the same order and with the same sign
      // discipline.
      if (percent < 0) {
        const subject = on === 'route' ? 'caravans' : what;
        const target = currency ? `when buying ${subject}` : `on ${subject}`;
        out.push({ text: `${power} ${target}${where}` });
        return;
      }
      if (on === 'route') {
        out.push({
          text:
            `${what} costs ${Math.abs(percent)}% ${percent < 0 ? 'less' : 'more'}${bank}${where}`,
        });
        return;
      }
      // "cost −25%", not "−25% cost": the sign belongs to the price, and a
      // discount read as a bonus is the one thing this line must not do.
      out.push({
        text: `${what} cost ${percent < 0 ? '−' : '+'}${Math.abs(percent)}% to buy${bank}${where}`,
      });
      return;
    }
    case 'renown': {
      if (effect.onCountedBuilding && effect.building) {
        const family = effect.family ? ` toward great ${effect.family}s` : '';
        // **A row that names its towns** (the Orrery's mountain, the ruling of
        // 2026-12-03) says them as a yield line does, so the clause joins the
        // lines beside it that name the same towns (`joinSharedCities`). The
        // scope already names the building. The evaluator asks the same scope.
        if (effect.scope !== undefined) {
          out.push({ text: `${signed(effect.amount)} renown per turn${family} in ${scopeWordsFor(subject, effect.scope)}` });
          return;
        }
        out.push({ text: `${buildingDef(effect.building).name} gives ${signed(effect.amount)} renown per turn${family}` });
        return;
      }
      if (effect.onCountedBuilding && effect.voice) {
        out.push({ text: `Each building that supplies ${effect.voice} gains ${signed(effect.amount)} renown per turn` });
        return;
      }
      // "per turn" is load-bearing and never trimmed: every other count on a
      // card is a standing fact, and this one is a trickle. The family, where a
      // card names one, trails as its own phrase rather than modifying "renown"
      // — a player reads *what they gain* first and *whom it favours* second.
      const where =
        effect.per === 'city'
          ? // **Which towns**, where the trickle names a class of them — seven
            // Magisterial rows whose whole subject is the provinces that earned
            // it. The one sentence-builder, so a renown line and a yield line
            // say "every city outside your capital with two culture buildings"
            // the same way. A row naming no scope keeps the old words exactly.
            ` in ${scopeWordsFor(subject, effect.scope)}`
          : effect.per === 'wonder'
            ? ' per wonder you hold'
            : effect.per === 'buildingOfCategory'
              ? // The shelf names itself, because "per building" would not say
                // which — Patrons pays for the culture houses and nothing else.
                ` per ${effect.category ?? ''} building you hold`
              : // **A counted trickle** (Patronage's capital citizens), said
                // through the count's own noun — the same table a `pays` count
                // and a counted wall print through, so three surfaces name one
                // count one way.
                //
                // **Town by town where the row says so** (`within: 'city'`,
                // batch C5): the towns lead and the count trails, because that
                // is the order the sentence has to be read in — "in every city
                // with a culture building, per trade route to another empire
                // leaving it" names the city before "it" refers back to it.
                // A count that only a town can answer then says "there", as a
                // `pays` line counted town by town does (`countPlace`), because
                // the city it counts in was just named (Scientific batch S7,
                // The Royal Tutors). So does the count of the buildings that
                // supply a voice, asked town by town (batch R2d moved The
                // Royal Tutors onto it). Other counts keep their own words.
                effect.count !== undefined
                ? `${effect.within === 'city' ? ` in ${scopeWordsFor(subject, effect.scope)},` : ''}` +
                  ` per ${countWords(effect.countPer, countNoun({ kind: 'pays', where: 'empire', basis: 'count', count: effect.count, tile: effect.tile, voice: effect.voice, within: effect.within }, effect.within === 'city' && (CITY_SCOPED_COUNTS.includes(effect.count) || effect.count === 'buildingsSupplying') ? 'there' : ''))}`
                : '';
      // **The per-town ceiling, said out loud.** A cap on an empire count is
      // already inside the figure a player sees; a cap per town is not, and a
      // card that promised one renown a route without saying where it stopped
      // would be the kind of silence hard rule 7 exists to prevent.
      const cap =
        effect.within === 'city' && effect.max !== undefined
          ? `, at most ${effect.amount * effect.max} per city`
          : '';
      const family = effect.family === undefined ? '' : `, favouring ${effect.family}s`;
      out.push({
        text: `${signed(effect.amount)} renown per turn${where}${cap}${family}`,
      });
      return;
    }
    case 'buildingRelic':
      out.push({ text: `an apostle can spend a charge in one of your towns to add +${effect.science} science and +${effect.culture} culture to its ${buildingDef(effect.building).name}. Each relic adds its own yields` });
      return;
    case 'pressureRule': {
      const delta = effect.delta;
      // A scoped shift names the towns it shields in place of "your cities"
      // (The Peace of God: the city building the Magnum Opus). A shift that
      // names kinds of line says which ones (The Consistory: roads, trade
      // routes and missions).
      if (effect.rule === 'rivalPressurePercent' && (effect.scope !== undefined || effect.sources !== undefined)) {
        const whom = effect.scope === undefined ? 'your cities' : scopeWordsFor(subject, effect.scope);
        const along = effect.sources === undefined ? '' : ` ${pressureSourceWords(effect.sources)}`;
        out.push({
          text:
            delta <= -100
              ? `rival religions cannot press ${whom}${along}`
              : `rival religions press ${whom} ${Math.abs(delta)}% ${delta < 0 ? 'less' : 'more'}${along}`,
        });
        return;
      }
      const where = effect.scope === undefined ? '' : ` in ${scopeWordsFor(subject, effect.scope)}`;
      out.push({ text: `${PRESSURE_RULE_WORDS[effect.rule](delta)}${where}` });
      return;
    }
    case 'pressure': {
      // **What buys one helping**, where the stones press by the count — the
      // High Temple's citizens. `cityStat`'s clause exactly, and through the
      // same noun table, so a wall counted per citizen and a tide counted per
      // citizen read as one sentence.
      const each =
        effect.count === undefined
          ? ''
          : ` per ${countWords(effect.per, countNoun({ kind: 'pays', where: 'city', basis: 'count', count: effect.count, within: 'city' }, ''))}`;
      out.push({
        text:
          `spreads your religion ${signed(effect.amount)} faith${each} ` +
          `to every city within ${effect.range} hexes`,
      });
      return;
    }
    case 'upkeepRebate': {
      if (effect.buildingAgeAtMost !== undefined) {
        const ages = ['the first age', 'the first two ages', 'the first three ages', 'all ages'];
        out.push({ text: `Buildings of ${ages[effect.buildingAgeAtMost - 1]} cost no gold upkeep` });
        return;
      }
      // A rank narrows the pieces (Centurions' Elite units, batch DT1), said as
      // `rankedWords` says it for the surcharge below.
      const reached =
        effect.rank !== undefined
          ? rankedWords(effect.rank, effect.class ? filterWords(effect.class) : 'units')
          : effect.class
            ? filterWords(effect.class)
            : effect.bought === true ? 'units' : 'all units';
      const who = effect.bought === true ? `${reached} you have bought` : reached;
      const where = WHERE_WORDS[effect.where ?? 'anywhere'];
      if (effect.free === true) {
        out.push({ text: `${who} cost no gold in maintenance${where}` });
        return;
      }
      const off = (effect.amount ?? 0);
      // The Soldiers' Purse (Dominion batch D2): once for each rank held.
      const per = effect.perRank === true ? ' for each rank they hold' : '';
      out.push({ text: `${who} cost ${off} less gold in maintenance${per}${where}` });
      return;
    }
    case 'cardYieldAmplifier': {
      if (effect.reads === 'purchaseOrders') {
        out.push({ text: `Orders that pay for purchases pay ${effect.percent === 100 ? 'twice as much' : signed(effect.percent ?? 0) + '%'}` });
        return;
      }
      if (effect.reads === 'buildingOrders') {
        const increase = effect.percent === 100 ? 'pay double' : `pay ${effect.percent ?? 0}% more`;
        out.push({ text: `Orders that add yields to buildings ${increase}` });
        return;
      }
      if (effect.reads === 'townCards') {
        out.push({
          text:
            `the ${effect.yield === 'all' ? 'yields' : effect.yield} your Orders and Doctrines give to ` +
            `${scopeWordsFor(subject, effect.scope)} are ${effect.percent ?? 0}% larger`,
        });
        return;
      }
      if (effect.reads === 'capitalCards') {
        out.push({ text: `Cards that pay your capital pay ${effect.percent ?? 0}% more` });
        return;
      }
      // Two sentences, because the two dials say different things: the flat is
      // "one more, on every line the other cards pay" and the share is "worth
      // half again". A row carrying both prints both, in that order.
      const voice = effect.yield === 'all' ? 'a yield' : effect.yield;
      const where = effect.scope === undefined ? '' : ` in ${scopeWordsFor(subject, effect.scope)}`;
      if (effect.reads === 'followerBeliefs') {
        // The Doctors of the Church: what follower beliefs pay a town of yours.
        out.push({
          text:
            `what follower beliefs pay ${effect.yield === 'all' ? '' : `in ${voice} `}` +
            `in your own cities is ${signed(effect.percent ?? 0)}% more${where}`,
        });
        return;
      }
      if ((effect.amount ?? 0) !== 0) {
        out.push({
          text:
            `your Orders that give ${voice} give ${signed(effect.amount ?? 0)} more` +
            ` on every line they pay${where}`,
        });
      }
      if ((effect.percent ?? 0) !== 0) {
        // A tile test names the hexes (The Age of Improvement, Expansionist
        // batch E3): "on improved hexes", and "a yield" is left out, because
        // every voice is meant.
        const ground =
          effect.on === undefined
            ? `in ${voice}`
            : `on ${tileConditionWords(effect.on).replace(/\bhex\b/, 'hexes')}`;
        // `allCards` (The Age of Improvement): the user's "cards" with the
        // three classes the ruling names.
        const whose =
          effect.reads === 'allCards'
            ? 'your other Orders and your Doctrines, wonders and great people'
            : 'your other Orders';
        out.push({
          text: `what ${whose} pay ${ground} is ${signed(effect.percent ?? 0)}% more${where}`,
        });
      }
      return;
    }
    case 'buildingYieldPercent': {
      const voice = effect.yield === undefined || effect.yield === 'all' ? '' : ` ${effect.yield}`;
      const last = effect.appliedLast === true ? ', counted after every other bonus on them' : '';
      const where = effect.scope === undefined ? '' : ` in ${scopeWordsFor(subject, effect.scope)}`;
      // No "more" after a signed percent — see the works' clause in `describePays`.
      out.push({
        text:
          `${effect.buildingFilter === 'charterUnlocked' ? 'the' : 'your'} ${buildingClassWords(effect)} pay ${signed(effect.percent)}%` +
          `${voice}${where}${last}`,
      });
      return;
    }
    case 'slotPosition': {
      const flavour = effect.slot === undefined ? '' : ` ${SLOT_WORDS[effect.slot].toLowerCase()}`;
      if (effect.position === 'all') {
        out.push({ text: `the Orders in your${flavour} chairs pay their yields ${timesWords(effect.factor)}` });
        return;
      }
      const place = effect.position === -1 ? 'last' : ordinalWords(effect.position);
      // The last chair is the last one a malice does not hold (batch DT19c).
      const free = effect.position === -1 ? ' that no malice holds' : '';
      out.push({
        text:
          effect.whole === true
            ? `the card in your ${place}${flavour} chair${free} counts ${timesWords(effect.factor)}`
            : `the Order in your ${place}${flavour} chair pays ${timesWords(effect.factor)}`,
      });
      return;
    }
    case 'periodic': {
      const what = effect.pays;
      const when = `every ${Math.max(PERIODIC_FLOOR, Math.floor(effect.everyTurns))} turns`;
      // The Landsturm: a unit in each town it names, free as every granted unit is.
      if (effect.unit !== undefined) {
        const towns = effect.toEveryTown === undefined || effect.toEveryTown === true
          ? 'every city' : scopeWordsFor(subject, effect.toEveryTown);
        out.push({ text: `${when}, gain ${grantedClassWords('melee')} in ${towns}, with no upkeep` });
        return;
      }
      if (effect.pays === 'freeRerolls') {
        const amount = effect.amount ?? 1;
        out.push({ text: `${when}, gain ${amount} free reroll${amount === 1 ? '' : 's'}` });
        return;
      }
      if (effect.count === undefined) {
        out.push({ text: `${when}, ${signed(Math.floor(effect.amount ?? 0))} ${what}` });
        return;
      }
      const each = effect.amount ?? 1;
      const probe = periodicProbe(effect);
      const noun = countWords(effect.per, countNoun(probe, countPlace(probe, subject).counted));
      out.push({ text: `${when}, ${each} ${what} for every ${noun}` });
      return;
    }
    case 'cityRenownPercent':
      out.push({
        // Two scales, one clause each (batch B2): the empire-wide reading is a
        // share of everything the realm earns every turn and has no town to name,
        // so a sentence that named one would be the town-scoped share's words
        // said about the wrong subject. See `CardCityRenownPercentEffect.where`.
        // The figure **leads** in both, since batch L1: dropping the "more" a
        // signed percent already says left "earns +50% renown", which reads as
        // half the renown rather than half again. Said as the modifier it is,
        // in the shape every other percentage clause on a card is said in.
        text:
          effect.where === 'empire'
            ? `${signed(effect.percent)}% renown${effect.family ? ` toward ${effect.family}s` : ''}`
            : effect.of !== undefined
              ? // The Peripatetic School (batch DT6): the share names its rows, so
                // the sentence does too. A town appears only if the row names one.
                `${renownRowsWords(effect.of)} give ${signed(effect.percent)}% renown` +
                (effect.scope === undefined ? '' : ` in ${scopeWordsFor(subject, effect.scope)}`)
              : `${signed(effect.percent)}% renown in ${scopeWordsFor(subject, effect.scope)}`,
      });
      return;
    case 'levy':
      describeLevy(effect, out);
      if (effect.freeUpkeep) out.push({ text: 'the unit costs no upkeep' });
      return;
    case 'workAge': {
      // Batch DT12, The Georgics. The three kinds of work are named, because a
      // card that says "improved" leaves tended works out.
      const works = "your improvements, tended works and great people's works";
      if (effect.factor !== undefined) {
        const times = effect.factor === 2 ? 'twice' : `${effect.factor} times`;
        out.push({ text: `${works} count as having stood ${times} as long for your cards` });
      }
      return;
    }
    case 'drill': {
      // Dominion batch D1. Who is drilled, how much, and how often; "combat
      // units" because only an empire's fighting units hold experience
      // (`ranks.ts`), and the garrison's words are the `garrison` count's.
      const who =
        effect.where === 'garrison'
          ? 'your combat units standing in one of your cities'
          : 'your combat units on or beside the hex of one of your great generals';
      const every = Math.floor(effect.every ?? 1);
      const when = every <= 1 ? 'at the end of every turn' : `every ${every} turns`;
      out.push({ text: `${who} gain ${effect.experience} experience ${when}` });
      return;
    }
    case 'surplusToProduction': {
      // Dominion batch D7, The Laws of Lord Shang. What the town builds, then
      // the towns the row names.
      const building =
        effect.category === undefined
          ? ''
          : effect.category === 'unit'
            ? ` building ${effect.class === undefined ? 'a unit' : `a ${filterWords(effect.class).replace(/s$/, '')}`}`
            : effect.category === 'wonder'
              ? ' building a wonder'
              : ' building a building';
      const towns = effect.scope === undefined ? 'a city' : `a city ${scopeCondition(effect.scope)}`;
      out.push({
        text: `${towns}${building} puts its food surplus into production instead of into growth`,
      });
      return;
    }
    case 'productionToCulture': {
      // Devotion batch DV4, the Rite of the Sabbath. A rite hangs it on one
      // town, so a rite's row with no scope says "this city".
      const towns = scopeWordsFor(subject, effect.scope);
      out.push({
        text: `${towns} builds nothing and gains its production as culture instead`,
      });
      return;
    }
    case 'harvest':
      // Dominion batch D7, War Feeds Itself.
      out.push({
        text:
          `at the end of each turn, each of your ${effect.class === undefined ? 'units' : filterWords(effect.class)} ` +
          'in the territory of an empire you are at war with yields you the yields of its hex',
      });
      return;
    case 'cardTypeAmplifier': {
      if (effect.shared === true) {
        out.push({ text: `Cards that belong to two decks pay ${effect.percent}% more` });
        return;
      }
      // Batch G1, the tier-26 governments. A Military card is said to be
      // stronger, because its numbers are mostly strength; the other types pay.
      const type = SLOT_WORDS[effect.type];
      const named = `${type.charAt(0).toUpperCase()}${type.slice(1)}`;
      out.push({
        text:
          effect.type === 'military'
            ? `your seated ${named} cards are ${effect.percent}% stronger`
            : `your seated ${named} cards pay ${effect.percent}% more`,
      });
      return;
    }
    default: {
      const unhandled: never = kind;
      void unhandled;
      return;
    }
  }
}

/**
 * "raised by a levy", "raised by a conscription levy": the words for a row
 * narrowed to the pieces a levy raised (Expansionist batch E1). A use names its
 * own levy; `true` is any levy.
 */
function leviedWords(levied: true | LevyUse): string {
  if (levied === true) return 'raised by a levy';
  if (levied === 'conscript') return 'raised by a conscription levy';
  if (levied === 'muster') return 'raised by a muster levy';
  return 'raised by a levy';
}

/**
 * A levy card's words (batch L): what a town may spend a citizen on, and what
 * a levy leaves behind. The shared waiting period is said on the use clause,
 * because it is the half of the rule a player plans around.
 */
function describeLevy(effect: CardLevyEffect, out: CardClause[], bothProductionTargets = false): void {
  const levy = RULES.cities.levy;
  const size = Math.max(levy.minPopulation, Math.floor(effect.minPopulation ?? 0));
  // Which towns, where the row narrows them (Dominion batch D1): The
  // Devshirme's "captured towns", in the scope's own words.
  const noun = effect.scope === undefined ? 'town' : eachWords(effect.scope);
  const namedTown = noun.startsWith('your ') ? noun : `${indefinite(noun)} ${noun}`;
  const town =
    size > levy.minPopulation
      ? `${namedTown} of at least ${size} citizens`
      : namedTown;
  const food = 'production equal to the food it took to grow that citizen';
  const opusId = BUILDING_IDS.find((id) => buildingDef(id).endsTheGame === true);
  const opus = opusId === undefined ? 'the Magnum Opus' : theBuilding(opusId);
  // The rank the unit starts at, where the row names one (The Devshirme's
  // Veteran). Only the two uses that raise a unit say it.
  const rank =
    effect.rank === undefined
      ? ''
      : ` as ${indefinite(rankName(effect.rank))} ${rankName(effect.rank)}`;
  const melee = `${grantedClassWords('melee')}${rank}`;
  // Human Sacrifice (batch DT19). The scope's own words are "your capital", which
  // take no article, and each town reached is a step on the rite price.
  const riteTown = effect.scope === undefined ? `${indefinite(noun)} ${noun}` : noun;
  const riteWords =
    'perform a rite you know in every town you hold, with no faith and no prophet; ' +
    'each town it reaches raises the price of later rites';
  const use = effect.use;
  if (use !== undefined) {
    let what: string;
    switch (use) {
      case 'production':
        what = food;
        break;
      case 'muster':
        what = `${melee}, which counts as trained`;
        break;
      case 'opus':
        what = `${food}, paid to your other town building ${opus}`;
        break;
      case 'conscript':
        what = `${melee}, which does not count as trained`;
        break;
      // Expansionist batch E1: the empire's own worker or settler, and
      // hammers for a world wonder in another town.
      case 'worker':
        what = 'a worker';
        break;
      case 'settler':
        what = 'a settler';
        break;
      case 'wonder':
        what = effect.percentOfCost === undefined
          ? `${food}, paid to your nearest other town building a world wonder`
          : `production equal to ${effect.percentOfCost}% of the cost of the world wonder this town is building`;
        break;
      case 'buyingPower':
        what = 'more buying power in that town';
        break;
      case 'scholar':
      case 'faith':
        what = `${listWords([
          ...(effect.faithPerCitizen ? [`${effect.faithPerCitizen} faith`] : []),
          ...(effect.sciencePerCitizen ? [`${effect.sciencePerCitizen} science`] : []),
          ...(effect.renownPerCitizen ? [`${effect.renownPerCitizen} ${effect.renownFamily ? effect.renownFamily + ' ' : ''}renown`] : []),
        ])} per citizen before the levy`;
        break;
      case 'rite':
        what = riteWords;
        break;
      default: {
        const unhandled: never = use;
        void unhandled;
        what = '';
      }
    }
    if (bothProductionTargets) {
      what = `${food}. Send it to your other town building ${opus} or your nearest other town building a world wonder`;
    }
    const wait =
      effect.everyAtWar === undefined
        ? `once every ${levy.everyTurns} turns`
        : `once every ${levy.everyTurns} turns, or every ${
            effect.everyAtWar === 1 ? 'turn' : `${effect.everyAtWar} turns`
          } while you are at war`;
    // A rite's clause prints no wait. The only card that grants it shortens the
    // wait in its other clause, so "once every five turns" would contradict it.
    out.push({
      text:
        use === 'rite'
          ? `${riteTown} may spend one citizen to ${what}`
          : `${town} may spend one citizen for ${what} (${wait})`,
    });
  }
  // Human Sacrifice's first clause (batch DT19).
  if (effect.every !== undefined) {
    const every = Math.max(1, Math.floor(effect.every));
    out.push({
      text: `your towns may levy every ${every === 1 ? 'turn' : `${every} turns`} instead of every ${levy.everyTurns}`,
    });
  }
  // The Mit'a and The Slack Season (Expansionist batch E1).
  if (effect.returnsAfter !== undefined) {
    const turns = Math.max(1, Math.floor(effect.returnsAfter));
    out.push({
      text: `${effect.use ? 'the citizen you send' : 'a citizen spent on a levy'} comes home to its town ${turns} ${turns === 1 ? 'turn' : 'turns'} later`,
    });
  }
  if (effect.noWaitEvery !== undefined) {
    const every = Math.max(1, Math.floor(effect.noWaitEvery));
    out.push({
      text: `every ${ordinalWords(every)} turn, your towns may levy however long ago they last did`,
    });
  }
  const after = effect.after;
  if (after !== undefined && use === 'buyingPower') {
    for (const clause of describeEffects(after.effects, 'here')) out.push({ text: `for ${after.turns} turns: ${clause.text}` });
    return;
  }
  if (after !== undefined) {
    // The effects land on the levying town alone, so they are read as "here".
    const inner = describeEffects(after.effects, 'here')
      .filter((clause) => clause.deferred !== true)
      .map((clause) => after.on === 'citizenSpent' ? clause.text.replace(/ in this city$/, '') : clause.text);
    if (inner.length > 0) {
      out.push({
        text: `after a town spends a citizen${after.on === 'citizenSpent' ? '' : ' on a levy'}, it gains ${listWords(inner)} for ${
          after.turns
        } turns, at most once every ${after.every} turns`,
      });
    }
  }
}

/**
 * Which buildings a `buildingYieldPercent` names, in a player's words.
 *
 * The four selectors said the way the row means them: `building` names one row
 * and is therefore the whole phrase (and a **keyword ref**, so the reader can go
 * and read what a Temple is); `wonder` names the class; `category` is what a
 * building is *for*; and `pays` is the voice it **supplies**, the game term
 * (`suppliesWord`) — see `buildingMatchesYieldPercent`, which answers the same
 * question for the arithmetic through `buildingSupplies`.
 *
 * The named row **short-circuits**, because the words would otherwise read "your
 * faith Temples", which says the same thing twice and is worse in every register
 * a card is printed in. A row naming a building alongside a class is asking for
 * the intersection, and the intersection of "Temples" with anything is Temples or
 * nothing at all — so the narrower phrase is the honest one and the selector the
 * arithmetic still folds in cannot make it a lie.
 */
function buildingClassWords(effect: CardBuildingYieldPercentEffect): string {
  if (effect.building !== undefined) {
    const def = buildingDef(effect.building);
    return ref('building', effect.building, buildingPlural(def.name, 2));
  }
  if (effect.buildingFilter === 'charterUnlocked') return 'buildings your charters unlock';
  const noun = effect.publicWork ? 'public works' : effect.wonder === true ? 'wonders' : 'buildings';
  const kind = effect.category === undefined ? noun : `${effect.category} ${noun}`;
  return effect.pays === undefined ? kind : `${kind} that ${suppliesWord(false)} ${effect.pays}`;
}

/** Positions, in the words a slot is counted in. See `CardSlotPositionEffect`. */
const ORDINAL_WORDS: readonly string[] = [
  'first',
  'second',
  'third',
  'fourth',
  'fifth',
  'sixth',
  'seventh',
  'eighth',
  'ninth',
  'tenth',
];

function ordinalWords(position: number): string {
  return ORDINAL_WORDS[position - 1] ?? `${position}th`;
}

/** "twice", "three times" — what a `factor` multiplies a card's lines by. */
/** The small numbers as words, where a sentence reads better without a figure. */
const NUMBER_WORDS: Readonly<Record<number, string>> = { 2: 'two', 3: 'three', 4: 'four', 5: 'five', 6: 'six' };

/** How many times a source is read: "twice", "three times". */
function readingsWords(times: number): string {
  return times === 2 ? 'twice' : `${NUMBER_WORDS[times] ?? times} times`;
}

function timesWords(factor: number): string {
  if (factor === 2) return 'twice';
  if (factor === 3) return 'three times over';
  return `${factor} times over`;
}

/**
 * A periodic boon's count, wearing the shape `countNoun`, `countOf` and the
 * bot's `explainCounted` all read.
 *
 * The row carries the count's arguments itself (`CardPeriodicEffect`), so the
 * probe is a translation and never a second table: one description of a count,
 * one arithmetic for it and one price, whichever shape asked. Exported for the
 * bot on `countOf`'s own licence — a *reading*, never a second evaluator.
 */
export function periodicProbe(effect: CardPeriodicEffect): CardPaysEffect {
  return {
    kind: 'pays',
    basis: 'count',
    ...PERIODIC_PROBE,
    count: effect.count ?? 'cities',
    per: effect.per,
    max: effect.max,
    building: effect.building,
    category: effect.category,
    categories: effect.categories,
    slot: effect.slot,
    voice: effect.voice,
    class: effect.class,
    tally: effect.tally,
    admits: effect.admits,
  };
}

/**
 * The kinds of pressure line a rule names (`CardPressureRuleEffect.sources`),
 * as one phrase: "along roads, along trade routes and from missions".
 */
const PRESSURE_SOURCE_WORDS: Record<PressureSourceKind, string> = {
  road: 'along roads',
  route: 'along trade routes',
  mission: 'from missions',
};

function pressureSourceWords(sources: readonly PressureSourceKind[]): string {
  const words = sources.map((kind) => PRESSURE_SOURCE_WORDS[kind]);
  if (words.length <= 1) return words.join('');
  return `${words.slice(0, -1).join(', ')} and ${words[words.length - 1]!}`;
}

/**
 * The rules of the tide, as **formatters** rather than as stems — `AMPLIFIER_WORDS`'
 * bargain, and for its reason: a range, a strength and a percentage do not take
 * the same sentence, so a shared "+N to X" would print some of them wrongly.
 */
const PRESSURE_RULE_WORDS: Record<PressureRuleId, (delta: number) => string> = {
  siteRange: (delta) => `holy sites reach ${signed(delta)} hexes further`,
  siteStrength: (delta) => `holy sites spread ${signed(delta)} faith`,
  // Batch B1: Itinerant Preachers' words, which say what reaches further.
  cityRange: (delta) => `cities that follow press your religion ${signed(delta)} hexes further`,
  cityStrength: (delta) => `cities that follow spread ${signed(delta)} faith`,
  // A road presses a share of a town's strength (the ruling of 2026-11-27).
  // The words give the share the card makes, from the base: The Long Road's
  // +75 on the base 25 is a town's full strength.
  roadStrengthPercent: (delta) => {
    const total = RULES.religion.roadStrengthPercent + delta;
    return total === 100
      ? 'cities that follow press your religion along roads at a city\'s full strength'
      : `cities that follow press your religion along roads at ${total}% of a city's strength`;
  },
  // Batch B1: The Long Road's words, which say that the pressure is stronger.
  routeStrength: (delta) => `your religion presses ${signed(delta)} harder along trade routes`,
  templeOwnPercent: (delta) => `a Temple holds its own faith ${signed(delta)}% harder`,
  missionOpenTurns: (delta) =>
    `your missions open in ${Math.max(1, RULES.religion.missionOpenTurns + delta)} turns instead of ${RULES.religion.missionOpenTurns}`,
  missionOpenPercent: (delta) =>
    delta === -50 ? 'your missions take half as long to open' : `your missions take ${signed(delta)}% as many turns to open`,
  pressurePercent: (delta) =>
    delta === 100 ? 'your religion presses with twice the strength' : `your religion presses ${signed(delta)}% harder`,
  missionFaith: (delta) => `your missions give ${signed(delta)} faith`,
  foreignMissionPercent: (delta) => `your missions press ${delta}% harder in foreign towns`,
  // Batch B1: Sacred Cartography's words.
  routeBothWays: (delta) =>
    delta > 0 ? 'your trade routes press your religion at both ends' : 'your trade routes press your religion at one end',
  rivalPressurePercent: (delta) =>
    delta <= -100
      ? 'rival religions cannot press your cities'
      : delta < 0
        ? `rival religions press your cities ${-delta}% less`
        : `rival religions press your cities ${delta}% more`,
};

/**
 * What a completion grant hands over, in words. See `CompletionGrant`.
 *
 * A **moment** leads every one of them, because that is the whole difference
 * between a grant and an effect: everything else on a card is true for as long
 * as the card is held, and this is true once. "on completion" is the moment a
 * wonder's stones go up and is therefore the default; a leader's boon pays the
 * same union at a different moment and says so by passing its own (batch L2b) —
 * one describer with one lead swapped, rather than a second vocabulary for the
 * same seven arms.
 */
export function grantWords(grant: CompletionGrant, when = 'on completion'): string {
  if (grant.grant === 'freeRerolls') return `${when}, gain ${grant.amount} free draft reroll${grant.amount === 1 ? '' : 's'}`;
  if (grant.grant === 'tech') return `${when}, the technology you are researching is finished`;
  if (grant.grant === 'doctrineDraft') return `${when}, a Doctrine draft opens`;
  if (grant.grant === 'bead') return `${when}, a glass bead is yours`;
  // Not "a free rung": a rung is the ladder's word for a threshold the bank
  // crossed, and this is the stones paying instead of the bank. What a player
  // needs is that a god arrives and that it costs them nothing.
  if (grant.grant === 'windfall') {
    return `${when}, gain ${grant.amount} ${grant.yield}${grant.perCount === undefined ? '' : ` for each ${grantCountWords(grant.perCount)}`}`;
  }
  if (grant.grant === 'faithRung') return `${when}, a god is named, and your faith is not spent`;
  if (grant.grant === 'greatPerson') {
    return grant.family === undefined
      ? `${when}, a great person is offered`
      : `${when}, a great person of the ${grant.family}s is offered`;
  }
  if (grant.grant === 'building') {
    const name = buildingDef(grant.building).name;
    return `${when}, ${indefinite(name)} ${ref('building', grant.building, name)} is raised here as well`;
  }
  return `${when}, ${grantedUnitWords(grant.unit)} joins you`;
}

function grantedClassWords(unitClass: 'melee' | 'ranged' | 'siege', plural = false): string {
  const noun = ref('concept', 'grantedUnit', `${unitClass} unit${plural ? 's' : ''}`);
  return plural ? noun : `a ${noun}`;
}

/** Named units link to their own entry. Class grants link to the selection rule. */
function grantedUnitWords(unit: Extract<OnDraftGrant, { grant: 'unit' }>['unit']): string {
  return unit === 'bestMelee' || unit === 'bestRanged'
    ? grantedClassWords(unit === 'bestMelee' ? 'melee' : 'ranged')
    : `${indefinite(unitDef(unit).name)} ${ref('unit', unit, unitDef(unit).name)}`;
}

/**
 * **What drafting an Order hands over, in words** (`OrderDef.onDraft`), one
 * clause each, in the row's order. Each clause starts with `lead`: "On draft: "
 * on a Boon (batch DS8), "when drafted, " on any other card.
 *
 *   · a unit, in a building grant's own words, in the capital (Dominion batch
 *     D5);
 *   · a great person, in a rider's great-person words (Magisterial batch
 *     MG6), because it stands in no town;
 *   · a random card from a deck the seat does not hold (Magisterial batch
 *     MG14, The Cabinet of Curiosities);
 *   · yields (Magisterial batch MG14, The Grand Retrospective). Windfall arms
 *     that stand together in the row and share a count are one clause, so
 *     three yields for each wonder read as one sentence: "+20 culture, +20
 *     science and +20 production in your capital for each wonder you hold".
 *     Food and production say the capital, where they land; culture,
 *     science, gold and faith go to the empire's banks and say no town.
 *     Runs next to each other that pay the same yields for different counts
 *     are one clause too, with the counts listed: "… for each wonder you
 *     hold, each hex carrying a great person's work in your borders and each
 *     Order you hold".
 */
/** Great Work choices use the same grant descriptions as Orders. */
export function describeGreatWorkBoon(id: WorkBoonId): CardClause[] {
  return onDraftClauses(WORK_BOONS[id].grants, '').map(text => ({ text }));
}

function onDraftClauses(grants: readonly OnDraftGrant[], lead: string): string[] {
  const out: string[] = [];
  let run: OnDraftWindfall[] = [];
  // The run waiting to be said: its yields, and the counts that pay them.
  let held: { list: string; counts: string[] } | null = null;
  const say = (): void => {
    if (held === null) return;
    const counts = held.counts;
    const each =
      counts.length === 0
        ? ''
        : ` for each ${counts.length === 1 ? counts[0]! : `${counts.slice(0, -1).join(', each ')} and each ${counts[counts.length - 1]!}`}`;
    out.push(`${lead}${held.list}${each}`);
    held = null;
  };
  const flush = (): void => {
    if (run.length === 0) return;
    const yields = run.map((grant) => {
      const lands = grant.yield === 'food' || grant.yield === 'production';
      return `${signed(grant.amount)} ${grant.yield}${lands ? ' in your capital' : ''}`;
    });
    const list = listWords(yields);
    const count = run[0]!.perCount;
    run = [];
    if (count !== undefined && held !== null && held.list === list && held.counts.length > 0) {
      held.counts.push(grantCountWords(count));
      return;
    }
    say();
    held = { list, counts: count === undefined ? [] : [grantCountWords(count)] };
  };
  for (const grant of grants) {
    if (grant.grant === 'windfall') {
      if (grant.fromTownPopulation === true || grant.fromRate !== undefined || grant.toEveryTown === true) {
        flush();
        say();
        out.push(`${lead}${scaledDraftWindfallWords(grant)}`);
        continue;
      }
      const last = run[run.length - 1];
      if (last !== undefined && JSON.stringify(last.perCount) !== JSON.stringify(grant.perCount)) flush();
      run.push(grant);
      continue;
    }
    flush();
    say();
    switch (grant.grant) {
      case 'effects':
        for (const clause of describeEffects(grant.effects)) {
          const term = grant.turns === undefined ? 'for the rest of the game' : `for ${grant.turns} turns`;
          out.push(`${lead}${clause.text} ${term}`);
        }
        break;
      case 'greatPerson': {
        const who = grant.family === undefined ? 'a great person' : `a great ${grant.family}`;
        out.push(`${lead}you gain ${who} to call`);
        break;
      }
      case 'doctrineOffer':
        out.push(`${lead}you gain a Doctrine offer`);
        break;
      case 'freeRerolls':
        out.push(`${lead}gain ${grant.amount} free reroll${grant.amount === 1 ? '' : 's'}`);
        break;
      case 'citizensInEveryTown':
        out.push(`${lead}each of your towns gains ${grant.amount} citizen${grant.amount === 1 ? '' : 's'}`);
        break;
      case 'tech':
        out.push(`${lead}you complete the technology you are researching`);
        break;
      case 'healAll':
        out.push(`${lead}all your units heal fully`);
        break;
      case 'strongestYield':
        out.push(`${lead}gain ${grant.turns} turns of your strongest yield`);
        break;
      case 'technologyChoice':
        out.push(`${lead}choose a technology of age ${grant.age} to learn, excluding repeatable technologies`);
        break;
      case 'completeQueues':
        out.push(`${lead}each town completes its current unit or building, except wonders`);
        break;
      case 'foreignCard':
        out.push(`${lead}a random Order of your tier from a deck you do not hold joins your collection`);
        break;
      case 'experience':
        out.push(`${lead}each of your military units gains ${grant.amount} experience`);
        break;
      case 'unit': {
        if (grant.toEveryTown !== undefined) {
          out.push(`${lead}${grantedUnitWords(grant.unit)} joins you in ${cityScopeWords(grant.toEveryTown)}`);
          break;
        }
        const count = onDraftUnitCount(grant.count);
        if (count === 1) {
          out.push(`${lead}${grantedUnitWords(grant.unit)} joins you in your capital`);
        } else {
          const units = grant.unit === 'bestMelee' || grant.unit === 'bestRanged'
            ? grantedClassWords(grant.unit === 'bestMelee' ? 'melee' : 'ranged', true)
            : `${ref('unit', grant.unit, unitDef(grant.unit).name)} units`;
          out.push(`${lead}your capital raises up to ${count} ${units}. They cost no upkeep`);
        }
        break;
      }
      default: {
        const unhandled: never = grant;
        void unhandled;
      }
    }
  }
  flush();
  say();
  return out;
}

/** Name the place that receives the grant and the figure that sets its size. */
function scaledDraftWindfallWords(grant: OnDraftWindfall): string {
  const town = grant.toEveryTown === true ? 'every town' : 'your capital';
  if (grant.fromTownPopulation === true) {
    return `${town} gains ${grant.yield} equal to ${grant.amount} times its citizens`;
  }
  if (grant.fromRate !== undefined) {
    const rate = grant.fromRate === `${grant.yield}PerTurn`
      ? `${grant.amount} turns of your ${grant.yield}`
      : `${grant.amount} times your ${RATE_WORDS[grant.fromRate].many}`;
    return `gain ${grant.yield} equal to ${rate}`;
  }
  return `${town} gains ${grant.amount} ${grant.yield}`;
}


function conditionValue(when: EmpireCondition): string {
  if (when.test === 'cityCountAtMost' || when.test === 'cityCountAtLeast') {
    return ` ${when.value} cities`;
  }
  return '';
}

/**
 * "per adjacent friendly combat unit" · "per 3 population" — a helping, in
 * words, with the **1 left out**.
 *
 * One helping of a thing is the thing, so `per: 1` prints no number and takes
 * the singular; anything else prints the number and takes the plural. The one
 * place either decision is made, because `combatLine`, `countScaled` and
 * `rateConversion` all print helpings and all three used to print them
 * differently.
 */
function countWords(per: number | undefined, words: PluralWords): string {
  return per === undefined || per === 1 ? words.one : `${per} ${words.many}`;
}

/** A noun in both numbers, for `countWords`. */
interface PluralWords {
  one: string;
  many: string;
}

/**
 * The noun of a row that names **no count at all** — batch E5's one silence.
 *
 * `count` is one field of the one `pays` shape now, so the type admits a row
 * that asks nothing. A card-shaped nothing is what such a row is worth, which is
 * the same answer `countOf` gives it (nought) and the same silence a `tally`
 * naming no occasion keeps. No live row is one.
 */
const EMPTY_WORDS: PluralWords = { one: '', many: '' };

/**
 * "military Order you have seated" — one flavour of council, in both numbers.
 *
 * Written once because **two** tables print it: `countNoun` for the ledger's
 * deck-readers and `scaleNoun` for the combat one, which are the same sentence
 * about the same council and would otherwise be two. The words match the ones
 * `perSlottedOrder` already prints ("for each Order you have seated"), so the
 * War Chief's multiplier and The Guild Charter's count read as the same thing
 * counted two ways.
 */
function slotFlavourWords(flavour: ChairType): PluralWords {
  return {
    one: `${flavour} Order you have seated`,
    many: `${flavour} Orders you have seated`,
  };
}

/**
 * What a `countScaled` is counting, as a noun in both numbers.
 *
 * `COUNT_WORDS` for every count whose noun is fixed, and the *building's own
 * name* for the one count that takes an argument — so "+1 happiness per
 * Barracks" and "per Temple" are one shape, one table entry and two data rows.
 */
function countNoun(effect: CardPaysEffect, place = ''): PluralWords {
  const words = baseCountNoun(effect, place);
  if (effect.countAbove === undefined) return words;
  const after = effect.countAbove === 1 ? 'after the first' : `after the first ${effect.countAbove}`;
  return { one: `${words.one} ${after}`, many: `${words.many} ${after}` };
}

function baseCountNoun(effect: CardPaysEffect, place: string): PluralWords {
  if (effect.count === 'slottedOrdersOfSlot' && effect.byChair) {
    return { one: `Order in a ${effect.slot} chair`, many: `Orders in ${effect.slot} chairs` };
  }
  // **The public works of the towns a scope admits** (the Expansionist build of
  // 2026-12-18, The Royal Road): "public work in your capital". Asked before
  // the town table below, because the scope names the town and the place does
  // not.
  if (effect.count === 'publicWorks' && effect.admits !== undefined) {
    const town = eachWords(effect.admits);
    const where = town.startsWith('your ') ? town : `a ${town}`;
    return { one: `public work in ${where}`, many: `public works in ${where}` };
  }
  if (effect.count === 'defensiveBuildings' && effect.category !== undefined) {
    const where = place || 'in this city';
    return { one: `${effect.category} building or fortification ${where}`, many: `${effect.category} buildings or fortifications ${where}` };
  }
  // **The filtered garrison** — Martial Law's field soldiers, said in the words
  // the filter uses everywhere else. Asked before the town table below, because
  // the filter *replaces* that entry's noun ("combat unit standing …") rather
  // than qualifying it, and the place is composed in here the same way.
  if (effect.count === 'garrison' && effect.class !== undefined) {
    const at = place === '' || place === 'in this city' ? 'in the city' : place;
    const many = `${filterWords(effect.class)} standing ${at}`;
    return { one: many.replace(/\bunits\b/, 'unit'), many };
  }
  // **The town the count is taken in, where the noun carries one** (batch L1).
  // Eight counts can only ever be asked of a town, and each of them wrote the
  // town into its own words — "building in this city", "combat unit standing in
  // the city", "unimproved hex worked here" — which is right for a building and
  // wrong for every card read at the draft. The place is composed in rather
  // than looked up because English puts it in a different position in each of
  // them, and a table of stems plus a tail would have printed "building that
  // supplies science there". See `TOWN_COUNT_WORDS`.
  if (place !== '' && place !== 'in this city' && effect.count !== undefined) {
    const town = TOWN_COUNT_WORDS[effect.count];
    if (town !== undefined) return town(place);
  }
  // **Which bank paid** (The Offered Stones' faith), where the row narrows it.
  if (effect.count === 'purchasedBuildings' && effect.bank !== undefined) {
    return {
      one: `building bought with ${effect.bank}`,
      many: `buildings bought with ${effect.bank}`,
    };
  }
  // The capital's own people, said once. `where: 'capital'` already names the
  // town the figure lands in, and "in your capital per 2 citizens in your
  // capital" is the plumbing showing through Fire Keepers — whose ratified text
  // says "for every 2 citizens living there".
  if (effect.count === 'capitalPopulation' && effect.where === 'capital') {
    return { one: 'citizen there', many: 'citizens there' };
  }
  // **The valley's own marvels** — `wonders` narrowed to the town it is paid in
  // (`within: 'city'`, batch L3c). Said here rather than in `TOWN_COUNT_WORDS`
  // because the place is *"in this city"* on a building's own page, which that
  // table is never asked for, and "per wonder you hold in this city" reads as
  // two claims about two places. Standing, not held: the count is what is on
  // this town's shelf.
  // **The town's own caravans abroad** — `foreignTradeRoutes` narrowed to the
  // town it is counted in (`within: 'city'`, batch C5). The direction is in the
  // words because it is in the count: a foreign route a town is counted for is
  // one that sets out from it, and "trade route to another empire" on its own
  // would read as the whole realm's.
  if (effect.count === 'foreignTradeRoutes' && effect.within === 'city') {
    const from = place === '' ? 'it' : place.replace(/^in /, '');
    return {
      one: `trade route to another empire leaving ${from}`,
      many: `trade routes to another empire leaving ${from}`,
    };
  }
  if (effect.count === 'wonders' && effect.within === 'city') {
    const at = place === '' ? 'in this city' : place;
    return { one: `wonder standing ${at}`, many: `wonders standing ${at}` };
  }
  // **The censuses led since a Doctrine was taken** (batch DT13, The Censors).
  // The Doctrine holding the row is the one it names, so the words say "this".
  if (effect.count === 'censusesLed' && effect.sinceDoctrine !== undefined) {
    return {
      one: 'census you have led since taking this Doctrine',
      many: 'censuses you have led since taking this Doctrine',
    };
  }
  // **One town's public works** (Expansionist batch E11): `publicWorks`
  // narrowed to the town it is counted in, worded as `wonders` is above.
  if (effect.count === 'publicWorks' && effect.within === 'city') {
    const at = place === '' ? 'in this city' : place;
    return { one: `public work standing ${at}`, many: `public works standing ${at}` };
  }
  // **The range counts** (the Expansionist build of 2026-12-18): the towns
  // within a range, those of them that hold a building, and the kinds of public
  // work in a town and around it. The range printed is the row's own;
  // Empire Without End's reach is a clause of its own card.
  if (effect.count === 'townsInRange' || effect.count === 'buildingsInRange' || effect.count === 'publicWorkKindsInRange') {
    const within = `within ${effect.range ?? 0} hexes`;
    if (effect.count === 'townsInRange' && effect.admits !== undefined) {
      const one = eachWords(effect.admits).replace(/^(city|town)/, 'other city of yours');
      return { one: `${one} ${within}`, many: `${one.replace('other city', 'other cities')} ${within}` };
    }
    if (effect.count === 'townsInRange') {
      return { one: `other city of yours ${within}`, many: `other cities of yours ${within}` };
    }
    if (effect.count === 'buildingsInRange') {
      const name = effect.building === undefined ? 'the building' : buildingWords(effect.building);
      return { one: `other city of yours ${within} with ${name}`, many: `other cities of yours ${within} with ${name}` };
    }
    return {
      one: `different kind of public work in this city or your cities ${within}`,
      many: `different kinds of public work in this city or your cities ${within}`,
    };
  }
  // **One trade's guildsmen** (Scientific batch S2, The Scholars' Guild).
  if (effect.count === 'guildsmen' && effect.family !== undefined) {
    return {
      one: `${effect.family} in the trades`,
      many: `${effect.family}s in the trades`,
    };
  }
  // **One family's great people** (Dominion batch D5, The Mural Crown).
  if (effect.count === 'greatPeopleGained' && effect.family !== undefined) {
    return {
      one: `great ${effect.family} you have gained this game`,
      many: `great ${effect.family}s you have gained this game`,
    };
  }
  if (effect.count === 'buildingsOfKind' && effect.building !== undefined) {
    // Marked in **both** numbers: the plural is composed off the plain name and
    // then wrapped, so "per Library" and "per Libraries" are one link with two
    // sets of words in it. Pluralising a marked string would have put the `s`
    // after the closing brackets.
    const name = buildingDef(effect.building).name;
    const kind = isWonder(effect.building) ? 'wonder' : 'building';
    return {
      one: ref(kind, effect.building, name),
      many: ref(kind, effect.building, buildingPlural(name, 2)),
    };
  }
  // The filtered count, said the way the filter says it everywhere else —
  // "per melee unit in the field". `filterWords` is already plural ("melee
  // units"), so the singular trims the noun and the plural takes it whole.
  if (effect.count === 'unitsInField' && effect.class !== undefined) {
    const many = `${filterWords(effect.class)} in the field`;
    return { one: many.replace(/\bunits\b/, 'unit'), many };
  }
  // The categorised count, said as what the buildings are *for* — "per gold
  // building". `buildingsOfKind`'s bargain one grade wider.
  if (effect.count === 'buildingsOfCategory' && effect.category !== undefined) {
    return {
      one: `${effect.category} building`,
      many: `${effect.category} buildings`,
    };
  }
  // The same bargain asked of the tide — "per faith building in a city that
  // follows you". `buildingsOfCategory`'s clause with the world's following
  // towns in place of this empire's own.
  if (effect.count === 'followingBuildingsOfCategory' && effect.category !== undefined) {
    return {
      one: `${effect.category} building in a city that follows you`,
      many: `${effect.category} buildings in cities that follow you`,
    };
  }
  // The same bargain over a list — "per science or faith building". The list's
  // own order, because a row's order is what a designer wrote.
  if (effect.count === 'buildingsOfCategories' && effect.categories !== undefined) {
    const kinds = effect.categories;
    const words =
      kinds.length <= 1
        ? (kinds[0] ?? '')
        : `${kinds.slice(0, -1).join(', ')} or ${kinds[kinds.length - 1]}`;
    return { one: `${words} building`, many: `${words} buildings` };
  }
  // **The buildings that supply one voice** (batch R2b): "per building there
  // that supplies faith". The voice is printed here, so one entry serves every
  // voice. The town goes inside the noun, after "building"; a row counted
  // across the realm says "in your cities" there instead. "Supplies" is the
  // game term and is marked (`suppliesWord`, batch R2d).
  if (effect.count === 'buildingsSupplying' && effect.voice !== undefined) {
    const at =
      effect.within !== 'city' ? 'in your cities' : place === '' ? 'in this city' : place;
    return {
      one: `building ${at} that ${suppliesWord(true)} ${effect.voice}`,
      many: `buildings ${at} that ${suppliesWord(false)} ${effect.voice}`,
    };
  }
  // The ledger's count, said as the column it reads — "per science your empire
  // makes a turn". `buildingsOfKind`'s bargain a seventh time.
  if (effect.count === 'empireYield' && effect.voice !== undefined) {
    // Narrowed to the town the line is paid in (Money at Work, the ruling of
    // 2026-12-03): the town's own figure, said as the town's.
    const words =
      effect.within === 'city'
        ? `${effect.voice} that city makes a turn`
        : `${effect.voice} your empire makes a turn`;
    return { one: words, many: words };
  }
  // **The decks among the seated cards alone** (Magisterial batch MG4, the
  // shared Travelling Players; the triage's reading 8). The Polymath's Study
  // counts every card held and reads `COUNT_WORDS`.
  if (effect.count === 'decksHeld' && effect.seated === true) {
    return {
      one: 'different deck among the cards you have seated',
      many: 'different decks among the cards you have seated',
    };
  }
  // The deck-readers' count, said as the flavour the player drafts by — "per
  // economic Order you have seated". `buildingsOfKind`'s bargain a fourth
  // time: the argument is printed here so the three rows are one table entry.
  if (effect.count === 'slottedOrdersOfSlot' && effect.slot !== undefined) {
    return slotFlavourWords(effect.slot);
  }
  // The growing cards' count, said as the *moment* the card watches for — "per
  // barbarian you have killed". `buildingsOfKind`'s bargain a sixth time: the
  // argument is printed here, so five cards are one table entry.
  if (effect.count === 'tally' && effect.tally !== undefined) {
    return TALLY_WORDS[effect.tally];
  }
  // **The ground, said in the hex conditions' own words** (batch C2) — "per hex
  // with a Mine in the origin city", "per hex carrying a luxury resource in
  // your borders". `buildingsOfKind`'s bargain an eighth time: the argument is
  // printed here, so three cards counting three different facts about a hex are
  // one table entry.
  //
  // The town is in the noun rather than trailing it, because English wants it
  // after whatever the condition said about the hex — so this count answers
  // `countNamesItsTown`. A road's count names the town the caravan left, which
  // is the only town a route line is ever read against.
  // Provenance narrowed by bank and shelf — "per faith building bought with
  // gold" (The Waqf, Bought and Paid For). Absent, the plain entry below.
  if (
    effect.count === 'purchasedBuildings' &&
    (effect.bank !== undefined || effect.category !== undefined)
  ) {
    const shelf = effect.category === undefined ? '' : `${effect.category} `;
    const bank = effect.bank === undefined ? 'purchased' : `bought with ${effect.bank}`;
    return effect.bank === undefined
      ? { one: `${bank} ${shelf}building`, many: `${bank} ${shelf}buildings` }
      : { one: `${shelf}building ${bank}`, many: `${shelf}buildings ${bank}` };
  }
  // **The towns a scope admits, said in the scope's own words** (Expansionist
  // batch E2): "city of 8 or more citizens", "city with an Aqueduct",
  // "connected city". `eachWords` is the scope's one
  // sentence-builder with the leading "every" taken off.
  if (effect.count === 'citiesAdmitted' && effect.admits !== undefined) {
    const one = eachWords(effect.admits);
    return { one, many: one.replace(/\bcity\b/, 'cities') };
  }
  // **The citizens of the towns a scope admits** (Commerce batch T3, The
  // Champagne Fairs): "citizen in a city one of your own trade routes ends
  // at". The scope's words, as the count of towns above uses them.
  if (effect.count === 'population' && effect.admits !== undefined) {
    const town = eachWords(effect.admits);
    return {
      one: `citizen in a ${town}`,
      many: `citizens in ${town.replace(/\bcity\b/, 'cities')}`,
    };
  }
  // **A share of each foreign town's citizens** (Commerce batch T3, The
  // Foreign Factor): the divisor is per town, so the words say "each".
  if ((effect.count === 'postCitizens' || effect.count === 'allPostCitizens') && effect.perTown !== undefined && effect.perTown > 1) {
    const words = `${Math.floor(effect.perTown)} citizens of each ${effect.count === 'postCitizens' ? 'foreign ' : ''}city holding your trading post`;
    return { one: words, many: words };
  }
  // One city project held since the start of the game (The Annals of the School).
  if (effect.count === 'projectsHeld' && effect.project !== undefined) {
    return {
      one: `${projectDef(effect.project).name.replace(/^the\s+/i, '')} you have held this game`,
      many: `${projectPlural(effect.project)} you have held this game`,
    };
  }
  // **The gap on a road is the gap to the far end** (Scientific batch S3,
  // Books from the Ships): a route asks the count of the empire that owns the
  // destination, so the words name that empire rather than every met one.
  if (effect.count === 'techGap' && effect.where === 'route') {
    return {
      one: 'technology the destination’s owner knows that you do not',
      many: 'technologies the destination’s owner knows that you do not',
    };
  }
  if (effect.count === 'workedTilesInCity' && effect.tile) {
    const words = tileConditionWords(effect.tile);
    return { one: `${words} worked ${place || 'here'}`, many: `${words.replace(/hex\b/, 'hexes')} worked ${place || 'here'}` };
  }
  if (effect.count === 'tilesInBorders' && effect.tile !== undefined) {
    const words = tileConditionWords(effect.tile);
    const at =
      effect.within !== 'city'
        ? 'in your borders'
        : effect.where === 'route'
          ? 'in the origin city'
          : place === '' || place === 'in this city'
            ? 'in this city'
            : place;
    return { one: `${words} ${at}`, many: `${words.replace(/\bhex\b/, 'hexes')} ${at}` };
  }
  return effect.count === undefined ? EMPTY_WORDS : COUNT_WORDS[effect.count];
}

/**
 * The eight town-scoped counts, said of a town the clause has to **name** —
 * `COUNT_WORDS`' entries with the place taken out and put back where each
 * sentence wants it (batch L1, §1b).
 *
 * Formatters rather than stems for `PRESSURE_RULE_WORDS`' reason exactly: the
 * place goes after "building", inside "building … that supplies science", and
 * after the participle in "combat unit standing …", and one shared tail would
 * have printed at most one of the three correctly.
 *
 * The argument is `countPlace`'s `counted` — "there" for a line paid town by
 * town, "in your cities" for one the realm is paid once for. A `'here'` subject
 * never reaches this table: its clause is printed beside the town it is about
 * and keeps `COUNT_WORDS`' own words, which is why those still say "this city".
 */
const TOWN_COUNT_WORDS: Partial<Record<CountKind, (at: string) => PluralWords>> = {
  buildingsInCity: (at) => ({ one: `building ${at}`, many: `buildings ${at}` }),
  workedTilesInCity: (at) => ({ one: `hex worked ${at}`, many: `hexes worked ${at}` }),
  workedUnimprovedTiles: (at) => ({
    one: `unimproved hex worked ${at}`,
    many: `unimproved hexes worked ${at}`,
  }),
  workedHills: (at) => ({ one: `worked hill hex ${at}`, many: `worked hill hexes ${at}` }),
  garrison: (at) => ({
    one: `combat unit standing ${at}`,
    many: `combat units standing ${at}`,
  }),
  mannedDefences: (at) => ({
    one: `fortification ${at}, for each military unit stationed there`,
    many: `fortifications ${at}, for each military unit stationed there`,
  }),
  garrisonWatch: (at) => ({
    one: `fortified unit ${at}`,
    many: `fortified units ${at}`,
  }),
  // The Fortress Empire (Dominion batch D7): a town's own borders, or the realm's.
  fortifiedUnits: (at) => {
    const where = at === 'there' ? 'inside its borders' : 'inside your borders';
    return { one: `fortified military unit ${where}`, many: `fortified military units ${where}` };
  },
  defensiveBuildings: (at) => ({ one: `fortification ${at}`, many: `fortifications ${at}` }),
  // Devotion batch DV3, the shared The Rising Nave: the town's own build.
  frontRowTenths: (at) => ({
    one: `10% of the current build already done ${at}`,
    many: `tenths of the current build already done ${at}`,
  }),
  // The ninth, and the only one that is *not* a count that can only be asked of
  // a town: `wonders` is a realm's question narrowed to one town by `within`
  // (batch L3c). It is here so `countNamesItsTown` answers yes for the narrowed
  // row and the place is not printed twice — the noun `countNoun` builds for it
  // already carries one. An unnarrowed `wonders` row never reaches this table,
  // because a line that is not city-scoped has no place to hand in.
  wonders: (at) => ({ one: `wonder standing ${at}`, many: `wonders standing ${at}` }),
  // `publicWorks` narrowed to one town (Expansionist batch E11), here for
  // `wonders`' reason: so the place is not printed twice.
  publicWorks: (at) => ({ one: `public work standing ${at}`, many: `public works standing ${at}` }),
  // The three distinct-kind counts asked of a town (D2b). Each says **kind**
  // out loud and puts the place after the thing counted rather than after the
  // whole clause, which is the reason this table takes formatters at all: "per
  // kind of wild ground worked there" is the sentence, where `COUNT_WORDS`' own
  // words ("this city works") with a place glued on the end is the plumbing
  // showing through.
  distinctWorkedFeatures: (at) => ({
    one: `kind of wild ground worked ${at}`,
    many: `kinds of wild ground worked ${at}`,
  }),
  distinctWorkedGreatWorks: (at) => ({
    one: `kind of great person's work worked ${at}`,
    many: `kinds of great person's work worked ${at}`,
  }),
  distinctBuildingCategories: (at) => ({
    one: `kind of building standing ${at}`,
    many: `kinds of building standing ${at}`,
  }),
};

/**
 * Does this count's own noun name a town? See `TOWN_COUNT_WORDS`.
 *
 * The one question the counted clause asks before it appends a place: a count
 * that says where it is taken says it once, and a count that does not — a
 * town's citizens, its luxuries, its production houses — takes the place as a
 * tail.
 */
function countNamesItsTown(effect: CardPaysEffect): boolean {
  // The ground count builds its own place into the noun ("hexes with a Mine in
  // the origin city"), so a tail would say the town twice. Its words are in
  // `countNoun` rather than in the table below because it takes an argument and
  // the table's formatters are handed only the place.
  if (effect.count === 'tilesInBorders') return true;
  // A census is the world's, and the seat led it. "There" would say a town led it.
  if (effect.count === 'censusesLed') return true;
  // The town's caravans abroad, for the same reason: `countNoun` builds the
  // place into "leaving there", so a tail would name the town twice.
  if (effect.count === 'foreignTradeRoutes' && effect.within === 'city') return true;
  // The buildings that supply a voice (batch R2b), for the same reason:
  // `countNoun` puts the town inside the noun.
  if (effect.count === 'buildingsSupplying' && effect.voice !== undefined) return true;
  // One town's own books (Money at Work, the ruling of 2026-12-03): `countNoun`
  // says "that city makes".
  if (effect.count === 'empireYield' && effect.within === 'city') return true;
  return effect.count !== undefined && TOWN_COUNT_WORDS[effect.count] !== undefined;
}

/**
 * What a `combatLine`'s `scaled` clause is counting, as a noun in both numbers.
 *
 * `countNoun`'s twin one table over, and it exists for the same reason: the one
 * count that takes an argument names it on the scale, so "per great general" and
 * "per great engineer" are one entry in `SCALE_WORDS` and two data rows.
 */
function scaleNoun(scale: CombatScale): PluralWords {
  if (scale.count === 'slottedOrdersOfSlot' && scale.slot !== undefined) {
    return slotFlavourWords(scale.slot);
  }
  // Centurions (Dominion batch D8): only the units of a rank count, so the
  // rank is named: inside the phrase for the top rank ("adjacent friendly
  // Elite unit"), and after it for a lower one, which reaches the ranks above.
  if (scale.count === 'adjacentFriendlies' && scale.rank !== undefined) {
    if (scale.rank === RANK_IDS[RANK_IDS.length - 1]) {
      const rank = rankName(scale.rank);
      return { one: `adjacent friendly ${rank} unit`, many: `adjacent friendly ${rank} units` };
    }
    return {
      one: rankedWords(scale.rank, 'adjacent friendly unit', true),
      many: rankedWords(scale.rank, 'adjacent friendly units'),
    };
  }
  if (scale.count === 'greatPeopleOfFamily') {
    const who = scale.family === undefined ? 'great person' : `great ${scale.family}`;
    const many = scale.family === undefined ? 'great people' : `great ${scale.family}s`;
    return { one: `${who} earned this game`, many: `${many} earned this game` };
  }
  return SCALE_WORDS[scale.count];
}

/**
 * A city scope as a **noun phrase**: "every city on fresh water with a Shrine",
 * "your capital", "every city of 5+".
 *
 * Deliberately *not* `scopeNote`, and the split is the whole of this pass's
 * scope fix. `scopeNote` is the **label** on a breakdown line ("Harbour Dues ·
 * coastal city") and is free to be a fragment; this is read inside a sentence,
 * where the same fragment came out as "+2 science in every size 5+" and "−10%
 * food in every no fresh water". So the phrase is *built* rather than looked
 * up: every scope contributes an adjective ("coastal"), a qualifier ("on fresh
 * water"), or both, and the composite merges them — which is what turns "fresh
 * water + shrine" into "every city on fresh water with a Shrine".
 */
interface ScopePhrase {
  adjectives: string[];
  qualifiers: string[];
}

function scopePhrase(scope: CityScope, into: ScopePhrase): void {
  const test = scope.test;
  switch (test) {
    case 'coastal':
      into.adjectives.push('coastal');
      return;
    case 'freshwater':
      into.qualifiers.push('on fresh water');
      return;
    case 'notFreshwater':
      into.qualifiers.push('without fresh water');
      return;
    case 'riverside':
      // "On a river", which is where the settler stopped — not "with fresh
      // water", which is the neighbouring scope and includes a lake.
      into.qualifiers.push('on a river');
      return;
    case 'mountainAdjacent':
      // A named radius says so in hexes; the default is "beside", which is the
      // word the ring of six has always been printed as.
      into.qualifiers.push(
        scope.radius !== undefined && scope.radius > 1
          ? `with a mountain within ${scope.radius} hexes`
          : 'beside a mountain',
      );
      return;
    case 'adjacentImprovement':
      // The works named the way a tile condition names them — article outside
      // the mark, because "a" has no page in the book (`buildingWords`).
      into.qualifiers.push(
        `beside ${indefinite(improvementDef(scope.improvement).name)} ` +
          `${ref('improvement', scope.improvement, improvementDef(scope.improvement).name)}`,
      );
      return;
    case 'adjacentGreatWork':
      into.qualifiers.push("beside a great person's work");
      return;
    case 'onResourceKind':
      // "settled on a luxury", which is where the settler stopped — not what the
      // borders later took in, which is `holdingCategory` and a different card.
      into.qualifiers.push(`settled on ${indefinite(scope.kind)} ${scope.kind} resource`);
      return;
    case 'queueHolds':
      // "while it is building a wonder". `queueHoldsWords` names the
      // thing, and one named row (Devotion batch DV3, The Rising Nave's
      // Cathedral and Magnum Opus) is said by its name, as a keyword.
      into.qualifiers.push(`while it is building ${queueHoldsWords(scope)}`);
      return;
    case 'queueDepth':
      // "while it has 2 or more things to build" — the works list said the way a
      // player would say it, with the figure the row carries. `populationAtLeast`
      // prints its own the same way, one qualifier over.
      into.qualifiers.push(`while it has ${scope.atLeast} or more things to build`);
      return;
    case 'frontier':
      // A qualifier and not an adjective, for `notCapital`'s reason one step
      // further: "frontier" is a word the game never defines anywhere else, and
      // the rule it stands for is a distance to somebody else's ground.
      into.qualifiers.push("near another empire's territory");
      return;
    case 'captured':
      into.adjectives.push('captured');
      return;
    case 'notCaptured':
      // The Universal Monarchy (Dominion batch D4): a town nobody took by force.
      into.qualifiers.push('you founded');
      return;
    case 'foundedSince': {
      // The Universal Monarchy (batch DT1): "a city you founded since taking this
      // card". Its row pairs this with `notCaptured`, so the two share one verb.
      const founded = into.qualifiers.indexOf('you founded');
      if (founded >= 0) into.qualifiers[founded] = 'you founded since taking this card';
      else into.qualifiers.push('founded since you took this card');
      return;
    }
    case 'puppet':
      // The game's own word for the arrangement, and the one a player reads on
      // the city panel. An adjective, because "every puppet city" is the phrase
      // — never "captured", which is the sticky fact next door and stays true
      // after the town has been annexed.
      into.adjectives.push('puppet');
      return;
    case 'rivalCapital':
      // The Captured Marvel (Dominion batch D11). "Original capital" is the
      // game's word for an empire's first town (Hold the Capitals), said here
      // as a fact about how the town began.
      into.qualifiers.push("founded as another empire's capital");
      return;
    case 'connected':
      // "Connected" is a game term since the Expansionist build of 2026-12-18:
      // a town that holds your trading post. The word links to its Concepts
      // page (`connectedWord`).
      into.adjectives.push(connectedWord());
      return;
    case 'notConnected':
      into.qualifiers.push(`that is not ${connectedWord()}`);
      return;
    case 'capital':
    case 'trueCapital':
      into.adjectives.push('capital');
      return;
    case 'notCapital':
    case 'notTrueCapital':
      // A qualifier and not an adjective: "every city but your capital" reads,
      // and "every non-capital city" is a form no ratified row uses.
      into.qualifiers.push('but your capital');
      return;
    case 'onHills':
      into.qualifiers.push('on hills');
      return;
    case 'populationAtLeast':
      // **"of 6 or more citizens", never "of 6+"** (batch L1, §1c): the shorthand
      // is the city panel's, where a size sits beside a label that says what it
      // counts, and inside a sentence it is a figure with no noun on it.
      into.qualifiers.push(`of ${scope.value} or more citizens`);
      return;
    case 'populationAtMost':
      // The same threshold read downward — never "of −4", which would print a
      // size nobody can have.
      into.qualifiers.push(`of ${scope.value} or fewer citizens`);
      return;
    case 'amongLargest':
      into.qualifiers.push(`among your ${NUMBER_WORDS[scope.most] ?? scope.most} largest`);
      return;
    case 'holding':
      into.qualifiers.push(
        `holding ${scope.resources.map((id) => ref('resource', id, resourceDef(id).name)).join(' or ')}`,
      );
      return;
    case 'holdingCategory':
      into.qualifiers.push(`holding an improved ${scope.category} resource`);
      return;
    case 'hasBuilding':
      // **And how long it has stood, where the row names a term** — "with a
      // Library that has stood at least 20 turns". The age rides in the same
      // qualifier rather than in a second one, because it is a fact about *that
      // building* and a clause of its own would have floated free of the thing
      // it describes.
      into.qualifiers.push(
        scope.standingTurns === undefined
          ? `with ${buildingWords(scope.building)}`
          : `with ${buildingWords(scope.building)} ${standingWords(scope.standingTurns)}`,
      );
      return;
    case 'hasBuildingYielding':
      into.qualifiers.push(
        scope.wonder === true
          ? `holding a wonder that ${suppliesWord(true)} ${scope.yields}`
          : `with a building that ${suppliesWord(true)} ${scope.yields}`,
      );
      return;
    case 'onTerrain':
      into.adjectives.push(scope.terrain);
      return;
    case 'terrainBeside':
      // A qualifier and not an adjective, `terrainInBorders`' reason exactly:
      // "every desert city" would name the hex the centre stands on, which is
      // the neighbouring scope and a different card. "On or beside" is the whole
      // of the rule in the words the ruling was given in.
      into.qualifiers.push(`on or beside ${scope.terrain}`);
      return;
    case 'terrainInBorders':
      // A qualifier and not an adjective, because the ground is not what the
      // town *is*: "every mountain city" would name the hex the centre stands
      // on, which is the neighbouring scope and a different card. A count
      // (Expansionist batch E9, The Mountain Schools) says how many.
      into.qualifiers.push(
        (scope.atLeast ?? 1) > 1
          ? `with at least ${scope.atLeast} ${scope.terrain} hexes inside its borders`
          : `with a ${scope.terrain} hex inside its borders`,
      );
      return;
    case 'hasImprovement':
      // `terrainInBorders`' phrasing exactly, asked of the works: the quarry is
      // something the town *has*, not something the town *is*.
      into.qualifiers.push(
        `with ${indefinite(improvementDef(scope.improvement).name)} ` +
          `${ref('improvement', scope.improvement, improvementDef(scope.improvement).name)}`,
      );
      return;
    case 'garrisoned':
      // "With a garrison", the words the cards use since the Tier IV build. "A
      // unit" said too much, because a worker does not count.
      into.qualifiers.push('with a garrison');
      return;
    case 'garrisonRank':
      // The Fabricae (Dominion batch D2), in `garrisoned`'s words.
      into.qualifiers.push(`with ${rankOrBetter(scope.rank)} standing in it`);
      return;
    case 'generalPresent':
      // The Bakufu (Dominion batch D4), in `garrisoned`'s words.
      into.qualifiers.push('with a great general standing in it');
      return;
    case 'keepingRite':
      // The plain words again: a town "keeping a rite" is a town where one is
      // being performed, which is the sentence the rite panel itself uses.
      into.qualifiers.push('while it is keeping a rite');
      return;
    case 'notKeepingRite':
      // The mirror in the same words, negated where the sentence negates: "while
      // it is keeping no rite" is the form the positive half already set.
      into.qualifiers.push('while it is keeping no rite');
      return;
    case 'buildingsOfCategory':
      // The **shelf as a plain word** and the figure the row carries —
      // "with two or more culture buildings", `populationAtLeast`'s form one
      // shelf over. A category is already an ordinary English word (culture,
      // faith, gold), so nothing needs translating; the count is spelled out
      // because a bare "2+" inside a sentence is a figure with no noun on it
      // (batch L1, §1c).
      // A count of one is said as the plain "with a gold building" (batch DT7), the
      // words a card says.
      into.qualifiers.push(
        scope.atLeast === 1
          ? `with ${indefinite(scope.category)} ${scope.category} building`
          : `with ${scope.atLeast} or more ${scope.category} buildings`,
      );
      return;
    case 'workingImprovement': {
      // **"working"**, which is the word the city panel uses for a citizen
      // standing on a hex — never "with", which is the borders and the
      // neighbouring scope. The works are named the way every other clause names
      // them, article outside the mark, and a list joins with the "or" it means.
      if (scope.improvements.length === 0) return;
      const first = improvementDef(scope.improvements[0]!).name;
      const names = orListWords(scope.improvements.map((id) => ref('improvement', id, improvementDef(id).name)));
      const works =
        scope.atLeast !== undefined && scope.atLeast > 1
          ? `working ${scope.atLeast} or more hexes with ${indefinite(first)} ${names}`
          : `working ${indefinite(first)} ${names}`;
      // The work's age, where the row names one (Scientific batch S5, The Long
      // Inheritance), said as `workingGreatWork` says it.
      into.qualifiers.push(
        scope.standingTurns === undefined ? works : `${works} ${standingWords(scope.standingTurns)}`,
      );
      return;
    }
    case 'workingTiles': {
      // `workingImprovement`'s words with the hex condition's own phrase:
      // "working 4 or more improved or tended hexes".
      const n = scope.atLeast ?? 1;
      const kind = tileConditionWords(scope.on);
      const plural = kind.replace(/^(.*?)\bhex\b/, '$1hexes');
      into.qualifiers.push(n > 1 ? `working ${n} or more ${plural}` : `working ${indefinite(kind)} ${kind}`);
      return;
    }
    case 'workingGreatWork': {
      const works =
        scope.atLeast !== undefined && scope.atLeast > 1
          ? `working ${scope.atLeast} or more great people's works`
          : "working a great person's work";
      into.qualifiers.push(
        scope.standingTurns === undefined
          ? works
          : `${works} ${standingWords(scope.standingTurns)}`,
      );
      return;
    }
    case 'hasWonder':
      // "Containing a wonder" is the design doc's own phrase for it, and it is
      // the one that does not read as "having built" — a captured marvel is in
      // the town that holds it whoever raised it.
      into.qualifiers.push(
        scope.age === undefined ? 'containing a wonder' : `containing a wonder of the ${ordinalWords(scope.age)} age`,
      );
      return;
    case 'hasEmpireBuilding':
      // The user's own name for the class (2026-09-17), and "holding" rather
      // than "containing" for the reason `hasWonder` says "containing": a
      // marvel stands where it was raised, and an empire building is a thing a
      // realm chose to put in one of its towns.
      into.qualifiers.push('holding an empire building');
      return;
    case 'follows':
      // "your religion" was the old ruling's wording and it is now wrong twice
      // over: the card may be printing in a compendium nobody's seat owns, and
      // a follower belief pays whoever holds the town rather than whoever
      // founded the faith.
      into.qualifiers.push('that follows the religion');
      return;
    case 'newest':
      // Only ever reached inside a composite — on its own the scope is one town
      // and `scopeWords` says "your newest city", the sentence `capital` gets
      // and for its reason: a scope that admits exactly one place does not read
      // as "every …".
      into.adjectives.push('newest');
      return;
    case 'all':
      for (const inner of scope.of) scopePhrase(inner, into);
      return;
    case 'any':
      // A disjunction is **one qualifier**, built from the inner phrases and
      // joined with "or": "with a Pasture or a Camp". Composing it here rather
      // than merging the halves into the surrounding phrase is the whole
      // difference between the two composites — `all` merges because every one
      // of its clauses is true of the town, and this one must not, because only
      // one of them is.
      into.qualifiers.push(anyPhrase(scope.of));
      return;
    case 'routeEndsHere':
      into.qualifiers.push(routePhrase(scope));
      return;
    case 'allyTown':
      into.qualifiers.push('that belongs to an ally of yours');
      return;
    case 'holdsPost':
      // "Trading post", the words the player already sees in the city panel —
      // the design doc's "commercial post" is a design word and never reaches a
      // card.
      // A full relative clause rather than a participle ("holding …"), because
      // this scope's first card joins it to the route clause and two trailing
      // participles run into one another: "every city one of your own trade
      // routes ends at that holds your trading post" parses, and the shorter
      // form does not.
      into.qualifiers.push('that holds your trading post');
      return;
    case 'projectionCity':
      into.qualifiers.push('holding your Projection');
      return;
    case 'raisingOpus':
      into.qualifiers.push('raising the Magnum Opus');
      return;
    case 'markedBy':
      // The Heartland (Expansionist batch E5): the town its goal marked.
      into.qualifiers.push(`marked by ${ref('order', scope.card, orderDef(scope.card).name)}`);
      return;
    case 'producing': {
      // Dominion batch D7: "building a military unit", "building a wonder".
      const thing =
        scope.category === 'wonder'
          ? 'a wonder'
          : scope.category === 'building'
            ? 'a building'
            : `a ${scope.class === undefined ? 'unit' : filterWords(scope.class).replace(/s$/, '')}`;
      into.qualifiers.push(`building ${thing}`);
      return;
    }
    case 'avoidsGrowth':
      // Expansionist batch E6, The Breadbasket: the Avoid growth tick, in the
      // card's own words.
      into.qualifiers.push('told to stop growing');
      return;
    case 'ownerAtWar':
      into.qualifiers.push('whose owner is at war with another empire');
      return;
    case 'ownersFaith':
      // "Devout" is the card word for a town of yours that follows a religion
      // you are paid by (feature E of `docs/plans/devotion-themes-triage.md`,
      // Devotion batch DV2). The Compendium's faith page says what it means.
      // The other half has no short word, so it keeps its clause.
      if (scope.keeps) into.adjectives.push('devout');
      else into.qualifiers.push('that does not follow your religion');
      return;
    case 'holyCity':
      into.adjectives.push('holy');
      return;
    case 'publicWorksAtLeast':
      // The Water Tribunal (the Expansionist build of 2026-12-18).
      into.qualifiers.push(`with ${scope.atLeast} or more public works`);
      return;
    case 'celebrating':
      // The player's word is explained by where it comes from: the ten turns
      // that follow a finished project.
      into.adjectives.push('celebrating');
      into.qualifiers.push(
        `(in the ${RULES.production.projects.effectTurns} turns after ` +
          `${scope.project === undefined ? 'a city project' : projectWords(scope.project)} there)`,
      );
      return;
    case 'patronTown':
      into.adjectives.push('independent');
      into.qualifiers.push('you are the patron of');
      return;
    case 'independentTown':
      into.adjectives.push('independent');
      return;
    case 'nearCapital':
      // Empire Without End. The range printed is the row's own; the reach the
      // same card adds is a clause of its own.
      into.qualifiers.push(`within ${scope.range} hexes of your capital`);
      return;
    default: {
      const unhandled: never = test;
      void unhandled;
      return;
    }
  }
}

/**
 * What trade routes a town has, in the words a player reads.
 *
 * **"Trade route", always** — never "road", which is the paved hex and a
 * different thing entirely, and never bare "route". The direction is a verb
 * rather than an adjective because that is how the sentence reads once the noun
 * is in front of it: "every city two or more trade routes end at", "every city a
 * trade route sets out from".
 *
 * The far end is named where the row narrows it, and it is named from the end
 * the town is standing at: a caravan *arriving* is described by whose it is
 * ("another empire's"), and one *setting out* by where it is going ("to another
 * empire"). Same fact, two sentences, and each is the one a player would say.
 *
 * The three sentences a row could say before batch C5 are printed exactly as
 * they were, so no live card's words moved when the tally arrived.
 */
function routePhrase(scope: Extract<CityScope, { test: 'routeEndsHere' }>): string {
  const out = scope.direction === 'departing';
  // **What the town at the far end holds** (batch C8, The Grain Exchange).
  // Named from the town the sentence is about, so a route arriving comes "from"
  // a city and one setting out goes "to" one. It trails the noun and leads the
  // verb, which is where the clause reads: "one of your own trade routes from a
  // city with a Granary ends at".
  const far = ((): string => {
    if (scope.farEnd === undefined) return '';
    const inner: ScopePhrase = { adjectives: [], qualifiers: [] };
    scopePhrase(scope.farEnd, inner);
    const head = inner.adjectives.length === 0 ? 'city' : `${inner.adjectives.join(' ')} city`;
    const tail = inner.qualifiers.join(' ');
    const town = tail === '' ? head : `${head} ${tail}`;
    return out ? ` to a ${town}` : ` from a ${town}`;
  })();
  // The bare noun, with no article on it, so a figure or a "no" can sit in
  // front of it. The whose-clause trails the noun in every form here — "trade
  // routes of your own" — because a possessive in front ("another empire's
  // trade routes") cannot take one of those words ahead of it.
  const noun = (many: boolean): string => {
    const routes = many ? 'trade routes' : 'trade route';
    if (scope.crossing === undefined) return `${routes}${far}`;
    if (out) {
      return scope.crossing === 'international'
        ? `${routes} to another empire${far}`
        : `${routes} to another of your cities${far}`;
    }
    return scope.crossing === 'international'
      ? `${routes} of another empire${far}`
      : `${routes} of your own${far}`;
  };
  const verb = (many: boolean): string =>
    out ? (many ? 'set out from' : 'sets out from') : many ? 'end at' : 'ends at';
  // The negation reads as "no …", which is the only form the design writes; a
  // band between two figures would read as a range and nothing asks for one yet.
  if (scope.atMost !== undefined && scope.atLeast === undefined) {
    return scope.atMost === 0
      ? `no ${noun(false)} ${verb(false)}`
      : `at most ${scope.atMost} ${noun(true)} ${verb(true)}`;
  }
  const least = scope.atLeast ?? 1;
  if (least > 1) return `${least} or more ${noun(true)} ${verb(true)}`;
  // **The singular, and the two arriving forms are written out**, because the
  // sentences the table has always printed put the whose-clause in front of the
  // noun and so cannot take a bare "a": "another empire's trade route ends at",
  // "one of your own trade routes ends at". Both are exactly what live rows
  // printed before the tally arrived.
  if (!out) {
    if (scope.crossing === 'international') {
      return `another empire's trade route${far} ends at`;
    }
    if (scope.crossing === 'domestic') return `one of your own trade routes${far} ends at`;
  }
  return `a ${noun(false)} ${verb(false)}`;
}

/**
 * The `any` composite as one qualifier — "with a Pasture or a Camp".
 *
 * Each branch is phrased on its own and then joined, because a disjunction that
 * merged its halves into the sentence around it would read as a conjunction:
 * "every city with a Pasture with a Camp" is exactly the sentence `all` means
 * and exactly the one this does not. An adjective branch ("coastal") is carried
 * through as the word itself, so "coastal or beside a mountain" still reads.
 */
function anyPhrase(scopes: readonly CityScope[]): string {
  // A choice made only of things a town may be building says "while it is
  // building" once: "while it is building a wonder, a Cathedral or The Magnum
  // Opus" (The Rising Nave), not the lead three times.
  const building = scopes.filter((scope) => scope.test === 'queueHolds');
  if (scopes.length > 1 && building.length === scopes.length) {
    return `while it is building ${orListWords(building.map(queueHoldsWords))}`;
  }
  const parts: string[] = [];
  for (const scope of scopes) {
    const inner: ScopePhrase = { adjectives: [], qualifiers: [] };
    scopePhrase(scope, inner);
    const text = [...inner.adjectives, ...inner.qualifiers].join(' ');
    if (text !== '') parts.push(text);
  }
  if (parts.length === 0) return '';
  if (parts.length === 1) return parts[0]!;
  return `${parts.slice(0, -1).join(', ')} or ${parts[parts.length - 1]}`;
}

/**
 * What a `queueHolds` scope names, with its article: "a wonder", or one named
 * row as a keyword ("a Cathedral", "The Magnum Opus").
 */
function queueHoldsWords(scope: CityScope): string {
  if (scope.test !== 'queueHolds') return '';
  if (scope.building !== undefined) return buildingWords(scope.building);
  return `${indefinite(scope.category)} ${scope.category}`;
}

/**
 * "a", "an" — the article English actually takes in front of a name.
 *
 * A **sound** rule and not a spelling one, which is why it is a function and not
 * a field: the table's names are ordinary English words, and the exceptions
 * English keeps for this ("a university", "an hour") are exceptions of
 * pronunciation. Nothing on this roster hits one, so the vowel test is exact
 * today; the day a row does, it earns a `plural`-style field beside its name
 * rather than a special case here — `buildingPlural`'s bargain.
 *
 * It hands back the **article alone**, and that is what changed when names
 * started being *marked* (`ref`): a mark wraps the name and nothing else, so a
 * phrase that needs an article composes it from the plain name and puts it
 * outside the mark. The link is on the noun, and "a" is not a thing the
 * Compendium has a page about. Asking the vowel question of a wrapped name would
 * have asked it of `[`, which is a consonant.
 */
export function indefinite(name: string): string {
  return /^[aeiou]/i.test(name) ? 'an' : 'a';
}

/**
 * **What a work row a card opens does**, in a first-time player's words
 * (Expansionist batch E4): the facts on its own row that the ordinary rows do
 * not carry. Read off the row, so a retuned Keep, polder or outpost re-words
 * itself here and in the Compendium alike.
 */
function workRowFacts(id: ImprovementId): string[] {
  const def = improvementDef(id);
  const facts: string[] = [];
  if (isUniqueImprovement(id)) {
    const base = bagWords(readTileYield(def.yields));
    const terrain = orListWords((def.validTerrain ?? []).map(t => terrainDef(t).name.toLowerCase()));
    const features = orListWords((def.validFeatures ?? []).filter(f => f !== 'none'));
    let ground = '';
    if (def.requiresRiver) ground = def.requiresHills === false ? 'on flat river tiles' : 'on river tiles';
    else if (def.requiresDryGround) ground = def.requiresHills === false ? 'on dry flat land' : 'on dry land';
    else if (def.validFeatures?.length && !def.validFeatures.includes('none')) ground = `in ${features}`;
    else if (def.validTerrain?.length && def.validTerrain.length < 5 && !def.landBeside) {
      ground = `on ${def.requiresHills === false ? 'flat ' : ''}${terrain}`;
    } else if (def.requiresHills === true) ground = 'on hills';
    if (base) facts.push(ground ? `${base} ${ground}` : base);
    if (def.perNeighbour) {
      const { on, yields } = def.perNeighbour;
      const neighbour = on.test === 'anyImprovement'
        ? orListWords(on.improvements.map(i => improvementDef(i).name))
        : tileConditionWords(on);
      facts.push(`${bagWords(yields)} per adjacent ${neighbour}`);
    }
    if (def.givesNeighbours) {
      const { on, yields } = def.givesNeighbours;
      const neighbour = on.test === 'anyFeature' ? orListWords(on.features) : tileConditionWords(on);
      facts.push(`adjacent ${neighbour} gains ${bagWords(yields)}`);
    }
    // The fish weir (the Expansionist build of 2026-12-18): the hex it needs
    // beside it, as the worker is refused without one.
    if (def.besideTile) {
      const beside = tileConditionWords(def.besideTile);
      facts.push(`beside ${indefinite(beside)} ${beside}`);
    }
    if (def.renown) facts.push(`+${def.renown.amount} ${def.renown.family} renown per turn`);
    if (def.watersAllNeighbours) facts.push('gives adjacent tiles fresh water');
    if (def.publicWork === true) facts.push('counts as a public work');
    if (def.countsAs) facts.push(`counts as a ${improvementDef(def.countsAs).name.toLowerCase()}`);
  }
  if (def.onePerTown === true) facts.push('one in each city');
  if (def.beyondBorders !== undefined) {
    const hexes = def.beyondBorders === 1 ? 'hex' : 'hexes';
    facts.push(`on unowned ground up to ${def.beyondBorders} ${hexes} beyond your borders`);
  }
  if (def.landBeside !== undefined) {
    const ground = (def.validTerrain ?? []).join(' or ');
    facts.push(`on ${indefinite(ground)} ${ground} hex with ${def.landBeside} of your land hexes beside it`);
  }
  if (def.chargeCost > 1) facts.push(`for ${def.chargeCost} work charges`);
  if (def.copiesNeighbours === true) {
    facts.push('it yields what each of your hexes around it yields, except a city or another of its kind');
  }
  if (def.yieldsAs !== undefined) {
    const work = improvementDef(def.yieldsAs.improvement).name.toLowerCase();
    const ground = terrainDef(def.yieldsAs.terrain).name.toLowerCase();
    facts.push(`it yields as ${indefinite(work)} ${work} on ${ground}`);
  }
  if (def.claimsUnowned !== undefined) {
    facts.push(
      def.claimsUnowned === 0
        ? 'it claims its hex for your nearest city'
        : def.claimsUnowned === 1
          ? 'it claims its hex and every unowned hex next to it for your nearest city'
          : `it claims every unowned hex within ${def.claimsUnowned} hexes of it for your nearest city`,
    );
  }
  if (def.defense !== undefined) facts.push(`${signed(def.defense)} defence on this tile`);
  return facts;
}

/**
 * Where a grant's food and hammers land, as the tail of its clause — Spolia's
 * Opus town, and Dominion batch D3's capital, every city and nearest town a
 * scope admits. Empty for the default, the town nearest the occasion, and for
 * a banked voice, which lands in the treasury whatever the row says.
 */
function grantDeliveryWords(grant: WindfallGrantSpec, opusOnly = false): string {
  if (grant.yield !== 'food' && grant.yield !== 'production') return '';
  if (grant.toOpus === true) {
    // `opusOnly`: the rider pays only while a town raises the Opus
    // (`CardWindfallRiderEffect.whileRaisingOpus`), so there is no other place.
    if (opusOnly) return ' to your city raising the Magnum Opus';
    // With no town raising the Opus, production is kept for it
    // (`Player.opusBank`, Dominion batch D6) and food goes to the capital.
    // `payWindfallGrants` and `grantTowns` decide this.
    return grant.yield === 'production'
      ? ' to your city raising the Magnum Opus, or kept until you begin one'
      : ' to your city raising the Magnum Opus, or your capital if none is';
  }
  if (grant.toCapital === true) return ' to your capital';
  if (grant.toEveryTown === true) return ' to every city';
  if (grant.toEveryTown !== undefined) return ` to ${cityScopeWords(grant.toEveryTown)}`;
  if (grant.toNearest !== undefined) return ` to your nearest ${eachWords(grant.toNearest)}`;
  return '';
}

/**
 * The towns a grant paid by each town's own citizens lands in, said before the
 * figure that reads them (Scientific batch S6, The Journeymen): "grants each of
 * your cities production equal to 3 times its population". The same delivery
 * marks as `grantDeliveryWords`, said as the receiver.
 */
function townPopulationGrantWords(grant: WindfallGrantSpec): string {
  if (grant.toOpus === true) return 'your city raising the Magnum Opus';
  if (grant.toCapital === true) return 'your capital';
  if (grant.toEveryTown === true) return 'each of your cities';
  if (grant.toEveryTown !== undefined) return `each ${eachWords(grant.toEveryTown)} of yours`;
  if (grant.toNearest !== undefined) return `your nearest ${eachWords(grant.toNearest)}`;
  return 'your nearest city';
}

/**
 * A rank as the least a piece must hold — "a Veteran or better" (Dominion
 * batch D2). An Elite holds Veteran too, so "or better" is the honest reading
 * of every rank narrowing in the vocabulary.
 */
/**
 * Where a grant's units are raised, as the tail of its clause (Dominion batch
 * D5): the capital, every city, or every city a scope admits. Empty for the
 * default, the city nearest the occasion.
 */
function unitDeliveryWords(grant: WindfallGrantSpec): string {
  if (grant.toCapital === true) return ' in your capital';
  if (grant.toEveryTown === true) return ' in every city';
  if (grant.toEveryTown !== undefined) return ` in ${cityScopeWords(grant.toEveryTown)}`;
  return '';
}

/** The noun a grant's count names (`WindfallGrantSpec.perCount`), in the singular. */
function grantCountWords(spec: GrantCount): string {
  const probe: CardPaysEffect = {
    kind: 'pays',
    where: 'empire',
    basis: 'count',
    count: spec.count,
    ...(spec.building !== undefined ? { building: spec.building } : {}),
    ...(spec.family !== undefined ? { family: spec.family } : {}),
    // Magisterial batch MG14: the hexes a `tilesInBorders` count names.
    ...(spec.tile !== undefined ? { tile: spec.tile } : {}),
  };
  return countWords(spec.per, countNoun(probe, ''));
}

/**
 * **Units narrowed to a rank, as a noun phrase** (Dominion batch D8): "Elite
 * units" for the top rank, which nothing outranks, and "units that are a
 * Veteran or better" for a lower one, because a row that names a rank reaches
 * every rank above it too (`holdsRank`). `one` says the singular verb.
 */
function rankedWords(rank: RankId, noun: string, one = false): string {
  if (rank === RANK_IDS[RANK_IDS.length - 1]) return `${rankName(rank)} ${noun}`;
  return `${noun} that ${one ? 'is' : 'are'} ${rankOrBetter(rank)}`;
}

function rankOrBetter(rank: RankId): string {
  const name = rankName(rank);
  return rank === RANK_IDS[RANK_IDS.length - 1] ? `${indefinite(name)} ${name}` : `${indefinite(name)} ${name} or better`;
}

/**
 * **How long a thing has stood**, in the one form every clause that names a term
 * uses (batch D2d, the age stamp).
 *
 * One phrase rather than three, because it is one sentence wherever it appears —
 * a building's, a great person's work's, a road's — and three spellings of "at
 * least twenty turns old" is exactly the drift the word tables exist to prevent.
 * The figure is spelled out rather than abbreviated for `buildingsOfCategory`'s
 * stated reason: a bare number inside a sentence is a figure with no noun on it.
 */
function standingWords(turns: number): string {
  return `that has stood at least ${turns} turn${turns === 1 ? '' : 's'}`;
}

/**
 * A building named the way a sentence would name it: **"a Granary", "an
 * Amphitheater" — but "The Oracle" and "Machu Picchu"**.
 *
 * The split is `isWonder`, and it is grammar following the design rather than a
 * list of exceptions: there are many granaries and exactly one Oracle, so an
 * ordinary building is a common noun and takes an article, and a wonder is a
 * proper noun and takes none. "a The Oracle" was the plumbing showing through
 * every wonder that scopes a clause to its own town.
 */
function buildingWords(id: BuildingId): string {
  const name = buildingDef(id).name;
  // Marked, so the name is a keyword wherever this clause is *described* — and
  // the article stays outside the mark, because "a" has no page in the book.
  // A wonder is its own shelf, which is the same `isWonder` split the article
  // rule is: one of a kind, so a proper noun and a shelf of proper nouns.
  const marked = buildingName(id);
  // The row's own article wins where the vowel rule would be wrong — "a
  // University" — which is the fix `indefinite`'s docblock names: a field
  // beside the name, never a special case in the sound rule.
  // And a row whose *name* begins with "The" is a proper name already — an
  // office, not a thing there can be one of — so it takes no article at all,
  // exactly as a wonder does. See `theBuilding`, the same test one article over.
  if (isWonder(id) || namedWithThe(id)) return marked;
  // The row's own article wins where the vowel rule would be wrong — "a
  // University" — which is the fix `indefinite`'s docblock names: a field
  // beside the name, never a special case in the sound rule.
  const article = buildingDef(id).article ?? indefinite(name);
  return `${article} ${marked}`;
}

/** Whether this row's name carries its own definite article. `theBuilding`'s test. */
function namedWithThe(id: BuildingId): boolean {
  return /^the\s/i.test(buildingDef(id).name);
}

/** A building's bare name, marked. `buildingWords` without the article. */
function buildingName(id: BuildingId): string {
  const def = buildingDef(id);
  // A retired row has no page in the Compendium, so its name prints plain: a
  // mark would point at nothing. The retired Vigil Charter names the Keep,
  // retired in Expansionist batch E0 so that the game has one Keep.
  if (def.retired === true) return def.name;
  return ref(isWonder(id) ? 'wonder' : 'building', id, def.name);
}

/**
 * "the Assay House" · "The Vizier's Hall" — a building named with **the** in
 * front of it, and only where it needs one.
 *
 * `indefinite`'s rule one article over, and here for its reason exactly: a
 * charter's clause reads "unlocks the …", and a row whose own name begins with
 * *The* — the way an office does, rather than a thing — printed "unlocks the The
 * Vizier's Hall" the day one shipped. The test is the name's own first word,
 * because a definite article is part of a proper name where it appears at all
 * and the roster is where that is written down.
 *
 * The mark rides inside the returned string (`ref`'s docblock says why), so the
 * article is composed here rather than glued onto a link by the caller.
 */
function theBuilding(id: BuildingId): string {
  const marked = buildingName(id);
  return namedWithThe(id) ? marked : `the ${marked}`;
}

/**
 * **More than one of them**, marked — "Granaries", "Temples".
 *
 * `buildingWords`' article rule from the other end, and here for its reason: the
 * grammar rides *inside* the mark (`ref`'s own docblock says so out loud), so a
 * clause that speaks of a shelf of buildings says the plural where it is
 * composed rather than gluing an `s` onto a link and printing "Granarys" — which
 * is what Vitruvius' aqueducts and granaries printed before batch GP1.
 *
 * The plural itself is the **roster's own** (`buildingPlural`, `buildingData.ts`),
 * never a second rule here: the ledger already counts "Monuments ×3" with it,
 * and two spellings of one building's plural is exactly the drift that pluraliser
 * exists to prevent. Wonders never reach this arm — there is one of each — but
 * the mark follows `buildingName`'s own shelf split either way.
 */
function buildingPluralName(id: BuildingId): string {
  const name = buildingDef(id).name;
  return ref(isWonder(id) ? 'wonder' : 'building', id, buildingPlural(name, 2));
}

/**
 * A building as a clause about giving to it names it: the plural, except that a
 * one-of-a-kind row has none ("The Magnum Opus", never "The Magnum Opuses").
 */
function buildingAsGiven(id: BuildingId): string {
  return oneOfAKind(id)
    ? ref(isWonder(id) ? 'wonder' : 'building', id, buildingDef(id).name)
    : buildingPluralName(id);
}

/** The ages, as a clause about a technology's price says them. */
const TECH_AGE_WORDS: Readonly<Record<TechAge, string>> = {
  1: 'first-age',
  2: 'second-age',
  3: 'third-age',
  4: 'fourth-age',
  5: 'fifth-age',
};

/** A `rulePercent` row, as `RULE_WORDS` and `techPriceSubject` read it. */
type RulePercentEffect = Extract<CardEffect, { kind: 'rulePercent' }>;

/**
 * **Which technologies a `techPrice` row reaches, in words** (batch DT8, The Court
 * of Rudolf II). The named chain comes first and the ones outside it are "your
 * other", because the two rows of the card are read one after the other. A clause
 * for a charter technology would be false, and the row's `note` says none is
 * reached.
 */
function techPriceSubject(effect: RulePercentEffect): string {
  if (effect.techChain !== undefined) {
    const def = techDef(effect.techChain);
    const name = ref('tech', effect.techChain, def.name);
    return `${name}, and the ${TECH_AGE_WORDS[def.age]} technologies that lead to it,`;
  }
  if (effect.earlierAge) return 'technologies from earlier ages';
  const age = effect.techAge === undefined ? '' : `${TECH_AGE_WORDS[effect.techAge]} `;
  return `${effect.notChain === undefined ? '' : 'your other '}${age}technologies`;
}

/**
 * A scope in the words a printed rule uses. **The one sentence-builder** — the
 * luxury table delegated its own to this in batch H6, so a card's "every coastal
 * city" and a luxury's are one string from one place.
 */
export function cityScopeWords(scope?: CityScope): string {
  if (!scope) return 'every city';
  // The capital is a **single** town, and the one scope that does not read as
  // "every …". It is also the only one that can say "your".
  if (scope.test === 'capital' || scope.test === 'trueCapital') return 'your capital';
  // The second scope that admits exactly one town, and the second that can say
  // "your". See `CityScope`'s `newest`.
  if (scope.test === 'newest') return 'your newest city';
  // The third: a religion has one holy city.
  if (scope.test === 'holyCity') return 'your holy city';
  // A few named towns and not a class of them, so "each of your" and not "every".
  if (scope.test === 'amongLargest') return `each of your ${NUMBER_WORDS[scope.most] ?? scope.most} largest cities`;
  const phrase: ScopePhrase = { adjectives: [], qualifiers: [] };
  scopePhrase(scope, phrase);
  return ['every', ...phrase.adjectives, 'city', ...phrase.qualifiers].join(' ');
}

/**
 * A scope said as a **condition on one town** — "connected",
 * "on fresh water" — rather than as a promise about the realm.
 *
 * `cityScopeWords`' one transform, and it is a transform rather than a second
 * table for that function's own reason: there is one sentence-builder for what a
 * scope means, and a second list of adjectives and qualifiers is exactly the
 * drift the first one exists to prevent. The leading "every city" is what makes
 * the phrase a promise; drop it and what is left is the test itself.
 *
 * The two scopes that already name a single town read right unchanged ("your
 * capital", "your newest city"), so they are handed back as they are.
 */
/**
 * A scope said as **one town of the class** — "city", "puppet city",
 * "connected city" — for a clause quoted *per* town.
 *
 * `scopeCondition`'s sibling and the second of `cityScopeWords`' transforms,
 * kept a transform for that function's own reason: there is one sentence-builder
 * for what a scope means, and a second list of adjectives and qualifiers is
 * exactly the drift it exists to prevent. Where `scopeCondition` drops the noun
 * to leave the test behind, this drops only the leading "every" — so the noun
 * keeps its adjectives in front of it, which is where English puts them.
 *
 * The two scopes that name a single town are handed back as they are, for that
 * transform's reason: "per your capital" is not a rate anybody would write, and
 * a row that tried would at least print a sentence a reader can see is wrong.
 */
function eachWords(scope?: CityScope): string {
  if (!scope) return 'city';
  const said = cityScopeWords(scope);
  return said.startsWith('every ') ? said.slice('every '.length) : said;
}

/**
 * The condition on a building's own counted line, as a tail: ", while it is
 * keeping a rite" (batch R2c, the Cathedral School). Empty when the scope says
 * nothing but that the town holds the building.
 *
 * Its `hasBuilding` tests are taken out first. On a building's own page each
 * one is the building itself standing in the town, which "in this city"
 * already says. No building row's counted line names another building in its
 * scope (`test/sim/decks/devotionReview.test.ts` checks this), so nothing true
 * is dropped.
 */
function hereCondition(scope: CityScope | undefined): string {
  if (scope === undefined) return '';
  const rest = withoutBuildingTests(scope);
  return rest === undefined ? '' : `, ${scopeCondition(rest)}`;
}

/** A scope without its `hasBuilding` tests, or `undefined` when nothing is left. */
function withoutBuildingTests(scope: CityScope): CityScope | undefined {
  if (scope.test === 'hasBuilding') return undefined;
  if (scope.test !== 'all') return scope;
  const rest = scope.of
    .map(withoutBuildingTests)
    .filter((test): test is CityScope => test !== undefined);
  if (rest.length === 0) return undefined;
  return rest.length === 1 ? rest[0] : { test: 'all', of: rest };
}

function scopeCondition(scope: CityScope): string {
  const said = cityScopeWords(scope);
  if (!said.startsWith('every ')) return said;
  const rest = said.slice('every '.length);
  // An adjective sits *before* the noun ("every coastal city") and a qualifier
  // after it ("every city with a Temple"); both read as a
  // condition once the noun is taken out, which is the whole of the transform.
  return rest
    .replace(/\bcity\b/, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

export function filterWords(filter: UnitFilter): string {
  const noun = unitNounWords(filter);
  // The owner's newest age (Scientific batch S9, The Armoury Patterns) goes
  // after the noun: "units of the newest age you know". A filter that says
  // nothing else is "units", not "all units", because the age narrows it.
  if (filter.newestAge !== true) return noun;
  return `${noun === 'all units' ? 'units' : noun} of the newest age you know`;
}

/**
 * A unit's name as a lower-case plural: "workers", "janissaries", "swordsmen",
 * "numidian cavalry". A leading "The" is dropped, so "The Khopesh" reads
 * "khopeshes". The rules are the ones `pluralUnitName` (`tech.ts`) uses, with
 * two more that the leaders' units need: a name that ends in a hissing sound
 * takes "es", and "cavalry" is already a plural.
 */
function unitPluralWords(name: string): string {
  const word = name.toLowerCase().replace(/^the /, '');
  if (word.endsWith('cavalry')) return word;
  if (word.endsWith('man')) return `${word.slice(0, -'man'.length)}men`;
  if (/[^aeiou]y$/.test(word)) return `${word.slice(0, -1)}ies`;
  if (/(s|sh|ch|x)$/.test(word)) return `${word}es`;
  return `${word}s`;
}

/** `filterWords` without the age: the noun phrase for the kind of unit. */
function unitNounWords(filter: UnitFilter): string {
  // The named row first, because it is the *narrowest* clause and a phrase that
  // said "workers" when the filter means one row would be a promise the price
  // does not keep. Pluralised off the roster's own name (hard rule 7: the
  // player is told "workers", never `worker`).
  if (filter.type !== undefined) return unitPluralWords(unitDef(filter.type).name);
  // **One unit line** (Scientific batch S1, the line traits). Named by its
  // first unit, as the trait's own clause names it ("the Spearman line"), so a
  // reader can tell which units the trait reaches. Asked after the named row
  // and before the silhouettes, for the named row's reason: it is narrower.
  if (filter.line !== undefined) return `units of the ${unitDef(filter.line).name} line`;
  // The religious clause is asked **first** and reads as a whole noun phrase,
  // because it is the one filter that names a *vocation* rather than a
  // silhouette: an augur is a `worker` by model, and "worker units" is exactly
  // the wrong thing to call one. The Pyramids' half of the same pair reads the
  // other way round — "workers", the ones that are not religious.
  if (filter.religious === true) return 'religious units';
  if (filter.religious === false) return 'units other than religious units';
  // "Scouts", and asked before the silhouette for `consecrates`' reason: an
  // explorer is a *vocation*, and its `modelClass` is whatever the roster
  // happens to give it.
  if (filter.explores === true) return 'scouts';
  if (filter.explores === false) return 'units other than scouts';
  // See `modelClassWord` below.
  // **"Military units"**, which is what a player calls the pieces an empire
  // levies and garrisons with — the roster spells it as a combatant that is
  // neither a scout nor a hull, and none of those three words belongs on a card.
  // Asked before the silhouette for `consecrates`' reason.
  if (filter.fieldSoldier === true) return 'military units';
  if (filter.fieldSoldier === false) return 'units other than soldiers';
  // **Ships**, and the plain word is the point (hard rule 7): the roster calls
  // them a `'naval'` category and three `navalLight`/`navalHeavy`/`navalRanged`
  // model classes, and none of those is a thing a first-time player has ever
  // been told. Asked before the silhouette for `consecrates`' reason — a hull's
  // model class is art, and "navalRanged units" is exactly the sentence this
  // table exists to prevent.
  if (filter.category === 'naval') return 'ships';
  if (filter.modelClass === 'navalLight') return 'light warships';
  if (filter.modelClass === 'navalHeavy') return 'heavy warships';
  if (filter.modelClass === 'navalRanged') return 'ships that fire at a distance';
  // **The horse archer**, the one land silhouette whose id is two words run
  // together (batch L2a). It is here for the hulls' reason exactly: `mounted`,
  // `melee` and `ranged` are all words a player already uses, and
  // "mountedRanged units" is precisely the sentence this table exists to
  // prevent. Asked before the fall-through, and named again in the list arm
  // below, because a row may say it either way.
  if (filter.modelClass === 'mountedRanged') return 'mounted archers';
  if (filter.modelClass !== undefined) return `${filter.modelClass} units`;
  // **Two silhouettes said once** — the Barracks' foot soldiers. The list is
  // read out in the row's own order, because the row's order is the order a
  // designer wrote the sentence in, and the noun is singular-plural exactly as
  // the one-silhouette arm above spells it ("melee and ranged units").
  if (filter.modelClasses !== undefined && filter.modelClasses.length > 0) {
    return `${listWords(filter.modelClasses.map(modelClassWord))} units`;
  }
  // **Not "ranged units" and "melee units"** (2026-11-22). Those are the
  // words for the two classes (`modelClass`), and this filter is a different
  // set: every unit that has a ranged attack, whatever its class (a siege
  // engine, a mounted archer, a ship that fires), and every unit that has
  // none. One word for two sets meant a reader could not tell which units a
  // card reached.
  if (filter.ranged === true) return 'units with a ranged attack';
  if (filter.ranged === false) return 'units with no ranged attack';
  if (filter.category !== undefined) return `${filter.category} units`;
  return 'all units';
}

/**
 * One silhouette, in a word a player has been told.
 *
 * The list arm's half of the table above: `melee`, `ranged`, `mounted`, `siege`
 * and `scout` are already words, and the two that are not — the mounted archer
 * and the three hulls — are named here rather than printed as their ids. Hard
 * rule 7 at the scale of one noun.
 */
function modelClassWord(id: ModelClass): string {
  if (id === 'mountedRanged') return 'mounted archer';
  if (id === 'navalLight') return 'light warship';
  if (id === 'navalHeavy') return 'heavy warship';
  if (id === 'navalRanged') return 'firing ship';
  return id;
}

/**
 * What a payout is worth in words, optionally `times` helpings of it — which is
 * how a `countScaled` cap is printed, since the cap is on the count.
 *
 * "authority capacity", not "authority": the meter is a *capacity* and every
 * ratified row says so (Hegemony, Mandate of Heaven, Client Kings). One word,
 * and it is the difference between a card that raises the ceiling and one that
 * would appear to hand out writ.
 */
function payoutWords(effect: CardPaysEffect, times = 1, voice?: string): string {
  // `stage` is the discriminant of a count's percentage payout — see
  // `CardPaysEffect`. Everything else is a flat figure, and the only one of
  // those that is not said in its own name is the writ.
  if (effect.stage !== undefined) {
    return `${signed((effect.percent ?? 0) * times)}% ${voice ?? effect.to ?? ''}`;
  }
  // **The counted row that pays a bag** — the (route, count) pair alone (batch
  // GP2's `routeLength`, written by Marco Polo in GP3). Every other count says
  // its figure with `to` and `amount` because it pays into a fold carrying one
  // voice at a time; a caravan's line is a bag, so the row says its figure the
  // way a flat route row does and the words have to follow it there. Without
  // this the clause printed "+0 " and named no voice at all.
  if (effect.to === undefined && effect.amount === undefined) {
    const bag = bagWords(
      Object.fromEntries(VOICES.map((key) => [key, (effect[key] ?? 0) * times])),
    );
    if (bag !== '') return bag;
  }
  const figure = signed((effect.amount ?? 0) * times);
  // The **folded** voice, where a run of siblings paid the same figure on every
  // one of them: "of every yield" stands in for the six names — see
  // `everyVoiceFold`. Asked before the writ, because a fold names its own words.
  if (voice !== undefined) return `${figure} ${voice}`;
  if (effect.to === 'authority') return `${figure} authority capacity`;
  return `${figure} ${effect.to ?? ''}`;
}

/**
 * A tile condition as a noun phrase: "every mine hex carrying a luxury
 * resource", "every tundra forest hex".
 *
 * `scopeWords`' twin one scale down, and it exists for the same reason: the
 * composite used to be joined with a `+` — "every tundra hex + forest hex",
 * which reads as two hexes rather than one wooded one. Adjectives stack in
 * front of the noun, qualifiers behind it, and `all` merges both lists.
 *
 * The noun is **hex** and not "tile" (copy pass, 2026-08-28): the interface
 * teaches the word "hex" in its first sentence and never defines "tile", so a
 * card that said tile was using a second word for the thing under the pointer.
 */
interface TilePhrase {
  adjectives: string[];
  qualifiers: string[];
}

function tilePhrase(on: TileCondition, into: TilePhrase): void {
  const test = on.test;
  switch (test) {
    case 'hasResource':
      into.qualifiers.push('carrying a resource');
      return;
    case 'hills':
      into.adjectives.push('hill');
      return;
    case 'improved':
      into.adjectives.push('improved');
      return;
    case 'unimproved':
      into.adjectives.push('unimproved');
      return;
    case 'water':
      into.adjectives.push('water');
      return;
    case 'improvement':
      // A **qualifier naming the works**, not a lower-case adjective, and the
      // reason is a collision the copy pass surfaced: the improvement called a
      // Camp and the barbarian camp are two different things, and "every camp
      // hex" had become the wrong one of them the moment the occasions started
      // saying "clearing a barbarian camp". Named the way a city scope names a
      // building ("every city with a Granary"), so the two read alike.
      into.qualifiers.push(
        `with ${indefinite(improvementDef(on.improvement).name)} ${ref('improvement', on.improvement, improvementDef(on.improvement).name)}`,
      );
      return;
    case 'anyImprovement': {
      // One qualifier made of the whole list, the `improvement` arm's words with
      // the "or" the condition means — and the article on the first name only,
      // because "with a Mine or a Quarry" reads as two things and the hex has
      // one. An empty list names nothing and says nothing, which is the honest
      // reading of a condition nothing can satisfy. Three or more names take
      // commas and one "or" ("a Pasture, Camp or Plantation").
      if (on.improvements.length === 0) return;
      const first = improvementDef(on.improvements[0]!).name;
      const names = orListWords(on.improvements.map((id) => ref('improvement', id, improvementDef(id).name)));
      into.qualifiers.push(`with ${indefinite(first)} ${names}`);
      return;
    }
    case 'greatWork':
      into.qualifiers.push("carrying a great person's work");
      return;
    case 'standingSince': {
      // A qualifier about the *works*, not an adjective about the ground: "old
      // hex" is not a kind of country. It reads after whatever names what stands
      // there ("every academy hex that has stood at least 20 turns"), which is
      // the order `all` pushes its parts in.
      const stood = `that has stood at least ${on.turns} turn${on.turns === 1 ? '' : 's'}`;
      // With nothing before it, no work is named for the age to belong to, so
      // the words name one: "hex with a work that has stood …" (The Old Fields,
      // The Inheritance of Fields). This also keeps the verb right when a count
      // makes the hex plural ("hexes with a work that has stood").
      const alone = into.adjectives.length === 0 && into.qualifiers.length === 0;
      into.qualifiers.push(alone ? `with a work ${stood}` : stood);
      return;
    }
    case 'terrain':
      into.adjectives.push(on.terrain);
      return;
    case 'feature':
      into.adjectives.push(on.feature);
      return;
    case 'anyFeature':
      // One adjective made of the whole list, not one adjective each: the
      // pieces are alternatives, and two adjectives side by side would read as
      // both at once ("unimproved forest jungle hex"). Same words the single
      // `feature` arm uses, joined by the "or" the condition means.
      into.adjectives.push(on.features.join(' or '));
      return;
    case 'resourceKind':
      into.qualifiers.push(
        on.yields === undefined
          ? `carrying a ${on.kind} resource`
          : `carrying a ${on.kind} resource that pays ${on.yields}`,
      );
      return;
    case 'resource':
      into.qualifiers.push(
        `carrying ${on.resources.map((id) => ref('resource', id, resourceDef(id).name)).join(' or ')}`,
      );
      return;
    case 'freshwater':
      into.qualifiers.push('beside fresh water');
      return;
    // Expansionist batch E3. The wonder's town reads as the thing beside the
    // hex, so `besideWords` takes "with" off it: "beside a city that holds a
    // wonder" (The Landscape Garden).
    case 'river':
      into.qualifiers.push('beside a river');
      return;
    case 'wonderTown':
      into.qualifiers.push('with a city that holds a wonder');
      return;
    case 'ownCapital':
      into.qualifiers.push('with your capital');
      return;
    case 'townCentre':
      if (on.building !== undefined) {
        into.qualifiers.push(`with one of your towns holding a ${buildingDef(on.building).name}`);
        return;
      }
      // Read through `beside`, which takes "with" off: "beside a city".
      into.qualifiers.push('with a city');
      return;
    case 'adjacentMountain':
      into.qualifiers.push('beside a mountain');
      return;
    case 'yields':
      into.qualifiers.push(on.atLeast === undefined
        ? `that yields ${on.yield}`
        : `that makes at least ${on.atLeast} ${on.yield}`);
      return;
    case 'road':
      // "With a road", the sentence a city scope uses for a building it holds,
      // rather than an adjective: "road hex" is not a kind of ground.
      into.qualifiers.push('with a road');
      return;
    case 'beside':
      // "Tended" is an adjective with no noun of its own, so the ring names the
      // hex: "beside a tended hex" rather than "beside a tended".
      into.qualifiers.push(
        (on.atLeast ?? 1) > 1 ? on.of.test === 'greatWork' ? `beside ${on.atLeast} or more great-person works` : `beside at least ${on.atLeast} matching hexes (${besideWords(on.of)})` : `beside ${on.of.test === 'tended' ? 'a tended hex' : besideWords(on.of)}`,
      );
      return;
    case 'all':
      for (const inner of on.of) {
        // "An Academy beside another Academy" (The Maragha Observatory): the ring
        // asks for the improvement that the hex itself has.
        const same = inner.test === 'beside' && (inner.atLeast ?? 1) <= 1 ? inner.of : undefined;
        if (
          same?.test === 'improvement' &&
          on.of.some((one) => one.test === 'improvement' && one.improvement === same.improvement)
        ) {
          const name = improvementDef(same.improvement).name;
          into.qualifiers.push(`beside another ${ref('improvement', same.improvement, name)}`);
          continue;
        }
        tilePhrase(inner, into);
      }
      return;
    case 'uniqueImprovement':
      into.qualifiers.push('with a unique improvement');
      return;
    case 'tended':
      into.adjectives.push('tended');
      return;
    case 'any': {
      // A condition that admits every hex, improved or not, says nothing, so a
      // count over it reads "per 2 hexes in your borders" (The Quitrents).
      const members = new Set(on.of.map((inner) => inner.test));
      if (members.has('improved') && members.has('unimproved')) return;
      // Each part phrased on its own and joined with the "or" it means: "hill
      // or mountain", "improved or tended". A part that is only adjectives
      // stays an adjective; a part with a qualifier makes the whole a
      // qualifier ("that is improved or beside fresh water").
      const parts = on.of.map((inner) => {
        const part: TilePhrase = { adjectives: [], qualifiers: [] };
        tilePhrase(inner, part);
        return part;
      });
      const words = parts.map((part) => [...part.adjectives, ...part.qualifiers].join(' '));
      if (parts.every((part) => part.qualifiers.length === 0)) {
        into.adjectives.push(words.join(' or '));
      } else if (
        into.adjectives.length === 0 &&
        into.qualifiers.length === 0 &&
        parts.every((part) => part.adjectives.length === 0)
      ) {
        // If the choice is the whole condition and each part is a qualifier,
        // the parts follow the noun as they are (Dominion batch D10, The March
        // Revenues): "hex with a Pasture or Camp or carrying a strategic
        // resource", not "hex that is with a Pasture". "That is" stays where
        // something stands before the choice, so the reader can see where the
        // choice starts (The Landscape Garden).
        into.qualifiers.push(words.join(' or '));
      } else {
        into.qualifiers.push(`that is ${words.join(' or ')}`);
      }
      return;
    }
    case 'boughtWithFaith':
      // The Temenos.
      into.qualifiers.push('you bought with faith');
      return;
    case 'fortifiedUnit':
      // The Farming Garrisons and The Castra (Dominion batch D7).
      into.qualifiers.push('with a fortified military unit of yours');
      return;
    case 'workLine':
      // The Processional Way (Magisterial batch MG15). The test names the
      // work itself, so it says the work and the line together.
      into.qualifiers.push(
        `carrying a great person's work in a straight line of ${on.length} or more such works in your borders`,
      );
      return;
    default: {
      const unhandled: never = test;
      void unhandled;
      return;
    }
  }
}

/**
 * **What stands next door**, as the thing rather than as a hex — "a road", "a
 * great person's work", "an unimproved forest".
 *
 * `anyPhrase`'s bargain one union down: the inner condition is phrased on its
 * own and then read back, because the ring's sentence is about the *thing*
 * beside the hex and `tileConditionWords` would have said "beside a hex with a
 * road" — a noun the reader has to look past to reach the one that matters.
 *
 * A qualifier already names its thing with an article ("with a Farm", "carrying
 * a great person's work"), so the preposition comes off and the rest stands; a
 * condition that is only adjectives *is* a noun phrase in English ("an
 * unimproved forest"), which is why those need no noun added. A condition that
 * is both keeps the noun, because "an improved with a Mine" is not a sentence.
 */
function besideWords(on: TileCondition): string {
  const inner: TilePhrase = { adjectives: [], qualifiers: [] };
  tilePhrase(on, inner);
  const adjectival = inner.adjectives.join(' ');
  const named = inner.qualifiers.map((text) => text.replace(/^(?:with|carrying) /, ''));
  if (adjectival !== '' && named.length === 0) return `${indefinite(adjectival)} ${adjectival}`;
  if (adjectival === '' && named.length > 0) return named.join(' and ');
  if (adjectival === '') return 'a hex';
  return `${indefinite(adjectival)} ${adjectival} hex ${inner.qualifiers.join(' ')}`;
}

/**
 * What kind of hex a tile condition admits, in the words every card already
 * uses for it — "water hex", "hill hex beside fresh water".
 *
 * Exported for the Compendium, which prints a *building's* tile lines on the
 * building's own shelf (the playtest notes, 2026-09-03) and would otherwise
 * have had to say "certain hexes" or write a second vocabulary for the same
 * conditions. It is the describer, not a paraphrase of it: the same function the
 * card text is built out of, so the two can never disagree about what a granary
 * pays on.
 */
export function tileConditionWords(on: TileCondition): string {
  const phrase: TilePhrase = { adjectives: [], qualifiers: [] };
  tilePhrase(on, phrase);
  return [...phrase.adjectives, 'hex', ...phrase.qualifiers].join(' ');
}

/**
 * The nine rules a percentage may bend, in words — **formatters**, since batch
 * L1 (`docs/audit/legibility.md` §1c).
 *
 * A stem table printed "−100% the gold your units cost in maintenance" and
 * "−40% the movement one step along a road costs", and the user read both
 * backwards: a *saving* stated as a negative percentage on a cost is two
 * inversions in one phrase, and the reader has to undo both before the card
 * means anything. So the four rules that name a **price** say what the player
 * gets — "your units cost no gold in maintenance", "roads carry units 40%
 * further" — and the five that name a *gain* keep the figure in front, which is
 * how a bonus has always read.
 *
 * `PRESSURE_RULE_WORDS`' bargain one system over, and for its reason exactly:
 * these nine do not take the same sentence, and the one that reads backwards is
 * the one a shared stem would print wrong.
 *
 * Each entry builds the whole sentence. It gets the row's percentage, which is
 * all that most entries need, and the row itself, for the six rules whose row
 * can name what the rule is about: a unit class, a building, a kind of hex,
 * some technologies or a reach. The `rulePercent` arm of `describeEffect` adds
 * only the row's scope.
 */
const RULE_WORDS: Record<CardRule, (percent: number, effect: RulePercentEffect) => string> = {
  happinessDemand: (percent) => `${signed(percent)}% happiness demanded per citizen`,
  // The Satraps (Dominion batch D4). Said as the speed, which is what the card
  // promises: "twice as fast" is +100%. The row's scope follows as ", in
  // every city with ...", so the words name no town themselves.
  pacificationRate: (percent) =>
    percent === 100 ? 'unrest ends twice as fast' : `unrest ends ${signed(percent)}% faster`,
  borderCost: (percent) => `${signed(percent)}% culture for the next border hex`,
  growthCarryover: (percent) => `${signed(percent)}% of the stored food kept when a city grows`,
  // A price, said as the saving. "−25% the price of buying a hex" is a discount
  // written as a negative bonus on a cost; this is the sentence a player acts on.
  // The hexes a row names (The Laurion Leases, batch DT6) take the place of "a hex".
  defeatedShipJoins: (percent) => `a ship you defeat has a ${percent}% chance to join you`,
  tilePurchase: (percent, { tile }) => {
    const words = tile === undefined ? undefined : tileConditionWords(tile);
    const hex = words === undefined ? 'a hex' : `${indefinite(words)} ${words}`;
    return percent < 0 ? `Your gold buys ${buyingPowerWords(percent)} more when buying ${hex}` : `${hex} costs ${percent}% more to buy`;
  },
  borderCulture: (percent) => `${signed(percent)}% border expansion`,
  settlerCost: (percent) =>
    percent < 0
      ? `settlers cost ${-percent}% less production`
      : `settlers cost ${percent}% more production`,
  // Dominion batch D8, The Servian Reforms. "Units" is the class's word when
  // the row names none; a row that names a class says the class instead. A
  // purchase is priced off the cost, so the words say both.
  unitCost: (percent, { class: only }) => {
    const units = only === undefined ? 'units' : filterWords(only);
    return percent < 0
      ? `${units} cost ${-percent}% less to build and to buy`
      : `${units} cost ${percent}% more to build and to buy`;
  },
  growthSurplus: (percent) => `${signed(percent)}% food surplus stored toward growth`,
  // The Burghers (Expansionist batch E10). Said as the speed, as
  // `pacificationRate` is. The row's scope follows as ", in cities of ...".
  guildInflow: (percent) =>
    percent < 0 ? `the guild bar fills ${-percent}% slower` : `the guild bar fills ${percent}% faster`,
  // **"No maintenance" at the whole rebate**, because that is what −100% is and
  // "−100% the gold your units cost" is a sentence a player has to do algebra on.
  unitUpkeep: (percent) =>
    percent <= -100
      ? 'your units cost no gold in maintenance'
      : percent < 0
        ? `your units cost ${-percent}% less gold in maintenance`
        : `your units cost ${percent}% more gold in maintenance`,
  // Said as the **price of a step**, the figure the rule changes. The
  // legibility pass worded it as distance ("roads carry units 40% further",
  // `docs/audit/legibility.md`), but that was wrong: a step that costs 40%
  // less carries a unit about two thirds further, not 40% further. The
  // coordinator's brief for Dominion batch D3 replaced the words.
  roadStepCost: (percent) =>
    percent < 0
      ? `a step along a road costs ${-percent}% less movement`
      : `a step along a road costs ${percent}% more movement`,
  // Said as the **reach**, which is what a longer range is, and with the medium
  // in front because the rule is about sea routes and nothing else. A player
  // reading "your routes reach further" would plan a land road on it.
  seaRouteRange: (percent) =>
    percent < 0
      ? `your sea routes reach ${-percent}% less far`
      : `your sea routes reach ${percent}% further`,
  routeRange: (percent) =>
    percent < 0
      ? `your trade routes reach ${-percent}% less far`
      : `your trade routes reach ${percent}% further`,
  rerollCost: (percent) =>
    percent < 0
      ? `rerolling a draft costs ${-percent}% less faith`
      : // A dearer reroll costs more in gold too, so the words name no bank.
        percent === 100
        ? 'rerolling a draft costs twice as much'
        : `rerolling a draft costs ${percent}% more`,
  faithContribution: (percent) =>
    percent < 0
      ? `faith you give to a build buys ${-percent}% less production`
      : `faith you give to a build buys ${percent}% more production`,
  // The Opera del Duomo (batch DT8). A row's building (the Magnum Opus) takes
  // the place of "a build". A contribution is a rate, so +100 is "twice as much".
  goldContribution: (percent, { building }) => {
    const build = building === undefined ? 'a build' : buildingAsGiven(building);
    return percent === 100
      ? `gold you give to ${build} buys twice as much production`
      : percent < 0
        ? `gold you give to ${build} buys ${-percent}% less production`
        : `gold you give to ${build} buys ${percent}% more production`;
  },
  // The Court of Rudolf II (batch DT8). `techPriceSubject` says which
  // technologies, and says "technologies" for a row that narrows none.
  techPrice: (percent, effect) =>
    effect.earlierAge && percent === -100 / 3 ? 'technologies from earlier ages cost a third less research' : percent < 0
      ? `${techPriceSubject(effect)} cost you ${-percent}% less research`
      : `${techPriceSubject(effect)} cost you ${percent}% more research`,
  // The Capitulary of Herstal (batch DT8) and The Octave. Half the price is said
  // as the rites the faith buys.
  riteCost: (percent) =>
    percent <= -100
      ? 'rites cost no faith'
      : percent === -50
        ? `your faith buys ${buyingPowerWords(percent)} more rites`
        : percent < 0
          ? `rites cost ${-percent}% less faith`
          : `rites cost ${percent}% more faith`,
  // The Hunting Grounds (Dominion batch D7). A row with a reach says how near:
  // "within 10 hexes of your towns".
  campMuster: (percent, { range }) => {
    const near = range === undefined ? 'near your towns' : `within ${range} hexes of your towns`;
    return percent < 0
      ? `barbarian camps ${near} raise their units ${-percent}% slower`
      : `barbarian camps ${near} raise their units ${percent}% faster`;
  },
  // The Truce of God names towns and The Volley Fire names units. A defender is
  // the only one these cards speak of, so the words say so for the units.
  damageTaken: (percent, { scope, class: filter }) => {
    const much = percent === 100 ? 'twice as much' : percent > 0 ? `${percent}% more` : `${-percent}% less`;
    const damage = percent === -50 ? 'half damage' : `${much} damage`;
    if (filter !== undefined) return `your ${filterWords(filter)} take ${damage} when they defend`;
    return scope === undefined ? `your cities take ${damage}` : `${cityScopeWords(scope)} takes ${damage}`;
  },
  // Two independent towns, Zürich and Valletta (`data/independents.json`).
  unitExperience: (percent) =>
    percent === 100 ? 'your units gain twice as much experience' : `your units gain ${signed(percent)}% experience`,
  cityHealing: (percent) => (percent === 100 ? 'your cities heal twice as fast' : `your cities heal ${signed(percent)}% faster`),
  siegeDamage: (percent) => `a city under siege by your units takes ${percent}% more siege damage`,
  // The Commonplace Book (Scientific batch S0). A price, said as the saving.
  charterTechCost: (percent) =>
    percent < 0
      ? `charter technologies cost you ${-percent}% less research`
      : `charter technologies cost you ${percent}% more research`,
  // The Patent Office (Scientific batch S0). At the whole cut the premium is
  // gone, so the words say what is left: the price of an ordinary technology
  // in the same column.
  charterPremium: (percent) =>
    percent <= -100
      ? 'charter technologies cost you no more research than ordinary technologies at the same point in the tree'
      : percent < 0
        ? `the extra research a charter technology costs is ${-percent}% less`
        : `the extra research a charter technology costs is ${percent}% more`,
  // The Translation Movement (Scientific batch S3). A price, said as the
  // saving, on the technologies a met empire already knows.
  gapTechCost: (percent) =>
    percent < 0
      ? `technologies that an empire you have met already knows cost you ${-percent}% less research`
      : `technologies that an empire you have met already knows cost you ${percent}% more research`,
  // The Royal Readers (Scientific batch S8). Said as what a scholar does to
  // the price of the next great person; −50 is "half as much".
  scholarLadderStep: (percent) =>
    percent <= -100
      ? 'great scholars do not raise the price of your next great person'
      : percent === -50
        ? 'great scholars raise the price of your next great person by half as much'
        : percent < 0
          ? `great scholars raise the price of your next great person ${-percent}% less`
          : `great scholars raise the price of your next great person ${percent}% more`,
  // The Aristocracy (batch G1). A price, said as the saving.
  greatPersonCost: (percent) =>
    percent < 0
      ? `great people cost ${-percent}% less renown`
      : `great people cost ${percent}% more renown`,
  // The Open Door (Magisterial batch MG5). A price, said as the saving.
  draftCost: (percent) =>
    percent < 0
      ? `Order hands cost ${-percent}% less culture`
      : `Order hands cost ${percent}% more culture`,
};

const COMBAT_WORDS: Record<CombatCondition['test'], string> = {
  always: '',
  vsBarbarians: 'against barbarians',
  unitOnOwnGround: 'while standing inside your territory',
  ownTerritory: 'inside your territory',
  foreignTerritory: 'outside your territory',
  onHills: 'on hills',
  vsCity: 'against cities',
  targetBelowHalf: 'against units below half strength',
  targetWounded: 'against a wounded unit',
  capitalTerritory: 'inside your capital’s borders',
  inCity: 'while standing in one of your cities',
  capturedCity: 'in a city you captured',
  capturedTerritory: 'inside the borders of a city you captured',
  // The building is printed by `combatWhenWords`.
  bordersOfTownWith: 'inside the borders of a city with',
  // Whose city is deliberately not said, because the card's own sentence is
  // "including foreign cities" — the post is the whole of the test.
  inCityWithPost: 'while standing in a city holding your trading post',
  // The feature is printed by `describeEffect`, so that forest and jungle are
  // one table entry and two data rows — `buildingsOfKind`'s bargain.
  onFeature: 'in',
  freshwater: 'beside fresh water',
  coastal: 'on the coast',
  fortified: 'while fortified',
  // The distance is printed by `describeEffect`, so that two hexes and three
  // are one table entry and two data rows — `onFeature`'s bargain.
  withinOfCity: 'within',
  strongerTarget: 'against a stronger unit',
  // The two realms rather than the two pieces — `strongerTarget` one scale out.
  // "More cities than you" and not "bigger": cities are what the count counts,
  // and a player can look at the map and check it.
  vsWiderEmpire: 'against an empire with more cities than you',
  // The `foreign` half is printed by `describeEffect`, so that "in cities that
  // follow your religion" and "in foreign cities that follow your religion" are
  // one table entry and two data rows — `onFeature`'s bargain.
  followingTerritory: 'inside cities that follow your religion',
  // The silhouette is printed by `combatWhenWords`, so that "beside a siege
  // engine" and "beside a ship" are one table entry and two data rows —
  // `onFeature`'s bargain, at the fourth condition to take an argument.
  beside: 'while standing beside',
  // The composite's own words are its members', joined — see `combatWhenWords`.
  all: '',
  vsOpusBuilder: 'against an empire raising the Magnum Opus',
  notFollowingTerritory: 'inside cities that do not follow your religion',
  // Dominion batch D2. The rank is printed by `combatWhenWords`, `onFeature`'s
  // bargain.
  hasRank: 'as',
  // Dominion batch D5, The Landsturm.
  besideGreatGeneral: 'beside a great general',
  // Dominion batch D15, The Upstarts: `vsFewerTechs` the other way round.
  vsMoreTechs: 'against an empire that knows more technologies than you',
  // Scientific batch S3, The Edge of the Sword. `vsWiderEmpire`'s sibling:
  // the two realms' technologies rather than their cities.
  vsFewerTechs: 'against an empire that knows fewer technologies than you',
  // Scientific batch S9, The Strategikon. The distance, the people and the
  // work are printed by `combatWhenWords`, `withinOfCity`'s bargain.
  nearLearning: 'while within',
  // Magisterial batch MG9, The Custodians. Whose work it is does not matter,
  // so the words name no owner.
  standingOnWork: 'while standing on a great-person work',
  aheadOfEveryMetEmpire: 'while no empire you have met knows the technology that unlocks the unit',
};

/** The `followingTerritory` line narrowed to somebody else's towns. */
const FOREIGN_FOLLOWING_WORDS = 'inside foreign cities that follow your religion';

/**
 * A strength line's condition, in the words a printed rule uses.
 *
 * **One place**, because there are now two readers — `combatLine`'s own clause
 * and the Statue of Zeus' `combatPercent` share — and a condition printed twice
 * is a condition that starts reading two ways. The three arms that take an
 * argument print it here rather than in `COMBAT_WORDS`, so "in forest" and "in
 * jungle" stay one table entry, and the composite is simply its members joined
 * by "and": there is no `or`, so the conjunction is the only joint there is.
 */
export function combatWhenWords(when: CombatCondition): string {
  switch (when.test) {
    case 'onFeature':
      return `${COMBAT_WORDS.onFeature} ${when.feature}`;
    case 'withinOfCity':
      // A distance of zero is the town's own hex, so the words say it the way
      // `inCity` does: "while standing in a connected city" (The
      // Stationes), and not "within 0 hexes of".
      if (when.hexes <= 0) {
        return when.scope === undefined
          ? COMBAT_WORDS.inCity
          : `while standing in ${cityScopeWords(when.scope).replace(/^every /, 'a ')}`;
      }
      return (
        `${COMBAT_WORDS.withinOfCity} ${when.hexes} ` +
        `${when.hexes === 1 ? 'hex' : 'hexes'} of ` +
        (when.scope === undefined
          ? 'one of your cities'
          : cityScopeWords(when.scope).replace(/^every /, 'your '))
      );
    case 'bordersOfTownWith': {
      const name = buildingDef(when.building).name;
      return `${COMBAT_WORDS.bordersOfTownWith} ${indefinite(name)} ${ref('building', when.building, name)}`;
    }
    case 'followingTerritory':
      return when.foreign === true ? FOREIGN_FOLLOWING_WORDS : COMBAT_WORDS.followingTerritory;
    case 'beside':
      return `${COMBAT_WORDS.beside} ${filterWords(when.class)}`;
    case 'hasRank':
      return `${COMBAT_WORDS.hasRank} ${rankOrBetter(when.rank)}`;
    case 'nearLearning': {
      // The Strategikon (Scientific batch S9; batch DS6 left the Academy
      // alone): "while within 2 hexes of your Academy".
      const name = improvementDef(when.improvement).name;
      const hexes = `${when.hexes} ${when.hexes === 1 ? 'hex' : 'hexes'}`;
      return `${COMBAT_WORDS.nearLearning} ${hexes} of your ${ref('improvement', when.improvement, name)}`;
    }
    case 'all':
      return when.of
        .map((inner) => combatWhenWords(inner))
        .filter((words) => words !== '')
        .join(' and ');
    default:
      return COMBAT_WORDS[when.test];
  }
}

/**
 * **A strength line's condition with the side of the fight it pays** (batch
 * DS8). A line for one side said nothing about it, so The Siege Train read
 * "+5 combat strength for siege units" when it pays only on defence.
 *
 *   - `both`: the condition alone;
 *   - `defend`: "when defending", then the condition: "when defending on hills";
 *   - `attack`: "when attacking". A condition that names the target
 *     ("against cities") becomes the attack's object ("when attacking cities").
 *     A condition that already says "when attacking" is left alone.
 *
 * Exported for the luxuries' own describer (`resourceEffects.ts`), so a
 * resource and a card say a side the same way.
 */
export function combatSideWords(side: CardCombatLineEffect['side'], when: CombatCondition): string {
  const words = combatWhenWords(when);
  if (side === 'both') return words;
  if (side === 'defend') return words === '' ? 'when defending' : `when defending ${words}`;
  if (words.startsWith('when attacking')) return words;
  if (words.startsWith('against ')) return `when attacking ${words.slice('against '.length)}`;
  return words === '' ? 'when attacking' : `when attacking ${words}`;
}

const SCALE_WORDS: Record<CombatScaleCount, PluralWords> = {
  authoritySurplus: { one: 'point of spare authority', many: 'points of spare authority' },
  greatPersonFamilies: { one: 'family of great person you have gained', many: 'families of great person you have gained' },
  cities: { one: 'city you hold', many: 'cities you hold' },
  // `adjacentFriendlies` counts **combatants** and nothing else, so the words
  // say so: a settler standing beside a spearman is not a shield wall.
  tileYield: { one: 'yield on this tile', many: 'yields on this tile' },
  adjacentFriendlies: {
    one: 'adjacent friendly combat unit',
    many: 'adjacent friendly combat units',
  },
  // The family is not in these words — `describeEffect` prints it, so that "per
  // great general" and "per great engineer" are one entry. `buildingsOfKind`'s
  // bargain, at the third scale.
  greatPeopleGained: { one: 'great person you have gained', many: 'great people you have gained' },
  greatPeopleOfFamily: { one: 'earned this game', many: 'earned this game' },
  // The flavour is printed by `scaleNoun`, exactly as the family is: "per
  // military Order you have seated" and "per economic Order" are one entry.
  slottedOrdersOfSlot: {
    one: 'Order you have seated',
    many: 'Orders you have seated',
  },
  // **"Work"**, the word the Reliquary and the Compendium already use for the
  // thing a great person leaves behind (hard rule 7): "great person
  // improvement" is the improvement table's phrase for it, and no player has
  // ever said it. The capital is named because it is the whole of the count's
  // reach and the half a player plans around — where to plant the next one.
  capitalGreatWorks: {
    one: 'great person’s work in your capital',
    many: 'great people’s works in your capital',
  },
  uniqueLuxuries: { one: 'kind of luxury you control', many: 'kinds of luxury you control' },
  goldIncome: { one: 'gold earned each turn', many: 'gold earned each turn' },
  bankedGold: { one: 'gold in your treasury', many: 'gold in your treasury' },
  // Dominion batch D8, Weight of Numbers.
  faithIncome: { one: 'faith per turn', many: 'faith per turn' },
  followingCities: { one: 'town following your religion', many: 'towns following your religion' },
  attacksOnTarget: {
    one: 'attack your units have already made on the same target this turn',
    many: 'attacks your units have already made on the same target this turn',
  },
  // Scientific batch S1, the Grenadier. "Know" is the word: a charter drafted
  // and not yet researched does not count.
  charterTechsKnown: {
    one: 'charter technology you know',
    many: 'charter technologies you know',
  },
  chartersDrafted: { one: 'charter you hold', many: 'charters you hold' },
  // Scientific batch S3, The Proving Ground: the lead.
  techLead: {
    one: 'technology you know that no empire you have met knows',
    many: 'technologies you know that no empire you have met knows',
  },
  // Batch DT6: The Carroccio and The Paean, each said as `COUNT_WORDS` says it.
  wonders: { one: 'wonder you hold', many: 'wonders you hold' },
  beliefsHeld: { one: 'god or belief you hold', many: 'gods and beliefs you hold' },
};

/** Where a `unitStat` applies, in words. `'anywhere'` is the absent field. */
const WHERE_WORDS: Record<
  'anywhere' | 'garrison' | NonNullable<Extract<CardEffect, { kind: 'unitStat' }>['where']>,
  string
> = {
  anywhere: '',
  ownTerritory: ' inside your territory',
  foreignTerritory: ' outside your territory',
  embarked: ' while embarked',
  fortified: ' while dug in',
  // The two terrains said as the country they are, which is what a player sees
  // when they look at the map — "on grassland and plains" is a rules cell, and
  // the open country is the ground a horse runs on.
  grassOrPlains: ' on grassland and plains',
  // The Relay Stations (Dominion batch D14). "Start their turn" because the
  // allowance is refilled where the unit stands when the turn begins.
  ownTown: ' in one of your towns',
  ownTownKeepingRite: ' in one of your towns keeping a rite',
  connectedTown: ` when they start their turn in one of your ${connectedWord()} cities`,
  // "Standing in", the words `inCity`'s condition already uses, so the two
  // readings of the same hex read as one sentence to a player.
  garrison: ' while standing in one of your cities',
};

/**
 * The stats that read as "`who`: +n *thing*". `charges` and `combatPercent` are
 * absent because each has a sentence of its own in `describeEffect` — the first
 * because it applies only to units not yet built, the second because a percent
 * belongs before the noun rather than after it.
 */
const STAT_WORDS: Record<'movement' | 'sight' | 'heal' | 'range', string> = {
  movement: 'movement',
  sight: 'sight',
  heal: 'healing per turn',
  range: 'range',
};

/**
 * The occasions that pay a heal of their **own**, before a card has spoken.
 *
 * A list rather than a `Set` for CLAUDE.md's iteration rule, and here rather
 * than inferred because the fact lives in the *verb*: a pillage hands
 * `improvements.pillageHeal` to whoever struck the works, and nothing else does.
 * It is what decides whether a rider's sentence says "heals 25" or "heals a
 * further 25", and an occasion that grows a base heal joins it in the same pass
 * that gives it one.
 */
const OCCASIONS_THAT_HEAL: readonly WindfallOccasion[] = ['pillage'];

const OCCASION_WORDS: Record<WindfallOccasion, string> = {
  chop: 'clearing a forest or jungle',
  camp: 'clearing a barbarian camp',
  growth: 'a city growing',
  found: 'founding a city',
  completion: 'completing anything',
  ageEntered: 'entering a new age',
  buildingCompletion: 'completing a building',
  // "Gaining", not "completing": a conscript a card raises (The General Levy)
  // pays these riders too (the user, 2026-10-16, in
  // `docs/plans/dominion-build-triage.md`: conscripts pay the cards that pay
  // on gaining a unit).
  unitCompletion: 'gaining a unit',
  citizenSpent: 'one of your towns spending a citizen',
  hexClaimed: 'claiming a hex by purchase, by an outpost or by founding a town',
  capture: 'capturing a city',
  discovery: 'claiming a ruin',
  death: 'losing a unit',
  kill: 'killing a unit',
  pillage: 'pillaging',
  pillageTrader: 'plundering a caravan',
  tech: 'completing a technology',
  tilePurchase: 'buying a hex',
  // "Starting", because the moment is a season started (Devotion batch DV4):
  // a rite that acts at once does not pay it.
  rite: 'starting a rite',
  // Devotion batch DV6, feature F: Pentecost and The Mass Baptisms. Only a
  // town of another empire counts, so the phrase says "foreign".
  townConverted: 'a foreign city turning to your religion',
  draftRerolled: 'rerolling a hand',
  purchase: 'buying anything',
  declareWar: 'declaring war',
  periodic: 'a boon coming round',
  greatPersonAct: 'one of your great people using their action',
  improvementBuilt: 'building an improvement',
  // Dominion batch D1. The windfall rider's rank filter rewrites "earning a
  // rank" to name the rank ("becoming an Elite"), so the phrase keeps it.
  rankEarned: 'one of your units earning a rank',
  // Dominion batch D4, The Provincial Census.
  pacified: 'pacifying a city',
  // Dominion batch D5.
  raze: 'razing a city you captured',
  greatPersonGained: 'gaining a great person',
  // Dominion batch D6, War Reparations and Danegeld.
  peace: 'making peace',
  // Dominion batch D11, The Ovation.
  commissionMet: 'completing a commission',
  // The deck rework of 2026-12-24.
  projectHeld: 'one of your cities holding a city project',
  questCompleted: "completing an independent city's quest",
  // Expansionist batch E2: The Freedom of the City, The Tax Rolls and The
  // Opening of the Roads.
  sizeRecord: 'a city growing past its largest size',
  census: 'the world taking a census',
  joinedToCapital: `a city becoming ${connectedWord()} for the first time`,
  // Dominion batch D7, The Legions' Labour.
  disband: 'disbanding a unit',
  // Commerce batch T7, The Art Dealers. A charter is drafted too.
  cardDrafted: 'drafting a card',
  // Commerce batch T3, The Fondaci. At home or abroad.
  postEstablished: 'one of your trading posts being established',
  // Magisterial batch MG7, feature G: The Sed Festival.
  governmentAdopted: 'adopting a government',
  // Magisterial batch MG8: The Last Commission and Sacred Patronage. An act
  // and a work both spend the person, so the phrase names neither.
  greatPersonSpent: 'spending a great person',
  // Batch R1: The Terraces of Moray and The Pilgrim Staff.
  levy: 'a levy',
  missionOpened: 'one of your missions opening',
  faithSpent: 'spending faith',
  riteCompleted: 'one of your cities completing a rite',
};

/**
 * The occasion narrowed to the size a town reaches (`atPopulation`), where the
 * size belongs inside the phrase (Expansionist batch E2). An occasion missing
 * here says the size in the parenthesis after the phrase instead.
 */
const AT_POPULATION_WORDS: Partial<Record<WindfallOccasion, (size: number) => string>> = {
  growth: (size) => `a city growing to ${size} citizens`,
  sizeRecord: (size) => `a city reaching ${size} citizens for the first time`,
};

/**
 * What an occasion measures, where `MEASURE_WORDS`' "its" would name the wrong
 * thing (Expansionist batch E2). The census carries the empire's citizens as
 * its population, and a completion carries the size of the city that finished
 * the thing, which "its" after "completing a wonder" would leave unclear.
 * Every other occasion reads `MEASURE_WORDS`.
 */
const OCCASION_MEASURE_WORDS: Partial<
  Record<WindfallOccasion, Partial<Record<OccasionMeasure, string>>>
> = {
  census: { population: 'your citizens' },
  purchase: { faith: 'the faith paid' },
  completion: { population: "the city's population" },
  buildingCompletion: { population: "the city's population" },
  unitCompletion: { population: "the city's population" },
  // The Plunder Economy (Dominion batch D8): the piece is the raider.
  pillage: { strength: "the pillaging unit's strength" },
  // The Fondaci (Commerce batch T3): "its" after "a trading post" would name
  // the post, and the figure is the town's.
  postEstablished: { population: 'the population of its city' },
  missionOpened: { population: "the city's population" },
};

/** The founding shares with a common name (The Great Colonies' "a third"). */
const SHARE_WORDS: Partial<Record<number, string>> = {
  2: 'half',
  3: 'a third',
  4: 'a quarter',
};

/**
 * The same occasions, narrowed to the wild — "killing a barbarian unit".
 *
 * A **table** rather than a phrase glued onto the general reading, because
 * English does not narrow every one of these sentences in the same place: the
 * barbarian belongs inside "killing a unit" and after "pillaging". Only the
 * occasions a ratified row actually narrows are written down; anything else
 * falls back to a trailing clause, which is exact if inelegant and is what stops
 * a new `vsBarbarians` row from shipping a sentence with no barbarian in it.
 */
const BARBARIAN_OCCASION_WORDS: Partial<Record<WindfallOccasion, string>> = {
  kill: 'killing a barbarian unit',
  death: 'losing a unit to barbarians',
  capture: 'capturing a barbarian city',
};

/**
 * The one occasion a row narrows by what stood in the town — `BARBARIAN_
 * OCCASION_WORDS`' sibling, and a table for its reason: the qualifier belongs
 * inside the sentence rather than glued to the end of it.
 */
const WONDER_OCCASION_WORDS: Partial<Record<WindfallOccasion, string>> = {
  capture: 'capturing a city with a wonder in it',
};

/**
 * The completion narrowed to a **wonder** — Dinocrates'.
 *
 * `WONDER_OCCASION_WORDS`' sibling and a second table rather than a second entry
 * in it, because the two ask different questions of different moments: that one
 * is a town taken that *held* a wonder, and this is a wonder *finished*. One
 * table conflating them would have printed "completing a building, where a
 * wonder stood".
 */
const WONDER_BUILT_WORDS: Partial<Record<WindfallOccasion, string>> = {
  buildingCompletion: 'completing a wonder',
  completion: 'completing a wonder',
};

/**
 * The first-of-a-kind ledgers, as the aside a card's own face makes of them.
 *
 * A **phrase that completes "completing a building (…)"** rather than a bare
 * noun, because what a ledger narrows is a moment and not a thing: the sentence
 * is *"completing a building (a culture building, the first of that kind in that
 * city) grants +20 production"*, and a noun table would have left the reader to
 * supply the grammar. Five entries, and a sixth ledger writes a sixth here or
 * the register says so.
 */
const FIRST_WORDS: Record<FirstKind, string> = {
  buildingInCity: 'the first of that kind in that city',
  buildingKind: 'the first of that kind your realm has finished',
  purchaseInCity: 'the first building that city ever buys',
  conversion: 'the first time that city turns to your faith',
  techWorld: 'before any other empire',
};

/**
 * An occasion narrowed to a first, said in the occasion's own phrase where
 * the aside would only repeat it (Devotion batch DV6, The Mass Baptisms): "a
 * foreign city turning to your religion for the first time", not the same
 * moment followed by "(the first time that city turns to your faith)". A pair
 * missing here prints `FIRST_WORDS`' aside, as before.
 */
const FIRST_OCCASION_WORDS: Partial<Record<WindfallOccasion, Partial<Record<FirstKind, string>>>> = {
  townConverted: { conversion: 'a foreign city turning to your religion for the first time' },
};

/**
 * An occasion narrowed by a tile test on its hex, said in one phrase where
 * the two say one thing (Magisterial batch MG9, The Landmark Bounds).
 * Building an improvement whose hex then carries a great-person work is a
 * great person laying a work, because a worker may not lay one, so the card
 * reads "a great person laying a work" and not "building an improvement on a
 * hex carrying a great person's work". A pair missing here prints the tile
 * test's own words, as before.
 */
const ON_HEX_OCCASION_WORDS: Partial<Record<WindfallOccasion, Partial<Record<TileCondition['test'], string>>>> = {
  improvementBuilt: { greatWork: 'a great person laying a work' },
};

/**
 * The draft moment, said for a hand that cost culture (Magisterial batch
 * MG10: the rider's `paidHand` filter). The narrowing goes
 * inside the occasion's own phrase, as a family or a first does. A moment
 * missing here names no hand, so the filter is said in the parenthesis.
 */
const PAID_HAND_OCCASION_WORDS: Partial<Record<WindfallOccasion, string>> = {
  cardDrafted: 'drafting a card from a hand you paid culture for',
};

/**
 * The occasion, in the words a card's own clause uses.
 *
 * Exported for `cardImpact.ts`, which reports a rider in its per-occasion form
 * — the grant read off the row *and the moment it is paid on* — because a card
 * that pays only on an occasion has an honest impact of zero per turn and a
 * nought on a stamp would be a lie about it. One table, so the stamp and the
 * clause say the same sentence about the same moment.
 */
export function occasionWords(
  occasion: WindfallOccasion,
  vsBarbarians: boolean,
  capturedWonder = false,
  wonderBuilt = false,
  /**
   * The **family** the row narrows the moment to — The Great Poets' artists.
   * `vsBarbarians`' fourth sibling, and narrowed inside the sentence for that
   * table's reason: the person belongs in the middle of "a great person
   * spending themselves on their boon", not glued to the end of it.
   */
  family?: Family,
): string {
  if (family !== undefined) {
    if (occasion === 'greatPersonAct') return OCCASION_WORDS[occasion].replace('great people', `great ${family}s`);
    // The same substitution `familyNarrowed` makes one table over, on the only
    // phrase any occasion uses for a person: an occasion with nobody in it comes
    // back untouched, which is the honest answer for a row that narrowed a
    // moment that has no family.
    return OCCASION_WORDS[occasion].replace('a great person', `a great ${family}`);
  }
  if (wonderBuilt) {
    return WONDER_BUILT_WORDS[occasion] ?? `${OCCASION_WORDS[occasion]}, where it is a wonder`;
  }
  if (capturedWonder) {
    return WONDER_OCCASION_WORDS[occasion] ?? `${OCCASION_WORDS[occasion]}, where a wonder stood`;
  }
  if (!vsBarbarians) return OCCASION_WORDS[occasion];
  return BARBARIAN_OCCASION_WORDS[occasion] ?? `${OCCASION_WORDS[occasion]}, against barbarians`;
}

const COUNT_WORDS: Record<CountKind, PluralWords> = {
  happinessSurplus: { one: 'point of spare happiness', many: 'points of spare happiness' },
  activeDealAges: { one: 'active deal for each age reached', many: 'active deals for each age reached' },
  uniqueLuxuries: { one: 'unique luxury', many: 'unique luxuries' },
  luxuryCopies: { one: 'improved luxury copy', many: 'improved luxury copies' },
  duplicateLuxuries: {
    one: 'luxury you hold two or more copies of',
    many: 'luxuries you hold two or more copies of',
  },
  patronTowns: {
    one: 'independent city you are the patron of',
    many: 'independent cities you are the patron of',
  },
  mostHeldLuxuryCopies: {
    one: 'copy you hold of the luxury you hold most of',
    many: 'copies you hold of the luxury you hold most of',
  },
  projectsHeld: { one: 'city project you have held this game', many: 'city projects you have held this game' },
  destinationCitizens: { one: 'citizen of the city each trade route goes to', many: 'citizens of the city each trade route goes to' },
  extraLuxuryCopies: {
    one: 'extra copy of a luxury you hold',
    many: 'extra copies of luxuries you hold',
  },
  improvedBonusResources: {
    one: 'improved bonus resource',
    many: 'improved bonus resources',
  },
  improvedStrategicResources: {
    one: 'improved strategic resource',
    many: 'improved strategic resources',
  },
  cities: { one: 'city you hold', many: 'cities you hold' },
  // **"Citizens", never "population"** (batch L1, §1b): the city panel, the
  // Compendium and every ratified text call a town's people citizens, and
  // "per 4 population" was the schema's word for them leaking onto a card.
  population: { one: 'citizen', many: 'citizens' },
  capitalPopulation: {
    one: 'citizen in your capital',
    many: 'citizens in your capital',
  },
  // "In a puppet", because that is the whole of what the card is about: a town
  // you took and never took in. Never "population" — the citizens' own word.
  puppetPopulation: {
    one: 'citizen living in a puppet of yours',
    many: 'citizens living in your puppets',
  },
  // `garrisonOf` keeps only combatants, and the words say so.
  garrison: { one: 'combat unit standing in the city', many: 'combat units standing in the city' },
  mannedDefences: {
    one: 'fortification there, for each military unit stationed there',
    many: 'fortifications there, for each military unit stationed there',
  },
  garrisonWatch: {
    one: 'fortified unit in the city',
    many: 'fortified units in the city',
  },
  fortifiedUnits: {
    one: 'fortified military unit inside your borders',
    many: 'fortified military units inside your borders',
  },
  workedHills: { one: 'worked hill hex', many: 'worked hill hexes' },
  bankedFaith: { one: 'banked faith', many: 'banked faith' },
  bankedGold: { one: 'gold in the treasury', many: 'gold in the treasury' },
  visibleCamps: { one: 'barbarian camp you can see', many: 'barbarian camps you can see' },
  // The named building is not in these words: `describeEffect` prints it, so
  // that "+1 happiness per Barracks" and "per Temple" are one table entry.
  buildingsOfKind: { one: 'of them', many: 'of them' },
  buildingsInCity: { one: 'building in this city', many: 'buildings in this city' },
  workedTilesInCity: { one: 'hex worked here', many: 'hexes worked here' },
  workedUnimprovedTiles: {
    one: 'unimproved hex worked here',
    many: 'unimproved hexes worked here',
  },
  worksAndWondersHeld: { one: 'wonder or great-person work you hold', many: 'wonders and great-person works you hold' },
  wonders: { one: 'wonder you hold', many: 'wonders you hold' },
  // **Courts reached, not roads run** — the partner counted once however many
  // caravans walk to it, which is the whole difference from `foreignTradeRoutes`.
  tradePartnerEmpires: {
    one: 'other empire you trade with',
    many: 'other empires you trade with',
  },
  // "Spare" says the sentence the count makes: what the writ covers over and
  // above what the cities spend. Never plural — it is a quantity of one thing.
  authoritySurplus: { one: 'point of spare authority', many: 'points of spare authority' },
  // The almoner's ledger. The same words as the *tally* of the same moment
  // (`TALLY_WORDS`), because it is the same moment — what differs is who keeps
  // the count, and a player should not have to learn two phrasings for it.
  goldSpent: { one: 'gold you have spent buying', many: 'gold you have spent buying' },
  // A road's own length. "Between the two cities" rather than "of the route",
  // because that is what is measured (see `routeHexes`) and it is a distance a
  // player can count off the map.
  routeLength: {
    one: 'hex between the two cities',
    many: 'hexes between the two cities',
  },
  routeGarrisons: {
    one: 'town with a unit stationed there that the route passes',
    many: 'towns with a unit stationed there that the route passes',
  },
  revealedTiles: { one: 'hex you have revealed', many: 'hexes you have revealed' },
  roadHexes: { one: 'road hex you have laid', many: 'road hexes you have laid' },
  sightedCities: { one: 'foreign city you have sighted', many: 'foreign cities you have sighted' },
  agesReached: { one: 'age reached', many: 'ages reached' },
  agesClosed: { one: 'age that has closed', many: 'ages that have closed' },
  // "Called", the great people's own verb everywhere else — they are called,
  // never built or bought — and "you have" rather than "your realm has" because
  // every other count on this table speaks to the player directly.
  otherEmpiresGreatPeopleCalled: { one: 'great person called by another empire', many: 'great people called by other empires' },
  greatPeopleCalled: {
    one: 'great person you have called',
    many: 'great people you have called',
  },
  // Scientific batch S1: the Grenadier's count, said as `SCALE_WORDS` says it.
  charterTechsKnown: {
    one: 'charter technology you know',
    many: 'charter technologies you know',
  },
  // Scientific batch S6: The Sum of Knowledge and The Charter Rolls. "Know"
  // for a technology and "drafted" for a charter, the two verbs the cards use.
  techsKnown: { one: 'technology you know', many: 'technologies you know' },
  chartersDrafted: { one: 'charter you hold', many: 'charters you hold' },
  // The filter is not in these words: `countNoun` prints it, so that "per melee
  // unit" and "per ranged unit" are one entry — `buildingsOfKind`'s bargain.
  unitsInField: { one: 'unit in the field', many: 'units in the field' },
  // The category is not in these words either: `countNoun` prints it, so that
  // "per gold building" and "per faith building" are one entry.
  buildingsOfCategory: { one: 'building', many: 'buildings' },
  // Provenance rather than purpose, so the noun says what was asked: "per
  // purchased building" and not "per building".
  buildingsBoughtWithFaith: { one: 'building you bought with faith', many: 'buildings you bought with faith' },
  buildingsBoughtWithGold: { one: 'building you bought with gold', many: 'buildings you bought with gold' },
  buildingsBought: { one: 'building you bought with gold or faith', many: 'buildings you bought with gold or faith' },
  purchasedBuildings: { one: 'purchased building', many: 'purchased buildings' },
  // The list is not in these words either, for `buildingsOfCategory`'s reason —
  // `countNoun` prints it, so any pair of categories is one entry.
  buildingsOfCategories: { one: 'building', many: 'buildings' },
  // The voice is not in these words: `countNoun` prints it with the town, so
  // "per building there that supplies faith" and "… science" are one entry. A
  // row that names no voice counts nothing, and these words say so plainly.
  buildingsSupplying: {
    one: `building that ${suppliesWord(true)} a yield`,
    many: `buildings that ${suppliesWord(false)} a yield`,
  },
  // The voice is not in these words: `countNoun` prints it, so "per gold your
  // empire makes" and "per hammer" are one entry.
  empireYield: { one: 'your empire makes a turn', many: 'your empire makes a turn' },
  rerollsWhileSlotted: {
    one: 'Order hand you have rerolled while this card is seated',
    many: 'Order hands you have rerolled while this card is seated',
  },
  // The shelf is not in these words: `countNoun` prints it, so "per culture
  // building you were first to raise in a city" and "per faith building" are one
  // entry — `buildingsOfCategory`' bargain, read off the world's own ledger.
  firstBuildingsInCity: {
    one: 'building you were the first of its kind to raise in a city',
    many: 'buildings you were the first of their kind to raise in a city',
  },
  // Each foreign town counts once, the first time it turns to your religion.
  // The ledger is this empire's own and not the world's (`markFirst`), so the
  // words do not say "the first to convert", which reads as a world first.
  firstConversions: {
    one: 'foreign city that has turned to your religion at least once',
    many: 'foreign cities that have turned to your religion at least once',
  },
  // The condition is not in these words: `countNoun` prints it, so that "per hex
  // with a Mine" and "per hex carrying a luxury resource" are one entry —
  // `buildingsOfCategory`'s bargain, asked of the ground.
  tilesInBorders: { one: 'hex', many: 'hexes' },
  // "Met", the register's own word, and "other empire" because the count never
  // includes your own seat.
  empiresMet: { one: 'other empire you have met', many: 'other empires you have met' },
  // The deck rework of 2026-12-24. An open mission, because one that has not
  // opened yet pays nothing.
  garrisonStrength: { one: 'point of strength of the units stationed', many: 'points of strength of the units stationed' },
  alliances: { one: 'alliance you hold', many: 'alliances you hold' },
  questsCompleted: {
    one: 'quest you have completed for an independent city',
    many: 'quests you have completed for independent cities',
  },
  garrisonRanks: { one: 'rank held by a unit stationed', many: 'ranks held by the units stationed' },
  envoys: { one: 'envoy you have', many: 'envoys you have' },
  friends: { one: 'empire you are friends with', many: 'empires you are friends with' },
  missionsAbroad: {
    one: 'city abroad that holds your open mission',
    many: 'cities abroad that hold your open mission',
  },
  pressureFelt: {
    one: 'point of religious pressure from your religion felt',
    many: 'points of religious pressure from your religion felt',
  },
  // The rule in the words: you hold it, and nobody else holds any.
  monopolyLuxuries: {
    one: 'luxury that only you hold',
    many: 'luxuries that only you hold',
  },
  citiesKeepingRite: { one: 'city of yours keeping a rite', many: 'cities of yours keeping a rite' },
  // Devotion batch DV3: the empire's own gods count too, before and after it
  // founds a religion (The Creed).
  beliefsHeld: { one: 'god or belief you hold', many: 'gods and beliefs you hold' },
  // Devotion batch DV3, The Book of Life. `goldSpent`'s words for the other
  // bank. Faith is a quantity, so the noun is the same in both numbers.
  faithSpent: { one: 'faith you have spent', many: 'faith you have spent' },
  // Devotion batch DV3, the shared The Rising Nave: one helping is a tenth of
  // the current build, said as the card says it. A town's own page reads
  // these words; a card that names its towns reads `TOWN_COUNT_WORDS`.
  frontRowTenths: {
    one: '10% of the current build already done',
    many: 'tenths of the current build already done',
  },
  // Magisterial batch MG4: The Universal Library and The Polymath's Study.
  // "Seated or not", because the count beside it on the same screen, The
  // Encyclopedia's, counts only the cards out of a chair. A row that counts
  // only the seated decks (Travelling Players) is worded in `countNoun`.
  ordersHeld: { one: 'Order you hold, seated or not', many: 'Orders you hold, seated or not' },
  decksHeld: {
    one: 'different deck among the cards you hold',
    many: 'different decks among the cards you hold',
  },
  // Magisterial batch MG7, The Pandects.
  doctrinesHeld: { one: 'Doctrine you hold', many: 'Doctrines you hold' },
  // Doctrine batch DT13, The Censors. `countNoun` adds the narrowing to one
  // Doctrine's time.
  censusesLed: { one: 'census you have led', many: 'censuses you have led' },
  // Scientific batch S2, feature A. The family is printed by `countNoun`, so
  // that "per scholar in the trades" and "per merchant in the trades" are one
  // entry, `greatPeopleGained`'s bargain.
  guildsmen: { one: 'citizen in the trades', many: 'citizens in the trades' },
  // Scientific batch S3, feature B: the lead and the gap. The lead has always
  // counted charter technologies (the triage's reading 17), and since batch R1
  // the words say so, because the user asked for them to count.
  techLead: {
    one: 'technology you know that no empire you have met knows, charter technologies included',
    many: 'technologies you know that no empire you have met knows, charter technologies included',
  },
  techGap: {
    one: 'technology an empire you have met knows that you do not',
    many: 'technologies an empire you have met knows that you do not',
  },
  turnsSinceFounded: {
    one: 'turn since your religion was founded',
    many: 'turns since your religion was founded',
  },
  defensiveBuildings: {
    one: 'fortification in this city',
    many: 'fortifications in this city',
  },
  discoveredCamps: { one: 'barbarian camp you have found', many: 'barbarian camps you have found' },
  tradeRoutes: { one: 'trade route you run', many: 'trade routes you run' },
  worldWonders: { one: 'wonder in the world', many: 'wonders in the world' },
  // "Foreign" is in the words because it is in the count: a post in one of your
  // own towns is not tallied here. See the count.
  allPostCities: { one: 'city holding your trading post', many: 'cities holding your trading post' },
  allPostCitizens: { one: 'citizen of a city holding your trading post', many: 'citizens of cities holding your trading post' },
  postCities: {
    one: 'foreign city holding your trading post',
    many: 'foreign cities holding your trading post',
  },
  // Commerce batch T3, The Foreign Factor. A row with `perTown` is worded in
  // `countNoun`; this is a row that counts every citizen.
  postCitizens: {
    one: 'citizen of a foreign city holding your trading post',
    many: 'citizens of foreign cities holding your trading post',
  },
  // Commerce batch T3, The Lingua Franca. Every empire's routes, yours too.
  worldTradeRoutes: {
    one: 'trade route running anywhere in the world',
    many: 'trade routes running anywhere in the world',
  },
  // Commerce batch T5, feature D: Export Guilds and The Treaty Ports.
  copiesLent: {
    one: 'luxury you lend to another empire in a deal',
    many: 'luxuries you lend to other empires in deals',
  },
  dealPartners: {
    one: 'empire you trade with',
    many: 'empires you trade with',
  },
  foreignTradeRoutes: {
    one: 'trade route to another empire',
    many: 'trade routes to another empire',
  },
  internalTradeRoutes: {
    one: 'trade route between your own cities',
    many: 'trade routes between your own cities',
  },
  slottedOrders: {
    one: 'Order you have seated',
    many: 'Orders you have seated',
  },
  unslottedOrders: {
    one: 'Order you hold but have not seated',
    many: 'Orders you hold but have not seated',
  },
  // The flavour is not in these words: `countNoun` prints it, so that "per
  // military Order" and "per wildcard Order" are one entry — `buildingsOfKind`'s
  // bargain. This is the reading of a row that names no flavour at all.
  slottedOrdersOfSlot: {
    one: 'Order you have seated',
    many: 'Orders you have seated',
  },
  clearedCamps: {
    one: 'barbarian camp you have cleared',
    many: 'barbarian camps you have cleared',
  },
  // Dominion batch D1, The Veterans' Roll. "This game", because the record
  // keeps the ranks of units that have since died.
  ranksEarned: {
    one: 'rank your units have earned this game',
    many: 'ranks your units have earned this game',
  },
  // Dominion batch D3, The Sagas. "This game", for `ranksEarned`' reason.
  hexesPillaged: {
    one: 'hex you have pillaged this game',
    many: 'hexes you have pillaged this game',
  },
  // Expansionist batch E1, The Labour Rolls. "This game", for `ranksEarned`'
  // reason: a citizen spent on a levy is gone from the board.
  citizensLevied: {
    one: 'citizen you have levied this game',
    many: 'citizens you have levied this game',
  },
  // Dominion batch D4: The Captured Arms, The Hall of the Slain, Spear-won Land.
  enemiesKilled: {
    one: 'unit you have killed this game',
    many: 'units you have killed this game',
  },
  unitsLost: { one: 'unit you have lost this game', many: 'units you have lost this game' },
  citiesCaptured: {
    one: 'city you have captured this game',
    many: 'cities you have captured this game',
  },
  // Dominion batch D5, The Mural Crown. A row naming a family is worded by
  // `countNoun` ("great general you have gained this game").
  greatPeopleGained: {
    one: 'great person you have gained this game',
    many: 'great people you have gained this game',
  },
  // Dominion batch D11, The Res Gestae.
  commissionsMet: {
    one: 'commission you have completed this game',
    many: 'commissions you have completed this game',
  },
  // Expansionist batch E2, The Book of Settlements.
  citiesFounded: {
    one: 'city you have founded this game',
    many: 'cities you have founded this game',
  },
  // Expansionist batch E2. The words are the scope's, in `countNoun`; this is
  // what a row that names no scope says, and such a row counts nothing.
  citiesAdmitted: { one: 'city', many: 'cities' },
  // Expansionist batch E11, The Public Good. A row narrowed to one town is
  // worded in `countNoun`.
  publicWorks: { one: 'public work you hold', many: 'public works you hold' },
  // The counts of the Expansionist build of 2026-12-18. The three range counts
  // are worded with their range in `countNoun`; these are the words with none.
  townsInRange: { one: 'other city of yours nearby', many: 'other cities of yours nearby' },
  buildingsInRange: { one: 'other city of yours nearby', many: 'other cities of yours nearby' },
  publicWorkKindsInRange: { one: 'different kind of public work nearby', many: 'different kinds of public work nearby' },
  distinctWorkedImprovements: { one: 'different kind of improvement worked', many: 'different kinds of improvement worked' },
  hexesFromCapital: { one: 'hex from your capital', many: 'hexes from your capital' },
  followingCities: { one: 'city that follows you', many: 'cities that follow you' },
  followingForeign: {
    one: 'foreign city that follows you',
    many: 'foreign cities that follow you',
  },
  followingPop: {
    one: 'citizen in the cities that follow you',
    many: 'citizens in the cities that follow you',
  },
  // The congregation abroad, counted in people. "Another empire's" rather than
  // "foreign", because a player reads whose the town is before they read what it
  // is called — `followingForeign`'s own words one scale down.
  followingForeignPop: {
    one: "citizen of another empire who follows you",
    many: 'citizens of other empires who follow you',
  },
  followingEmpires: { one: 'empire that follows you', many: 'empires that follow you' },
  followingWithBuilding: {
    one: 'following city with the building',
    many: 'following cities with the building',
  },
  followingCitiesWithWonder: {
    one: 'city that follows you and holds a wonder',
    many: 'cities that follow you and hold a wonder',
  },
  // The category is not in these words: `countNoun` prints it, so that "per
  // faith building in a city that follows you" and "per science building" are
  // one entry — `buildingsOfCategory`'s bargain one tide over. This is the
  // reading of a row that names no shelf at all, which counts nothing.
  followingBuildingsOfCategory: {
    one: 'building in a city that follows you',
    many: 'buildings in cities that follow you',
  },
  followersHere: { one: 'follower in this city', many: 'followers in this city' },
  // The occasion is not in these words: `countNoun` prints it off the row's own
  // `tally`, so that "per barbarian you have killed" and "per wonder finished"
  // are one entry — `buildingsOfKind`'s bargain a sixth time. This is the
  // reading of a row that names no occasion at all, which counts nothing.
  tally: { one: 'time it has counted', many: 'times it has counted' },
  capturedCities: { one: 'captured city you hold', many: 'captured cities you hold' },
  empireBuildings: { one: 'empire building you hold', many: 'empire buildings you hold' },
  uniqueStrategicResources: {
    one: 'kind of strategic resource you can reach',
    many: 'kinds of strategic resource you can reach',
  },
  // The four distinct-kind counts say **kind** out loud, because that is the
  // whole of what makes them different from the counts beside them: "per feature
  // worked" and "per kind of feature worked" are two cards, and a player reading
  // the first when the row means the second is a player who planted the wrong
  // second forest.
  distinctWorkedFeatures: {
    one: 'kind of wild ground this city works',
    many: 'kinds of wild ground this city works',
  },
  distinctWorkedGreatWorks: {
    one: "kind of great person's work this city works",
    many: "kinds of great person's work this city works",
  },
  distinctBuildingCategories: {
    one: 'kind of building this city holds',
    many: 'kinds of building this city holds',
  },
  legacyFamilies: {
    one: 'kind of great person whose legacy you hold',
    many: 'kinds of great person whose legacy you hold',
  },
};

/**
 * What each growing card is watching for, as a noun in both numbers.
 *
 * `COUNT_WORDS`' argument table, and the words are written in the **perfect**
 * ("you have killed", "have been finished") because that is what a counter is: a
 * card that pays for what has already happened, not for what is standing on the
 * board. The clause that says the counting only runs while the card is in a slot
 * is printed once, beside the count, rather than folded into five nouns.
 */
const TALLY_WORDS: Record<TallyOccasion, PluralWords> = {
  barbarianKill: {
    one: 'barbarian you have killed',
    many: 'barbarians you have killed',
  },
  wonderAnywhere: {
    one: 'wonder finished anywhere in the world',
    many: 'wonders finished anywhere in the world',
  },
  greatPersonSpent: {
    one: 'great person you have spent',
    many: 'great people you have spent',
  },
  unitLost: { one: 'unit you have lost in battle', many: 'units you have lost in battle' },
  goldSpent: { one: 'gold you have spent buying', many: 'gold you have spent buying' },
  goldSpentOnBuildings: { one: 'gold you have spent buying buildings', many: 'gold you have spent buying buildings' },
  // "Enemy", because the card's own face says so and because the word is what
  // tells this apart from the barbarian entry above it on a screen where both
  // may be read at once — one moment, two questions.
  unitKilled: { one: 'enemy unit you have killed', many: 'enemy units you have killed' },
  // "Trained", the ratified text's own verb, and it is the verb that carries the
  // rule: a bought unit was not trained, and a player who reads the word knows
  // why the counter did not move when the treasury paid.
  unitTrained: { one: 'unit you have trained', many: 'units you have trained' },
  campCleared: {
    one: 'barbarian camp you have cleared',
    many: 'barbarian camps you have cleared',
  },
  cityCaptured: { one: 'city you have captured', many: 'cities you have captured' },
  wonderOrCapitalCaptured: {
    one: 'city you have captured that held a wonder or was a capital',
    many: 'cities you have captured that held a wonder or were capitals',
  },
  // Expansionist batch E4: `hexBought` widened to the three ways The Wide
  // Country names.
  hexClaimed: {
    one: 'hex you have claimed by an outpost, a cleared camp or buying',
    many: 'hexes you have claimed by outposts, cleared camps or buying',
  },
  riteStarted: { one: 'rite you have started', many: 'rites you have started' },
  foreignCityConverted: {
    one: 'foreign city you have converted',
    many: 'foreign cities you have converted',
  },
  // Dominion batch D1, The Campaign Annals. One a rank: a unit that goes from
  // no rank to Elite in one step is two.
  rankEarned: { one: 'rank your units have earned', many: 'ranks your units have earned' },
  // Dominion batch D3, The Captive Craftsmen.
  hexPillaged: { one: 'hex you have pillaged', many: 'hexes you have pillaged' },
  // Dominion batch D5. No growing card counts these since batch D12; the
  // table is total.
  unitGained: { one: 'unit you have gained', many: 'units you have gained' },
  // Dominion batch D12, The Gathering Host.
  militaryGained: { one: 'military unit you have gained', many: 'military units you have gained' },
  // Dominion batch D6. No growing card counts these yet; the table is total.
  warEnded: { one: 'war you have ended', many: 'wars you have ended' },
  // Expansionist batch E2, The Grain Census. One for each citizen above a
  // town's record, which is what the tally counts.
  sizeRecord: {
    one: 'citizen your cities have grown past their largest size',
    many: 'citizens your cities have grown past their largest size',
  },
  // Expansionist batch E11, The Aediles. Built, bought or granted, as the
  // tally counts them.
  improvementBuilt: { one: 'improvement you have built', many: 'improvements you have built' },
  uniqueImprovementBuilt: { one: 'unique improvement you have built', many: 'unique improvements you have built' },
  publicWorkCompleted: {
    one: 'public work you have finished',
    many: 'public works you have finished',
  },
  buildingCompleted: { one: 'building you have finished', many: 'buildings you have finished' },
  // Scientific batch S6, The Astronomical Diaries. No growing card counts
  // charter technologies alone; the table is total.
  techCompleted: { one: 'technology you have completed', many: 'technologies you have completed' },
  charterTechCompleted: {
    one: 'charter technology you have completed',
    many: 'charter technologies you have completed',
  },
  // Batch R1, The Strongbox: a purchase of any kind with gold.
  faithPurchase: { one: 'purchase you have made with faith', many: 'purchases you have made with faith' },
  commissionMet: { one: 'commission you have completed', many: 'commissions you have completed' },
  buildingPurchased: { one: 'building you have bought with gold or faith', many: 'buildings you have bought with gold or faith' },
  citizenSpent: { one: 'citizen spent by your towns', many: 'citizens spent by your towns' },
  pillageTrader: { one: 'trader you have plundered', many: 'traders you have plundered' },
  goldPurchase: { one: 'purchase you have made with gold', many: 'purchases you have made with gold' },
  projectHeld: { one: 'city project your cities have held', many: 'city projects your cities have held' },
  discoveryClaimed: { one: 'discovery you have claimed', many: 'discoveries you have claimed' },
  // Magisterial batch MG4. No growing card counts these; the two commissions
  // do, and the table is total.
  orderSeated: { one: 'Order you have seated', many: 'Orders you have seated' },
  draftRerolled: { one: 'draft you have rerolled', many: 'drafts you have rerolled' },
  orderGained: { one: 'Order you have gained', many: 'Orders you have gained' },
  greatPersonGained: { one: 'great person you have gained', many: 'great people you have gained' },
  wonderCompleted: { one: 'wonder you have completed', many: 'wonders you have completed' },
  wonderProduction: {
    one: 'production you have put into wonders',
    many: 'production you have put into wonders',
  },
};

/**
 * What the occasion itself measures, in the words a card's face uses.
 *
 * `RATE_WORDS`' opposite number and a table beside it for that table's reason:
 * the words are a property of the *set*, and a share of a moment and a share of
 * the books are two readings a player meets on one screen. Phrased as the
 * possessive the clause needs ("its strength", "the gold paid"), so the sentence
 * reads whole without this arm knowing which grant is quoting it.
 */
const MEASURE_WORDS: Record<OccasionMeasure, string | { each: string }> = {
  strength: 'its strength',
  population: 'its population',
  gold: 'the gold paid',
  payout: 'what it already paid',
  opusProgress: 'the production it had put into the Magnum Opus',
  // Dominion batch D6. A count of things reads as "for each" rather than as
  // "equal to N times", because "equal to 40 times the hexes" is not a sentence
  // a player says.
  takenPopulation: 'the citizens of the cities you took from that empire in that war and still hold',
  hexesPillaged: { each: "of that empire's hexes you pillaged in that war" },
  // Dominion batch D7, The Legions' Labour.
  buildingCost: 'the building’s production cost',
  projectCost: 'its production cost',
  unitCost: 'its production cost',
  // Scientific batch S6, The Scholars' Fame: the price this empire paid.
  techCost: 'the science it cost you',
  // Magisterial batch MG5, The Accessions Register: the card's own hand. Said
  // as "paid", as the gold of a purchase is, so a delivery that follows ("to
  // your capital") cannot be read as part of the price.
  handPrice: 'the culture paid for its hand',
  // Batch R1: what a levy paid, and the faith spent.
  production: 'the production it paid',
  faith: 'the faith spent',
};

/**
 * A grant scaled by the moment, in words: "culture equal to 10 times its
 * population", or for a count of things "+40 gold for each of that empire's
 * hexes you pillaged in that war". `what` is the voice or "renown".
 *
 * `occasion` lets an occasion name whose measure it is where "its" would name
 * the wrong thing (`OCCASION_MEASURE_WORDS`, Expansionist batch E2): the
 * census's citizens are the empire's, and a completion's are the city's.
 */
function measuredWords(
  what: string,
  share: number,
  measure: OccasionMeasure,
  occasion?: WindfallOccasion,
): string {
  const words =
    (occasion === undefined ? undefined : OCCASION_MEASURE_WORDS[occasion]?.[measure]) ??
    MEASURE_WORDS[measure];
  if (typeof words !== 'string') return `${signed(share)} ${what} for each ${words.each}`;
  return share === 1
    ? `${what} equal to ${words}`
    : Number.isInteger(share)
      ? `${what} equal to ${share} times ${words}`
      : `${what} equal to ${Math.round(share * 100)}% of ${words}`;
}

const RATE_WORDS: Record<RateSource, PluralWords> = {
  renownPerTurn: { one: 'renown per turn', many: 'renown per turn' },
  faithPerTurn: { one: 'faith gained per turn', many: 'faith gained per turn' },
  capitalFaithPerTurn: {
    one: "faith your capital gains per turn",
    many: "faith your capital gains per turn",
  },
  followingFaithPerTurn: {
    one: 'faith gained per turn in your cities that follow your religion',
    many: 'faith gained per turn in your cities that follow your religion',
  },
  culturePerTurn: { one: 'culture gained per turn', many: 'culture gained per turn' },
  sciencePerTurn: { one: 'science gained per turn', many: 'science gained per turn' },
  goldPerTurn: { one: 'gold gained per turn', many: 'gold gained per turn' },
  happiness: { one: 'point of positive happiness', many: 'points of positive happiness' },
  authority: { one: 'point of positive authority', many: 'points of positive authority' },
};

const OFFER_WORDS: Record<OfferRuleId, string> = {
  additionalCharter: 'your Order drafts include an extra charter if one is available',
  additionalCommission: 'your Order hands hold a fourth card: a commission of your tier, if one is left',
  doubleScoutDiscovery: 'scouts receive double rewards from discoveries',
  discoveryClaimAll: 'a ruin you claim pays every option instead of one',
};

/** What a widened draft is *called*, on the card that widens it. */
const OFFER_DRAFT_WORDS: Record<OfferRiderScope, string> = {
  order: 'every Order hand',
  doctrine: 'every Doctrine draft',
  belief: 'every belief offer',
  discovery: 'every offer from a ruin',
  greatPerson: 'every great-person offer',
  all: 'every offer of every kind',
};

/**
 * The amplifiers, as **formatters** rather than as stems, because the two do not
 * take the same sign. Fifty percent *more* happiness is a bonus and wears a
 * `+`; a duplicate counting at thirty percent is a *share* of what a first copy
 * pays, and "+30%" read as thirty points more than nothing.
 */
/**
 * One amplifier's sentence, narrowed to a **family** — "a great artist's act
 * pays +100%".
 *
 * A rewrite of the printed phrase rather than a second table, and it is the one
 * place in this file that edits a sentence another table wrote. The bargain is
 * `scopeCondition`'s exactly: there is one set of words for what an amplifier
 * does, and a second `Record<AmplifierTarget, …>` keyed by family would have
 * been forty entries of which five could ever be written. The substitution is on
 * the only phrase any target uses for a person — "a great person's" — so a
 * target that never names one comes back untouched, which is the honest answer
 * for a row that narrowed something with no family in it.
 */
function familyNarrowed(text: string, family?: Family): string {
  if (family === undefined) return text;
  return text.replace("a great person's", `a great ${family}'s`);
}

/**
 * **A class of piece narrows the noun inside the sentence** (Dominion batch
 * D12, Harry the Border's mounted raiders), for `familyNarrowed`'s reason:
 * "your mounted units gain +50% yields from pillaging" is the sentence. Only
 * the targets whose words name "your units" can be narrowed this way, and
 * `pillageRewards` is the one that does today.
 */
function classNarrowed(text: string, filter?: UnitFilter): string {
  if (filter === undefined) return text;
  return text.replace('your units', `your ${filterWords(filter)}`);
}

const AMPLIFIER_WORDS: Record<AmplifierTarget, (percent: number) => string> = {
  luxuryHappiness: (percent) => `happiness from unique luxuries ${signed(percent)}%`,
  luxuryCounts: (percent) => percent === 100
    ? "your cards count every luxury copy separately. Extra copies add none of the luxury's own happiness"
    : `your cards count extra luxury copies at ${percent}% each. Extra copies add none of the luxury's own happiness`,
  luxuryDuplicates: (percent) => `duplicate luxury copies count at ${percent}%`,
  // Commerce batch T5, The Commenda. Half is said as half, the card's own
  // word, as a doubling is said as twice below.
  lentLuxuryCopies: (percent) =>
    percent === 50
      ? 'each luxury you lend in a deal still counts as half a copy for you'
      : `each luxury you lend in a deal still counts as ${percent}% of a copy for you`,
  riteDuration: (percent) => `rites last ${signed(percent)}% longer`,
  // **No "more" after a signed percent** (batch L1, §1c) — the sign already says
  // the direction, and "pays +100% more" read as a quadrupling.
  routeYields: (percent) => `trade routes pay ${signed(percent)}%`,
  greatPersonUses: (percent) => `great people may act or build a work ${1 + Math.floor(percent / 100)} times`,
  greatPersonAct: (percent) => `a great person's act pays ${signed(percent)}%`,
  projectBurst: (percent) => `the one-time yield of a city project is ${signed(percent)}%`,
  projectDuration: (percent) =>
    percent === 100
      ? 'your cities celebrate a city project for twice as long'
      : `your cities celebrate a city project for ${signed(percent)}% turns`,
  connectionYields: (percent) => `city connections pay ${signed(percent)}%`,
  // The figure leads, for `cityRenownPercent`'s reason: "pays +100% renown"
  // reads as the whole payout rather than as the share added to it.
  triumphRenown: (percent) => `${signed(percent)}% renown from every Triumph`,
  // **A doubling is said as twice**, because that is the card's own word and
  // "+100% copies" is a phrase a player has to do arithmetic on. Anything else
  // keeps the share in front, the way every other gain on this table reads. It
  // says *your* deposits out loud: a seam somebody lent you is not doubled, and
  // a player who was not told would plan around the wrong number.
  strategicCopies: (percent) =>
    percent === 100
      ? 'your strategic resource deposits supply twice as many copies'
      : `your strategic resource deposits supply ${signed(percent)}% copies`,
  // A per-item figure, so a share of it is a row nobody should write — said
  // plainly for this table's stated reason, the way a player finds out.
  luxuryMineCopies: (percent) =>
    `each of your luxury deposits with a mine supplies ${signed(percent)}% copies`,
  // Scientific batch S5, The School of Mines. A per-deposit figure, so a share
  // of it is a row nobody should write. The work is named by the effect arm.
  depositWorkCopies: (percent) =>
    `each of your strategic resource deposits with the named work on it supplies ${signed(percent)}% copies`,
  // Dominion batch D6, Vae Victis. A doubling is said as twice, the card's own
  // word, as `strategicCopies` says it.
  captureRewards: (percent) =>
    percent === 100
      ? 'what your Orders pay for capturing a city is paid twice'
      : `what your Orders pay for capturing a city is ${signed(percent)}%`,
  // Dominion batch D12, Harry the Border. "Your units" is the noun a class
  // narrows (`classNarrowed`).
  pillageRewards: (percent) => `your units gain ${signed(percent)}% yields from pillaging`,
  // Dominion batch D8, The Strategoi. A doubling is said as doubled, the
  // card's own word.
  generalAura: (percent) =>
    percent === 100
      ? 'the strength aura of your great generals is doubled'
      : `the strength aura of your great generals is ${signed(percent)}%`,
  // A distance has no share, so a row like this is one nobody should write.
  generalAuraRange: (percent) => `your great generals' aura reaches ${signed(percent)}% further`,
};

/**
 * The same targets, said as a **flat step** rather than as a share
 * (`CardEffectAmplifierEffect.amount`).
 *
 * A second table rather than a sign on the first, for `AMPLIFIER_WORDS`' own
 * reason one grade further: "counts one fewer" and "counts thirty percent" are
 * not the same sentence with a different number in it. Every target has an entry
 * so the table cannot go silent on a row somebody writes, and the ones whose
 * figure is a whole-ledger total say so plainly — a flat step on one of those is
 * a row nobody should write, and a sentence a player can read is how they find
 * out.
 */
const AMPLIFIER_FLAT_WORDS: Record<AmplifierTarget, (amount: number) => string> = {
  luxuryHappiness: (amount) =>
    amount < 0
      ? `every luxury you hold counts ${-amount} fewer toward happiness`
      : `every luxury you hold counts ${amount} more toward happiness`,
  luxuryCounts: (amount) => `your cards count ${signed(amount)} luxuries`,
  luxuryDuplicates: (amount) => `duplicate luxury copies count ${signed(amount)}`,
  // A share of one copy, so a flat step on it is a row nobody should write.
  lentLuxuryCopies: (amount) => `each luxury you lend in a deal counts ${signed(amount)} copies for you`,
  riteDuration: (amount) => `rites last ${signed(amount)} turns longer`,
  routeYields: (amount) => `each trade route pays ${signed(amount)} more`,
  greatPersonUses: (amount) => `great people gain ${amount} additional uses`,
  greatPersonAct: (amount) => `a great person's act pays ${signed(amount)} more`,
  projectBurst: (amount) => `the one-time yield of a city project is ${signed(amount)}`,
  projectDuration: (amount) => `your cities celebrate a city project for ${signed(amount)} turns`,
  connectionYields: (amount) => `each connected city pays ${signed(amount)} gold`,
  triumphRenown: (amount) => `every Triumph pays ${signed(amount)} more renown`,
  // A whole-ledger figure, so this reads as the table's docblock says such an
  // entry should: plainly, so that a row nobody should write announces itself.
  strategicCopies: (amount) =>
    `each of your strategic resource deposits supplies ${signed(amount)} copies`,
  // The card's own sentence, and a per-item figure is exactly what this table
  // is for: the deposit is the item and the copy is the step.
  luxuryMineCopies: (amount) =>
    amount === 1
      ? 'each of your luxury deposits with a mine supplies one more copy'
      : `each of your luxury deposits with a mine supplies ${signed(amount)} copies`,
  // Scientific batch S5, The School of Mines: the sentence for a row that
  // names no work, which adds nothing. The effect arm names the work.
  depositWorkCopies: (amount) =>
    `each of your strategic resource deposits with the named work on it supplies ${signed(amount)} copies`,
  // A whole payout, so a flat step on it is a row nobody should write.
  captureRewards: (amount) => `what your Orders pay for capturing a city is ${signed(amount)} more`,
  // Dominion batch D12. A whole payout, so a flat step on it is a row nobody
  // should write.
  pillageRewards: (amount) => `your units gain ${signed(amount)} more of each yield from pillaging`,
  // Dominion batch D8, and read since batch D12: The Marshalate's step, with
  // its count and cap said after it.
  generalAura: (amount) => `your great generals' aura gives ${signed(amount)} more strength`,
  generalAuraRange: (amount) =>
    `your great generals' aura reaches ${amount === 1 ? 'one hex' : `${amount} hexes`} further`,
};

/**
 * The Sovereign Writ's sentence (Expansionist batch E5): the bonus ladder's
 * first rung, paid once for every step of its size. Read off the rule book's
 * own ladder (`rules.meters.tiers`), the one `uncappedTierPercent` reads.
 */
const WRIT_UNCAPPED_WORDS: string = (() => {
  let points = 0;
  let percent = 0;
  for (const step of RULES.meters.tiers) {
    if (step.whenAtOrAbove === undefined || step.whenAtOrAbove <= 0 || step.percent <= 0) continue;
    if (points === 0 || step.whenAtOrAbove < points) {
      points = step.whenAtOrAbove;
      percent = step.percent;
    }
  }
  return `spare authority's bonus to production and border growth has no ceiling: +${percent}% for every ${points} points`;
})();

const METER_RULE_WORDS: Record<MeterRuleId, string> = {
  capturedCityCost: 'the authority a captured city costs',
  hillCityCost: 'the authority a city on hills costs',
  // Said as *who is waived* rather than as a figure on the demand, because that
  // is what the rule does: the first citizens of every town are simply not
  // counted, and "the happiness demanded falls by 3" would have read as a flat
  // discount on a number that scales with the town.
  freeCitizens: 'the citizens in every city who demand no happiness',
  borderFreezeExempt: 'your borders keep growing',
  authorityUnitProductionExempt: 'negative authority no longer slows production toward units',
  // Expansionist batch E5, The Sovereign Writ: the ladder's own first rung,
  // read off the rule book, so a retuned ladder re-words the card.
  surplusAuthorityFaith: 'the bonus for spare authority also raises faith',
  writUncapped: WRIT_UNCAPPED_WORDS,
  happinessUncapped: "the bonus from spare happiness has no upper limit",
  // The noun is the **scope's**, so this entry is only the half the table can
  // write — the `meterRule` arm builds the rest off `eachWords`, exactly as the
  // `authority` arm builds "per city holding an empire building". A row with no
  // scope falls back to this sentence whole, which is the honest reading of a
  // rewrite that names no towns.
  cityCost: 'the authority a city costs',
  // The Vici and Bread and Circuses (the Expansionist build of 2026-12-18).
  // The `meterRule` arm builds the whole sentence off the scope and `above`;
  // this is the sentence for a row that names neither.
  citizenRelief: 'the happiness your citizens cost',
};

/**
 * The meter rules that are **switches**: a rule suspended rather than a figure
 * moved. They carry `value: 1` because the shape has no boolean, and their
 * words are already whole sentences — printing "… is 1" after one was the
 * plumbing showing through Emergency Powers and The Great Warring Tribes.
 *
 * A list rather than a `Set` for CLAUDE.md's iteration rule, and beside the
 * table it qualifies so a rule added to one is added to the other.
 */
const METER_RULE_SWITCHES: readonly MeterRuleId[] = [
  'borderFreezeExempt',
  'authorityUnitProductionExempt',
  'writUncapped',
  'surplusAuthorityFaith',
  'happinessUncapped',
];

/**
 * Every flag-shaped rule in one sentence each — the words half of batch H6's one
 * `rule` shape.
 *
 * Three tables stood here (`ACTION_WORDS`, `CITY_RULE_WORDS`, `BEHAVIOR_WORDS`)
 * plus a sentence written inline in the zone-of-control arm, for four kinds that were
 * one evaluation. One table now, exhaustive over `CardFlagRuleId`, so a member
 * added to any of the four sub-unions and left unworded fails the build — which
 * is the guarantee three tables and an inline string could not give.
 *
 * A whole sentence rather than a stem, because a rule of this kind has no figure
 * to hang a noun phrase off. The city sentence says *city* out loud, because the
 * honest half of Cistern Works is which questions it does not reach (a farm
 * beside a river is a fact about the ground).
 */
const FLAG_RULE_WORDS: Record<CardFlagRuleId, string> = {
  // Verbs whose behaviour a card changes. `ActionRuleId`.
  freeChop: 'clearing a forest or jungle costs no worker charge',
  // The Doctrines of the deck rework of 2026-12-24.
  worksAreWonders: 'your great-person works count as wonders for your cards',
  actsHoldScholarProject: `your great artists, merchants, engineers and generals also hold ${projectWords(RULES.greatPeople.scholarProject)} in every city when they act`,
  firstDomesticRouteFree: 'the first domestic trade route from each of your cities does not count toward your limit',
  faithBuysHexes: 'you may buy hexes with faith',
  goldBuysProject: 'your cities may buy city projects with gold',
  faithBuysAsGold: 'you may buy with faith anything that you may buy with gold',
  // Its row carries a figure, and `figureRuleWords` says it.
  picksPerHand: 'you may take more than one card from each Order hand',
  capitalCultureBuildingsCountTwice: 'culture buildings in your capital count twice for your cards',
  garrisonFromBeside: 'your units within one hex of your city count as its garrison for your cards',
  postsHoldEveryLuxury:
    'you also hold every luxury of a foreign city that holds your trading post; you cannot trade these copies',
  // Pax Romana (Dominion batch D4).
  pacifyOnCapture: 'a city you capture is pacified at once',
  // Rally to the Standard (Dominion batch D12). The rule arm says the range
  // and the kind of unit when the row names them.
  rallyToGeneral: 'a unit you gain appears beside your nearest great general instead of in its city',
  doubleOverflow: 'leftover production from a completed item is doubled',
  unitJumpsQueue: 'a unit that would finish sooner jumps ahead of a building in the queue',
  buyGreatPersonWithGold: 'a great person waiting to be called may be bought with gold',
  buyGreatPersonWithFaith: 'a great person waiting to be called may be bought with faith',
  buyScholarDraftWithFaith: 'a draft of great scholars may be bought with faith',
  // Said for each hand (Magisterial batch MG2, The Second Reading). The old
  // words, "the first time you ask for a fresh hand", read as once a game.
  rerollOffers: 'the first reroll of each hand of Orders, Doctrines or great people costs nothing',
  // Officials by Merit (Magisterial batch MG6). Said for the Order hand
  // alone, because the other hands may still be rerolled.
  noOrderReroll: 'you cannot reroll Order hands',
  // Batch DT10, The Hospitium: the card's own sentence. The Jinshi's row carries a
  // figure and `figureRuleWords` says it; this is the sentence for a row with none.
  thirdCardForeign: 'the third card in each of your Order hands comes from a deck you do not hold',
  rareWeight: 'rare cards come up more often in your Order hands',
  // Batch DT11, Scutage. Its row carries a figure and `figureRuleWords` says it;
  // this is the sentence for a row with none, which pays nothing.
  collectionPays: 'Orders you hold but have not seated pay part of their yields',
  // Devotion batch DV7: The Anchorites and The Abbeys. The Anchorites' row
  // names the act and its price, and `figureRuleWords` says both; this is the
  // sentence for a row that names neither, which changes nothing. The Abbeys
  // says the founding half too, because an apostle never founds a religion.
  chargePrice: 'one act of your religious units costs a different number of charges',
  apostlesPlantHolySites:
    'your apostles may raise a further holy site, as your prophets do, once you have founded a religion',
  // Devotion batch DV8, The Double Feast. "Different" because the same rite is
  // never kept twice in one town.
  capitalRiteOverRealm: 'a rite your capital starts is kept by every town you hold',
  twoRites: 'each of your cities may keep two different rites at once',
  // Magisterial batch MG9, The Envious Eye.
  wonderHammersMoveOn:
    "when a rival completes a wonder one of your cities was building, the production that city put into it moves to the next item in its queue",
  // Magisterial batch MG11, Magnificence. "Hammer" is the card's own word. The
  // rate is `production.culturePerHammer`, which a test pins at one.
  cultureBuysWonders:
    "you may buy the wonder at the front of a city's queue with culture, one culture for each hammer it still needs",
  // Magisterial batch MG12, The Mixed Constitution: the card's own sentence.
  cardsFitAnyChair: 'your cards fit any chair',
  // Magisterial batch MG13, The Universal Genius: the card's first sentence.
  // The legacy coming once is the card's second sentence and its note.
  actThenWork: 'your great people may act, and then still lay their work',
  // Batch DT16, The Platonic Academy: the card's text.
  everyWorkIsAcademy: 'your great people of every family found an Academy as their work, in place of their own',
  // Magisterial batch MG16, The Pull of the Masters: the card's text, with the
  // "rival's own works" said as the great-person works they are.
  wondersAreWorks: 'Your wonders count as great-person works.',
  worksPullRivalHexes:
    "each turn, each of your great-person works takes one hex beside it from a rival city, if no one works that hex; a city centre and a rival's great-person work are never taken",
  capitalBuysWithoutLimit: 'your capital may buy as many units in a turn as it can pay for',
  goldBuysWonders: 'you may buy world wonders with gold',
  // Said as the bank that opens, with the price in the same breath: a player who
  // reads only "you may redraw with gold" would learn the good half and miss the
  // half that keeps faith the better route.
  goldBuysRedraw: 'you may pay gold for a fresh hand, at a higher price than faith would ask',
  // Said as what the freeze stops stopping. A player who has never been
  // overdrawn needs to be told what the rule is about, so the sentence names the
  // condition rather than only the licence.
  goldBuysFrozenTiles: 'you may still buy hexes while your authority is overdrawn',
  // Said as what the till stops asking for, because the card's other half is a
  // surcharge and a player reading the pair needs to know what they are buying.
  buysWithoutResources:
    'units you buy need none of the strategic resources they would need to be built',
  // The Flying Money (batch DT7). The fallback: the rule arm names the towns.
  buysOnlyInScope: 'only some of your cities may buy units and buildings with gold',
  // The fallback sentence, which a row should never reach: `buildsEverywhere`
  // names a building and is printed by `FLAG_RULE_BUILDING_WORDS` instead. It is
  // here because the table is exhaustive over the union, and it says the plain
  // truth rather than nothing at all.
  buildsEverywhere: 'you may build more than one of a building that is normally one to a realm',
  wonderTownBuysWithoutLimit:
    'a city with a world wonder or the Magnum Opus at the front of its queue may buy any number of military units with gold each turn',
  boughtUnitsCountAsTrained: 'units you buy count as trained',
  campClaimsGround:
    'clearing a barbarian camp claims its hex and the unclaimed hexes around it for your nearest city, if that city is close by',
  // The three faith-purchase rules. Each is said with the towns its row names
  // (`CardRuleEffect.scope`) appended by the describer.
  faithBuysUnits: 'units may be bought with faith',
  faithBuysBuildings: 'buildings other than wonders may be bought with faith',
  faithBuysWonders: 'a world wonder at least half built may be bought with faith',
  // The Admiralty of Trade (Commerce batch T3). It names the condition the
  // gate asks, so a player knows the post must already stand at the far end.
  // Everything else the gate asks is still asked.
  postsWaiveRouteRange:
    'your trade routes to a city holding your trading post have no range limit',
  // The Sea Ban and The Inward Roads (batch DT7). Since batch TR2 a route has no
  // term, so a route already abroad ends when the rule arrives, and the words
  // say so.
  noForeignRoutes: 'your caravans may not travel to other empires, and any route you run to one ends',
  // The Return Leg (Commerce batch T3).
  convertCapturedTown: 'each town you capture converts to your religion',
  holySitesCountAsAcademies: `your cards count ${ref('improvement', 'holySite', 'Holy Sites')} as ${ref('improvement', 'academy', 'Academies')} and ${ref('improvement', 'academy', 'Academies')} as ${ref('improvement', 'holySite', 'Holy Sites')}`,
  empireBuildingCountsAsWonderCompletion: 'your cards count completing an empire building as completing a wonder',
  faithAndGoldBuildingsPair: 'your cards count faith buildings as gold buildings and gold buildings as faith buildings',
  publicWorksCountAsScience: 'your cards count public works as science buildings',
  militaryBuildingsCountAsScience: 'your cards count military buildings as science buildings',
  goldBuildingsCountTwice: 'your cards count each gold building twice',
  // The Colleganza (the Commerce Doctrines of 2026-12-16).
  routesCountAsGoldBuildings: 'your cards count each of your trade routes as a gold building of the town it leaves',
  treasuryCountsTwice: 'your cards count your treasury as twice its size',
  faithfulTownsCountAsConnected: `your cards count your towns that follow your religion as ${connectedWord()}`,
  capturedCountAsFounded: 'your cards count towns you captured as towns you founded',
  firstEnvoyCountsTwice: 'your first envoy in each independent city counts as two',
  patronTownsSendUnits: 'each independent city you are the patron of sends you units',
  campsOnMap: 'you see every barbarian camp on the map, on unexplored ground too',
  merchantsOpenPosts: 'when one of your great merchants acts, you gain a trading post in every city near them',
  doubleCapturedDestinationRoutes: 'your trade routes to a town you captured pay twice their normal yields',
  homeRoutesPayOrigin:
    'your trade routes between your own cities also pay the city they leave everything they pay the city they reach',
  // Letters of Credit (Commerce batch T6). The row's credit is said by
  // `figureRuleWords`; this is the sentence for a row that names none.
  buysOnCredit: 'you may buy with gold on credit',
  // The Longitude Prize. The row's price is said by `figureRuleWords`; this is
  // the sentence for a row that names none.
  goldBuysResearch: 'you may pay gold to finish the technology you are researching',
  secondGoldBuildings: 'each of your towns may hold a second copy of each gold building',
  // The rules of the Expansionist build of 2026-12-18. The four with a range
  // print it through `figureRuleWords`; these are the sentences for a row that
  // names none.
  secondUniqueImprovements: 'each of your towns may hold a second of each unique improvement',
  citizensCountTwice: 'your cards count your towns as having twice their citizens',
  connectedTownsShareCapitalWorks: `your cards count each ${connectedWord()} city as holding each public work your capital holds`,
  publicWorksPayConnectedNeighbours: `each public work also pays its yields to every other ${connectedWord()} city nearby`,
  levyPaysConnectedNeighbours: `a levy in one city also pays every other ${connectedWord()} city nearby half as much`,
  engineerRushPaysConnectedNeighbours: `when a great engineer rushes a build, every other ${connectedWord()} city nearby gains the same production`,
  townRangeReach: 'abilities that count cities within a range reach further',
  // Facts a card declares true of every town. `CityRuleId`.
  freshwater: 'every city of yours counts as being on fresh water',
  // The Bakufu and The Consular Roads (Dominion batch D4). The row's scope
  // follows as "in every city with ...".
  pacified: 'unrest ends at once',
  // The Limitanei (Dominion batch D13). The rule arm adds the cap when the
  // row names one.
  garrisonWorks: 'each military unit in one of your cities lets that city work one more hex',
  // Things about the world that stop being true — or start. `BehaviorRuleId`.
  barbariansPassive: 'barbarians never attack you',
  // "At full health" since the user's card pass of 2026-09-03, which is the
  // whole of what the pact is now — a clause a player has to be told, because it
  // is the difference between a fresh soldier and a man on his last legs.
  barbarianKillsConvert: 'a barbarian you kill joins you at full health instead of dying',
  noCampClearing: 'you can no longer clear a barbarian camp',
  noHealAbroad: 'your units do not heal outside your own borders',
  freeCityRoads: 'roads near your cities cost nothing to keep',
  // Blitz's two halves. The first says *movement* and not "acts again", because
  // one blow a turn is untouched: what comes back is the walking.
  moveAfterKill: 'a unit that kills gets its movement back for the rest of the turn',
  actAfterKill: 'a unit that kills regains its movement and may attack again',
  doubleGarrisonBonus: 'gives twice the per-unit garrison bonuses of your other cards',
  // Tyranny's, 2026-09-08. It says *costs* rather than "is free", because the
  // raid still needs a unit with movement left to make it — what the law
  // withholds is the point, not the price of admission.
  freePillage: 'pillaging costs your units no movement',
  noFortify: 'your units cannot fortify',
  // Pytheas'. Said as what cannot be *done to* them, because that is the whole
  // of the rule — the cart is no faster, no tougher and no safer from the
  // weather; it simply cannot be taken.
  tradersUnplunderable: 'your trade units cannot be attacked or plundered',
  // The Muda (batch DT6): the same words, on the routes the rule covers.
  foreignTradersUnplunderable:
    'your trade units on routes to other empires cannot be attacked or plundered',
  // The two bans of batch DT7 that bind a seat's dealings. Each says what the seat
  // may not do, because that is the whole of the rule.
  oneBorrowerPerLuxury: 'you can lend each kind of luxury to only one empire at a time',
  noLuxuryLending: 'you cannot lend luxuries in deals',
  // Four rules of the Commerce Doctrines of 2026-12-16. Each says the whole
  // rule, because no figure rides on the row.
  luxuryHexesTakeBuildingBonuses:
    'improved hexes carrying a luxury resource also gain every bonus your cards give to each gold building or each Market',
  capitalTakesBestLuxuryHexes:
    'your capital also gains the yields of your best improved hex of each different luxury',
  luxuryHexesCopyBestNeighbour: 'an improved hex carrying a luxury resource also gains the yields of the best hex beside it',
  routesPostInPassedTowns: 'a trade route opens your trading post in each town it passes',
  // Canossa: one way since the deck rework of 2026-12-24.
  faithfulPeace: 'an empire whose capital follows your religion cannot declare war on you',
  // The Apostolic Camera (batch DT15).
  followerBeliefsPayAbroad: 'your follower beliefs also pay you in every foreign city that follows your religion',
  // al-Khwārizmī's second half. "Supply science" is the game term for the
  // class (`buildingSupplies`, batch R2d), so the clause says it, marked.
  faithBuysScienceBuildings: `you may buy buildings that ${suppliesWord(false)} science with faith`,
  // The King's Road and Admiralty. Both say what a *player* does with them —
  // where the movement comes back, and which half of the crossing is free —
  // because "a shore step is free" is the name of a price and not a rule.
  cityRestoresMovement: 'a unit that stops in one of your cities gets its movement back',
  freeLanding: 'your units come ashore from the water without spending movement',
  // The Capitulations (Commerce batch T5). No figure in it (hard rule 7): the
  // *share* a borrowed luxury pays is a number and lives in the data. Since
  // batch DS4 the share is the whole of a copy, so the words say nothing about
  // it. If the data sets a smaller share again, the words say the loan is
  // worth less than a copy of your own.
  postsLendLuxuries:
    'each foreign city holding your trading post lends you one luxury resource it has ' +
    'improved that you lack' +
    (RULES.trade.importedLuxuryPercent < 100 ? ', worth a share of your own' : ''),
  // The zone of control, both rules of it. `ZocRuleId`. The second is written
  // for the whole army, and `FLAG_RULE_CLASS_WORDS` says it of a line.
  borders: 'every hex you own exerts zone of control on enemy units, as a unit of yours would',
  ignored: 'your units ignore enemy zone of control',
  // Dominion batch D2. Three of the four are written for a line of soldiers
  // too, in `FLAG_RULE_CLASS_WORDS`.
  attackKeepsFortification: 'attacking does not break your units’ fortification',
  moveAfterAttack: 'your units may move after attacking',
  secondAttack: 'your units may attack twice a turn',
  breachInOneBlow: 'your units break a town’s walls in one blow',
  // Expansionist batch E3: The Woodland Bands and The Water Courts
  // (`BehaviorRuleId`), then The Mountain Terraces and The Common Domain
  // (`CityRuleId`, the second with its scope appended).
  woodsWalk: 'your units pay only the open-ground cost to enter forests, jungles and hills',
  farmChainsWater:
    'your farms joined to a farm on fresh water by a chain of your farms count as having fresh water',
  // Expansionist batch E9, The Two Harvests. The row names the works, and the
  // `rule` arm says them by name; this is the sentence for a row that names
  // none, which changes nothing.
  fieldsTended: 'the named works also count as tended land for your cards, but not as wild land',
  // Batch DT12: The Wildwood Compact, The Planted Towns and Arcadia.
  tendedWorksFree: 'tended works cost your workers no charge',
  trainedSettlerCostsCitizen: 'training a settler also costs its city a citizen',
  tendedCountsImproved: 'your tended land also counts as improved for every card',
  // Batch DT16, The Peregrini. The figure is the row's, in the arm that reads it.
  workCheapensPerson: "laying a great person's work makes your next great person cheaper",
  // Batch DT17, The Two Capitals: the card's text.
  partnerTechScience: 'you research a technology faster when an empire you trade with already knows it',
  alliancesPayTwice: 'your alliances pay you twice',
  alliesPatronBonuses: 'you also gain the patron bonus of every independent city whose patron is your ally',
  mountainsAreManufactories:
    `each mountain in your borders pays the yields of ${indefinite('Manufactory')} ${ref('improvement', 'manufactory', 'Manufactory')}, and your cards count it as one`,
  secondCapital: 'your largest town besides your capital also counts as your capital for your cards',
  // Batch DT18, The Grand Canal. Its row carries a figure and `figureRuleWords` says
  // it; this is the sentence for a row with none, which carries nothing.
  routesCarrySurplus: 'your domestic routes carry part of their origin\'s surplus food to their destination',
  workMountains: 'your cities may work the mountains in their borders',
  widerWaterReach: 'citizens may work water one ring beyond the usual reach',
  widerReach: 'citizens may work owned hexes one ring beyond the usual reach',
  // Expansionist batch E12, The Cura Aquarum. The row names the building and
  // the `rule` arm says it by name with the row's towns; this is the sentence
  // for a row that names none, which grants nothing.
  holdsBuilding: 'your cities count as having the named building',
  // Dominion batch D8: The Soldiers' Share, The Servian Reforms and Combined
  // Arms (`BehaviorRuleId`).
  noFounding: 'you can no longer found new cities',
  noExperience: 'your units never gain experience',
  siegeScreened: 'your siege units beside one of your melee units cannot be attacked in melee',
  // Dominion batch D14: The Longships and Circumvallation (`BehaviorRuleId`).
  // "Enemy" is an empire at war with you, the word the cards already use.
  shoreRaid:
    'at the end of your turn, each of your ships pillages one enemy improvement on the shore beside it',
  siegeProductionBlock: 'a rival city under siege by your units makes no production',
  // Scientific batch S1, the Galleass. What a blockade does, said once, because
  // a player has met it only on a heavy warship's own description.
  blockades:
    'your ships blockade a foreign city they stand beside on the water: its sea lanes close and its trade routes pay nothing',
  // Scientific batch S5, The Studium Generale. The row names the work, and
  // `FLAG_RULE_IMPROVEMENT_WORDS` says it with the work's name; this is the
  // sentence for a row that names none, which changes nothing.
  worksCountAs: "a great person's work beside the named work counts as it for your cards",
  // Scientific batch S9: The Field Refits and The Model Army.
  upgradeHeals: 'each time research upgrades one of your units, it heals fully',
  upgradeIgnoresResource:
    'research upgrades your units even when you lack the strategic resource the new unit needs',
  // Batch DT14, The Nassau Reforms. Its row carries a figure and `figureRuleWords`
  // says it; this is the sentence for a row with none, which adds nothing.
  upgradeStrength: 'each time research upgrades one of your units, it gains strength for good',
  // Scientific batch S9. These four carry a figure and are said whole by
  // `figureRuleWords`; these are the sentences for a row with no figure,
  // which changes nothing.
  workBreach: 'your units’ blows on a city building the Magnum Opus remove some of the production banked toward it',
  closedBook: 'completing the technology that opens the Magnum Opus first shuts it to the other empires for a while',
  opusEarly: 'you may begin the Magnum Opus before any empire knows the technology that opens it',
  prototypes: 'you may build the buildings and train the units of the technology you are researching',
  // Devotion batch DV5, The Confessors (`BehaviorRuleId`). "Another empire's"
  // because your own towns already see for you; what the town adds is the
  // plain city sight, so the words promise nothing its owner's cards add.
  followersShareSight: 'every city of another empire that follows your religion shares its sight with you',
  // The Tier III cards of 2026-12-27. A row's figure, where it has one, prints
  // through `figureRuleWords`.
  garrisonedBestHexTwice: 'a garrisoned city gains the yields of its best worked hex twice',
  foodSurplusAlsoBuilds: 'your cities gain production from their spare food, and keep the food',
  faithBoughtCountAsFaith: 'buildings you buy with faith count as faith buildings for your cards. A wonder does not',
  worksKeepFestival: `a city that works a great person's work always celebrates ${projectDef('festival').name}`,
  capitalBuildsSecond: 'your capital also builds the second item in its queue',
  postsSee: 'you always see the land around every city that holds your trading post',
  friendsShareSight: 'you see everything that the units and cities of your friends and allies see',
  extraMilitaryPurchase: 'each of your cities may buy one more military unit each turn',
  wallsShoot: 'at the end of each turn, each of your cities with walls shoots one enemy unit nearby',
  slowBorders: 'enemy units pay more movement for each hex inside your borders',
  marchPillages: 'your units pillage every enemy hex they enter, at no cost in movement',
  commissionsReturn:
    'a commission you fulfil comes back with the number in its goal doubled. Each time you fulfil it, you gain its reward again',
  questsPayAnotherTown:
    'when you complete a quest for an independent city, one other independent city you have met, chosen at random, also gives you an envoy',
  questsJoinPatronTown:
    'when you complete a quest for an independent city you are the patron of, the city joins your empire',
  cannotBeBesieged: 'your cities cannot be besieged',
  // The Tier IV cards of 2026-12-27. The rows' scopes and figures print through
  // `figureRuleWords`.
  techStartsSymposium: `completing a technology starts ${projectDef('symposium').name} in your cities`,
  festivalsAndSymposiums:
    'a Festival that a city finishes also counts as a Symposium, and a Symposium as a Festival. The city gains the pay of both',
  spendingCallsMerchants: 'you gain a great merchant as you spend gold',
  capitalSharesBuildings: 'a building your capital finishes also goes up in your other cities',
  bordersWound: 'enemy units that end a turn inside your borders take damage',
  bordersAreRoads: 'every hex inside your borders counts as a road for your units',
  faithfulEnemiesSlow: 'while an empire is at war with you, its cities that follow your religion make less production',
  // Two independent towns, Jingdezhen and Hattusa (`data/independents.json`).
  // `figureRuleWords` names the luxury.
  holdsLuxury: 'you hold a luxury found nowhere on the map',
  holdsMissingStrategics:
    'you hold one copy of each strategic resource you can see but do not hold; you cannot trade these copies',
  // Devotion batch DV7, The Interdict (`BehaviorRuleId`). Circumvallation's
  // sentence with the faith in place of the siege. Your own cities are never
  // stopped, so "rival" stays.
  workInterdict: 'a rival city that follows your religion sends no points from its Great Work project',
  // Devotion batch DV8, The Turning of Swords (`BehaviorRuleId`). Blood
  // Brothers' sentence for an empire's soldier on the faith's ground. It says
  // "your attack" and "outside a city", because a soldier that kills yours, or
  // a city's garrison, does not turn. "On land" leaves ships out.
  faithfulKillsConvert:
    'once a turn, an enemy military unit your attack kills on land that follows your religion, outside a city, joins you at full health instead of dying',
};

/**
 * **The acts of the clergy, as a price names them** (Devotion batch DV7, The
 * Anchorites). Read by `figureRuleWords` for a `chargePrice` row. Exhaustive
 * over the acts, so a new act must say how a card's price on it reads.
 */
const CHARGE_PRICE_WORDS: Record<ChargeVerbName, string> = {
  foundReligion: 'founding a religion',
  plantHolySite: 'raising a further holy site',
  gainBelief: 'drawing another belief',
  healAdjacent: 'laying on hands',
  placeRelic: 'leaving a relic',
  purge: 'a purge',
  openMission: 'opening a mission',
};

/**
 * **The four rules of Scientific batch S9 that carry a figure**, said whole:
 * The Breaching Batteries' share, The Closed Book's turns, The Foundation
 * Stone's share and The Prototype Works' premium. The rules that came later with a
 * figure join them, The Jinshi's among them. `null` for any other rule, and for a
 * row with no figure, which `FLAG_RULE_WORDS` then says plainly.
 *
 * The Magnum Opus and the technology that opens it are read off the row that
 * ends the game (`BuildingDef.endsTheGame`, `worldUnlockTech`), so no card
 * names Alchemy and no code does either.
 */
/** A city project's name with its article: "a Symposium". A project has no keyword mark. */
function projectWords(id: ProjectId): string {
  const name = projectDef(id).name.replace(/^the\s+/i, '');
  return `${indefinite(name)} ${name}`;
}

/** More than one of a city project: "Symposiums". */
function projectPlural(id: ProjectId): string {
  return `${projectDef(id).name.replace(/^the\s+/i, '')}s`;
}

function figureRuleWords(effect: Extract<CardEffect, { kind: 'rule' }>): string | null {
  const opus = BUILDING_IDS.find((id) => buildingDef(id).endsTheGame === true);
  const world = opus === undefined ? undefined : buildingDef(opus).worldUnlockTech;
  // "the Magnum Opus" with a small "the" inside a sentence, as the scope words
  // say it, and still marked so the Compendium links it.
  const opusName =
    opus === undefined
      ? 'the Magnum Opus'
      : `the ${ref('building', opus, buildingDef(opus).name.replace(/^the\s+/i, ''))}`;
  const tech = world === undefined ? 'the technology that opens it' : ref('tech', world, techDef(world).name);
  switch (effect.rule) {
    case 'workBreach': {
      if (effect.percent === undefined) return null;
      const who = effect.class === undefined ? 'your units' : `your ${filterWords(effect.class)}`;
      return `each hit ${who} land on a city funding the Great Work removes ${effect.percent}% of its owner's unfinished stage`;
    }
    case 'barbarianKillsConvert':
      if (effect.percent === undefined) return null;
      return `a barbarian you kill has a ${effect.percent}% chance to join you at full health instead of dying`;
    case 'holdsLuxury':
      if (effect.resource === undefined) return null;
      return `you hold one copy of ${ref('resource', effect.resource, resourceDef(effect.resource).name)}, a luxury found nowhere on the map`;
    case 'patronTownsSendUnits': {
      if (effect.turns === undefined) return null;
      const kind = effect.class === undefined ? 'unit' : filterWords(effect.class).replace(/s$/, '');
      return (
        `every ${effect.turns} turns, each independent city you are the patron of sends you ` +
        `the best ${kind} you can build; it appears in your capital`
      );
    }
    case 'closedBook':
      if (effect.turns === undefined) return null;
      return (
        `if you complete ${tech} before any other empire, empires that do not know ${tech} ` +
        `may not begin Projection for ${effect.turns} turns`
      );
    case 'opusEarly':
      if (effect.percent === undefined) return null;
      return (
        `you may begin ${opusName} before any empire knows ${tech}, once you have put ` +
        `${effect.percent}% of ${tech}'s cost into researching it; it cannot be finished until you know ${tech}`
      );
    case 'buysOnCredit': {
      // Letters of Credit (Commerce batch T6): the floor a purchase may reach,
      // the same floor for the creditors, and since batch R1 the same floor
      // for the loss of science and culture. One floor, so one clause. A minus
      // sign, as the card's face prints it.
      if (effect.credit === undefined || effect.credit <= 0) return null;
      // The Trapezitai: the credit is counted by a kind of building, so the
      // floor moves with the buildings and is said as a rate.
      if (effect.buildingCategory !== undefined) {
        return (
          `your purchases with gold may take your treasury below zero, by up to ${effect.credit} gold ` +
          `per ${effect.buildingCategory} building you hold, with no penalty; your income pays the debt first`
        );
      }
      return `your treasury may fall to −${effect.credit} with no penalty`;
    }
    // The Tier IV rules of 2026-12-27.
    case 'picksPerHand':
      return effect.value === undefined ? null : `you take ${effect.value === 2 ? 'two' : effect.value} cards from each Order hand`;
    case 'techStartsSymposium':
      return `completing a technology starts ${projectWords('symposium')} in ${cityScopeWords(effect.scope)}`;
    case 'capitalSharesBuildings':
      return `a building your capital finishes also goes up in ${cityScopeWords(effect.scope)}; wonders and empire buildings are excepted`;
    case 'spendingCallsMerchants':
      if (effect.value === undefined) return null;
      return `each time you have spent ${effect.value} gold, you gain a great merchant to call`;
    case 'bordersWound':
      if (effect.value === undefined) return null;
      return `enemy units that end a turn inside your borders take ${effect.value} damage`;
    case 'faithfulEnemiesSlow':
      if (effect.percent === undefined) return null;
      return `while an empire is at war with you, its cities that follow your religion have ${signed(effect.percent)}% production`;
    // The ranged rules of the Expansionist build of 2026-12-18.
    case 'publicWorksPayConnectedNeighbours':
      if (effect.range === undefined) return null;
      return `each public work also pays its yields to every other ${connectedWord()} city within ${effect.range} hexes`;
    case 'levyPaysConnectedNeighbours':
      if (effect.range === undefined) return null;
      return `a levy in one city also pays every other ${connectedWord()} city within ${effect.range} hexes half as much`;
    case 'engineerRushPaysConnectedNeighbours':
      if (effect.range === undefined) return null;
      return `when a great engineer rushes a build, every other ${connectedWord()} city within ${effect.range} hexes gains the same production`;
    case 'townRangeReach':
      if (effect.range === undefined) return null;
      return `abilities that count cities within a range reach ${effect.range} ${effect.range === 1 ? 'hex' : 'hexes'} further`;
    case 'goldBuysResearch': {
      // The Longitude Prize: the price is a rate on the science still needed.
      if (effect.value === undefined || effect.value <= 0) return null;
      return `you may pay gold to finish the technology you are researching, at ${effect.value} gold per science still needed`;
    }
    case 'goldBuysProject': {
      // The Choregia names the project its towns buy.
      if (effect.project === undefined) return null;
      return `your cities may buy ${projectPlural(effect.project)} with gold`;
    }
    case 'chargePrice': {
      // The Anchorites (Devotion batch DV7): the act and its price. A price on
      // a row, so the figure is printed as a price is on the unit sheet.
      if (effect.verb === undefined || effect.value === undefined) return null;
      const value = Math.max(0, Math.floor(effect.value));
      return `${CHARGE_PRICE_WORDS[effect.verb]} costs ${value} ${value === 1 ? 'charge' : 'charges'}`;
    }
    case 'upgradeStrength': {
      // The Nassau Reforms (batch DT14). "For good" because the strength stays on
      // the piece when the card is gone, which a player cannot see from the figure.
      if (effect.value === undefined) return null;
      const who = effect.class === undefined ? 'your units' : `your ${filterWords(effect.class)}`;
      return `each time research upgrades one of ${who}, it gains ${signed(effect.value)} combat strength for good`;
    }
    case 'foodSurplusAlsoBuilds':
      if (effect.percent === undefined) return null;
      return `${cityScopeWords(effect.scope)} gains production equal to ${effect.percent === 50 ? 'half' : `${effect.percent}% of`} its spare food, rounded down, and keeps the food`;
    case 'capitalBuildsSecond':
      if (effect.percent === undefined) return null;
      return `your capital also builds the second item in its queue, at ${effect.percent === 50 ? 'half' : `${effect.percent}% of its`} speed. The first item loses nothing`;
    case 'postsSee':
      if (effect.range === undefined) return null;
      return `you always see the land within ${effect.range} ${effect.range === 1 ? 'hex' : 'hexes'} of every city that holds your trading post`;
    case 'wallsShoot':
      if (effect.range === undefined) return null;
      return `at the end of each turn, each of your cities with walls shoots one enemy unit within ${effect.range} ${effect.range === 1 ? 'hex' : 'hexes'}`;
    case 'partnerTechScience':
      if (effect.percent === undefined) return null;
      return `${signed(effect.percent)}% science toward a technology that an empire you trade with already knows`;
    case 'slowBorders':
      if (effect.value === undefined) return null;
      return `enemy units pay ${effect.value} more movement for each hex inside your borders`;
    case 'cannotBeBesieged':
      if (effect.scope === undefined) return null;
      return `${cityScopeWords(effect.scope)} cannot be besieged`;
    case 'merchantsOpenPosts':
      if (effect.range === undefined) return null;
      return `when one of your great merchants acts, you gain a trading post in every city within ${effect.range} hexes of them`;
    case 'rareWeight':
      if (effect.points !== undefined) {
        const { common, uncommon, rare } = effect.points;
        return (
          'uncommon and rare cards come up more often in your Order hands ' +
          `(${signed(common)} common, ${signed(uncommon)} uncommon and ${signed(rare)} rare, in points of a hundred)`
        );
      }
      if (effect.percent === undefined) return null;
      return effect.percent === 100
        ? 'rare cards come up twice as often in your Order hands'
        : `rare cards come up ${effect.percent}% more often in your Order hands`;
    case 'collectionPays':
      if (effect.percent === undefined) return null;
      return effect.percent === 50
        ? 'Orders you hold but have not seated pay half their yields'
        : `Orders you hold but have not seated pay ${effect.percent}% of their yields`;
    case 'workCheapensPerson':
      if (effect.percent === undefined) return null;
      return `laying a great person's work makes your next great person cost ${effect.percent}% less`;
    case 'routesCarrySurplus': {
      // The Grand Canal (batch DT18). The share is one route's, as the card says.
      if (effect.percent === undefined) return null;
      const share = effect.percent === 50 ? 'half' : `${effect.percent}%`;
      return `each of your domestic routes carries ${share} of its origin's surplus food to its destination`;
    }
    case 'prototypes': {
      if (effect.percent === undefined) return null;
      const price =
        effect.percent === 100
          ? 'at double their production cost'
          : `at ${effect.percent}% more production`;
      return `you may build the buildings and train the units of the technology you are researching, ${price}; wonders are excepted`;
    }
    default:
      return null;
  }
}

/**
 * The rules that read differently **of one named work** —
 * `CardRuleEffect.improvement`, and The Studium Generale is the only row that
 * carries one (Scientific batch S5). `FLAG_RULE_BUILDING_WORDS`' bargain for an
 * improvement: a rule with nothing to say about a work falls back to the flat
 * sentence with the name in front.
 */
function FLAG_RULE_IMPROVEMENT_WORDS(rule: CardFlagRuleId, id: ImprovementId): string {
  const name = improvementDef(id).name;
  const work = `${indefinite(name)} ${ref('improvement', id, name)}`;
  if (rule === 'worksCountAs') {
    return `a great person's work beside ${work} of yours counts as ${work} for your cards`;
  }
  return `${work}: ${FLAG_RULE_WORDS[rule]}`;
}

/**
 * The rules that read differently **of a line of soldiers** — the class-narrowed
 * half of `FLAG_RULE_WORDS` (`CardRuleEffect.class`, Riders of the Steppe).
 *
 * A second, partial table rather than a formatter on every entry, because only
 * two rules in the union take a filter at all: the rest are facts about the
 * *empire* and have no piece to be said of. A row that narrows a rule with no
 * entry here still prints — the class leads and the sentence follows — so a
 * narrowing added tomorrow is never silent, only plain.
 */
const FLAG_RULE_CLASS_WORDS: Partial<Record<CardFlagRuleId, (who: string) => string>> = {
  freePillage: (who) => `${who} pillage without spending movement`,
  ignored: (who) => `${who} ignore enemy zone of control`,
  faithBuysUnits: (who) => `${who} may be bought with faith`,
  // Dominion batch D2.
  moveAfterAttack: (who) => `${who} may move after attacking`,
  secondAttack: (who) => `${who} may attack twice a turn`,
  breachInOneBlow: (who) => `${who} break a town’s walls in one blow`,
  // Scientific batch S1, the Galleass.
  blockades: (who) =>
    `${who} blockade a foreign city they stand beside on the water: its sea lanes close and its trade routes pay nothing`,
};

/**
 * The class-narrowed rules a technology's short lines say without "may" (batch
 * TT3, `effectLine`). Only a rule whose `FLAG_RULE_CLASS_WORDS` sentence has a
 * "may" in it needs a row here. Every other rule reads the same in both forms.
 */
const LINE_RULE_WORDS: Partial<Record<CardFlagRuleId, (who: string) => string>> = {
  moveAfterAttack: (who) => `${who} move after attacking`,
};

/**
 * One test of a rider's any-of filter as a noun phrase (Scientific batch S8,
 * `RiderBuildingTest`): "a science building", "an empire building", "a
 * Library". The fields a test carries are said together.
 */
function buildingTestWords(test: RiderBuildingTest): string {
  if (test.building !== undefined) {
    const name = buildingDef(test.building).name;
    return `${indefinite(name)} ${ref('building', test.building, name)}`;
  }
  // The Office of Works (the Expansionist build of 2026-12-18).
  if (test.publicWork === true) return 'a public work';
  const kinds = [test.buildingCategory, test.empireBuilding === true ? 'empire' : undefined].filter(
    (word): word is string => word !== undefined,
  );
  const noun =
    [...kinds, 'building'].join(' ') + (test.empireBuilding === false ? ' that is not an empire building' : '');
  return `${indefinite(noun)} ${noun}`;
}

/**
 * **A lift of the one-to-a-realm limit, with a count or over every great
 * house** (Scientific batch S8, The Second Seat): "you may build one second
 * copy of an empire building, in a city with a University". The count is the
 * most extra copies in all (`CardRuleEffect.max`); the towns are the row's
 * scope.
 */
function limitLiftWords(effect: Extract<CardEffect, { kind: 'rule' }>): string {
  const what =
    effect.building !== undefined
      ? (() => {
          const name = buildingDef(effect.building).name;
          return `${indefinite(name)} ${ref('building', effect.building, name)}`;
        })()
      : 'an empire building';
  const copies =
    effect.empireBuilding && effect.max === 1 ? 'a second copy of each empire building' :
    effect.max === undefined
      ? `more than one copy of ${what}`
      : effect.max === 1
        ? `one second copy of ${what}`
        : `${effect.max} extra copies of ${what === 'an empire building' ? 'empire buildings' : what}, in all`;
  const towns =
    effect.scope === undefined ? '' : `, in ${cityScopeWords(effect.scope).replace(/^every /, 'a ')}`;
  return `you may build ${copies}${towns}`;
}

/** The rows a renown share names, in a player's words: "science buildings and wonders". */
function renownRowsWords(rows: RenownShareRows): string {
  const parts: string[] = [];
  if (rows.category !== undefined) parts.push(`${rows.category} buildings`);
  if (rows.wonder === true) parts.push('wonders');
  if (rows.publicWork === true) parts.push('public works');
  return parts.join(' and ');
}

/**
 * The rules that read differently **of one named building** —
 * `CardRuleEffect.building`, and Caravanserai Cities is the only row that
 * carries one (batch C7).
 *
 * A function rather than a third `Record` because exactly one member of the
 * union takes a building at all, and a table with one entry and a fallback is a
 * table that hides how narrow the case is. A rule that names a building it has
 * nothing to say about falls back to the flat sentence with the name in front,
 * which is `FLAG_RULE_CLASS_WORDS`' own bargain: a narrowing added tomorrow is
 * never silent, only plain.
 *
 * The sentence says *every* city out loud because that is the half a player
 * acts on, and it deliberately does **not** say the building stops being an
 * empire building — it does not. What the card lifts is the limit, and nothing
 * about the price or the class moves with it.
 */
function FLAG_RULE_BUILDING_WORDS(rule: CardFlagRuleId, what: string): string {
  if (rule === 'buildsEverywhere') return `you may build ${what} in every city`;
  return `${what}: ${FLAG_RULE_WORDS[rule]}`;
}

const CONDITION_WORDS: Record<EmpireCondition['test'], string> = {
  cityCountAtMost: 'while you hold at most',
  cityCountAtLeast: 'while you hold at least',
  authorityNegative: 'while your authority is negative',
  authorityPositive: 'while your authority is positive',
  happinessNegative: 'while your happiness is negative',
  happinessNonnegative: 'while your happiness is zero or higher',
  atWar: 'while you are at war',
  // The complement said the way a player would say it, not as a negation of the
  // line above: "while you are at peace" is a state of the realm a player plans
  // around, and "while you are not at war" is the same fact spelled as algebra.
  atPeace: 'while you are at peace',
  keepingRite: 'while a rite is being kept anywhere in your empire',
  atWarWithOpusBuilder: 'while you are at war with an empire raising the Magnum Opus',
  rivalHoldsMoreTowns: 'while an empire you have met holds more towns than you',
  noMetEmpireAhead: 'while no empire you have met knows more technologies than you',
  technologyThisTurn: 'on the turn you complete a technology',
  // Batch R3, The Kept Secret. Every other empire counts, met or not, and the
  // charter technologies do not, so the words say both.
  knowsUniqueTech:
    'while you know a technology no other empire knows (charter technologies do not count)',
};

/**
 * **Each empire condition said as the fact that keeps it shut** (batch SS10,
 * part 2): the reason line under a card that pays nothing now. The words of
 * `CONDITION_WORDS` turned round, with no figure in them, because the card's
 * own sentence already prints the figure.
 */
const UNMET_CONDITION_WORDS: Record<EmpireCondition['test'], string> = {
  cityCountAtMost: 'you hold too many cities',
  cityCountAtLeast: 'you hold too few cities',
  authorityNegative: 'your authority is not negative',
  authorityPositive: 'you have no spare authority',
  happinessNegative: 'your happiness is not negative',
  happinessNonnegative: 'your happiness is negative',
  atWar: 'you are at peace',
  atPeace: 'you are at war',
  keepingRite: 'no city of yours is keeping a rite',
  atWarWithOpusBuilder: 'you are not at war with an empire raising the Magnum Opus',
  rivalHoldsMoreTowns: 'no empire you have met holds more towns than you',
  noMetEmpireAhead: 'an empire you have met knows more technologies than you',
  technologyThisTurn: 'you have not completed a technology this turn',
  knowsUniqueTech: 'another empire knows every technology you know',
};

/** The words for a route's crossing, before "trade routes". */
const ROUTE_CROSSING_WORDS: Record<'domestic' | 'international', string> = {
  domestic: 'domestic',
  international: 'foreign',
};

/** The verb for the end of a route a scope names: "starts at", "ends at", "touches". */
const ROUTE_END_WORDS: Record<'origin' | 'destination' | 'eitherEnd', string> = {
  origin: 'starts at',
  destination: 'ends at',
  eitherEnd: 'touches',
};

/**
 * One town of a scope's kind, for a reason line: `eachWords`, with a
 * qualifier that starts "while it is" said as "that is", because "no city
 * while it is building a wonder" does not read.
 */
function idleTownWords(scope: CityScope): string {
  return eachWords(scope).replace(/ while it is /, ' that is ');
}

/**
 * **Why a card pays nothing now, in words** (batch SS10, part 2): the reason
 * line the orders screen prints under "+0 now". `reason` is the evaluator's
 * `cardIdleReason`. Null when there is no reason, and null when the words
 * would carry a figure: the reason line is prose, and prose prints no numbers.
 */
export function idleReasonWords(reason: CardIdleReason | null): string | null {
  if (reason === null) return null;
  let words: string;
  switch (reason.kind) {
    case 'condition':
      words =
        reason.when.test === 'atWar' && reason.when.withEmpire === true
          ? 'you are not at war with another empire'
          : UNMET_CONDITION_WORDS[reason.when.test];
      break;
    case 'noTown': {
      const town = idleTownWords(reason.scope);
      words = town.startsWith('your ') ? `you do not hold ${town}` : `you have no ${town}`;
      break;
    }
    case 'noRoute':
      words =
        reason.crossing === undefined
          ? 'you have no trade routes'
          : `you have no ${ROUTE_CROSSING_WORDS[reason.crossing]} trade routes`;
      break;
    case 'noRouteEnd': {
      const town = idleTownWords(reason.scope);
      const article = town.startsWith('your ') ? '' : `${indefinite(stripRefs(town))} `;
      words = `none of your trade routes ${ROUTE_END_WORDS[reason.end]} ${article}${town}`;
      break;
    }
    default: {
      const unhandled: never = reason;
      void unhandled;
      return null;
    }
  }
  return /\d/.test(stripRefs(words)) ? null : words;
}

// --- commissions ------------------------------------------------------------

/**
 * The words for a counted goal: the verb, the thing counted in the singular and
 * plural, and the short label the counter on a card face and a HUD chip prints
 * beside its figure ("1 / 2 camps cleared").
 */
const COMMISSION_COUNTED_WORDS: Record<
  TallyOccasion,
  { verb: string; one: string; many: string; counter: string }
> = {
  barbarianKill: { verb: 'kill', one: 'barbarian unit', many: 'barbarian units', counter: 'barbarians killed' },
  wonderAnywhere: {
    verb: 'see',
    one: 'wonder finished anywhere in the world',
    many: 'wonders finished anywhere in the world',
    counter: 'wonders finished',
  },
  greatPersonSpent: { verb: 'spend', one: 'great person', many: 'great people', counter: 'great people spent' },
  unitLost: { verb: 'lose', one: 'unit in battle', many: 'units in battle', counter: 'units lost' },
  goldSpent: { verb: 'spend', one: 'gold buying', many: 'gold buying', counter: 'gold spent buying' },
  goldSpentOnBuildings: { verb: 'spend', one: 'gold buying buildings', many: 'gold buying buildings', counter: 'gold spent buying buildings' },
  unitKilled: { verb: 'kill', one: 'enemy unit', many: 'enemy units', counter: 'enemy units killed' },
  unitTrained: { verb: 'train', one: 'unit', many: 'units', counter: 'units trained' },
  campCleared: { verb: 'clear', one: 'barbarian camp', many: 'barbarian camps', counter: 'camps cleared' },
  cityCaptured: { verb: 'capture', one: 'city', many: 'cities', counter: 'cities captured' },
  wonderOrCapitalCaptured: {
    verb: 'capture',
    one: "city that holds a world wonder or was another empire's original capital",
    many: "cities that hold a world wonder or were another empire's original capital",
    counter: 'such cities captured',
  },
  // Expansionist batch E4, The Wide Country.
  hexClaimed: {
    verb: 'claim',
    one: 'hex by an outpost, a cleared camp or buying',
    many: 'hexes by outposts, cleared camps or buying',
    counter: 'hexes claimed',
  },
  riteStarted: { verb: 'start', one: 'rite in your cities', many: 'rites in your cities', counter: 'rites started' },
  foreignCityConverted: {
    verb: 'convert',
    one: 'foreign city to your religion',
    many: 'foreign cities to your religion',
    counter: 'foreign cities converted',
  },
  // Dominion batch D1. No commission counts ranks yet; the table is total.
  rankEarned: { verb: 'earn', one: 'rank with your units', many: 'ranks with your units', counter: 'ranks earned' },
  hexPillaged: { verb: 'pillage', one: 'hex', many: 'hexes', counter: 'hexes pillaged' },
  unitGained: { verb: 'gain', one: 'unit', many: 'units', counter: 'units gained' },
  // Dominion batch D12. No commission counts these yet; the table is total.
  militaryGained: { verb: 'gain', one: 'military unit', many: 'military units', counter: 'military units gained' },
  // Dominion batch D6, Commission: A Victor's Peace.
  warEnded: {
    verb: 'end',
    one: 'war by making peace or by destroying the other empire',
    many: 'wars by making peace or by destroying the other empire',
    counter: 'wars ended',
  },
  // Expansionist batch E2. No commission counts this yet; the table is total.
  sizeRecord: {
    verb: 'grow',
    one: "citizen past a city's largest size",
    many: "citizens past your cities' largest sizes",
    counter: 'citizens past a record',
  },
  // Expansionist batch E11. No commission counts this yet; the table is total.
  improvementBuilt: { verb: 'build', one: 'improvement', many: 'improvements', counter: 'improvements built' },
  uniqueImprovementBuilt: { verb: 'build', one: 'unique improvement', many: 'unique improvements', counter: 'unique improvements built' },
  publicWorkCompleted: {
    verb: 'finish',
    one: 'public work',
    many: 'public works',
    counter: 'public works finished',
  },
  buildingCompleted: { verb: 'finish', one: 'building', many: 'buildings', counter: 'buildings finished' },
  // Scientific batch S6. The Royal Charter Commission counts charter
  // technologies; no commission counts every technology yet.
  techCompleted: { verb: 'complete', one: 'technology', many: 'technologies', counter: 'technologies completed' },
  charterTechCompleted: {
    verb: 'complete',
    one: 'charter technology',
    many: 'charter technologies',
    counter: 'charter technologies completed',
  },
  // Batch R1. No commission counts this yet; the table is total.
  faithPurchase: { verb: 'make', one: 'purchase with faith', many: 'purchases with faith', counter: 'purchases with faith' },
  commissionMet: { verb: 'complete', one: 'commission', many: 'commissions', counter: 'commissions completed' },
  buildingPurchased: { verb: 'buy', one: 'building with gold or faith', many: 'buildings with gold or faith', counter: 'buildings bought with gold or faith' },
  citizenSpent: { verb: 'spend', one: 'citizen in your towns', many: 'citizens in your towns', counter: 'citizens spent' },
  pillageTrader: { verb: 'plunder', one: 'trader', many: 'traders', counter: 'traders plundered' },
  goldPurchase: { verb: 'make', one: 'purchase with gold', many: 'purchases with gold', counter: 'purchases with gold' },
  projectHeld: { verb: 'hold', one: 'city project', many: 'city projects', counter: 'city projects held' },
  discoveryClaimed: { verb: 'claim', one: 'discovery', many: 'discoveries', counter: 'discoveries claimed' },
  // Magisterial batch MG4: Commission: The Eighth Wonder and Commission: The
  // Wonder of the Age.
  orderSeated: { verb: 'seat', one: 'Order', many: 'Orders', counter: 'Orders seated' },
  draftRerolled: { verb: 'reroll', one: 'draft', many: 'drafts', counter: 'drafts rerolled' },
  orderGained: { verb: 'gain', one: 'Order', many: 'Orders', counter: 'Orders gained' },
  greatPersonGained: { verb: 'gain', one: 'great person', many: 'great people', counter: 'great people gained' },
  wonderCompleted: { verb: 'complete', one: 'wonder', many: 'wonders', counter: 'wonders completed' },
  wonderProduction: {
    verb: 'put',
    one: 'production into wonders',
    many: 'production into wonders',
    counter: 'production into wonders',
  },
};

/**
 * The words for a reached goal: the goal as a phrase about a figure, the
 * counter's label, and the figure as a noun for a reward scaled by it.
 */
const COMMISSION_FIGURE_WORDS: Record<
  CommissionFigure,
  { goal: (count: number) => string; counter: string; noun: string }
> = {
  namedWorkHexes: { goal: n => `hold ${n} great-person works of the required kind`, counter: 'great-person works held', noun: 'the great-person works you hold' },
  researchBeforeAlchemyComplete: { goal: () => 'research every technology except Alchemy and charter technologies', counter: 'all required technologies researched', noun: 'your completed research' },
  sameElementStages: { goal: n => `choose the same element at ${n} Great Work stages`, counter: 'stages with the same element', noun: 'stages with the same element' },
  foreignTownsFollowing: { goal: n => `have ${n} foreign towns follow your religion`, counter: 'foreign towns following your religion', noun: 'the foreign towns that follow your religion' },
  townPopulation: { goal: n => `have ${n} citizens across your towns`, counter: 'citizens in your towns', noun: 'the population of your towns' },
  foreignFollowingPopulation: { goal: n => `have ${n} citizens living in foreign towns that follow your religion`, counter: 'citizens in foreign towns following your religion', noun: 'the total population of foreign towns that follow your religion' },
  treasury: {
    goal: (count) => `end a turn with at least ${count} gold in your treasury`,
    counter: 'gold in the treasury',
    noun: 'the gold in your treasury',
  },
  luxuryCopies: {
    goal: (count) => `hold ${count} copies of one luxury, counting copies you receive in deals`,
    counter: 'copies of one luxury',
    noun: 'the copies you hold of your most-held luxury',
  },
  tradeRoutes: {
    goal: (count) => `have ${count} trade routes running at the same time`,
    counter: 'trade routes running',
    noun: 'your trade routes',
  },
  routeYieldTotal: {
    goal: (count) => `have your trade routes pay you ${count} yields a turn in total`,
    counter: 'yields a turn from trade routes',
    noun: 'the yields your trade routes pay you',
  },
  hexesOwned: {
    goal: (count) => `own ${count} hexes`,
    counter: 'hexes owned',
    noun: 'the hexes you own',
  },
  empirePopulation: {
    goal: (count) => `have ${count} citizens`,
    counter: 'citizens in your empire',
    noun: 'the citizens in your empire',
  },
  townsAtPopulation: {
    goal: (count) => `hold ${count} towns of the required size`,
    counter: 'towns of the required size',
    noun: 'your towns of the required size',
  },
  improvedTilesWorked: {
    goal: (count) => `work ${count} improved tiles at the same time`,
    counter: 'improved tiles worked',
    noun: 'the improved tiles you work',
  },
  // Expansionist batch E5, Commission: Break the Sod (the triage's reading 2).
  publicWorks: { goal: n => `hold ${n} public works`, counter: 'public works held', noun: 'your public works' },
  // Commission: The Three Tribes and The Dodecapolis (the Expansionist build of
  // 2026-12-18).
  townsHeld: { goal: n => `hold ${n} cities`, counter: 'cities held', noun: 'your cities' },
  improvedOnlyTilesWorked: {
    goal: (count) => `work ${count} improved tiles at the same time`,
    counter: 'improved tiles worked',
    noun: 'the improved tiles you work',
  },
  // Expansionist batch E5, The Heartland. The goal's floor on each hex is said
  // by `commissionGoalWords`.
  oneTownWorkedHexes: {
    goal: (count) => `have one of your cities work ${count} improved or tended tiles`,
    counter: 'rich tiles worked by one city',
    noun: 'the improved or tended tiles your best city works',
  },
  originalCapitalsHeld: {
    goal: (count) => `hold ${count} original capitals other than your own at the same time`,
    counter: 'original capitals held',
    noun: 'the original capitals you hold',
  },
  // Dominion batch D11, Commission: Man the Walls. The scope's own words.
  envoys: {
    goal: (count) => `have ${count} envoys in independent cities at the same time`,
    counter: 'envoys in independent cities',
    noun: 'your envoys in independent cities',
  },
  empiresMet: {
    goal: (count) => (count === 1 ? 'meet another empire' : `meet ${count} other empires`),
    counter: 'empires met',
    noun: 'the other empires you have met',
  },
  garrisonedTowns: {
    goal: (count) => `keep a garrison in ${count} of your cities at the same time`,
    counter: 'cities with a garrison',
    noun: 'your cities with a garrison',
  },
  // The deck rework of 2026-12-24: The Border Watch and The Long Patrol.
  garrisonedUnits: {
    goal: (count) => `have ${count} units standing in your cities at the same time`,
    counter: 'units standing in your cities',
    noun: 'your units standing in your cities',
  },
  revealedTiles: {
    goal: (count) => `reveal ${count} hexes`,
    counter: 'hexes revealed',
    noun: 'the hexes you have revealed',
  },
  tendedTiles: {
    goal: (count) => `have ${count} tended tiles inside your borders`,
    counter: 'tended tiles',
    noun: 'your tended tiles',
  },
  goldIncome: {
    goal: (count) => `earn at least ${count} gold per turn`,
    counter: 'gold per turn',
    noun: 'your gold per turn',
  },
  authoritySurplus: { goal: (count) => `hold ${count} spare authority`, counter: 'spare authority', noun: 'your spare authority' },
  followingCityShare: {
    goal: (count) => `have at least ${count}% of the world's cities follow your religion`,
    counter: "% of the world's cities following",
    noun: "the share of the world's cities following your religion",
  },
  rivalCapitalsFollowing: {
    goal: (count) =>
      count === 1
        ? "have a rival's capital follow your religion"
        : `have ${count} rival capitals follow your religion`,
    counter: 'rival capitals following',
    noun: 'the rival capitals following your religion',
  },
  // Scientific batch S9, The Great Instrument. A reward reads it; no goal does,
  // so the goal phrase is only the plain truth.
  opusCost: {
    goal: (count) => `have the Magnum Opus cost you at least ${count} production`,
    counter: 'production the Magnum Opus costs',
    noun: 'the cost of the Magnum Opus',
  },
  // Scientific batch S8, The Lynx-Eyed Academy.
  firstAgeResearchComplete: {
    goal: () => 'know every ordinary technology of the first age',
    counter: 'first-age research complete',
    noun: 'all first-age research',
  },
  firstThreeAgesResearchComplete: {
    goal: () => 'research every technology of the first three ages except charter technologies',
    counter: 'research of the first three ages complete',
    noun: 'all research of the first three ages',
  },
  academyHexes: {
    goal: (count) =>
      count === 1
        ? `hold ${indefinite(improvementDef('academy').name)} ${academyRef()} inside your borders`
        : `hold ${count} ${academyRef(true)} inside your borders`,
    counter: 'Academies held',
    noun: 'the Academies inside your borders',
  },
  // Commerce batch T4, Commission: The Great Fair. These are the words for a
  // goal with no scope, which counts nothing; a goal with a scope is said in
  // the scope's own words by `commissionGoalWords` (`citiesAdmittedWords`).
  citiesAdmitted: {
    goal: (count) => `have ${count} cities of the kind this card names`,
    counter: 'cities of that kind',
    noun: 'your cities of that kind',
  },
  dealPartners: {
    goal: (count) => `trade with ${count} empires at once`,
    counter: 'empires you trade with',
    noun: 'the empires you trade with',
  },
  // Commerce batch T4, The World's Fair.
  tradePartnerEmpires: {
    goal: (count) =>
      count === 1
        ? 'have trade routes to another empire'
        : `have trade routes to ${count} other empires at the same time`,
    counter: 'empires your trade routes reach',
    noun: 'the empires your trade routes reach',
  },
  // Magisterial batch MG4, Commission: The Roll of the Senate.
  ordersHeld: {
    goal: (count) => `hold ${count} Orders, seated or not`,
    counter: 'Orders held',
    noun: 'the Orders you hold',
  },
  // Magisterial batch MG7, Commission: The Golden Bull. The figure is 1 or 0,
  // so the goal is said as the state it asks for, whatever the count.
  councilInOrder: {
    goal: () => 'have every Military, Economic and Civic chair hold a card of its own type',
    counter: 'council in order',
    noun: 'your council in order',
  },
  // Magisterial batch MG8, Commission: The Patron's Gallery.
  worksHeld: {
    goal: (count) => `hold ${count} great-person works`,
    counter: 'great-person works',
    noun: 'the great-person works in your borders',
  },
  workFamilies: {
    goal: (count) => `have great-person works of ${count} different families in your borders`,
    counter: 'families of great-person works',
    noun: 'the families of the great-person works in your borders',
  },
  // Magisterial batch MG9, Commission: The Ideal City. The goal's floor on
  // the town's wonders is said by `commissionGoalWords`.
  oneTownWorksWorked: {
    goal: (count) =>
      count === 1
        ? 'have one of your cities work a great-person work'
        : `have one of your cities work ${count} great-person works`,
    counter: 'great-person works worked by one city',
    noun: 'the great-person works your best city works',
  },
  // Magisterial batch MG15, Commission: The Paradise Garden.
  worksBesideWork: {
    goal: (count) =>
      count === 1
        ? 'have a great-person work in your borders with another great-person work or a tended hex beside it'
        : `have a great-person work in your borders with ${count} other great-person works or tended hexes beside it`,
    counter: 'works or tended hexes beside one work',
    noun: 'the most great-person works and tended hexes beside one of your works',
  },
  unitsAbroad: {
    goal: (count) => `keep ${count} military unit${count === 1 ? '' : 's'} outside your borders at one time`,
    counter: 'military units outside your borders',
    noun: 'your military units outside your borders',
  },
};

/**
 * **"Hold 2 wonders"**: the floor a goal puts on the wonders of the town it
 * counts (Magisterial batch MG9, Commission: The Ideal City).
 */
function wondersFloorWords(count: number): string {
  return count === 1 ? 'hold a wonder' : `hold ${count} wonders`;
}

/**
 * **The towns a `citiesAdmitted` goal counts, in its scope's words** (Commerce
 * batch T4): "city one of your own trade routes ends at" and its plural. The
 * count's own words for the same towns (`countNoun`), so a card and a goal
 * that count them say them the same way.
 */
function citiesAdmittedWords(scope: CityScope): { one: string; many: string } {
  const one = eachWords(scope).replace('while it is keeping a rite', 'keeping a rite');
  return { one, many: one.replace(/\bcity\b/, 'cities') };
}

/**
 * **"All of them devout"**: the condition a goal with `every` puts on every
 * town held (Devotion batch DV5, Commission: The State Church). The scope's
 * own words with the noun taken out, as a condition reads elsewhere.
 */
function everyAdmittedWords(scope: CityScope): string {
  return `all of them ${scopeCondition(scope)}`;
}

/** The Academy as a keyword ref, for the commission figure that counts them. */
function academyRef(many = false): string {
  const name = improvementDef('academy').name;
  return ref('improvement', 'academy', many ? buildingPlural(name, 2) : name);
}

/** One part of a commission's goal as a phrase: "clear 2 barbarian camps". */
export function commissionGoalWords(goal: CommissionGoal): string {
  if (goal.kind === 'counted') {
    const words = COMMISSION_COUNTED_WORDS[goal.occasion];
    // A rank floor (Dominion batch D11, The Chosen Men) is the whole goal:
    // "have 3 of your units become Elite".
    if (goal.rank !== undefined) {
      const rank =
        goal.rank === RANK_IDS[RANK_IDS.length - 1] ? rankName(goal.rank) : `${rankName(goal.rank)} or better`;
      return `have ${goal.count} of your units become ${rank}`;
    }
    // A building floor (Commission: The Three Shrines): "build 3 Shrines".
    if (goal.building !== undefined) {
      const name = buildingDef(goal.building).name;
      return goal.count === 1
        ? `build ${indefinite(name)} ${ref('building', goal.building, name)}`
        : `build ${goal.count} ${ref('building', goal.building, buildingPlural(name, 2))}`;
    }
    // A technology floor (Scientific batch S6, for S9's The Great Instrument)
    // names the technology, which is the whole goal: "complete Alchemy".
    if (goal.tech !== undefined) {
      return `complete ${ref('tech', goal.tech, techDef(goal.tech).name)}`;
    }
    // The floors (Dominion batch D6): "capture 1 city of 5 or more citizens",
    // "… after taking 2 or more of its cities in that war". Dominion batch
    // D11 added the work a great person lays: "spend 1 great person on a
    // Citadel".
    const floor =
      (goal.minPopulation === undefined ? '' : ` of ${goal.minPopulation} or more citizens`) +
      (goal.minTownsTaken === undefined
        ? ''
        : `, after taking ${goal.minTownsTaken} or more of its cities in that war`) +
      (goal.work === undefined
        ? ''
        : ` on ${indefinite(improvementDef(goal.work).name)} ${ref('improvement', goal.work, improvementDef(goal.work).name)}`);
    return `${words.verb} ${goal.count} ${goal.count === 1 ? words.one : words.many}${floor}`;
  }
  // Every town a scope admits (Devotion batch DV5, The State Church): "hold
  // at least 6 cities, all of them devout, at the same time".
  if (goal.figure === 'namedWorkHexes' && goal.work !== undefined) {
    return `hold ${goal.count} hexes with ${indefinite(improvementDef(goal.work).name)} ${ref('improvement', goal.work, improvementDef(goal.work).name)} inside your borders`;
  }
  if (goal.figure === 'citiesAdmitted' && goal.admits !== undefined && goal.every === true) {
    return `hold at least ${goal.count} ${goal.count === 1 ? 'city' : 'cities'}, ${everyAdmittedWords(goal.admits)}, at the same time`;
  }
  // The towns a scope admits (Commerce batch T4, The Great Fair): "have 4
  // cities one of your own trade routes ends at, at the same time".
  if (goal.figure === 'citiesAdmitted' && goal.admits !== undefined) {
    const towns = citiesAdmittedWords(goal.admits);
    return `have ${goal.count} ${goal.count === 1 ? towns.one : towns.many}, at the same time`;
  }
  if (goal.figure === 'townsAtPopulation' && goal.populationAtLeast !== undefined) {
    return `hold ${goal.count} ${goal.count === 1 ? 'town' : 'towns'} of ${goal.populationAtLeast} or more citizens`;
  }
  // The floor on the town's wonders (Magisterial batch MG9, The Ideal City):
  // "have one of your cities hold 2 wonders and work 3 great-person works".
  if (goal.figure === 'oneTownWorksWorked' && goal.wondersAtLeast !== undefined && goal.wondersAtLeast > 0) {
    const works = goal.count === 1 ? 'a great-person work' : `${goal.count} great-person works`;
    return `have one of your cities ${wondersFloorWords(goal.wondersAtLeast)} and work ${works}`;
  }
  // The floor on each hex (Expansionist batch E5, The Heartland).
  const each = goal.hexYieldAtLeast === undefined ? '' : ` that each yield ${goal.hexYieldAtLeast} or more in total`;
  return `${COMMISSION_FIGURE_WORDS[goal.figure].goal(goal.count)}${each}`;
}

/**
 * What a figure counts in one town, for a reward paid to each town from its own
 * figure (Expansionist batch E5, The Domesday Survey). Only the figures with a
 * town reading (`townFigure`, `commissions.ts`).
 */
const TOWN_FIGURE_WORDS: Partial<Record<CommissionFigure, string>> = {
  townPopulation: 'its population',
  improvedTilesWorked: 'the improved or tended tiles it works',
  improvedOnlyTilesWorked: 'the improved tiles it works',
};

/** The short label a counter prints beside its figure: "camps cleared". */
export function commissionCounterWords(goal: CommissionGoal): string {
  // A rank floor counts units that became that rank (Dominion batch D11).
  if (goal.kind === 'counted' && goal.rank !== undefined) return `units become ${rankName(goal.rank)}`;
  // The towns a scope admits, in the scope's words (Commerce batch T4). With
  // `every` (Devotion batch DV5) the figure is every town held, and nought
  // while one is left out, so the label says both.
  if (goal.kind === 'reached' && goal.figure === 'namedWorkHexes' && goal.work !== undefined) {
    return `hexes with ${indefinite(improvementDef(goal.work).name)} ${improvementDef(goal.work).name}`;
  }
  if (goal.kind === 'reached' && goal.figure === 'citiesAdmitted' && goal.admits !== undefined) {
    if (goal.every === true) return `cities, ${everyAdmittedWords(goal.admits)}`;
    return citiesAdmittedWords(goal.admits).many;
  }
  if (goal.kind === 'reached' && goal.figure === 'townsAtPopulation' && goal.populationAtLeast !== undefined) {
    return `towns with ${goal.populationAtLeast} or more citizens`;
  }
  // The floor on the town's wonders (Magisterial batch MG9, The Ideal City).
  if (
    goal.kind === 'reached' &&
    goal.figure === 'oneTownWorksWorked' &&
    goal.wondersAtLeast !== undefined &&
    goal.wondersAtLeast > 0
  ) {
    const wonders = goal.wondersAtLeast === 1 ? 'a wonder' : `${goal.wondersAtLeast} wonders`;
    return `great-person works worked by one city holding ${wonders}`;
  }
  return goal.kind === 'counted'
    ? COMMISSION_COUNTED_WORDS[goal.occasion].counter
    : COMMISSION_FIGURE_WORDS[goal.figure].counter;
}

/**
 * The card whose mark every lasting effect of a reward is scoped to, or
 * undefined. The Heartland (Expansionist batch E5) and Commission: The Ideal
 * City (Magisterial batch MG9) mark the town that met the goal and pay only
 * there, so their words can say "that city" in place of "every city marked
 * by" the card.
 */
function lastingMarkOf(lasting: readonly CardEffect[] | undefined): OrderId | undefined {
  if (lasting === undefined || lasting.length === 0) return undefined;
  let card: OrderId | undefined;
  for (const effect of lasting) {
    const scope = 'scope' in effect ? effect.scope : undefined;
    if (scope === undefined || scope.test !== 'markedBy') return undefined;
    if (card !== undefined && scope.card !== card) return undefined;
    card = scope.card;
  }
  return card;
}

/**
 * One reward line as phrases: "+60 production in your capital". `towns` is how
 * many towns the goal counts (Dominion batch D6), which decides whether a
 * reward read off them says "it" or "those cities". `markSaid` is true when a
 * lasting line of the same reward names the marked town itself, so the bare
 * "that city is marked" is not said as well.
 */
export function commissionRewardWords(reward: CommissionReward, towns = 1, markSaid = false): string[] {
  const out: string[] = [];
  if (reward.bead) out.push('a bead');
  if (reward.healAll) out.push('all your units heal fully');
  const one = towns <= 1;
  if (reward.eachTown === true && reward.yield !== undefined && reward.amount !== undefined) {
    // The Domesday Survey (Expansionist batch E5): each town from its own count.
    // Man the Walls (Dominion batch D11): a flat amount in the towns a scope
    // admits, "+30 production in every city with a garrison".
    const counted = reward.fromFigure === undefined ? undefined : TOWN_FIGURE_WORDS[reward.fromFigure];
    out.push(
      counted === undefined
        ? `${signed(reward.amount)} ${reward.yield} in ${reward.scope === undefined ? 'each city' : cityScopeWords(reward.scope)}`
        : `${reward.scope === undefined ? 'each city' : cityScopeWords(reward.scope)} gains ${reward.yield} equal to ${reward.amount} times ${counted}${reward.yield === 'production' ? ', toward what it is building' : ''}`,
    );
  } else if (reward.yield !== undefined && reward.amount !== undefined) {
    // The Great Instrument (Scientific batch S9): production toward the
    // Magnum Opus lands in the town raising it, not in the capital.
    const toOpus = reward.toOpus === true && reward.yield === 'production';
    const where = toOpus
      ? ' toward the Magnum Opus'
      : reward.yield === 'food' || reward.yield === 'production'
        ? ' in your capital'
        : '';
    if (reward.fromGoal === 'population') {
      // "culture equal to 23 times its population", "science equal to 10 times
      // those cities' total population" (Dominion batch D6).
      const noun = one ? 'its population' : "those cities' total population";
      out.push(`${reward.yield}${where} equal to ${reward.amount} times ${noun}`);
    } else if (reward.fromGoal === 'wonders') {
      out.push(`${signed(reward.amount)} ${reward.yield}${where} for each world wonder in ${one ? 'it' : 'them'}`);
    } else if (reward.fromFigure === undefined) {
      out.push(`${signed(reward.amount)} ${reward.yield}${where}`);
    } else {
      // "Its cost" when the production goes toward the very thing it measures.
      const noun =
        toOpus && reward.fromFigure === 'opusCost' ? 'its cost' : COMMISSION_FIGURE_WORDS[reward.fromFigure].noun;
      const share =
        reward.amount < 1 ? `${Math.round(reward.amount * 100)}% of` : `${reward.amount} times`;
      out.push(`${reward.yield}${where} equal to ${share} ${noun} at that moment`);
    }
  }
  if (reward.greatPerson !== undefined) {
    out.push(
      reward.greatPerson === 'any' ? 'a great person to call' : `a great ${reward.greatPerson} to call`,
    );
  }
  if (reward.unit !== undefined) {
    const what =
      reward.unit === 'bestMelee'
        ? grantedClassWords('melee')
        : `${indefinite(unitDef(reward.unit).name)} ${ref('unit', reward.unit, unitDef(reward.unit).name)}`;
    out.push(`${what}, trained in your capital free of upkeep`);
  }
  if (reward.timed !== undefined) {
    const said = describeEffects(reward.timed.effects, 'empire').map((clause) => clause.text);
    out.push(`for ${reward.timed.turns} turns, ${said.join(' and ')}`);
  }
  // Dominion batch D6: citizens, a building where the goal was met, and chairs.
  if (reward.citizens !== undefined && reward.citizens > 0) {
    const citizens = reward.citizens === 1 ? '+1 citizen' : `${signed(reward.citizens)} citizens`;
    const to = reward.citizensTo ?? 'capital';
    const where =
      to === 'capital'
        ? 'in your capital'
        : to === 'eachTown' ? 'in every town' : to.smallest === 1
          ? 'in your smallest city'
          : `in each of your ${to.smallest} smallest cities`;
    out.push(`${citizens} ${where}`);
  }
  if (reward.building !== undefined) {
    const name = buildingDef(reward.building).name;
    out.push(
      `a free ${ref('building', reward.building, name)} in ${one ? 'that city' : 'the last of those cities'}`,
    );
  }
  // A lasting reward is said without "for the rest of the game" since batch
  // DS8: the Commission keyword says that a lasting reward lasts. A timed
  // reward keeps its turns (above).
  if (reward.wildcardChairs !== undefined && reward.wildcardChairs > 0) {
    out.push(
      reward.wildcardChairs === 1
        ? 'one more Wildcard chair'
        : `${reward.wildcardChairs} more Wildcard chairs`,
    );
  }
  // Expansionist batch E5, The Heartland: the town is marked, and what the
  // mark brings holds for the rest of the game.
  const marked = one ? 'that city' : 'the last of those cities';
  if (reward.markTown === true && !markSaid) out.push(`${marked} is marked`);
  if (reward.lasting !== undefined && reward.lasting.length > 0) {
    const said = describeEffects(reward.lasting, 'empire').map((clause) => clause.text);
    const card = lastingMarkOf(reward.lasting);
    if (card === undefined) {
      out.push(said.join(' and '));
    } else {
      // Every line pays only in the marked town, so the town is named once:
      // "that city gains +25% culture, +25% science and +25% production"
      // (Commission: The Ideal City). A line that is not a yield in the town
      // keeps its own sentence, with the town named in it.
      const mark = ref('order', card, orderDef(card).name);
      const tail = ` in every city marked by ${mark}`;
      const gains: string[] = [];
      const rest: string[] = [];
      for (const text of said) {
        if (text.endsWith(tail)) gains.push(text.slice(0, -tail.length));
        else rest.push(text.split(`a city marked by ${mark}`).join(marked).split(`every city marked by ${mark}`).join(marked));
      }
      if (gains.length > 0) rest.push(`${marked} gains ${listWords(gains)}`);
      out.push(rest.join(', and '));
    }
  }
  // Commerce batch T4, The World's Fair.
  if (reward.postsInPartnerCapitals === true) {
    out.push('your trading post, established at once, in the capital of each empire your trade routes reach');
  }
  // Magisterial batch MG7, Commission: The Golden Bull. The row's note says
  // that the card waits while no such Doctrine can be offered.
  if (reward.doctrineOffer === true) out.push("a Doctrine draft of your government's tier");
  // Magisterial batch MG15, Commission: The Paradise Garden. The goal names
  // the work, so the reward says "that work".
  if (reward.claimWithin !== undefined && reward.claimWithin > 0) {
    const reach = reward.claimWithin === 1 ? 'beside that work' : `within ${reward.claimWithin} hexes of that work`;
    out.push(`every unowned hex ${reach} joins your nearest city`);
  }
  return out;
}

/**
 * A commission's whole reward as one phrase: the words `describeCommission`
 * prints after "Reward:". The Statecraft screen's commission slip prints the
 * reward apart from the goal, so it asks for this part alone.
 */
export function commissionRewardText(spec: CommissionSpec): string {
  // How many towns the goal counts, so a reward read off them names one or many.
  const counted = spec.goals.find((part) => part.kind === 'counted');
  const towns = counted?.count ?? 1;
  // A lasting line paid only in the marked town names that town itself.
  const markSaid = spec.reward.some((line) => lastingMarkOf(line.lasting) !== undefined);
  return spec.reward.flatMap((line) => commissionRewardWords(line, towns, markSaid)).join(', and ');
}

/** The draft, collection and commission panel all use the same goal and reward text. */
export function describeCommission(spec: CommissionSpec): CardClause[] {
  const goal = spec.goals.map(commissionGoalWords).join(' and ');
  return [{ text: `Goal: ${goal}. Reward: ${commissionRewardText(spec)}` }];
}
