/**
 * Renown: the **fifth Entry XVIII bucket**, and the ladder it fills toward
 * (`docs/great-people.md`).
 *
 * Four buckets came before it and each taught this one something. Production is
 * a basket a city spends on a queue; food is a basket that buys a citizen;
 * science is a pool that buys a technology; culture is a pool that buys a
 * *decision*. Renown is culture's shape exactly — a pool on the player, an
 * escalating threshold, and an **offer** on the far side of it — and it is
 * deliberately written that way rather than better, because "how close am I to
 * the next great person" and "how close am I to the next draft" should be one
 * idea a player learns once.
 *
 * What fills it, and why the answer is a list
 * -------------------------------------------
 * Six sources: a **trickle** from buildings, a lump and a trickle from
 * **wonders**, a trickle from whatever **cards** say so (the Council of Elders'
 * counsel — `CardRenownEffect`, read by the one evaluator like every other
 * clause), a trickle from whatever **luxuries** say so (lapis lazuli's Æra III,
 * `renownPerCity`, read by that vocabulary's one evaluator), lumps from
 * **Triumphs**, and — since Entry XLVIII — a point a turn
 * from every **specialist**, into its own family's feed. That last one is the
 * loop the guild system was built to close: a scholarly city recruits great
 * scholars faster because its scholars say so. Rule 5 applies to a count exactly as it
 * applies to a yield, so `explainRenown` is the ordered list — one line per
 * building, per wonder, per card and per triumph earned this turn — and every
 * total is a fold of it. The HUD's hover prints those lines verbatim; nothing
 * composes a second sentence about a library.
 *
 * The feed record
 * ---------------
 * Every line carries a **family**, and the phase banks it into
 * `Player.renownByFamily` as well as into the pool. That record is never spent
 * and never decays: it is a *history*, and its one reader is the weighting in
 * `drawGreatPersonOffer` — which is how "a science-heavy empire sees more
 * scholars" is true without any rule saying so.
 *
 * Where the phase sits, and why
 * -----------------------------
 * `renown` runs directly after `statecraft` in `END_OF_TURN_PHASES`, and the
 * position is a rules decision like every other entry in that array. It is the
 * same shape one currency over — an empire spending a pool that the top of this
 * resolution filled, on a board that has already grown, built and learnt this
 * turn — so a great person is dealt from the world the turn produced rather than
 * from the one it started in. It is *after* `advanceProduction`, which is what
 * lets a wonder finished this turn pay its ten renown into the same sweep that
 * banks the trickle, and *after* `statecraft`, so an empire crossing both
 * thresholds at once answers its draft and its recruitment in the order a player
 * reads them.
 *
 * It skips the wild, exactly as `advanceResearch` and `runStatecraft` do: the
 * wild has no screen to be offered a name on, so an offer left on that seat would
 * hang forever behind a blocker nobody can answer.
 */

import { type BuildingId, BUILDING_IDS, buildingDef, isBuildingOfCategory, isPublicWork, isWonder } from './buildingData';
import type { Family } from './greatPeopleData';
import { drawGreatPersonOffer } from './greatPeople';
import { resourceRenown } from './resourceEffects';
import { RULES } from './rulesData';
// `hasAbility` rather than `techsGrant` since B1: the great-person door may be
// opened by the tree *or* by a card, and that fold lives in one function
// (`tech.ts`). The edge is a function-level one — nothing here reads a value out
// of `tech.ts` while the modules are being evaluated — and it is asserted by
// `test/mapgen/moduleCycles.test.ts` like every other edge in this graph.
import { hasAbility } from './tech';
import { improvementFields } from './improvementFields';
import { improvementDef } from './improvementData';
import { citySpecialistYields } from './specialists';
import {
  type City,
  type GameState,
  type GreatPersonOffer,
  type Player,
  realPlayers,
} from './state';
import {
  cardCityRenownShares,
  cardEmpireRenownShares,
  cardRenownLines,
  cardRulePercent,
} from './statecraft/evaluator';
// Expansionist batch E12: what a town holds, a card's grants included.
import { cardBuildingRenown, townShelf } from './statecraft/evaluator';
import type { CardId, RenownShareRows } from './statecraftData';
import type { BuildingShelf } from './buildingEffects';
import { earnedTriumphPays, triumphDef } from './triumphData';
import { awardCountTriumphs } from './triumphs';

const RENOWN = RULES.renown;
/** What one standing specialist pays its own family's feed every turn. */
const RENOWN_PER_SPECIALIST = RULES.cities.guilds.renownPerSpecialist;

