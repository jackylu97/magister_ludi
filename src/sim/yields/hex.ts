/**
 * **The hex** — what one tile pays, and why (`docs/yields.md` step 2, and the
 * seven-step order stated inside it).
 *
 * The first layer of the sequence and the only self-contained one: a town bonus
 * cannot reach in here, which is what makes the order structural rather than
 * incidental. `explainTileYield` is the list, `foldTileLines` is its sum, and
 * `foldTile` is the pair asked together — the three verbs at the scale of one
 * hex (`readings.ts` states the vocabulary).
 *
 * Split out of `cities.ts` in batch E3b (`docs/flags.md` item pp,
 * `docs/audit/evaluations.md` §4b step 9: *files by layer, not by topic*). Not
 * one line of arithmetic moved — the parity fixtures are the gate — and the file
 * it came out of re-exports every name, so no import path anywhere had to
 * change.
 *
 * **The graph.** It imports `cities.ts` back for the ownership readings a
 * context is built from (`tileOwnerCityId`, `cityAt`, `ownedTiles`, the
 * resource clauses). That is a *function-level* cycle, the documented kind
 * (CLAUDE.md): nothing here runs at load, so whichever module is pulled in
 * first finishes fine, and `test/mapgen/moduleCycles.test.ts` loads every file
 * under `src/sim/**` as an entry to prove it. Nothing under `yields/` imports
 * `readings.ts` — the memos sit above this layer, never inside it.
 */

import { improvementFields } from '../improvementFields';
import { type BuildingId } from '../buildingData';
import { type Tile, neighborTiles, tileHex, tileIndex } from '../map';
import { type ImprovementId, improvementDef, improvementYield } from '../improvementData';
import { type ResourceId, resourceDef, resourceIsVisibleTo, resourceYield } from '../resourceData';
import { type CardId } from '../statecraftData';
import {
  type TileLine,
  cardTileLines,
  consecrationCardTileLines,
  followerCardTileLines,
  scopedCardTileLines,
  timedCityTileLines,
  tileConditionHolds,
  tileConditionReadsFold,
  tileConditionReadsThreshold,
} from '../statecraft/evaluator';
import { HEX_MARK_IDS, RULES } from '../rulesData';
// The ground facts (Expansionist batch E3; Dominion batch D7), straight from
// the evaluator rather than through the `statecraft.ts` index, so the build
// does not warn of a circular import between chunks.
import { type GroundFacts, cardCountsTownGround, groundFactsFor, townShelf } from '../statecraft/evaluator';
import { type City, type GameState, playerById } from '../state';
import {
  TERRAIN_DATA,
  TILE_YIELD_KEYS,
  type TileYield,
  emptyTileYield,
  featureDef,
  readTileYield,
  terrainDef,
} from '../terrainData';
import { type TechId, techDef } from '../techData';
import { resourceTileLines } from '../resourceEffects';
import { buildingIrrigates, buildingTileLines, buildingsIrrigate, rowTileLines } from '../buildingEffects';

// --- tiles ------------------------------------------------------------------

/**
 * What a tile pays, and *why* — CLAUDE.md's hard rule 5 made a function.
 *
 * `explainTileYield` returns an ordered list of contributions and `foldTile`
 * is the fold of that list. There is deliberately no second implementation: a
 * total computed beside the breakdown is a total that can disagree with the
 * explanation the interface prints, and the whole of Entry VIII is that a
 * preview cannot be allowed to lie.
 *
 * The order is the order the rules resolve in, and it is the one order this
 * chain is ever read in:
 *
 *     terrain base  →  feature override  →  hills override
 *                   →  resource add  →  improvement add  →  renewal adds
 *
 * Two kinds of entry and the fold treats them differently, which is what lets
 * one list carry two different algebras (see `terrainData.ts`, which has three):
 *
 *   `base` / `override`  **replace** the running total. That is Civ's rule for
 *                        the ground itself — a hill is a hill whatever grows on
 *                        it — and writing the feature down *even when a hill
 *                        overrides it* is the point: "Forest 1🌾1⚙, replaced by
 *                        Hills 0🌾2⚙" is the sentence a player needs, and the
 *                        fold reaches the same number either way.
 *   `add`                **sums**. A resource, an improvement and a renewal are
 *                        all things sitting *on* the ground rather than a
 *                        different kind of ground, which is what makes wheat
 *                        worth the same point of food wherever it lands.
 *
 * Workability is a separate question and is not touched here: a mountain with a
 * resource on it would still be unworkable, which is why `isWorkableTile` asks
 * the terrain and not the yield.
 *
 * The context, and who passes one
 * -------------------------------
 * Everything above the resource is a fact about the *tile*. The resource line
 * and the renewals are facts about the tile **and its owner** — Feudalism gives
 * freshwater farms a second food, and only to the empire that researched it —
 * so they need a player, and a function that took a whole `GameState` would drag
 * this module into an import cycle with `tech.ts` (which already depends on it).
 * `TileYieldContext` is therefore the minimum the evaluation actually needs: the
 * technologies held.
 *
 * `explainTileYield(tile)` with no context is the **omniscient** answer: every
 * line the ground could ever pay, to nobody in particular. That is the right
 * call for anything asking about *ground* rather than about an empire — the
 * mapgen page's start scorer, a report over a board with no players on it — and
 * it is emphatically the wrong call for a tile somebody owns. Who passes what is
 * written down in the `yieldContextFor` docblock, because a call site that
 * quietly stopped passing one would over-report a hidden seam and under-report a
 * renewal, and nothing would fail.
 *
 * The reveal gate
 * ---------------
 * A resource pays **only an empire that can be told it is there**
 * (`resourceIsVisibleTo`, the same rule `isResourceVisible` and `openedResource`
 * ask). Iron in the ground is worth nothing to a people with no word for iron;
 * the turn Bronze Working lands, the hammer appears — in the breakdown, in the
 * citizen's score, in the city panel and on the tile's own props, all together,
 * because all four derive from this one line rather than from a flag anybody has
 * to remember to set.
 *
 * This reverses the v1 reading, which paid the yield and hid only the *label* on
 * the grounds that a hidden number would be a lie the panel has to keep telling.
 * The ratified reading is that the number was the lie: a player who cannot see
 * why a hill is worth three hammers cannot plan around it, and "the tile got
 * better the moment you learnt what was on it" is the sentence a discovery is
 * supposed to earn. Nothing is stored and no flag is set — the reveal is derived
 * every time the yield is asked, exactly as `openedResource`'s first clause is.
 *
 * Since Dominion batch D12 the lines in `ctx.lines` keep the same gate. Their
 * resource tests (`hasResource`, `resourceKind`, `resource`) read the
 * technologies on `ctx.ground` (`GroundFacts.techs`, set by `groundFactsFor`),
 * so a card, a building or a belief pays on a resource from the same turn the
 * resource's own yield appears, and not before.
 */
type TileYieldKind = 'base' | 'override' | 'add';

export interface TileYieldContribution extends TileYield {
  /** Display label: the terrain, the feature, the resource, the tech. */
  source: string;
  kind: TileYieldKind;
  /**
   * The card that put this line on the hex, when one did (`TileLine.card`) —
   * absent for the ground, the seam, the works, a renewal and a resource's own
   * line, which is to say for most of the list most of the time.
   *
   * Nothing in the simulation reads it: the fold does not care who wrote a line
   * and no rule branches on it. It is here for the **Ledger**, which has to say
   * whose slice a figure belongs in, and which was crediting every card that
   * pays on ground — the later Order pools' whole idiom — to *the land*
   * (`docs/flags.md`, ruling jj). A breakdown line that knows its card is the
   * only way a hex's yield can be split by who earned it, and it is the same
   * answer `CityYieldPercent.card` gives one fold up.
   */
  card?: CardId;
  resource?: ResourceId;
}

/**
 * What an evaluation needs to know about the player whose tile this is.
 *
 * Deliberately not a `Player` and not a `GameState`: the only player-dependent
 * term in the whole chain is "does this empire hold the technology", so that is
 * the only thing the context carries. Anything richer would be a second reason
 * for this module to know about research.
 */
export interface TileYieldContext {
  neighbourGifts?: (tile: Tile) => readonly ImprovementId[] | undefined;
  /** Technologies the owning player holds. `Player.techsResearched`. */
  techs: readonly TechId[];
  /**
   * What this empire's **law, holdings and works** pay on a hex, already
   * resolved into `{ source, condition, bag }` lines (`TileLine` in
   * `statecraft.ts`).
   *
   * The *answer* rather than the question, and that is what keeps this chain
   * what it is: `explainTileYield` knows about a tile and a context and nothing
   * else — no `GameState`, no player id, no card table — so a line has to arrive
   * pre-resolved or the whole module would have to grow a second reason to know
   * about empires. Absent for a context-less (omniscient) evaluation and for an
   * empire whose law, holdings and works say nothing about ground, which is most
   * of them.
   *
   * **One list, five producers**, and the chain cannot tell them apart:
   *
   *   · a Statecraft card's **unscoped** hex `pays` (`cardTileLines`) — the
   *     empire's law, worth the same on every hex it owns;
   *   · a luxury's `improvementYields` (`resourceTileLines`) — what a held seam
   *     is worth to every hex of a kind, tyrian's boats and whales';
   *   · a building's `tileYields` (`buildingTileLines`) — the granary's food on
   *     water, and the first of them that is a fact about *one city*, which is
   *     why `cityContext` adds it and `yieldContextFor` cannot;
   *   · a card's **scoped** hex `pays` (`scopedCardTileLines`) — Petra's desert
   *     and the Hanging Gardens' irrigated farms, which are the same fact about
   *     one city said by a card instead of by a building. A row counted by the
   *     town working the hex lands here too (batch DT13, The Hydraulic Empire);
   *   · a **follower belief's** hex `pays` (`followerCardTileLines`) — Harvest
   *     Blessing's food on the farms of a city that follows, and the only
   *     producer whose card may belong to another empire entirely;
   *   · a **consecration's** hex `pays` (`consecrationCardTileLines`) — the
   *     Green Cathedral's faith on the wild ground of the town whose cathedral
   *     was dedicated to the old gods.
   *
   * A seventh producer joins by appending to this list. It was `cards` alone
   * until Entry XXVII; folding the other two into the same channel rather than
   * giving each its own field is what keeps `explainTileYield`'s last clause one
   * loop instead of three.
   */
  lines?: readonly TileLine[];
  /**
   * The **working city vouches for this hex's water** — a Cistern in the town
   * square, standing in for the river a farm out in the fields does not have
   * (`BuildingDef.irrigates`).
   *
   * A fact about *one town* and therefore added only by `cityContext`, exactly
   * as its buildings' tile lines are: an empire-wide context has no town to ask,
   * and a hex nobody works is dry. Read in **one place** — the renewal clause
   * below that asks a farm whether it stands on fresh water — and nowhere else:
   * `Tile.freshwater` is untouched, so the improvement gate, the card scopes and
   * the fight's own `freshwater` condition all go on reading the ground.
   */
  irrigates?: boolean;
  /**
   * **The six hexes touching a given one** — the ring `TileCondition`'s
   * `beside` asks about (D2a: Market Gardens' farms beside a road, The Sculpted
   * Landscape's fields beside a master's work).
   *
   * A **closure rather than a map**, and that is what keeps this chain what it
   * is: `explainTileYield` knows about a tile and a context and nothing else —
   * no `GameState`, no board — so the answer arrives pre-resolved exactly as
   * `lines` does. `yieldContextFor` is the one place it is built, because that
   * is the one place with a board in hand, and every context downstream of it
   * (`cityContext`, the bot's what-ifs) carries it by the spread that copies
   * the rest.
   *
   * Absent for a context-less (omniscient) evaluation and for the callers that
   * hold a bare tile, and a condition that asks the ring with nothing to ask
   * answers **no** — `TileCondition`'s `yields` bargain, taken for its reason.
   * Called lazily and once per hex, by the one arm that wants it.
   */
  neighbours?: (tile: Tile) => readonly Tile[];
  /**
   * **The turn it is** — the clock `TileCondition`'s `standingSince` measures a
   * work's age against (batch D2d, the age stamp; The Old Academy's ivy).
   *
   * `neighbours`' companion and here for its reason exactly: `explainTileYield`
   * knows about a tile and a context and nothing else, and a hex carries an
   * absolute stamp (`Tile.improvedOn`) with nothing to subtract it from. So the
   * one place with a `GameState` in hand (`yieldContextFor`) puts the turn in the
   * context, and every context downstream carries it by the spread that copies
   * the rest.
   *
   * A **number rather than a closure**, unlike the ring: reading `state.turn` is
   * free and the laziness the ring buys would be laziness about nothing.
   *
   * Absent for a context-less (omniscient) evaluation, and a condition that asks
   * the date with no clock answers **no** — `yields`' and `neighbours`' bargain,
   * taken for their reason.
   */
  turn?: number;
  /**
   * **What the board says about a hex that the tile alone cannot**
   * (Expansionist batch E3; Dominion batch D7): the empire asking, its farm
   * water, which town centres hold a world wonder, and where its fortified
   * military units stand. See `GroundFacts` (`statecraft/evaluator.ts`).
   *
   * Built once by `yieldContextFor`, the one place with a board in hand, and
   * carried downstream by the spread that copies the rest. Read in two places
   * here: the Irrigation renewal, which a farm the law waters earns as if it
   * stood on fresh water, and every card line's tile test. Absent for a
   * context-less evaluation, which reads the map's own water and finds no
   * fortified unit.
   */
  ground?: GroundFacts;
}