// --- the ledger -------------------------------------------------------------

/**
 * One contribution to what an empire's renown did this turn. Rule 5, for a
 * count.
 *
 * `perTurn` is what separates the two halves of the list and it is the reason
 * this is one list rather than two: the trickle is what the phase *banks*, and a
 * triumph's lump was banked the instant it was earned — but a player looking at
 * the hover wants to see both, because between them they are the whole answer to
 * "where did this turn's renown come from".
 */
export interface RenownLine {
  /** "Library at Ur", "Wonder · The Oracle", "Triumph · The Third Hearth". */
  source: string;
  /** Which family this fed. The bias in `Player.renownByFamily`. */
  family: Family | null;
  amount: number;
  /** True for the recurring half — what the phase banks. False for a lump. */
  perTurn: boolean;
}

/**
 * Everything paying this empire renown, as the ordered list every total is the
 * fold of.
 *
 * The order is the one every other sweep in this game uses — `state.cities` is
 * founding order, `BUILDING_IDS` is table order — so the list a player reads
 * this turn is the list they read last turn with one more line on it.
 *
 * The **card** lines sit between the two halves rather than at the end, because
 * everything recurring belongs together: a player scanning the hover reads what
 * their empire earns every turn as one block and what it happened to earn today
 * as another. They are asked of the one evaluator (`cardRenownLines`), so a
 * government, an Order, a belief, a wonder's clause and a legacy all arrive by
 * the same road and this file has no idea which was which.
 *
 * Triumph lines are the ones **earned this turn**, read off `Player.triumphs`
 * where the stamp matches `state.turn`. They are already banked by the time
 * anything reads this (a triumph settles the instant it is earned, Entry XVIII),
 * which is exactly what `perTurn: false` says.
 *
 * The list is `explainRenownByTown`'s with the town marks taken off, so the two
 * cannot disagree about a line.
 */
export function explainRenown(state: GameState, playerId: number): RenownLine[] {
  return explainRenownByTown(state, playerId).map((entry) => entry.line);
}

/** One line of `explainRenown`, and the town it belongs to. */
export interface RenownTownLine {
  /** The town whose buildings or specialists paid it. `null` for the realm's own lines. */
  cityId: number | null;
  line: RenownLine;
  /**
   * **The card or building that paid the line**, where one did: a building's
   * row (a wonder's trickle is its building id), a card's trickle or share, or
   * a card standing on a building. Absent on a luxury's line, a work on a hex,
   * a specialist and a Triumph. A handle for the score's sources in play
   * (`explainInPlayMeters`, `ledgerFold.ts`), so it never reads a label. It
   * sits here and not on `RenownLine` so the list the hover prints is unchanged.
   */
  card?: CardId;
}

/** One line of a town's building renown, and the card or building that paid it. */
interface CityRenownRow {
  line: RenownLine;
  card?: CardId;
}

/**
 * `explainRenown`'s list, with each line marked with the town it came from.
 *
 * The Renown tab prints one line for each town and opens it to show the town's
 * sources (batch GP1 of 2026-11-12, `docs/flags.md` item (mmmmmmm)). It needs
 * to know which town a line belongs to. The source string names the town, but
 * a screen that parsed the words would break the day a label changed, so the
 * walk marks the line as it pushes it.
 *
 * A town's lines are its buildings, its card shares and its specialists. The
 * card lines, the luxuries, the empire shares and this turn's Triumphs belong
 * to no town and carry `null`.
 */
export function explainRenownByTown(state: GameState, playerId: number): RenownTownLine[] {
  const marked: RenownTownLine[] = [];
  const lines: RenownLine[] = [];
  const push = (cityId: number | null, line: RenownLine, card?: CardId): void => {
    lines.push(line);
    marked.push(card === undefined ? { cityId, line } : { cityId, line, card });
  };
  const renownWorks = improvementFields(state).renown;
  for (const city of state.cities) {
    if (city.ownerId !== playerId) continue;
    const shares = cardCityRenownShares(state, city);
    const shelf = townShelf(state, city);
    for (const row of cityRenownRows(city, shares, shelf, state)) push(city.id, row.line, row.card);
    for (const index of renownWorks) {
      if (state.tileOwner[index] !== city.id) continue;
      const work = improvementDef(state.map.tiles[index]!.improvement!);
      if (work.renown) push(city.id, { source: `${city.name} · ${work.name}`, ...work.renown, perTurn: true });
    }
    // And what its guilds pay back (Entry XLVIII). *Beside* the buildings rather
    // than inside `explainCityRenown`, and the separation is load-bearing: that
    // list is what fills this town's guild bar, and a specialist feeding the bar
    // that made it is a loop with no brake on it. Here it feeds the empire's
    // pool and its family's record — which is the design's whole point, the
    // specialist system paying into the great-person system.
    for (const line of citySpecialistYields(city)) {
      push(city.id, {
        source: `${city.name} · ${line.source}`,
        family: line.family,
        amount: RENOWN_PER_SPECIALIST * line.count,
        perTurn: true,
      });
    }
  }
  for (const line of cardRenownLines(state, playerId)) {
    push(null, { source: line.source, family: line.family, amount: line.amount, perTurn: true }, line.card);
  }
  // And what the empire's **luxuries** pay — lapis lazuli's Æra III, the user's
  // ruling of 2026-09-03. Beside the card lines because it is the same kind of
  // fact (something the empire holds, paying every turn) asked of the other
  // vocabulary, and folded here rather than in `resourceEffects.ts` for the
  // reason that module hands back lines at all: it may not import this one.
  // Every such line names **no family** by construction, so the pool grows and
  // the feed record that weights the draw does not — see `resourceRenown`.
  for (const line of resourceRenown(state, playerId)) {
    push(null, { source: line.source, family: null, amount: line.amount, perTurn: true });
  }
  // **And the share of the whole trickle** — Cult of Heroes' fifteen percent
  // (batch B2). Last of the recurring half and taken over the fold of
  // everything above it: the buildings, the guilds, the cards and the luxuries
  // are what an empire earns every turn, and "+15% renown" is a share of that
  // sentence rather than of any town's part of it. Each share is taken over the
  // same base, never over one another, which is `explainCityRenown`'s rule one
  // scale up — two shares must buy two shares rather than compounding.
  //
  // A Triumph's lump is deliberately outside it: that renown was banked the
  // instant it was earned, and the lines below are on this list so the hover can
  // show them, not so a percentage can be taken of them. A named family
  // share reads that family's recurring lines and adds to its draw weight.
  const shares = cardEmpireRenownShares(state, playerId);
  if (shares.length > 0) {
    const recurring = lines.slice();
    for (const share of shares) {
      const base = foldRenown(share.family ? recurring.filter(line => line.family === share.family) : recurring);
      const amount = (base * share.percent) / 100;
      if (amount === 0) continue;
      push(null, { source: share.source, family: share.family ?? null, amount, perTurn: true }, share.card);
    }
  }
  const player = state.players[playerId];
  for (const earned of player?.triumphs ?? []) {
    if (earned.turn !== state.turn) continue;
    const def = triumphDef(earned.id);
    push(null, {
      source: `Triumph · ${def.name}`,
      family: def.family ?? null,
      // The record's own figure: the census's row pays its renown times the
      // world age stamped on the record.
      amount: earnedTriumphPays(earned),
      perTurn: false,
    });
  }
  return marked;
}

/**
 * What **one city's buildings** earn their empire in renown every turn.
 *
 * Split out of `explainRenown` rather than copied out of it (Entry XLVIII), and
 * that is the whole reason it exists: the guild bar in `guilds.ts` is filled by
 * this figure, and a second sweep over `city.buildings` reading the same rows
 * would be two answers to "what is this town worth" that agree until somebody
 * edits one. The empire's building half is now the fold of this over its cities,
 * so the two cannot drift by construction and the total is unchanged.
 *
 * `BUILDING_IDS` order, which is table order — the same walk this list has
 * always had, one city in rather than the whole empire.
 *
 * Buildings **only**: a specialist's own point of renown is added by
 * `explainRenown` beside this call and deliberately not here. See there.
 *
 * **The percent arm** (`CardCityRenownPercentEffect`, the Heroic Epic's half
 * again) is `shares`, handed in rather than taken: this function has a city and
 * no state, which is exactly what lets the guild bar ask it — so the caller that
 * *has* an empire (`explainRenown`) reads the cards and passes the shares, and
 * the caller that does not (`guilds.ts`) passes none and gets the buildings' own
 * figure, unchanged. That split is load-bearing for the reason the specialists
 * are outside this function: a share feeding the bar that made it would be a loop
 * with no brake on it.
 *
 * Each share is its own line, floored once, taken over the **buildings' fold
 * above it** — never over a total that already includes another share, because
 * two shares on one town must buy two shares rather than compounding. A share's
 * line names **no family**, `resourceRenown`'s construction: the pool grows and
 * the feed record that weights the draw does not.
 *
 * A share may name its rows (`of`, batch DT6, The Peripatetic School). It is then
 * the fold of those rows' lines alone, and a town with none of them gains no line.
 * The lines are the only source, so a building a card grants the town is reached
 * exactly when it has a line.
 *
 * `shelf` is the town's buildings (Expansionist batch E12), handed in for the
 * reason `shares` is: the callers with an empire hand `townShelf`, so a
 * building a card says the town holds pays its renown. A caller passing none
 * reads what the town built.
 */