/**
 * The context for a player, or `undefined` when there is no such player.
 *
 * **The call-site register**, kept here because a list of who passes a context
 * is only useful where somebody will read it. Two technologies now ride on it —
 * the renewals and the reveal gate (see `explainTileYield`) — so the rule for
 * new call sites is one line: **an owned tile is always evaluated with its
 * owner's context.** A tile nobody owns, and no seat is asking on behalf of, is
 * the only thing that may go without.
 *
 *   · `assignCitizens`, `foldCentre`, `foldCity`, `bestExpansionTile` — all
 *     pass the *city owner's* context, through `cityContext`. Those four are the
 *     simulation banking and spending real yields: a citizen that ignored a
 *     renewal would be sent to the wrong tile the turn Feudalism landed, and one
 *     that counted an unrevealed seam would be sent to a hill that pays nothing.
 *   · the hover readout (`tileReadout.ts`) prices through `tileContextAt`:
 *     inside a city's territory, that CITY's own context (so a lighthouse's
 *     food on water prints where the citizen is paid — 2026-09-03); on wild
 *     ground, the **local seat's** context, because the question is "what
 *     would a city of mine collect here" — and a hover card that priced ore
 *     the seat cannot name would give away what the reveal gate hides.
 *   · the yield glyphs (`lens3d.ts`) pass `LensView.playerId`, the seat the lens
 *     is drawn for, so the board and the hover card agree.
 *   · the improvement preview (`improvementYieldDelta`) takes an optional one,
 *     and the bot's improvement plan passes `tileContextAt` (the owning
 *     town's). The worker sheet and a great person's work preview read
 *     `explainImprovementPreview` (`improvements.ts`) instead, which asks
 *     `tileContextAt` itself, once on the real board and once on a ghost board
 *     with the work in place (batch W1), so a follower belief, a scoped Order
 *     and a rite are in the figure.
 *   · the citizen *score* used by the border chooser and the assigner is the
 *     fold of the same contextual list, so "grow toward land you would work"
 *     survives a renewal and does not chase a seam nobody has heard of.
 *   · **Deliberately context-less**, and the whole of that list: the start-site
 *     scorer (`startPositions.ts`), which runs during generation before any
 *     player has a technology or a tile, and tests asking about bare ground.
 *     Both are the omniscient reading, which is what "no context" means.
 */
export function yieldContextFor(
  state: GameState,
  playerId: number,
): TileYieldContext | undefined {
  const player = playerById(state, playerId);
  if (!player) return undefined;
  const ctx: TileYieldContext = { techs: player.techsResearched };
  // Written only when there is something in it, so an empire whose law and
  // holdings say nothing about ground builds a context byte-identical to the one
  // this returned before Statecraft existed — and a sweep of twenty hexes asks
  // both tables once, here, rather than once per tile.
  const lines = [...cardTileLines(state, playerId), ...resourceTileLines(state, playerId)];
  if (lines.length > 0) ctx.lines = lines;
  // **The ring, as a closure** — the one place in the chain that has a board to
  // close over. Written whatever the law says, because a building's and a
  // luxury's tile lines join the list downstream (`cityContext`) and a context
  // that carried the ring only when a *card* had already spoken would answer the
  // same question two ways. It costs one function reference and is never called
  // unless a condition asks the neighbours. See `TileYieldContext.neighbours`.
  const gifts = improvementFields(state).gifts;
  if (gifts) ctx.neighbourGifts = tile => gifts[tileIndex(state.map, tile.col, tile.row)];
  ctx.neighbours = (tile) => neighborTiles(state.map, tileHex(tile));
  // **The clock, for the one condition that asks a date** — written whatever the
  // law says, for the ring's reason exactly: a fact about the world does not
  // wait for a card to have already spoken.
  ctx.turn = state.turn;
  // **The board's answers** (Expansionist batch E3; Dominion batch D7), for
  // the ring's reason too: the farm water, the wonder towns, who is asking and
  // where this empire's fortified military units stand.
  ctx.ground = groundFactsFor(state, playerId);
  return ctx;
}

/**
 * The context of the player who owns a city, **plus what that city's own
 * buildings pay on its ground**. Never undefined in practice.
 *
 * The one place the two scales meet. Everything `yieldContextFor` resolves is a
 * fact about the *empire* and is the same in every town; a granary is a fact
 * about *this* town, so it can only be added by whoever has a city in hand — and
 * that is exactly the four callers in the register that pass a city's context
 * (`assignCitizens`, `foldCentre`, `foldCity`, `bestExpansionTile`). A hex
 * outside anybody's borders has no granary to ask about, which is why the empire
 * context is the honest answer for the hover card and the lens.
 *
 * Exported for the **ghost** that reads it twice (`cardImpact.ts`): a card's
 * stamp diffs what the worked hexes pay under this empire's law and under a
 * shallow copy of it, and there is no honest way to ask that question without
 * the very context the town's own yields are read through.
 *
 * `hypothetical` is `foldCity`' preview hook, carried this far in for one
 * reason: a building's worth may be entirely a line on the ground. The what-if
 * used to hand its candidate to `explainCityBuildings` and stop there, so a
 * lighthouse — which pays *nothing* flat and +1🌾 on every coastal hex the town
 * works — appraised at zero and the bot never built one (2026-09-04). It reaches
 * `buildingTileLines` and the counted rows of `scopedCardTileLines` (batch DT13,
 * The Hydraulic Empire pays per public work in the town), the two producers
 * that read *this* town's shelves. The empire's holdings and its faith are unmoved
 * by a building that does not exist yet, and an empty list is byte-for-byte the
 * reading every real caller had before.
 */
export function cityContext(
  state: GameState,
  city: City,
  hypothetical: readonly BuildingId[] = [],
): TileYieldContext | undefined {
  const ctx = yieldContextFor(state, city.ownerId);
  if (!ctx) return undefined;
  // Five producers are facts about *this town* rather than about the empire,
  // and none can be added by anybody without a city in hand: its buildings' tile
  // lines (the granary's food on water, Entry XXVII), its **live rites** (Rite
  // of Plenty's gold on its own worked seams, Entry XXVIII), the **scoped**
  // card lines (Petra's desert, the Hanging Gardens' irrigated farms — a
  // hex `pays` whose `scope` names which towns it lands in), and the **faith
  // this town follows** (Harvest Blessing's food on the farms of a following
  // city — the 2026-08-28 ruling, and the one producer whose card belongs to
  // somebody else's empire), and its **consecration** (the Green Cathedral's
  // faith and culture on wild ground — a fact about one cathedral in one town).
  // Appended in that order, and the tile chain still cannot tell any producer
  // from another.
  //
  // The town's buildings are what it holds (`townShelf`, Expansionist batch
  // E12): what it built, and what a card says it holds.
  const shelf = townShelf(state, city);
  const own = [
    ...buildingTileLines(shelf, ctx.techs, hypothetical),
    ...timedCityTileLines(state, city),
    ...scopedCardTileLines(state, city, hypothetical),
    ...followerCardTileLines(state, city),
    ...consecrationCardTileLines(state, city),
  ];
  // The Cistern, and the sixth fact about *this town* the chain needs: whether a
  // building of its own irrigates the fields it works. The candidate is included,
  // so a build list pricing a Cistern sees the farms it would water — which is
  // `hypothetical`'s whole reason to be carried this far in.
  const irrigates = buildingsIrrigate([...shelf.buildings, ...hypothetical]);
  if (own.length === 0 && !irrigates) return ctx;
  const next: TileYieldContext = { ...ctx };
  if (own.length > 0) next.lines = [...(ctx.lines ?? []), ...own];
  if (irrigates) next.irrigates = true;
  return next;
}