export function explainCityRenown(
  city: City,
  shares: readonly { source: string; percent: number; of?: RenownShareRows; card?: CardId }[] = [],
  shelf: BuildingShelf = city,
  state?: GameState,
): RenownLine[] {
  return cityRenownRows(city, shares, shelf, state).map((row) => row.line);
}

/**
 * `explainCityRenown`'s walk, with the card or building behind each line
 * (`CityRenownRow`). `explainRenownByTown` reads the handles; every other
 * caller reads the lines alone through `explainCityRenown`.
 */
function cityRenownRows(
  city: City,
  shares: readonly { source: string; percent: number; of?: RenownShareRows; card?: CardId }[],
  shelf: BuildingShelf,
  state: GameState | undefined,
): CityRenownRow[] {
  const out: CityRenownRow[] = [];
  const lines: RenownLine[] = [];
  // The row behind each building line, in step with `lines`, for a share that
  // names its rows.
  const rows: BuildingId[] = [];
  for (const id of BUILDING_IDS) {
    if (!shelf.buildings.includes(id)) continue;
    const renown = buildingDef(id).renown;
    if (renown === undefined || renown.perTurn === 0) continue;
    const line: RenownLine = {
      source: `${buildingDef(id).name} at ${city.name}`,
      family: renown.family,
      amount: renown.perTurn,
      perTurn: true,
    };
    lines.push(line);
    out.push({ line, card: id });
    rows.push(id);
  }
  for (const paid of state ? cardBuildingRenown(state, city, shelf.buildings) : []) {
    const line: RenownLine = { source: `${buildingDef(paid.building).name} at ${city.name} · ${paid.source}`, family: paid.family, amount: paid.amount, perTurn: true };
    lines.push(line);
    out.push({ line, card: paid.card });
    rows.push(paid.building);
  }
  if (shares.length === 0) return out;
  const base = foldRenown(lines);
  if (base === 0) return out;
  // Copied before the shares join the list, so no share is taken over another.
  const buildingLines = [...lines];
  for (const share of shares) {
    const named = share.of;
    // **A share over the public works keeps each line's family** (The Office
    // of Works: "public works give twice their renown"). One line for each
    // family the reached lines feed, in the order the families first appear,
    // so the extra renown feeds the families the renown itself feeds.
    if (named?.publicWork === true) {
      const families: (Family | null)[] = [];
      for (let at = 0; at < buildingLines.length; at++) {
        const family = buildingLines[at]!.family;
        if (renownShareReaches(rows[at]!, named) && !families.includes(family)) families.push(family);
      }
      for (const family of families) {
        const over = foldRenown(
          buildingLines.filter((line, at) => line.family === family && renownShareReaches(rows[at]!, named)),
        );
        const amount = (over * share.percent) / 100;
        if (amount === 0) continue;
        const line: RenownLine = { source: `${share.source} · ${city.name}`, family, amount, perTurn: true };
        out.push(share.card === undefined ? { line } : { line, card: share.card });
      }
      continue;
    }
    const over =
      named === undefined
        ? base
        : foldRenown(buildingLines.filter((_, at) => renownShareReaches(rows[at]!, named)));
    // Exact since batch X: a tenth of a two-renown trickle is a fifth of a point
    // banked, where the floor paid nothing until the trickle reached ten.
    const amount = (over * share.percent) / 100;
    if (amount === 0) continue;
    const line: RenownLine = {
      source: `${share.source} · ${city.name}`,
      family: null,
      amount,
      perTurn: true,
    };
    out.push(share.card === undefined ? { line } : { line, card: share.card });
  }
  return out;
}

/**
 * **Does this renown share reach this building row?** True for a row of the named
 * category and, where the share says so, for any wonder. A science wonder answers
 * both and is still one row, so it counts once (reading 23 of
 * `docs/plans/doctrines-build-triage.md`). The fold and the bots both ask this.
 */
export function renownShareReaches(id: BuildingId, rows: RenownShareRows): boolean {
  return (
    (rows.category !== undefined && isBuildingOfCategory(id, rows.category)) ||
    (rows.wonder === true && isWonder(id)) ||
    (rows.publicWork === true && isPublicWork(id))
  );
}

/** The fold of a renown list — everything on it. The only sum of one. */
export function foldRenown(lines: readonly RenownLine[]): number {
  let total = 0;
  for (const line of lines) total += line.amount;
  return total;
}

/**
 * What this empire earns **every turn**, which is the figure the phase banks and
 * the one the top bar prints beside the pool.
 *
 * The fold of the recurring half of `explainRenown`, never a second sweep: a
 * lump earned this turn is on that list so the hover can show it, and adding it
 * here would pay a triumph twice.
 */
export function renownPerTurn(state: GameState, playerId: number): number {
  return foldRenown(explainRenown(state, playerId).filter((line) => line.perTurn));
}

// --- the ladder -------------------------------------------------------------

/**
 * What this empire's next great person costs.
 *
 * **The draft ladder's arithmetic** (the user's ruling of 2026-09-09, batch B5):
 * `base + linear·n + n^exponent`, floored — `draftCost`'s line for line and
 * `faithRungCost`'s, because "how close am I to the next great person" and "how
 * close am I to the next draft" are one idea a player learns once, and three
 * pools that disagreed about how a threshold is shaped would be three systems to
 * retune. Floored for the reason those two are: a pool of whole numbers wants a
 * whole threshold, or a fraction banked forever decides a recruitment nobody can
 * account for.
 *
 * `n` is read off a counter on the player rather than off the board, because a
 * recruited person is *consumed* by its act or its work and therefore cannot be
 * counted (see `Player.greatPeopleRecruited`). Escalating by recruits rather
 * than by turns is what keeps a wide empire's faster trickle from becoming a
 * faster *rate*; the history of the linear term is on `RenownRules`.
 *
 * **The Peregrini's discount comes off after the ladder's arithmetic** (batch DT16,
 * `Player.personDiscount`), and the whole is floored once, so a fraction is not
 * thrown away before the percentage is taken. With no discount this is the old
 * expression exactly, so the ladder of a seat without the Doctrine does not move.
 *
 * **The `greatPersonCost` rule comes off at the same point** (batch G1, the
 * Aristocracy's "great people cost 15% less renown"). Its percentage is added to
 * the Doctrine's discount, so the two cut the price once together. A seat with
 * neither still reads the old expression exactly.
 */
export function renownThreshold(state: GameState, player: Player): number {
  const taken = ladderSteps(state, player);
  const price = RENOWN.base + RENOWN.linear * taken + taken ** RENOWN.exponent;
  let rule = 0;
  for (const line of cardRulePercent(state, player.id, 'greatPersonCost')) rule += line.percent;
  const discount = player.personDiscount;
  if (discount === undefined && rule === 0) return Math.floor(price);
  return Math.floor((price * Math.max(0, 100 - (discount ?? 0) + rule)) / 100);
}

/**
 * **How far up the price ladder this empire stands**: one step for each great
 * person recruited, except that each great scholar counts as a smaller step
 * while a card's `scholarLadderStep` rule says so (Scientific batch S8, The
 * Royal Readers' "half as much"; the triage's reading 38).
 *
 * The cards' percentages are added together and applied once, so two rows at
 * −50 make a scholar a free step, and nothing makes one a negative step. Every
 * scholar the empire has gained counts (`Player.greatPeopleByFamily`), the
 * ones gained before the card was seated included. Not floored, so three
 * scholars at half a step each are one and a half steps: only the price is
 * floored.
 *
 * This is why the threshold takes the state as well as the player: a seated
 * card is a fact about the empire's law, and the law is read through the
 * state.
 */
export function ladderSteps(state: GameState, player: Player): number {
  const taken = Math.max(0, Math.floor(player.greatPeopleRecruited));
  let percent = 0;
  for (const line of cardRulePercent(state, player.id, 'scholarLadderStep')) percent += line.percent;
  if (percent === 0) return taken;
  const scholars = Math.min(taken, Math.max(0, Math.floor(player.greatPeopleByFamily?.scholar ?? 0)));
  const step = Math.max(0, 100 + percent) / 100;
  return taken - scholars + scholars * step;
}