/**
 * **Could these candidate buildings change what this town's ground pays?**
 * `false` means that `cityContext(state, city, hypothetical)` holds the same
 * lines and the same water as `cityContext(state, city)`, so every hex the town
 * works pays the same with them as without them (batch BPS).
 *
 * It asks the three places `cityContext` reads `hypothetical`, and nothing else
 * reads it there:
 *
 *   - `buildingTileLines`: a candidate can add lines only if its own row puts a
 *     tile line on the ground under the owner's techs (`rowTileLines`). A row
 *     with none adds nothing, whether or not the town already holds it;
 *   - `buildingsIrrigate`: a candidate can water the fields only if its row
 *     irrigates (`buildingIrrigates`);
 *   - the counted rows of `scopedCardTileLines`: a candidate may raise a count.
 *     This asks only whether such a row is live (`cardCountsTownGround`).
 *
 * Each question is asked of the candidate's row and never of the town, so the
 * function reads no town's buildings (the register in
 * `test/sim/decks/expansionistCura.test.ts`). The cost of that is a `true` in
 * two cases where the ground would in fact not change: a candidate the town
 * already holds, and a second source of water. `true` only means that the hexes
 * are walked, so a cautious answer is always safe. The candidates are asked one
 * at a time, because each adds its own lines and nothing else.
 *
 * `explainCity` asks it when a what-if caller hands in the town's plain reading,
 * so that the hexes are not walked again for a building that cannot touch them.
 */
export function candidateReachesGround(
  state: GameState,
  city: City,
  hypothetical: readonly BuildingId[],
): boolean {
  if (hypothetical.length === 0) return false;
  const player = playerById(state, city.ownerId);
  // No owner means no context with or without the candidates.
  if (player === undefined) return false;
  for (const id of hypothetical) {
    if (buildingIrrigates(id)) return true;
    if (rowTileLines(id, player.techsResearched).length > 0) return true;
  }
  return cardCountsTownGround(state, city.ownerId);
}

/** One entry of the breakdown. No spread, because this is the hottest list we build. */
function entryOf(source: string, kind: TileYieldKind, bag: TileYield): TileYieldContribution {
  return {
    source,
    kind,
    food: bag.food,
    production: bag.production,
    gold: bag.gold,
    science: bag.science,
    culture: bag.culture,
    faith: bag.faith,
  };
}

/**
 * A context's lines, sorted once by what `explainTileYield` does with each, and in
 * `ctx.lines` order within each list. A town has a few dozen lines and asks about a
 * few dozen hexes, and each hex used to walk all the lines five times to find the
 * ones each pass wanted.
 */
interface TileLinePlan {
  /** The lines that ask nothing of the fold so far. */
  plain: readonly TileLine[];
  /** The lines whose condition reads the fold so far (`tileConditionReadsFold`). */
  asking: readonly TileLine[];
  /** Lines that check a stated threshold after the other additives have landed. */
  thresholds: readonly TileLine[];
  /** The lines carrying a share of the works or of the ground. */
  shares: readonly TileLine[];
  /** The lines carrying a share of everything the hex pays. */
  whole: readonly TileLine[];
  /** The lines that pay a share of one voice of the hex as another. */
  converts: readonly TileLine[];
}

/**
 * Keyed on the array, so a plan lives as long as its context's list does. Nothing
 * writes a line or a list after a context is built, and that is what would make a
 * plan wrong. Each context builds its own list, so a plan never outlives a reading.
 */
const TILE_LINE_PLANS = new WeakMap<readonly TileLine[], TileLinePlan>();
const NO_LINES: TileLinePlan = { plain: [], asking: [], thresholds: [], shares: [], whole: [], converts: [] };
const WHOLE_PASSES = [false, true] as const;
const NO_PASSES = [] as const;

function linePlanOf(lines: readonly TileLine[] | undefined): TileLinePlan {
  if (lines === undefined) return NO_LINES;
  let plan = TILE_LINE_PLANS.get(lines);
  if (plan === undefined) {
    const plain: TileLine[] = [];
    const asking: TileLine[] = [];
    const thresholds: TileLine[] = [];
    for (const line of lines) {
      if (!tileConditionReadsFold(line.on)) plain.push(line);
      else if (tileConditionReadsThreshold(line.on)) thresholds.push(line);
      else asking.push(line);
    }
    plan = {
      plain,
      asking,
      thresholds,
      shares: lines.filter((line) => (line.percent ?? 0) !== 0 || (line.basePercent ?? 0) !== 0),
      whole: lines.filter((line) => (line.wholePercent ?? 0) !== 0),
      converts: lines.filter((line) => line.convert !== undefined),
    };
    TILE_LINE_PLANS.set(lines, plan);
  }
  return plan;
}

/**
 * The ordered breakdown of one tile's yield. See the docblock above for the
 * order and for what each `kind` means to the fold.
 */
export function explainTileYield(
  tile: Tile,
  ctx?: TileYieldContext,
  stopBefore?: 'yieldThresholds',
): TileYieldContribution[] {
  const list: TileYieldContribution[] = [];

  const terrain = terrainDef(tile.terrain);
  list.push(entryOf(terrain.name, 'base', readTileYield(terrain.yield)));

  // **The hill first, the canopy over it** (user, 2026-08-27: "if jungle or
  // forest is on a hills tile, the jungle/forest yield should take precedence").
  //
  // Two overrides can land on one hex and only the *last* one written survives
  // the fold, so their order is the rule and not a detail of this loop. The
  // canopy wins because it is the more specific fact about what a citizen
  // actually does there: a forested hill is worked by foresters, and the hill's
  // own 0🌾/2⚙ was quietly turning every jungle hill into a mine. The hills line
  // is still written down — it is about to be overridden, the fold reaches the
  // same number either way, and the *list* is the explanation of why.
  if (tile.hills) {
    const hills = TERRAIN_DATA.hills;
    list.push(entryOf(hills.name, 'override', readTileYield(hills.yieldOverride)));
  }

  const feature = featureDef(tile.feature);
  const override = feature.yieldOverride;
  if (override !== null) {
    list.push(entryOf(feature.name, 'override', readTileYield(override)));
  }

  // **Drained ground** (The Polders, Expansionist batch E4): a work that yields
  // as other ground replaces the hex's own yield with that ground's. It comes
  // after the terrain and the canopy and before the seam, so a resource still
  // adds, and the hex stays water for every other rule (the triage's reading
  // 32).
  const drained = tile.improvement === undefined ? undefined : improvementDef(tile.improvement);
  if (drained?.yieldsAs !== undefined) {
    const ground = terrainDef(drained.yieldsAs.terrain);
    list.push(entryOf(`${drained.name}: ${ground.name}`, 'override', readTileYield(ground.yield)));
  }

  // The resource, and only for an empire that has a word for it. A seam this
  // player cannot be *told* about pays nothing — see "The reveal gate" above —
  // and a context-less evaluation is the omniscient one, which is why the test
  // is on `ctx` rather than on a player id that might be missing.
  if (tile.resource !== undefined && (!ctx || resourceIsVisibleTo(tile.resource, ctx.techs))) {
    list.push(entryOf(resourceDef(tile.resource).name, 'add', resourceYield(tile.resource)));
  }

  // **The ring of six, taken once and only if asked** (`TileCondition`'s
  // `beside`). The same bargain as the reading above it: the context hands in
  // how to get it, the one arm that wants it is the only thing that calls, and a
  // context with no board behind it leaves the thunk absent so the condition
  // answers no. Memoised per hex, because a card that dresses farms beside roads
  // is asked of every line on every tile of every town.
  let ring: readonly Tile[] | undefined;
  const near = ctx?.neighbours;
  const besideThunk =
    near === undefined ? undefined : (): readonly Tile[] => (ring ??= near(tile));

  const improvement = tile.improvement;
  // Where the works' own entries begin, so a card that raises *them* by a
  // percentage can be paid off exactly what they pay and nothing else. See the
  // percentage pass at the foot of this function.
  const worksFrom = list.length;
  // **A mountain that is a manufactory** (The High Towns, 2026-12-27): the row's
  // yield and its renewals, each a line under the card's name. The lines stand
  // among the works, so a card that raises a manufactory's yields raises them.
  const mountain = tile.terrain === 'mountain' ? ctx?.ground?.mountainWork : undefined;
  if (mountain !== undefined && improvement === undefined) {
    const def = improvementDef(mountain.improvement);
    const source = `${mountain.source} · ${def.name}`;
    list.push({ ...entryOf(source, 'add', improvementYield(mountain.improvement)), card: mountain.card });
    for (const upgrade of def.upgrades ?? []) {
      if (!ctx!.techs.includes(upgrade.tech)) continue;
      list.push({ ...entryOf(`${source} · ${techDef(upgrade.tech).name}`, 'add', readTileYield(upgrade.add)), card: mountain.card });
    }
  }
  if (improvement !== undefined) {
    const def = improvementDef(improvement);
    // **A work that yields as another** (The Polders, Expansionist batch E4)
    // pays that row's yield and those of its renewals that need no fresh water.
    // Every other row pays its own.
    const paysAs = def.yieldsAs?.improvement ?? improvement;
    const works = improvementYield(paysAs);
    // **A work that copies the hexes around it** (The Keeps, Expansionist batch
    // E4): what each of them pays, read with this hex's own context, is added
    // to the work's line (the triage's reading 31). `GroundFacts.copiedHexes`
    // finds them, and never another work that copies, so the fold never reads
    // itself. A context-less reading copies nothing.
    if (def.copiesNeighbours === true) {
      for (const next of ctx?.ground?.copiedHexes?.(tile) ?? []) {
        const theirs = foldTile(next, ctx);
        for (const voice of TILE_YIELD_KEYS) works[voice] += theirs[voice];
      }
    }
    list.push(entryOf(def.name, 'add', works));
    if (def.perNeighbour && besideThunk) {
      const { on, yields } = def.perNeighbour;
      let count = 0;
      for (const next of besideThunk()) {
        if (tileConditionHolds(next, on, undefined, undefined, ctx?.turn, ctx?.ground)) count++;
      }
      if (count) {
        const bonus = emptyTileYield();
        for (const key of TILE_YIELD_KEYS) bonus[key] = count * (yields[key] ?? 0);
        list.push(entryOf(`${def.name} · neighbouring tiles`, 'add', bonus));
      }
    }
    // The renewals, each its own entry, and only for an empire that has earned
    // them. Walked in the table's own order so two renewals on one improvement
    // always read in the same order (design ledger, Entry I).
    for (const upgrade of improvementDef(paysAs).upgrades ?? []) {
      if (!ctx || !ctx.techs.includes(upgrade.tech)) continue;
      // A row that yields as another takes none of its wet renewals.
      if (def.yieldsAs !== undefined && upgrade.requiresFreshwater === true) continue;
      // **Or the town that works this hex waters it** — the Cistern
      // (`TileYieldContext.irrigates`). The one place a building answers for the
      // ground, and it is a *clause on this condition* rather than a second kind
      // of water: `Tile.freshwater` is what the map says, and this is a town
      // saying it will carry the water out to the fields. A hex evaluated with
      // no context at all is the omniscient reading and has no town to ask.
      //
      // **Or the farm counts as watered** (a Qanat beside it, or The Water
      // Courts, Expansionist batch E3): `GroundFacts.watered`, the same answer
      // the cards' own `freshwater` test reads.
      if (
        upgrade.requiresFreshwater &&
        !tile.freshwater &&
        ctx?.irrigates !== true &&
        ctx?.ground?.watered?.(tile) !== true
      ) {
        continue;
      }
      list.push(entryOf(techDef(upgrade.tech).name, 'add', readTileYield(upgrade.add)));
    }
  }
  const worksTo = list.length;
  const gifts = ctx?.neighbourGifts?.(tile);
  if (gifts) {
    for (const source of gifts) {
      const def = improvementDef(source);
      const gift = def.givesNeighbours!;
      if (tileConditionHolds(tile, gift.on, undefined, undefined, ctx?.turn, ctx?.ground)) {
        list.push(entryOf(def.name, 'add', { ...emptyTileYield(), ...gift.yields }));
      }
    }
  }

  // **The lasting marks** (Expansionist batch E3: The Raising of the Land, The
  // Coming of the Water), after the works and outside their bracket: a mark is
  // a fact about the ground, and a share of the works is a share of what the
  // improvement pays. Each mark pays while its own condition holds
  // (`rules.improvements.hexMarks`), whoever owns or works the hex, so a
  // context-less evaluation pays it too. The table's order, so two marks always
  // read in the same order.
  const marks = tile.marks;
  if (marks !== undefined) {
    for (const mark of HEX_MARK_IDS) {
      if (!marks.includes(mark)) continue;
      const rule = RULES.improvements.hexMarks[mark];
      if (!tileConditionHolds(tile, rule.while)) continue;
      list.push(entryOf(rule.name, 'add', readTileYield(rule.yields)));
    }
  }

  // **What the hex has been reckoned to pay so far**, for the one condition that
  // asks about worth rather than about substance (`TileCondition`'s `yields`,
  // The Gilded Court's hexes that yield gold). It is the fold of the entries
  // above — the ground, the seam, the works — through the *one* fold there is,
  // so "yields gold" means here exactly what the hover card says the hex pays
  // and no second reading of the ground comes into existence (rule 5).
  //
  // Computed **lazily and once**: this function is asked millions of times a
  // turn and the overwhelming majority of games hold no card that asks, so the
  // reading is taken on the first condition that wants it and never otherwise.
  let paid: TileYield | undefined;
  const paidSoFar = (): TileYield => (paid ??= foldTileLines(list));



  // The empire's law, holdings and works, last, and as ordinary `add` entries:
  // Common Granary's food on a resource hex, a granary's food on water, tyrian's
  // culture on a fishing boat — each a line in this breakdown exactly as the
  // improvement's is, so the hover card, the citizen's score, the city panel and
  // the banked total all learn about them from one place (rule 5). Nothing here
  // asks *which* of the three a line came from — the context already resolved
  // that, and that is the whole reason there is one list rather than three.
  //
  // One card can speak twice about one hex — Winter Mother pays +1 food on any
  // tundra tile *and* +1 faith on a wooded one, so a tundra forest satisfies
  // both of her hex `pays` lines. The player reads one name and expects one
  // line under it, so lines that share a `source` are merged into a single
  // entry, summed, at the position of that source's **first** appearance —
  // order of first appearance in `ctx.lines`, the same determinism rule as
  // everywhere else in this fold. `sourceIndex` is only an index back into
  // `list`; nothing ever iterates it for output, so a `Map`'s own iteration
  // order never governs an outcome. `TileYieldContribution` carries no `on` /
  // condition field for display — only `source` names the line — so a merge of
  // lines with different conditions loses nothing: there was never a condition
  // to pick between in the first place.
  // **Ea-nāṣir's rule** (the user, 2026-09-03: "it should never go below zero
  // or subtract yields from the tile"): a card line's NEGATIVE voice reaches
  // only what the hex's works pay — the mine's own hammer may be taken back,
  // the hill's and the seam's never, and no voice of the hex drops below its
  // wild reading. Clamped per incoming line against what the works still have
  // (several taking-back lines share one bag), so the breakdown stays the fold
  // of what it prints.
  let worksLeft: TileYield | undefined;
  const worksRemaining = (): TileYield =>
    (worksLeft ??= foldTileLines(list.slice(worksFrom, worksTo)));
  const clampTakeBack = (voice: (typeof TILE_YIELD_KEYS)[number], amount: number): number => {
    if (amount >= 0) return amount;
    const bag = worksRemaining();
    const allowed = Math.max(0, bag[voice]);
    const taken = Math.min(-amount, allowed);
    bag[voice] -= taken;
    // `0`, never `-0` — a ledger entry is compared byte-for-byte in replays.
    return taken === 0 ? 0 : -taken;
  };

  const sourceIndex = new Map<string, number>();
  const plan = linePlanOf(ctx?.lines);
  const pushLine = (line: TileLine, paid = paidSoFar): void => {
    if (!tileConditionHolds(tile, line.on, paid, besideThunk, ctx?.turn, ctx?.ground)) return;
    // A line that is **only** a percentage carries no bag at all (The
    // Commonwealth's works). It is paid by the pass at the foot of this
    // function, and a zero-in-every-voice entry pushed here would be a row in
    // the hover that explains nothing — the same reading `paysSomething` takes
    // of a card's city yields one ledger over.
    if (!TILE_YIELD_KEYS.some((voice) => line[voice] !== 0)) return;
    // **Once for every peak beside the hex** — Pachacuti's farms
    // (`TileLine.perAdjacentMountain`). A multiplier on the line's own bag and
    // the only thing in this fold that is, which is what keeps it one labelled
    // entry: a hex with three mountains around it reads "+3🌾, Pachacuti"
    // rather than three rows a player has to add up. The count is the ground's
    // own baked mark, the same number `adjacentMountain` asks presence of, so
    // the condition that let the line through and the helping it is paid cannot
    // disagree. Nought peaks is nought food and the line says nothing at all —
    // though `adjacentMountain` will normally have refused it one line above.
    let helpings = line.perAdjacentMountain === true ? (tile.mountainsBeside ?? 0) : 1;
    // **And once for every neighbour that answers** — The Woodland Edge's works
    // beside a wood (`TileLine.perNeighbour`). The peaks' multiplier one field
    // over, and the ring is the very thunk `beside` is answered through, so a
    // card that *admits* a hex for standing next to a wood and a card that
    // *pays* it per wood are walking one list of six. Memoised per hex, and
    // never supplied to the neighbour's own reading — the reach is one step,
    // exactly as `beside` states. A caller with no ring pays nothing, which is
    // that condition's own bargain: nothing may promise a helping the board
    // cannot confirm.
    const ringRule = line.perNeighbour;
    if (ringRule !== undefined) {
      if (besideThunk === undefined) return;
      let beside = 0;
      for (const neighbour of besideThunk()) {
        if (tileConditionHolds(neighbour, ringRule, undefined, undefined, ctx?.turn, ctx?.ground)) {
          beside += 1;
        }
      }
      // **So many neighbours buy one helping** (`TileLine.perNeighbourPer`,
      // batch C2 — Mining Districts' *"for every two adjacent mines"*). The
      // division floors and comes before the ceiling, which is the counted
      // `pays` basis' own order: a divisor says how much of the thing makes a
      // helping and a ceiling says how many helpings ever pay.
      const per = line.perNeighbourPer;
      const servings = per === undefined || per <= 1 ? beside : Math.floor(beside / per);
      const cap = line.perNeighbourMax;
      helpings *= cap === undefined ? servings : Math.min(servings, cap);
    }
    if (line.perStandingTurns !== undefined) {
      const age = tile.improvedOn === undefined || ctx?.turn === undefined ? 0 : Math.max(0, ctx.turn - tile.improvedOn);
      helpings *= Math.floor(age * (ctx?.ground?.workAgeFactor ?? 1) / Math.max(1, line.perStandingTurns));
    }
    if (helpings === 0) return;
    const clamped = {
      food: clampTakeBack('food', line.food * helpings),
      production: clampTakeBack('production', line.production * helpings),
      gold: clampTakeBack('gold', line.gold * helpings),
      science: clampTakeBack('science', line.science * helpings),
      culture: clampTakeBack('culture', line.culture * helpings),
      faith: clampTakeBack('faith', line.faith * helpings),
    };
    if (line.ownYieldOnly) {
      const work = improvement ?? mountain?.improvement;
      const native = work === undefined ? emptyTileYield() : improvementYield(work);
      for (const voice of TILE_YIELD_KEYS) {
        if (native[voice] <= 0) clamped[voice] = 0;
      }
    }
    // A taking-back line whose whole bag was already empty says nothing.
    if (!TILE_YIELD_KEYS.some((voice) => clamped[voice] !== 0)) return;
    const existingAt = sourceIndex.get(line.source);
    if (existingAt !== undefined) {
      const merged = list[existingAt];
      merged.food += clamped.food;
      merged.production += clamped.production;
      merged.gold += clamped.gold;
      merged.science += clamped.science;
      merged.culture += clamped.culture;
      merged.faith += clamped.faith;
      return;
    }
    sourceIndex.set(line.source, list.length);
    list.push({
      source: line.source,
      // Whoever wrote the line, carried through for the Ledger's crediting. The
      // merge above keeps the first appearance's card, which is the same card:
      // lines merge on `source`, and a source is a card's own name.
      card: line.card,
      ...(line.resource === undefined ? {} : { resource: line.resource }),
      kind: 'add',
      food: clamped.food,
      production: clamped.production,
      gold: clamped.gold,
      science: clamped.science,
      culture: clamped.culture,
      faith: clamped.faith,
    });
  };
  // **Two passes, and the reading between them** (the user, 2026-09-07: "the
  // Sacred Ground isn't working properly — +1 faith on every hex that gives
  // faith isn't applying to my desert tiles that have +1 faith from my
  // religion"). A line that pays on what the hex *already* pays (`yields`,
  // `CardRulePercentEffect.scope`'s bargain) used to read the ground alone —
  // `paidSoFar` was taken once, before any law had spoken — so the Desert
  // Fathers' faith on a desert hex was invisible to The Sacred Ground standing
  // beside it. Now every line that asks nothing of the fold lands first, the
  // memo is taken again over the ground *and* those lines, and the asking lines
  // land second. Order inside each pass is `ctx.lines`' own, so the outcome
  // depends on an order the data carries; and an asking line never sees
  // another asking line's bag, so two of them cannot pay each other interest.
  for (const line of plan.plain) pushLine(line);
  paid = undefined;
  for (const line of plan.asking) pushLine(line);

  // **The best hex beside it** (The Haciendas, the Commerce Doctrines of
  // 2026-12-16): an improved luxury hex adds the yields of the neighbour whose
  // yields add up to the most, read with this hex's own context. The
  // neighbour is read with the fact taken out, so a copy never copies a copy,
  // and `haciendaHexes` leaves out a Keep, which copies its own neighbours. On
  // a tie the first hex of the ring wins. After the card lines, so the copy is
  // the neighbour's whole fold, and before the shares, so a share of the
  // whole hex reaches it.
  const hacienda = ctx?.ground?.haciendas;
  if (hacienda !== undefined) {
    const plain: TileYieldContext = { ...ctx!, ground: { ...ctx!.ground!, haciendas: undefined } };
    let best: TileYield | undefined;
    let bestSum = 0;
    for (const next of hacienda.candidates(tile)) {
      const theirs = foldTile(next, plain);
      let sum = 0;
      for (const voice of TILE_YIELD_KEYS) sum += theirs[voice];
      if (best === undefined || sum > bestSum) {
        best = theirs;
        bestSum = sum;
      }
    }
    if (best !== undefined && TILE_YIELD_KEYS.some((voice) => best![voice] !== 0)) {
      list.push({ ...entryOf(hacienda.source, 'add', best), card: hacienda.card });
      paid = undefined;
    }
  }

  if (stopBefore === 'yieldThresholds') return list;
  // Each threshold sees the same total, so these lines cannot qualify themselves
  // or one another. Percentages are applied after the threshold lines.
  const prior = plan.thresholds.length > 0 ? foldTileLines(list) : undefined;
  const priorFold = prior === undefined ? undefined : () => prior;
  for (const line of plan.thresholds) pushLine(line, priorFold);
  const paidForShare = (line: TileLine) =>
    priorFold !== undefined && tileConditionReadsThreshold(line.on) ? priorFold : paidSoFar;

  // **A percentage on the works, and on nothing else** — The Commonwealth's half
  // again on a great person's academy. Last, so the figure it is a share of is
  // whole, and taken off the *improvement's own* entries (`worksFrom` …
  // `worksTo`: the improvement and its renewals) rather than off the hex's
  // total: a card that said "this hex pays half again" would be silently
  // multiplying the terrain, the river, the resource and whatever a second card
  // had already added. It joins as one more labelled `add`, so the breakdown
  // still sums to the total and a player can see which half was raised.
  //
  // Riders **sum before one multiplication**, which is Entry XVII's discipline
  // read at the scale of a hex: two cards that each say +50% are worth +100%
  // rather than ×2.25. Since batch X the share is not rounded per voice either —
  // half a point of food on a hex is half a point of food in the town's fold.
  //
  // **And a percentage on the ground, which is its opposite number** — The Old
  // Ways' doubling of what an unimproved hex pays (`TileLine.basePercent`). It
  // is taken off the entries *before* the works (`0` … `worksFrom`: the terrain,
  // the hill or canopy over it, and the seam in it) through `foldTileLines`,
  // which is the one place a `base`/`override` list becomes a number — so the
  // hill under a jungle is counted the way the hover card counts it and not by
  // a second sum that could disagree. The two shares never overlap and neither
  // reaches a card's own line, so two cards cannot pay each other interest. The
  // whole share at the foot of this function is the one stated exception
  // (Dominion batch D8).
  let worksPercent = 0;
  const worksSources: string[] = [];
  const worksCards: CardId[] = [];
  let groundPercent = 0;
  const groundSources: string[] = [];
  const groundCards: CardId[] = [];
  for (const line of plan.shares) {
    const works = line.percent ?? 0;
    const ground = line.basePercent ?? 0;
    if (!tileConditionHolds(tile, line.on, paidForShare(line), besideThunk, ctx?.turn, ctx?.ground)) continue;
    if (works !== 0) {
      worksPercent += works;
      if (!worksSources.includes(line.source)) worksSources.push(line.source);
      if (line.card !== undefined && !worksCards.includes(line.card)) worksCards.push(line.card);
    }
    if (ground !== 0) {
      groundPercent += ground;
      if (!groundSources.includes(line.source)) groundSources.push(line.source);
      if (line.card !== undefined && !groundCards.includes(line.card)) groundCards.push(line.card);
    }
  }
  // **Whose share it is**, when it is anybody's. Two cards that each say +50%
  // sum into ONE line (the discipline above), and a line naming two cards can be
  // credited to neither — so the card is carried only when the share has exactly
  // one author, which is every case the data holds today. A share with two
  // authors is the land's, which is where an unattributable figure has always
  // gone.
  const soleCard = (cards: readonly CardId[]): CardId | undefined =>
    cards.length === 1 ? cards[0] : undefined;
  if (worksPercent !== 0 && worksTo > worksFrom) {
    const share: TileYieldContribution = {
      source: worksSources.join(' + '),
      card: soleCard(worksCards),
      kind: 'add',
      food: 0,
      production: 0,
      gold: 0,
      science: 0,
      culture: 0,
      faith: 0,
    };
    for (let i = worksFrom; i < worksTo; i++) {
      const entry = list[i]!;
      for (const voice of TILE_YIELD_KEYS) share[voice] += entry[voice];
    }
    let pays = false;
    for (const voice of TILE_YIELD_KEYS) {
      share[voice] = (share[voice] * worksPercent) / 100;
      if (share[voice] !== 0) pays = true;
    }
    if (pays) list.push(share);
  }
  if (groundPercent !== 0 && worksFrom > 0) {
    const ground = foldTileLines(list.slice(0, worksFrom));
    const share: TileYieldContribution = {
      source: groundSources.join(' + '),
      card: soleCard(groundCards),
      kind: 'add',
      food: 0,
      production: 0,
      gold: 0,
      science: 0,
      culture: 0,
      faith: 0,
    };
    let pays = false;
    for (const voice of TILE_YIELD_KEYS) {
      share[voice] = (ground[voice] * groundPercent) / 100;
      if (share[voice] !== 0) pays = true;
    }
    if (pays) list.push(share);
  }

  // **And a percentage on everything the hex pays** (Dominion batch D8, The
  // Strategoi's doubled citadels, `TileLine.wholePercent`; the triage's reading
  // 28). Taken last, off the fold of every entry above it: the ground, the
  // works, the marks, every card line and the two shares just taken. It is the
  // one share that reaches the lines other cards put on the hex, which is what
  // "citadel yields are doubled" says. Riders sum before one multiplication, as
  // the other two do, and it joins as one more labelled `add`, so the
  // breakdown still sums to the total.
  //
  // Two passes (batch DT19c), as a building's shares have. The `appliedLast` lines
  // come second, each over the fold with the first pass's share in it, because The
  // Pandidakterion's text says "applied after every other change to the hex".
  for (const appliedLast of plan.whole.length === 0 ? NO_PASSES : WHOLE_PASSES) {
    let wholePercent = 0;
    let exclusivePercent = 0;
    const wholeSources: string[] = [];
    const wholeCards: CardId[] = [];
    for (const line of plan.whole) {
      const whole = line.wholePercent ?? 0;
      if ((line.appliedLast === true) !== appliedLast) continue;
      if (!tileConditionHolds(tile, line.on, paidForShare(line), besideThunk, ctx?.turn, ctx?.ground)) continue;
      if (appliedLast && line.on.test === 'improvement' && ctx?.ground?.exclusiveWholeWorks?.includes(line.on.improvement)) {
        // Two names for the same work must not apply its final doubling twice.
        const extra = Math.max(exclusivePercent, whole) - exclusivePercent;
        exclusivePercent += extra;
        wholePercent += extra;
      } else wholePercent += whole;
      if (!wholeSources.includes(line.source)) wholeSources.push(line.source);
      if (line.card !== undefined && !wholeCards.includes(line.card)) wholeCards.push(line.card);
    }
    if (wholePercent === 0) continue;
    const whole = foldTileLines(list);
    const share: TileYieldContribution = {
      source: wholeSources.join(' + '),
      card: soleCard(wholeCards),
      kind: 'add',
      food: 0,
      production: 0,
      gold: 0,
      science: 0,
      culture: 0,
      faith: 0,
    };
    let pays = false;
    for (const voice of TILE_YIELD_KEYS) {
      share[voice] = (whole[voice] * wholePercent) / 100;
      if (share[voice] !== 0) pays = true;
    }
    if (pays) list.push(share);
  }

  // **And last a share of one voice paid again as another** (The Book of
  // Ingenious Devices, `TileLine.convert`): an Academy's production from its
  // science. Taken off the fold of every entry above, so it reads the science
  // other cards add and the shares just taken, and rounded down for each hex.
  // Every such line reads the same fold, so two of them never read each other.
  if (plan.converts.length > 0) {
    const made = foldTileLines(list);
    for (const line of plan.converts) {
      const { from, to, percent } = line.convert!;
      if (!tileConditionHolds(tile, line.on, paidForShare(line), besideThunk, ctx?.turn, ctx?.ground)) continue;
      const amount = Math.floor((Math.max(0, made[from]) * percent) / 100);
      if (amount === 0) continue;
      list.push({ ...entryOf(line.source, 'add', { ...emptyTileYield(), [to]: amount }), card: line.card });
    }
  }

  return list;
}