/** What a fill would do, without doing it. `planDraft`'s twin one bucket over. */
interface RenownPlan {
  /** Renown the pool gives up: the threshold exactly. */
  cost: number;
  /** Renown left over, which stays in the pool toward the recruitment after. */
  overflow: number;
}

export function planRecruitment(
  state: GameState,
  player: Player,
  renown = player.renownPool,
): RenownPlan | null {
  const cost = renownThreshold(state, player);
  if (renown < cost) return null;
  return { cost, overflow: renown - cost };
}

/**
 * A lump of renown, and which family paid it.
 *
 * A list rather than a number because a turn's trickle comes from five families
 * at once, and the feed record has to learn all of them. A `null` family is
 * legal and means the pool grows without any family growing with it — a triumph
 * that names none.
 */
export interface RenownGrant {
  family: Family | null;
  amount: number;
}

/**
 * Banks renown and opens a great-person offer the instant the ladder is covered.
 *
 * **The Entry XVIII seam for this bucket**, and the only way renown is ever
 * added: the end-of-turn trickle, a wonder's lump on completion and every
 * Triumph all come through here, so "what does a renown payment owe" is answered
 * in one place. `settleCultureWindfall`'s twin, clause for clause:
 *
 *   · it **loops**, because one lump can cross two thresholds and a payment that
 *     paid only the first would leave the empire owed a recruitment it earned;
 *   · it refuses while an offer is **outstanding**, which is the rule
 *     `settleDraft` and `discoveryClaimError` both state — an offer is a decision
 *     the player owes the game, and a second one dealt on top of it would
 *     silently destroy the first. The renown stays in the pool and the offer
 *     opens the moment the outstanding one is answered;
 *   · it owes the **stale-yields register nothing**, exactly as
 *     `settleCultureWindfall` owes it nothing: a recruitment mutates no city's
 *     derived state — it puts a *decision* on the empire, and the piece it
 *     eventually mints goes through `createUnit` like any other. It is entry 13
 *     of that register anyway, so the register stays the complete answer to
 *     "what settles".
 *
 * **A spent roster banks rather than blocks.** If the draw comes back empty —
 * every name in the world already recruited — nothing is deducted and no offer
 * is opened. The renown simply accumulates, which is the honest end state: there
 * is nothing left to buy, and an empty offer sitting on a seat would be a blocker
 * nobody could answer.
 */
export function settleRenownWindfall(
  state: GameState,
  player: Player,
  grants: readonly RenownGrant[],
): GreatPersonOffer | null {
  for (const grant of grants) {
    if (grant.amount === 0) continue;
    player.renownPool += grant.amount;
    if (grant.family !== null) {
      player.renownByFamily[grant.family] = (player.renownByFamily[grant.family] ?? 0) + grant.amount;
    }
  }

  // Bank earned renown before checking recruitment. When a technology or card
  // unlocks it, the empire can use the renown it earned earlier.
  if (!hasAbility(state, player.id, 'ancestorRites')) return null;

  let first: GreatPersonOffer | null = null;
  for (;;) {
    if (player.greatPersonOffer !== undefined) return first;
    const plan = planRecruitment(state, player);
    if (!plan) return first;
    const offer = drawGreatPersonOffer(state, player);
    // The whole roster is spent. Nothing is deducted — see the docblock.
    if (offer.options.length === 0) return first;
    player.renownPool = plan.overflow;
    player.greatPersonOffer = offer;
    if (first === null) first = offer;
  }
}

// --- the phase --------------------------------------------------------------

/**
 * The renown phase: every empire banks what its buildings and wonders earned,
 * claims whatever standing Triumphs it now qualifies for, and recruits if the
 * ladder is covered.
 *
 * The **standing** triumphs are swept here rather than hooked at a seam, and
 * that is a deliberate simplification rather than a shortcut: "a city of yours
 * reaches population 10" is a fact about the board, not an event, and a city
 * that starves back to nine and grows again has still reached ten. Reading it
 * off the state once a turn is simpler than four hooks and **cannot miss**. They
 * are claimed *before* the trickle is banked, so a threshold crossed by a
 * triumph and by a library on the same turn is crossed once.
 */
export function runRenown(state: GameState): void {
  for (const player of realPlayers(state)) {
    awardCountTriumphs(state, player.id);
    const grants: RenownGrant[] = [];
    for (const line of explainRenown(state, player.id)) {
      if (!line.perTurn) continue;
      grants.push({ family: line.family, amount: line.amount });
    }
    settleRenownWindfall(state, player, grants);
  }
}