/**
 * The fold: `base` and `override` replace, `add` sums. The only place a tile's
 * total is ever computed.
 */
export function foldTileLines(list: readonly TileYieldContribution[]): TileYield {
  const total = emptyTileYield();
  // The six voices by name rather than through `TILE_YIELD_KEYS`, because this is
  // asked for every hex of every town, and a keyed read is the dear part of it.
  for (const entry of list) {
    if (entry.kind === 'add') {
      total.food += entry.food;
      total.production += entry.production;
      total.gold += entry.gold;
      total.science += entry.science;
      total.culture += entry.culture;
      total.faith += entry.faith;
    } else {
      total.food = entry.food;
      total.production = entry.production;
      total.gold = entry.gold;
      total.science = entry.science;
      total.culture = entry.culture;
      total.faith = entry.faith;
    }
  }
  return total;
}

/**
 * Food/production/gold of a tile — resource, improvement and renewals included.
 *
 * One line, and that is the point: it is the fold of `explainTileYield` and
 * nothing else, so the number and the explanation cannot drift apart. See the
 * docblock above `TileYieldKind` for the chain and for who passes a context.
 */
export function foldTile(
  tile: Tile,
  ctx?: TileYieldContext,
  // **The list, when the caller already has it** (batch E2). `explainCity` now
  // splits a worked hex by the card each of its lines names, so it holds the
  // breakdown before it wants the fold; asking for the breakdown twice would
  // double the hottest function in the simulation. The default keeps every other
  // caller's sentence exactly as it was — the fold *is* of `explainTileYield`'s
  // list, and handing that very list in changes nothing but who allocated it.
  lines: readonly TileYieldContribution[] = explainTileYield(tile, ctx),
): TileYield {
  return foldTileLines(lines);
}
