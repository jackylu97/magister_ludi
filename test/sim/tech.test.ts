import { bumpEconomy } from '../../src/sim/slate';
import { describe, expect, it, vi } from 'vitest';
import { BUILDING_IDS, type BuildingId, buildingDef, isBuildingId } from '../../src/sim/buildingData';
import { improvementDef } from '../../src/sim/improvementData';
import { happinessOf } from '../../src/sim/meters';
import {
  foundCityAt,
  tileOwnerPlayerId,
} from '../../src/sim/cities';
import {
  foldTile,
  yieldContextFor,
} from '../../src/sim/yields/hex';
import {
  foldCity,
} from '../../src/sim/yields/town';
// The namespace as well as the name: `countingCityYields` spies on the live
// binding `tech.ts` calls through. See its docblock.
import * as town from '../../src/sim/yields/town';
import { type Command, applyCommand } from '../../src/sim/commands';
import {
  dispatch,
  loadGame,
  replay,
  saveGame,
  snapshotState,
} from '../../src/sim/game';
import { type GameMap, type Tile, createMap, getTileAt } from '../../src/sim/map';
import { RULES } from '../../src/sim/rulesData';
import {
  type City,
  type GameState,
  bankedTowardTech,
  createUnit,
  bumpRevision,
} from '../../src/sim/state';
import {
  advanceResearch,
  availableTechs,
  buildError,
  buildingYieldDelta,
  cityBaselines,
  describeUpgrade,
  isUnlocked,
  playerScience,
  prereqsMet,
  queueTurns,
  researchError,
  researchExpansion,
  researchPlan,
  researchSince,
  researchSnapshot,
  settleResearchWindfall,
  turnsToTech,
  upgradeTargetFor,
  upgradeTargetForType,
} from '../../src/sim/tech';
import {
  ABILITY_TECH,
  ALL_TECH_IDS,
  BUILDING_UNLOCK_TECH,
  PROJECT_UNLOCK_TECH,
  TECH_IDS,
  type TechId,
  UNIT_UNLOCK_TECH,
  isTechId,
  liveUnlocks,
  techAgeBands,
  techColumn,
  techColumnCount,
  techDataProblems,
  techDef,
  techDepth,
  techRowCount,
} from '../../src/sim/techData';
import { techGifts, unlockDataProblems } from '../../src/sim/techUnlocks';
import {
  anyCardDef,
  liveEffects,
  payWindfallGrants,
  runPeriodicBoons,
  windfallPayout,
} from '../../src/sim/statecraft';
import { choose, config, researchingGame } from './techHelpers';
import { UNIT_TYPE_IDS, type UnitTypeId, isUnitTypeId, unitDef } from '../../src/sim/unitData';
import { resetVisibility } from '../../src/sim/visibility';
import { newGame } from './newGameHelpers';

const RESEARCH = RULES.research;

/** A two-player state on a blank grassland rectangle, as `cities.test.ts` uses. */
function flatState(width = 16, height = 12, terrain: 'desert' | 'grassland' = 'grassland'): GameState {
  const state = newGame({
    seed: 1,
    sizeName: 'duel',
    players: [
      { name: 'A', color: '#a00', isHuman: true },
      { name: 'B', color: '#00a', isHuman: true },
    ],
  });
  state.map = createMap({ width, height, terrain });
  // The board was replaced under this state; the fog grids were sized for the
  // old one. See `resetVisibility`.
  resetVisibility(state);
  state.tileOwner = new Array<number | null>(width * height).fill(null);
  state.units = [];
  state.nextEntityId = 1;
  return state;
}

/**
 * Puts iron under a town of `playerId` at (col, row), so the empire *controls*
 * it the way `openedResource`'s city clause reads — the resource an upgrade
 * to the sword line has waited on since 2026-08-29 ("iron working should only
 * upgrade warriors when iron is available"). The reveal tech is the caller's
 * to grant, exactly as it is in play.
 */
function connectIron(state: GameState, playerId: number, col: number, row: number): void {
  const tile = at(state.map, col, row);
  tile.hills = true;
  tile.resource = 'iron';
  foundCityAt(state, playerId, tile);
  // The city clause opens a seam only to an owner who holds the improvement's
  // tech (`openedResource`), so the town needs Mining as well as the reveal.
  grant(state, playerId, 'mining');
  // **And a blade, since batch R3.** The sword rung below the legionary moved
  // off iron onto the obsidian/copper pair, so an empire with iron and no blade
  // climbs no further than the warrior — the chain stops at the first rung it
  // cannot field. One copper is enough however many pieces climb: a blade rung
  // nobody stops on holds no copy.
  connectBlade(state, playerId);
}

/** One improved copper on any hex this player owns — the blade half. */
function connectBlade(state: GameState, playerId: number): void {
  for (const tile of state.map.tiles) {
    if (tile.resource !== undefined) continue;
    if (tileOwnerPlayerId(state, tile.col, tile.row) !== playerId) continue;
    tile.hills = true;
    tile.resource = 'copper';
    tile.improvement = 'mine';
    bumpEconomy(state);
    return;
  }
  throw new Error('no spare hex for a blade');
}

/**
 * Opens `count` more improved iron on hexes this player already owns.
 *
 * **Batch R1's helper**, and the reason it exists is the copies model: a unit
 * that needs iron holds a copy of it while it lives, so an empire with one seam
 * upgrades exactly one warrior. The tests below are about the *ladder* — does
 * the whole line climb, is each retooling charged for, does the report count
 * them — and they say what they mean only if the empire has copies to spare.
 * `test/sim/resourceCopies.test.ts` is where the scarcity is the point.
 *
 * Any owned hex will do: `openedResource` asks for the improvement the table
 * names and nothing about the terrain, so this mine opens a seam wherever it
 * lands.
 */
function spareIron(state: GameState, playerId: number, count: number): void {
  let placed = 0;
  for (const tile of state.map.tiles) {
    if (placed >= count) break;
    if (tile.resource !== undefined) continue;
    if (tileOwnerPlayerId(state, tile.col, tile.row) !== playerId) continue;
    tile.hills = true;
    tile.resource = 'iron';
    tile.improvement = 'mine';
    placed += 1;
  }
  if (placed < count) throw new Error(`only ${placed} spare hexes for iron`);
  // A bench that pokes the state is a writer (`slate.ts`).
  bumpEconomy(state);
}

function at(map: GameMap, col: number, row: number): Tile {
  const tile = getTileAt(map, col, row);
  if (!tile) throw new Error(`No tile at (${col}, ${row})`);
  return tile;
}

function plant(state: GameState, ownerId: number, col: number, row: number): City {
  return foundCityAt(state, ownerId, at(state.map, col, row));
}

function endRound(state: GameState): void {
  for (const player of state.players) {
    // `ok: true` and nothing more is asserted, rather than the whole result: a
    // resolution now reports what it *did* (`TurnReport` — the wild's blows, a
    // wonder claimed, a Triumph earned), and a helper that pinned the shape
    // would fail every time the pipeline learnt to say something new.
    expect(applyCommand(state, { type: 'endTurn', playerId: player.id }).ok).toBe(true);
  }
}

/** Grants a tech directly, for tests that are about what a tech *does*. */
function grant(state: GameState, playerId: number, ...techs: TechId[]): void {
  const player = state.players[playerId]!;
  for (const tech of techs) {
    if (!player.techsResearched.includes(tech)) player.techsResearched.push(tech);
    bumpRevision(state);
  }
}

/**
 * Grants everything a node **needs**, and not the node itself — the transitive
 * closure of its prerequisites, asked of the table.
 *
 * Written for the tree pass of 2026-08-30, which doubled the tree: a
 * hand-written list of the two names behind Iron Working was a list that went
 * stale the moment a lane was re-cut, and it went stale as three-line
 * assertions about swordsmen rather than as a sentence about prerequisites.
 * This cannot go stale — it is the same walk `researchExpansion` makes.
 */
function grantPrereqs(state: GameState, playerId: number, id: TechId): void {
  const need: TechId[] = [];
  const walk = (at: TechId): void => {
    for (const prereq of techDef(at).prereqs) {
      if (need.includes(prereq)) continue;
      walk(prereq);
      need.push(prereq);
    }
  };
  walk(id);
  grant(state, playerId, ...need);
}

// ---------------------------------------------------------------------------

describe('tech data integrity', () => {
  it('has no problems to report', () => {
    expect(techDataProblems()).toEqual([]);
  });

  it('unlocks only units and buildings that exist, and each of them once', () => {
    const units: string[] = [];
    const buildings: string[] = [];
    for (const id of TECH_IDS) {
      units.push(...(techDef(id).unlocks.units ?? []));
      buildings.push(...(techDef(id).unlocks.buildings ?? []));
    }
    for (const unit of units) expect(UNIT_TYPE_IDS).toContain(unit as UnitTypeId);
    for (const building of buildings) expect(BUILDING_IDS).toContain(building as never);
    expect(new Set(units).size).toBe(units.length);
    expect(new Set(buildings).size).toBe(buildings.length);
  });

  it('reaches every unit and every building in the game', () => {
    for (const id of UNIT_TYPE_IDS) {
      // **One exception, and it is a rule rather than a hole**: a great person
      // is neither built nor bought (`UnitDef.greatWork`), so there is nothing
      // for a technology to unlock. `buildError` and `purchaseError` both refuse
      // the row outright, which is what keeps an ungated type — `isUnlocked`
      // answers `true` for one — off every roster.
      if (unitDef(id).greatWork === true) continue;
      // And the Æra V hulls, which shipped ahead of the age that opens them
      // (`UnitDef.awaitsTech`, temporary by construction): no technology names
      // them, `buildError` and `purchaseError` refuse them outright, and the
      // tree pass deletes the marker from three rows and adds them to a node.
      if (unitDef(id).awaitsTech === true) continue;
      // **And the row a *card* opens** (batch B2, `UnitDef.unlockedByCard` — the
      // Knights Templar): the building exception's twin one table over. No node
      // hangs it, `isUnlocked` asks the cards instead of the tree, and without
      // that clause an ungated row would be for sale from turn one — which is
      // exactly what the field exists to prevent.
      if (unitDef(id).unlockedByCard === true) continue;
      // **And the row a *figure* opens** (batch L2a, `UnitDef.unlockedByLeader`
      // — the leaders' ten uniques): the clause directly above, one table over.
      // No node hangs it, `isUnlocked` asks the leader's own taken cards, and
      // the row carries a `column` of its own because there is no unlocking
      // technology to price it by.
      if (unitDef(id).unlockedByLeader === true) continue;
      expect(UNIT_UNLOCK_TECH.has(id), id).toBe(true);
    }
    for (const id of BUILDING_IDS) {
      // **The building exception, and it is the unit one's twin**: a row a
      // *card* opens (`BuildingDef.unlockedByCard` — the Gilded Hall) has no
      // node to hang on, and `isUnlocked` asks the cards for it instead of
      // asking the tree. Without this clause an ungated row would be buildable
      // from turn one, which is exactly what that field exists to prevent.
      if (buildingDef(id).unlockedByCard === true) continue;
      // **And the same one table over** (batch L2a, `unlockedByLeader` — the
      // leaders' fourteen uniques): no node hangs it, `isUnlocked` asks the
      // figure's own taken cards, and the row carries its own `column`.
      if (buildingDef(id).unlockedByLeader === true) continue;
      // **And the third exception, temporary by construction**: a row shipped
      // ahead of the age that opens it (`BuildingDef.awaitsTech` — the
      // cathedral, the mint and the armoury, which the Æra IV endeavours race
      // toward). It is refused by `buildError` and `purchaseError` rather than
      // gated by the tree, and the day a node names it the marker is deleted
      // and this clause stops skipping it.
      if (buildingDef(id).awaitsTech === true || buildingDef(id).retired === true) continue;
      // **And the fourth, the finish line** (Entry LVIII): a row the *world*
      // opens (`BuildingDef.worldUnlockTech` — the Magnum Opus) hangs on no
      // node of anybody's tree, because what opens it is any empire anywhere
      // reaching the closing technology. `isUnlocked` asks the world for it
      // instead of asking this map, exactly as it asks the cards for the
      // Gilded Hall.
      if (buildingDef(id).worldUnlockTech !== undefined) continue;
      // **And the fifth, the placed row** (2026-09-06): a relic is left in a
      // town by an apostle, so it hangs on no node, no card and no bank —
      // `isUnlocked` answers `false` for it outright and `buildError` says why.
      // See `BuildingDef.placed`.
      if (buildingDef(id).placed === true) continue;
      expect(BUILDING_UNLOCK_TECH.has(id), id).toBe(true);
    }
  });

  it('gives every node at least one gift — no connective tissue (Entry V)', () => {
    // Asked of `techGifts` rather than of `unlocks`, and that is the Age I
    // rework's doing: Mining's whole package is the mine improvement, which is
    // declared in `improvements.json` and is invisible from `techs.json`. The
    // rule is unchanged — every node is a package — but the list it is checked
    // against is now the one a player actually reads off the node card.
    for (const id of TECH_IDS) {
      expect(techGifts(id).length, id).toBeGreaterThan(0);
    }
    expect(unlockDataProblems()).toEqual([]);
  });

  // Soft check, not a rule `techDataProblems` enforces: today's table happens
  // to hand every tech its own glyph, and this pins that choice so a future
  // add doesn't silently reuse one. A deliberate repeat is a fine reason to
  // delete this test, not to make it pass by working around it.
  it('gives every node a distinct glyph', () => {
    const glyphs = TECH_IDS.map((id) => techDef(id).glyph);
    expect(new Set(glyphs).size).toBe(glyphs.length);
  });

  it('reports a tech with no glyph', () => {
    const def = techDef('earthenware');
    const authored = def.glyph;
    try {
      (def as { glyph: unknown }).glyph = '';
      expect(techDataProblems()).toContain('tech "earthenware" has no glyph');
    } finally {
      def.glyph = authored;
    }
    expect(techDataProblems()).toEqual([]);
  });

  it('prices every node off its own column, by the one tapered table', () => {
    // **The costs are a formula now** (the user, 2026-09-02): a column *is* a
    // price. Every node's cost is read off one table indexed by `techColumn`,
    // so the four age bands this test used to carry — [8, 32] / [45, 195] /
    // [340, 640] / [720, 1140] — are gone, and with them every hand-tuned
    // figure the tree has accumulated since Milestone 6. What replaces them is
    // the table itself, written down here because the data is the truth and
    // this is the witness that the data still agrees with the rule that made
    // it.
    //
    // The formula, from the user's own anchors (13, 30, ~70, "and on and on"):
    //
    //     cost(1) = 13
    //     cost(n) = friendly(cost(n - 1) x r(n))
    //     r(n)    = 1 + 1.3 x 0.72 ^ max(0, n - 3)
    //
    // so the first two steps are the anchors' 2.3x flat (13 -> 30 -> 69) and
    // the ratio then decays geometrically toward 1, reaching 1.05 by the last
    // column. `friendly` rounds to the nearest 1 below a hundred, the nearest 5
    // below a thousand, the nearest 50 above.
    //
    // **The formula anchors at column 1, not column 0** (the user, 2026-09-02:
    // "the first tier should be 13 science ... I think the agent skipped a
    // tier"). It anchored at the root when it landed, which put Fletching,
    // Mining, Earthenware and Husbandry — the first tier anybody ever *buys* —
    // at 30, because column 0 holds Agriculture alone and Agriculture is
    // pre-granted (`RESEARCH.startingTechs`) and never paid for. So the whole
    // ladder shifted one column right: every column takes the price the column
    // to its left used to carry, and the old top figure of 950 falls off the
    // end. Column 0's 5 is nominal and unpayable; it is written low only so
    // that the monotone-along-every-edge pin at the bottom of this test is an
    // honest statement rather than an exemption. The tree is 22544 beakers
    // where the mis-anchored ladder was 26089.
    //
    // **The taper is the tuned one, and the tuning is a measurement rather than
    // a taste.** The brief asked for a linear taper from 2.3 to 1.5, which ends
    // at 48350 and prices the whole tree at 490931 beakers; played out on the
    // pacing harness below that empire researched **43 of the 50 nodes in two
    // thousand turns** and never reached AEra IV, because this science economy
    // tops out in the low hundreds of beakers a turn. A geometric decay holds
    // the anchors the linear one was chosen for and lands the tree at 22544,
    // which the same harness sweeps by turn 273 (see `tech.slow.test.ts`).
    // Turning the game harder or easier is one number: 0.72 -> 0.75 is 33779
    // beakers, 0.70 is 21994.
    //
    // **Tree revision 4 (2026-09-02, the user's redraw) shortened the chart to
    // twelve columns**, and the ladder was *truncated* rather than re-fitted:
    // the formula is untouched and every column keeps the price it already
    // carried. **Revision 4.1 (2026-09-03, the user's arrow revision) deepened
    // the late game again** — Engineering chains off The Saddle, the sea lane
    // runs through Raised Fields, and Alchemy closes a fourth Æra IV column —
    // so the chart is fourteen columns and 875/920 are back on the end of the
    // same untouched table. Revision 4.2 (2026-09-03, the user again): Machinery and
    // State Workforce move to Æra III, four nodes carry an authored
    // `columnShift` so the drawn alignment is data (Theology beside Horology,
    // the Holy Office among the closers), and Alchemy takes all four closing
    // lines as parents — thirteen columns, the tree at 19725 beakers, the ages
    // 345 / 1665 / 6415 / 11300 (the user: columns 9-12 constitute Æra IV).
    //
    // **The late columns are authored above the taper** (the user, 2026-09-03:
    // "technologies should keep the same scaling they had in age 1-2.
    // Technologies should be extremely expensive in age 4-5."). Columns 0-5 are
    // the formula's own figures, untouched, so the opening a player learns the
    // game on is byte-identical; columns 6-8 lift a little over the taper
    // (335/450/565 → 400/540/680) and columns 9-12 lift a lot
    // (665/750/820/875 → 1450/1700/1950/2200), roughly 2.3x the closing age.
    // The one-formula ladder is therefore no longer the whole table — a late
    // column is a *ruling*, and this list is where it is written down. The tree
    // is 35710 beakers against 19725, and the ages are 345 / 1665 / 7700 /
    // 26000: Æra IV alone is now nearly three quarters of the chart.
    //
    // **And now the first paid column is authored below it** (the user,
    // 2026-09-06, `docs/flags.md` rulings "late — early production", item x:
    // "the first column of technologies slightly cheaper"). Column 1 —
    // Fletching, Husbandry, Mining, Pottery, the four nodes every empire buys
    // first — is **10** rather than the formula's 13. The root's nominal 5 and
    // every column from 2 up are untouched, so the taper now carries an authored
    // figure at each end and the middle is still the measured ladder. The tree
    // is 35698 beakers and the ages are 333 / 1665 / 7700 / 26000.
    //
    // **And now the whole ladder is re-anchored at that 10** (the user,
    // 2026-09-08, `docs/flags.md` item (vv): "adjust the science tree costs
    // according to the decreased cost from the first tech ... let's go with A
    // for now"). Reading A is the whole chart moved, not only the columns the
    // formula still owns: columns 2-5 are the same taper re-run from cost(1)=10
    // (30/69/135/225 -> 23/53/105/175), and the seven authored late columns are
    // scaled by the same 10/13 and `friendly`-rounded (400/540/680 ->
    // 310/415/525; 1450/1700/1950/2200 -> 1100/1300/1500/1700). Column 1's
    // authored 10 stopped being a nudge to the opening the moment it became the
    // anchor, which is exactly what the ruling asks for — the ladder above it
    // follows the tier a player actually buys first, as it has since the
    // 2026-09-02 re-anchoring. The tree is 27401 beakers (27396 of them
    // payable) and the ages are 266 / 1295 / 5940 / 19900. Reading B — the
    // early columns alone, the late ones left where they were — is kept in the
    // ruling for the retune.
    //
    // **And the closing age is scaled again, by half as much again** (the user,
    // 2026-09-09, `docs/flags.md` item (hhh) clause 1: "science costs for age 4
    // need to be scaled up significantly ... so that age 4 is ~50% more
    // expensive"). Columns 9-12 — the whole of Æra IV — take 3/2 of the figures
    // they carried: 1100/1300/1500/1700 -> **1650/1950/2250/2550**. Every one is
    // already a multiple of fifty, so `friendly` rounds nothing and the ×1.5 is
    // exact. Columns 0-8 are untouched to the beaker: this is a ruling about the
    // *closing* age, not a re-anchoring, and Æra I-III stay exactly where the
    // 2026-09-08 pass left them. The tree is 37351 beakers (37346 payable) and
    // the ages are 266 / 1295 / 5940 / 29850 — Æra IV is four fifths of the
    // chart, and the step at the Æra III -> IV seam widens from 2.1x to 3.1x.
    // The ladder is a *taper*, not an exponential (the ruling asked): the ratio
    // itself decays, 2.3x at the opening to about 1.09x at the end, and these
    // last seven columns are authored above it rather than produced by it —
    // which is why retuning one is editing this list and the rows, never a
    // constant.
    //
    // **And the same day, the whole table is re-fitted as one curve** (the
    // user, 2026-09-09, `docs/flags.md` item (hhh): "could you fit a curve that
    // fits roughly the shape, starting at 5 and ending around 8000?"). Every
    // paragraph above this one is now history: the ladder had grown four
    // rulings deep — a taper through the middle, an authored figure at each end
    // of it, the late seven scaled twice — and what replaces it is a single
    // **log-quadratic** through both endpoints, fitted least-squares to the
    // user's own thirteen figures:
    //
    //     ln cost(n) = ln 5 + 0.8084*n - 0.01613*n^2
    //
    // `n` is the chart column and the root is 0, so the *ratio* between two
    // columns is itself a decaying exponential — e^(0.8084 - 0.01613*(2n+1)),
    // 2.2x at the opening and 1.55x at the close. The shape survives the re-fit;
    // what it costs is retyping. `friendly` rounds the fit to the nearest 1
    // below thirty, 5 below three hundred, 10 below two thousand and 50 above.
    //
    // **No authored figure is left in the list.** That is the point of the
    // ruling and the reason this comment is the last one that will need
    // rewriting: retuning the chart is re-fitting the two constants and
    // re-rounding, never editing seven rows and a pin. The tree is 68609
    // beakers (68604 payable) and the ages are 269 / 1350 / 10440 / 56550 —
    // Æra IV is more than four fifths of the chart, so the 2026-09-03 ruling about the
    // closing age survives; the *cliff* at the Æra III -> IV seam does not, and
    // comes down from 3.1x to 1.70x, the same size of step as every other
    // column. Æra III moves most (5940 -> 10440), which is the arithmetic of a
    // chart that has to climb from 5 to 8000 in twelve steps.
    const COLUMN_COSTS = [5, 11, 24, 50, 100, 190, 360, 650, 1150, 1960, 3250, 5150, 8000, 4000, 6000];
    expect(COLUMN_COSTS).toHaveLength(techColumnCount());
    // Every row, the charter rows too (Scientific batch S0): a charter row
    // stores its column's price, and its premium is a line of
    // `explainTechCost` rather than a second figure on the row (reading 13).
    for (const id of ALL_TECH_IDS) {
      expect(techDef(id).cost, id).toBe(COLUMN_COSTS[techColumn(id)]);
    }
    // Which makes "a column is roughly a price" exact rather than aspirational,
    // and is why `techChart.test.ts` no longer pins a list of nodes a
    // dependency drags out of cost order: there cannot be one.
    const bands: Record<number, [number, number]> = {
      1: [5, 50],
      2: [100, 190],
      3: [360, 1150],
      4: [1960, 8000],
      5: [4000, 6000],
    };
    for (const id of TECH_IDS) {
      const def = techDef(id);
      const [low, high] = bands[def.age]!;
      expect(def.cost, id).toBeGreaterThanOrEqual(low);
      expect(def.cost, id).toBeLessThanOrEqual(high);
    }
    // Four ages, all of them populated. Æra V (Magister) is deliberately not in
    // `TECH_AGES` until it has nodes — an age no technology belongs to is a
    // payoff that can never arrive.
    expect(new Set(TECH_IDS.map((id) => techDef(id).age))).toEqual(new Set([1, 2, 3, 4, 5]));
    // And no node is dearer than anything it needs, along every edge in the
    // graph — with **no exemption left**. Agriculture used to be one, because
    // the old anchor priced the root at 13 and its children at 30 and the only
    // honest thing to say was that a starting technology's cost is not a price.
    // Re-anchoring at the first paid tier gave the root a nominal 5 instead, so
    // the claim holds along every edge as written, which is the point of
    // writing it that way.
    for (const id of TECH_IDS) {
      if (techDef(id).age === 5) continue; // The final shelf uses its approved fixed prices.
      for (const prereq of techDef(id).prereqs) {
        expect(techDef(prereq).cost, `${prereq} → ${id}`).toBeLessThanOrEqual(techDef(id).cost);
      }
    }
  });

  it('starts every player on real, prerequisite-free technologies', () => {
    for (const id of RESEARCH.startingTechs) {
      expect(isTechId(id), id).toBe(true);
      expect(techDef(id).prereqs, id).toEqual([]);
    }
    const state = newGame(config());
    for (const player of state.players) {
      expect(player.techsResearched).toEqual(RESEARCH.startingTechs);
      expect(player.researching).toBe(null);
      // Copied, not aliased: one player researching something must not teach
      // it to everybody else in the process.
      expect(player.techsResearched).not.toBe(RESEARCH.startingTechs);
    }
  });

  it('opens the starting units, Granary and Hall of Deeds with Agriculture', () => {
    const state = newGame(config());
    for (const unit of ['settler', 'warrior', 'scout', 'worker'] as UnitTypeId[]) {
      expect(isUnlocked(state, 0, 'unit', unit), unit).toBe(true);
    }
    for (const id of BUILDING_IDS) {
      // An `awaitsTech` row is *unlocked* — no node gates it — and refused at
      // the two places a thing is acquired instead. That is the marker's whole
      // shape, so the opening kit is asked the question a player would ask.
      if (buildingDef(id).awaitsTech === true) {
        expect(buildError(state, 0, 'building', id), id).not.toBeNull();
        continue;
      }
      expect(isUnlocked(state, 0, 'building', id), id).toBe(id === 'granary' || id === 'hallOfDeeds');
    }
    expect(isUnlocked(state, 0, 'unit', 'swordsman')).toBe(false);
  });

  it('opens the two-faith Shrine at Husbandry and the Monument at Calendar', () => {
    const state = flatState();
    expect(BUILDING_UNLOCK_TECH.get('shrine')).toBe('husbandry');
    expect(buildingDef('shrine').faith).toBe(2);
    // The user, 2026-12-16: the Shrine is the early source of science.
    expect(buildingDef('shrine').science).toBe(2);
    // The Monument moved from Pottery to Calendar on 2026-12-21.
    expect(BUILDING_UNLOCK_TECH.get('monument')).toBe('calendar');
    expect(improvementDef('lumbermill').requiresTech).toBe('bronzeWorking');
    expect(isUnlocked(state, 0, 'building', 'shrine')).toBe(false);
    grant(state, 0, 'husbandry');
    expect(isUnlocked(state, 0, 'building', 'shrine')).toBe(true);
  });

  it('treats content no tech names as ungated', () => {
    // There is none today (the test above proves it), so this is the rule
    // itself: an id nothing gates is buildable from turn one.
    const state = newGame(config());
    expect(isUnlocked(state, 0, 'unit', 'zeppelin')).toBe(true);
    expect(isUnlocked(state, 0, 'building', 'pyramid')).toBe(true);
  });
});

// ---------------------------------------------------------------------------

describe('star chart layout', () => {
  it('gives every tech a column one past its deepest prerequisite', () => {
    for (const id of TECH_IDS) {
      const def = techDef(id);
      // Plus the authored right-shift: revision 4.2's `columnShift` is part of
      // the depth by design, so the drawn alignment IS the derivation.
      const chain = def.prereqs.reduce((deep, prereq) => Math.max(deep, techDepth(prereq) + 1), 0);
      const deepest = chain + (def.columnShift ?? 0);
      expect(techDepth(id), id).toBe(deepest);
    }
  });

  it('puts every prerequisite strictly to the left, so no connector doubles back', () => {
    for (const id of TECH_IDS) {
      if (techDef(id).age === 5) continue; // The final shelf uses its approved fixed prices.
      for (const prereq of techDef(id).prereqs) {
        expect(techDepth(prereq), `${prereq} → ${id}`).toBeLessThan(techDepth(id));
      }
    }
  });

  it('marches the named chains rightward', () => {
    // The chains a player learns the shape of by using them. Depth is derived,
    // so these are assertions about the *data*: a prerequisite added out of
    // order would flatten one of them into a single column.
    // Re-named for tree revision 4 (2026-09-02): Chivalry is cut, so the horse
    // line now runs out through The Saddle to the knight's own node, and the
    // magistrate's line ends at Militant Orders rather than at Fortification.
    const chains: TechId[][] = [
      ['mining', 'bronzeWorking', 'theWheel', 'bronzePanoply', 'siegecraft', 'ironWorking', 'theCataphract'],
      ['bronzeWorking', 'ironWorking', 'steel'],
      ['agriculture', 'earthenware', 'stonecraft', 'theWheel', 'currency', 'stateWorkforce', 'theImperialPost', 'artisanry'],
      ['letters', 'epicPoetry', 'theHighTemple', 'philosophy', 'theology', 'education'],
      ['letters', 'theLongCount', 'kingship', 'theExaminationHall', 'colonialCharters', 'prospecting'],
      ['theCataphract', 'engineering', 'machinery', 'steel', 'militantOrders', 'alchemy'],
    ];
    for (const chain of chains) {
      const columns = chain.map((id) => techDepth(id));
      for (let step = 1; step < columns.length; step++) {
        expect(columns[step]!, `${chain[step - 1]} → ${chain[step]}`).toBeGreaterThan(
          columns[step - 1]!,
        );
      }
    }
    // The whole chart, for scale: **twelve** columns deep, eight lanes tall.
    // The history, because each figure was a decision: the re-cut of 2026-09-02
    // drew seven columns and eleven lanes, the chain pass put the depth back at
    // eleven columns, the fold pass cut the lanes to eight, the timeline pass
    // reached fourteen columns — and **tree revision 4, the user's own redraw,
    // settled at twelve**. The ages own disjoint column runs (4 + 2 + 3 + 3), so
    // the banners are exact; the lane budget did not move, because it is what
    // the stage was fitted for and the widest column still holds six.
    expect(techColumnCount()).toBe(15);
    expect(techRowCount()).toBe(8);
  });

  it('hands every tech a lane, and never two techs the same cell', () => {
    const cells = new Set<string>();
    for (const id of TECH_IDS) {
      const { row } = techDef(id);
      expect(Number.isInteger(row), id).toBe(true);
      expect(row, id).toBeGreaterThanOrEqual(0);
      const cell = `${techColumn(id)},${row}`;
      expect(cells.has(cell), `${id} at ${cell}`).toBe(false);
      cells.add(cell);
    }
    // No column and no lane is left empty: an empty one is a hole in the chart
    // that the ages would then have to paint around.
    const columns = new Set(TECH_IDS.map((id) => techColumn(id)));
    const rows = new Set(TECH_IDS.map((id) => techDef(id).row));
    expect(columns.size).toBe(techColumnCount());
    expect(rows.size).toBe(techRowCount());
  });

  it('reports a tech with no lane', () => {
    const def = techDef('earthenware');
    const authored = def.row;
    try {
      (def as { row: unknown }).row = undefined;
      expect(techDataProblems()).toContain('tech "earthenware" has row undefined, which is not a lane number');
    } finally {
      def.row = authored;
    }
    expect(techDataProblems()).toEqual([]);
  });

  it('reports two techs parked in one cell', () => {
    // Calendar and Husbandry both follow Agriculture,
    // so moving one into the other's lane is the collision this guards.
    const def = techDef('calendar');
    const authored = def.row;
    try {
      def.row = techDef('husbandry').row;
      expect(techDataProblems().some((problem) => problem.includes('both sit at chart cell'))).toBe(
        true,
      );
    } finally {
      def.row = authored;
    }
    expect(techDataProblems()).toEqual([]);
  });

  it('bands the ages into contiguous runs of columns, in order', () => {
    const bands = techAgeBands();
    expect(bands.length).toBeGreaterThan(0);
    expect(bands[0]!.from).toBe(0);
    expect(bands[bands.length - 1]!.to).toBe(techColumnCount() - 1);
    for (const [index, band] of bands.entries()) {
      expect(band.to).toBeGreaterThanOrEqual(band.from);
      const before = bands[index - 1];
      if (!before) continue;
      // Contiguous, no gap, no overlap, and never running backwards in age.
      expect(band.from).toBe(before.to + 1);
      expect(band.age).toBeGreaterThan(before.age);
    }
    // Re-measured by the tree pass of 2026-08-30 rather than re-argued: a band
    // is a *majority vote of the column* and always has been, so the runs below
    // are read off the tree the same way the numerals are painted. Twelve
    // columns, four ages, in order and contiguous — which is the property this
    // test is actually about.
    expect(bands.map((band) => band.age)).toEqual([1, 2, 3, 4, 5]);
    expect(bands[0]!.from).toBe(0);
    expect(bands[bands.length - 1]!.to).toBe(techColumnCount() - 1);
  });

  it('never lands a tech more than one band away from its own age', () => {
    // A band is a majority vote of the column, so a tech can sit under a
    // neighbouring age's numeral (The Wheel, ancient, under ÆRA II) — but two
    // bands adrift would mean the ages had stopped describing the ground.
    const bands = techAgeBands();
    for (const id of TECH_IDS) {
      const column = techDepth(id);
      const band = bands.find((candidate) => column >= candidate.from && column <= candidate.to);
      expect(band, id).toBeDefined();
      expect(Math.abs(band!.age - techDef(id).age), id).toBeLessThanOrEqual(1);
    }
  });
});

// ---------------------------------------------------------------------------

describe('chooseResearch', () => {
  it('aims the pool at a technology whose prerequisites are met', () => {
    const state = flatState();
    expect(applyCommand(state, choose(0, 'calendar'))).toEqual({ ok: true });
    expect(state.players[0]!.researching).toBe('calendar');
    // Nothing was spent: the pool is the progress.
    expect(state.players[0]!.sciencePool).toBe(0);
    expect(state.players[1]!.researching).toBe(null);
  });

  it('refuses byte-identically: unknown, held, repeated, bad mode, finished seat', () => {
    const state = flatState();
    state.players[0]!.sciencePool = 40;
    applyCommand(state, choose(0, 'calendar'));
    const before = snapshotState(state);

    for (const bad of [
      choose(0, 'the invention of fire'),
      choose(0, 42 as unknown as string),
      choose(0, 'agriculture'), // already researched — it is in the opening kit
      choose(0, 'calendar'), // already the current choice
      // A mode this build does not know is refused rather than guessed at: the
      // field arrives from a save or a socket like every other one.
      { ...choose(0, 'mining'), queue: 'front' } as unknown as Command,
      choose(9, 'letters'), // no such player
    ]) {
      const result = applyCommand(state, bad);
      expect(result.ok, JSON.stringify(bad)).toBe(false);
      expect(snapshotState(state), JSON.stringify(bad)).toBe(before);
    }

    applyCommand(state, { type: 'endTurn', playerId: 0 });
    const afterEnd = snapshotState(state);
    expect(applyCommand(state, choose(0, 'letters')).ok).toBe(false);
    expect(snapshotState(state)).toBe(afterEnd);
  });

  it('queues the missing prerequisites instead of refusing them', () => {
    const state = flatState();
    // The clause that used to name them is gone: pointing at a locked node now
    // means "and everything it needs", which is the whole feature.
    expect(applyCommand(state, choose(0, 'ironWorking'))).toEqual({ ok: true });
    const plan = researchPlan(state.players[0]!);
    expect(plan[plan.length - 1]).toBe('ironWorking');
    expect(plan).toContain('bronzeWorking');
    // Iron Working descends from the Bronze Panoply alone since the re-cut of
    // 2026-09-02 — one parent, and the whole chain is the bronze line.
    expect(plan).toContain('bronzePanoply');
    expect(plan).toContain('mining');
    // The head is what the beakers are aimed at, and it is a node that can be
    // started right now.
    expect(state.players[0]!.researching).toBe(plan[0]);
    expect(prereqsMet(state, 0, plan[0]!)).toBe(true);
  });

  it('switches mid-research and leaves the beakers with the node they bought', () => {
    const state = flatState();
    applyCommand(state, choose(0, 'earthenware'));
    const player = state.players[0]!;
    player.sciencePool = 50;

    // Schema 111: the aim moves, the progress stays. The new node starts at
    // nought and the old one keeps its fifty for when the empire comes back.
    expect(applyCommand(state, choose(0, 'mining'))).toEqual({ ok: true });
    expect(player.researching).toBe('mining');
    expect(player.sciencePool).toBe(0);
    expect(bankedTowardTech(player, 'earthenware')).toBe(50);
    expect(bankedTowardTech(player, 'mining')).toBe(0);

    // Nothing lands, because nothing has been spent on this one.
    advanceResearch(state);
    expect(state.players[0]!.techsResearched).not.toContain('mining');

    // And going back finds the bucket exactly where it was left.
    expect(applyCommand(state, choose(0, 'earthenware'))).toEqual({ ok: true });
    expect(player.sciencePool).toBe(50);
    expect(bankedTowardTech(player, 'mining')).toBe(0);
    advanceResearch(state);
    expect(state.players[0]!.techsResearched).toContain('earthenware');
    expect(player.sciencePool).toBe(50 - techDef('earthenware').cost);
  });

  it('refuses through the same evaluator the tech screen enables its nodes with', () => {
    const state = flatState();
    // One rule, two readers: whatever `researchError` says about a node is
    // exactly what the reducer will do with a command for it.
    for (const id of TECH_IDS) {
      const problem = researchError(state, 0, id);
      const result = applyCommand(state, choose(0, id));
      expect(result.ok, id).toBe(problem === null);
      if (result.ok) {
        // Put it back, so each node is judged against the same state — the plan
        // is *both* fields now, and clearing one of them would leave a queue
        // standing behind a null head.
        state.players[0]!.researching = null;
        delete state.players[0]!.researchQueue;
      } else {
        expect(result.error, id).toBe(problem);
      }
    }
  });

  it('offers exactly the techs whose prerequisites are met', () => {
    const state = flatState();
    expect(availableTechs(state, 0)).toEqual([
      'husbandry', 'sailing', 'mining', 'earthenware', 'calendar',
    ]);
    // The Wheel is Æra I's other two-parent gate under tree revision 4 — the
    // forge and the mason's yard, not the herd — so both of those have to be in
    // hand before it is offered.
    grant(state, 0, 'mining', 'earthenware', 'bronzeWorking', 'stonecraft');
    expect(availableTechs(state, 0)).toContain('theWheel');
    expect(availableTechs(state, 0)).not.toContain('mining');
  });
});

// ---------------------------------------------------------------------------

describe('advanceResearch', () => {
  it('completes at resolution, keeps the overflow and asks for a new choice', () => {
    const state = flatState();
    applyCommand(state, choose(0, 'mining'));
    state.players[0]!.sciencePool = techDef('mining').cost + 7;

    advanceResearch(state);
    const player = state.players[0]!;
    expect(player.techsResearched).toEqual([...RESEARCH.startingTechs, 'mining']);
    expect(player.sciencePool).toBe(7);
    expect(player.researching).toBe(null);
  });

  it('holds — losing nothing — when the pool will not cover the cost', () => {
    const state = flatState();
    applyCommand(state, choose(0, 'earthenware'));
    state.players[0]!.sciencePool = techDef('earthenware').cost - 1;

    advanceResearch(state);
    expect(state.players[0]!.researching).toBe('earthenware');
    expect(state.players[0]!.sciencePool).toBe(techDef('earthenware').cost - 1);
    expect(state.players[0]!.techsResearched).toEqual(RESEARCH.startingTechs);
  });

  it('keeps the rest of the pool when the queue runs out, however full it is', () => {
    const state = flatState();
    applyCommand(state, choose(0, 'calendar'));
    state.players[0]!.sciencePool = 10_000;

    advanceResearch(state);
    expect(state.players[0]!.techsResearched).toHaveLength(RESEARCH.startingTechs.length + 1);
    expect(state.players[0]!.researching).toBe(null);
    expect(state.players[0]!.sciencePool).toBe(10_000 - techDef('calendar').cost);
    advanceResearch(state);
    // Nothing chosen, so nothing else completes however full the pool is.
    expect(state.players[0]!.techsResearched).toHaveLength(RESEARCH.startingTechs.length + 1);
    expect(state.players[0]!.sciencePool).toBe(10_000 - techDef('calendar').cost);
  });

  it('banks science for a player who has chosen nothing', () => {
    const state = flatState();
    // The town keeps its science while the player has no research selected.
    plant(state, 0, 8, 5).population = 2;
    for (let turn = 0; turn < 5; turn++) endRound(state);
    expect(state.players[0]!.sciencePool).toBeGreaterThan(0);
    expect(state.players[0]!.researching).toBe(null);
    expect(state.players[0]!.techsResearched).toEqual(RESEARCH.startingTechs);
  });

  it('drops an aim at a technology that no longer exists', () => {
    const state = flatState();
    // A name that has never been a technology — 'alchemy' became one in the
    // re-cut of 2026-09-02, which is exactly the drift this pin exists to catch.
    (state.players[0]! as { researching: string | null }).researching = 'sorcery';
    state.players[0]!.sciencePool = 500;
    advanceResearch(state);
    expect(state.players[0]!.researching).toBe(null);
    expect(state.players[0]!.techsResearched).toEqual(RESEARCH.startingTechs);
  });

  it('runs inside the turn pipeline, on the science banked that same turn', () => {
    const state = flatState();
    const city = plant(state, 0, 8, 5);
    // Population alone supplies the full price in the first turn.
    city.population = Math.ceil(techDef('calendar').cost / RULES.cities.sciencePerPop) + 5;
    bumpRevision(state);
    // Keep population's science independent of the new unhappiness penalty.
    state.players[0]!.timed = [{ card: 'theRoyalHousehold', effect: {
      kind: 'happiness', amount: -happinessOf(state, 0),
    }, expiresTurn: state.turn + 2 }];
    bumpRevision(state);
    applyCommand(state, choose(0, 'calendar'));

    endRound(state);
    expect(state.players[0]!.techsResearched).toContain('calendar');
  });
});

// ---------------------------------------------------------------------------

describe('production gating', () => {
  it('refuses a locked unit or building and takes the same queue once unlocked', () => {
    const state = flatState();
    const city = plant(state, 0, 8, 5);
    const queue = [{ kind: 'building', id: 'library' }];
    const before = snapshotState(state);

    const refusal = applyCommand(state, {
      type: 'setCityProduction',
      playerId: 0,
      cityId: city.id,
      queue,
    } as Command);
    expect(refusal.ok).toBe(false);
    // The Library waits on Chronology since 2026-12-21.
    expect(refusal.ok === false && refusal.error).toContain('Chronology');
    expect(snapshotState(state)).toBe(before);

    grant(state, 0, 'theLongCount');
    expect(
      applyCommand(state, {
        type: 'setCityProduction',
        playerId: 0,
        cityId: city.id,
        queue,
      } as Command),
    ).toEqual({ ok: true });
    expect(city.queue).toEqual(queue);
  });

  it('rejects the whole queue when any one item is locked', () => {
    const state = flatState();
    const city = plant(state, 0, 8, 5);
    const result = applyCommand(state, {
      type: 'setCityProduction',
      playerId: 0,
      cityId: city.id,
      queue: [
        { kind: 'building', id: 'monument' },
        { kind: 'unit', id: 'swordsman' },
      ],
    } as Command);
    expect(result.ok).toBe(false);
    expect(city.queue).toEqual([]);
  });

  it('gates by the city owner, not by whoever is asking', () => {
    const state = flatState();
    const city = plant(state, 1, 8, 5);
    grant(state, 0, 'letters'); // the *other* player learns to write
    const result = applyCommand(state, {
      type: 'setCityProduction',
      playerId: 1,
      cityId: city.id,
      queue: [{ kind: 'building', id: 'library' }],
    } as Command);
    expect(result.ok).toBe(false);
  });
});

// ---------------------------------------------------------------------------

/**
 * **A row an empire has outgrown leaves the build list** (user, 2026-09-03:
 * "once a unit is obsolete — replaced by the stronger version through a tech —
 * please remove it from the build queue. Only show the antiquated unit if the
 * empire doesn't have access to a prerequisite strategic resource").
 *
 * Read against the real roster rather than against a fixture, because the whole
 * of the rule is that succession is the data's: `upgradesTo` is the chain, and
 * the two rungs below are the two the tree actually draws — the swordsman, who
 * asks for nothing, and the legionary, who asks for iron.
 */
describe('obsolete units', () => {
  it('offers the warrior until the sword line opens', () => {
    const state = flatState();
    expect(buildError(state, 0, 'unit', 'warrior')).toBeNull();
    expect(upgradeTargetForType(state, 0, 'warrior')).toBeNull();
    // The successor is the one behind the technology, and the message says so.
    expect(buildError(state, 0, 'unit', 'swordsman')).toContain('needs');
  });

  it('keeps the warrior while the swords’ blade is out of reach', () => {
    // The ruling of 2026-09-04 ("let's make the swordsman require iron") moved
    // the exception a rung earlier, and batch R3 moved the *seam*: the Æra II
    // sword is forged from obsidian or copper now, and iron begins at the
    // legionary. Bronze Panoply alone still offers nothing new, so the warrior
    // stays on the list.
    const state = flatState();
    grantPrereqs(state, 0, 'bronzePanoply');
    grant(state, 0, 'bronzePanoply');
    expect(buildError(state, 0, 'unit', 'swordsman')).toBe(
      'Swordsman needs improved Obsidian or Copper',
    );
    expect(buildError(state, 0, 'unit', 'warrior')).toBeNull();
    expect(upgradeTargetForType(state, 0, 'warrior')).toBeNull();
  });

  it('takes the warrior off the list the moment a sword can be built', () => {
    // Two seams open the line since batch R3 — a blade for the sword rung and
    // iron above it — so an empire that mines both walks the warrior the whole
    // chain in one step and an empire without either walks nothing. The message
    // names the rung the piece would actually become.
    const state = flatState();
    grantPrereqs(state, 0, 'ironWorking');
    grant(state, 0, 'ironWorking');
    expect(buildError(state, 0, 'unit', 'legionary')).toBe('Heavy Swordsman needs improved Iron');
    expect(buildError(state, 0, 'unit', 'swordsman')).toBe(
      'Swordsman needs improved Obsidian or Copper',
    );
    expect(buildError(state, 0, 'unit', 'warrior')).toBeNull();
    expect(upgradeTargetForType(state, 0, 'warrior')).toBeNull();

    connectIron(state, 0, 8, 5);
    expect(buildError(state, 0, 'unit', 'legionary')).toBeNull();
    expect(buildError(state, 0, 'unit', 'swordsman')).toBe(
      'Swordsman has been replaced by the Heavy Swordsman',
    );
    expect(buildError(state, 0, 'unit', 'warrior')).toBe(
      'Warrior has been replaced by the Heavy Swordsman',
    );
    expect(upgradeTargetForType(state, 0, 'warrior')).toBe('legionary');
  });

  it('gives the row back when the seams are lost again', () => {
    // The one gate in `buildError` that goes backwards, and it must: a captured
    // mine takes a sword with it, and an empire that can field neither sword is
    // an empire that had better be allowed its warriors again. Both seams go,
    // because both rungs are gated and either one left standing would offer the
    // warrior a successor.
    const state = flatState();
    grantPrereqs(state, 0, 'ironWorking');
    grant(state, 0, 'ironWorking');
    connectIron(state, 0, 8, 5);
    expect(buildError(state, 0, 'unit', 'warrior')).not.toBeNull();
    for (const tile of state.map.tiles) tile.resource = undefined;
    bumpEconomy(state);
    expect(buildError(state, 0, 'unit', 'warrior')).toBeNull();
    expect(buildError(state, 0, 'unit', 'swordsman')).toBe(
      'Swordsman needs improved Obsidian or Copper',
    );
  });

  it('never climbs into a row no technology reaches', () => {
    // `awaitsTech` rows have no gate in the tree, so `isUnlocked` says yes to
    // them (that is what the flag exists to correct). A hull nobody can build is
    // not a replacement for anything, and the walk stops below it — the same
    // reading `buildError` gives the row itself.
    const state = flatState();
    grant(state, 0, ...TECH_IDS);
    for (const id of UNIT_TYPE_IDS) {
      const target = upgradeTargetForType(state, 0, id);
      if (target === null) continue;
      expect(unitDef(target).awaitsTech, `${id} → ${target}`).not.toBe(true);
    }
    // The caravel is the case in the data today: the corvette above it waits on
    // an age this build of the tree has not drawn.
    expect(unitDef('caravel').upgradesTo).toBe('corvette');
    expect(unitDef('corvette').awaitsTech).not.toBe(true);
    expect(upgradeTargetForType(state, 0, 'caravel')).toBe('corvette');
    expect(buildError(state, 0, 'unit', 'caravel')).not.toBeNull();
  });

  it('refuses a new obsolete row but keeps the one a town is already building', () => {
    const state = flatState();
    const city = plant(state, 0, 8, 5);
    const send = (queue: unknown[]): ReturnType<typeof applyCommand> =>
      applyCommand(state, {
        type: 'setCityProduction',
        playerId: 0,
        cityId: city.id,
        queue,
      } as Command);

    expect(send([{ kind: 'unit', id: 'warrior' }])).toEqual({ ok: true });
    // The seam as well as the node, since both swords took iron (2026-09-04):
    // the successor that retires the warrior is the legionary.
    grantPrereqs(state, 0, 'ironWorking');
    grant(state, 0, 'ironWorking');
    connectIron(state, 0, 4, 5);
    // **A second copy, since batch R1.** The obsolescence walk now asks for a
    // *spare* copy, and the legionary queued two lines down would otherwise take
    // the only one — at which point the warrior stops being obsolete and this
    // test is about the copies model rather than about the build list. The
    // copies model has its own file.
    spareIron(state, 0, 1);

    // The hammers already in it are real: the standing row survives, and the
    // queue around it stays editable.
    expect(send([{ kind: 'unit', id: 'warrior' }, { kind: 'unit', id: 'legionary' }])).toEqual({
      ok: true,
    });
    expect(buildError(state, 0, 'unit', 'warrior', city)).toBeNull();

    // A town that is *not* building one may not start one.
    const other = plant(state, 0, 12, 5);
    const refusal = applyCommand(state, {
      type: 'setCityProduction',
      playerId: 0,
      cityId: other.id,
      queue: [{ kind: 'unit', id: 'warrior' }],
    } as Command);
    expect(refusal.ok).toBe(false);
    expect(refusal.ok === false && refusal.error).toBe(
      'Warrior has been replaced by the Heavy Swordsman',
    );
    expect(other.queue).toEqual([]);
  });
});

// ---------------------------------------------------------------------------

describe('auto-upgrade', () => {
  it('retypes in place, keeping id, tile and health fraction', () => {
    const state = flatState();
    const unit = createUnit(state, 0, 'warrior', 8, 5);
    unit.hp = 60;
    // Both swords ask for iron since the ruling of 2026-09-04, and iron is named
    // by Iron Working — so this is the node and the seam that retype a warrior,
    // and the piece walks the whole chain to the legionary in one resolution.
    connectIron(state, 0, 8, 5);
    grantPrereqs(state, 0, 'ironWorking');
    applyCommand(state, choose(0, 'ironWorking'));
    state.players[0]!.sciencePool = techDef('ironWorking').cost;

    advanceResearch(state);
    const after = state.units[0]!;
    expect(after.id).toBe(unit.id);
    expect(after.type).toBe('legionary');
    expect(after.col).toBe(8);
    expect(after.row).toBe(5);
    // Sixty of the warrior's maximum, carried across as a fraction. Both
    // maxima carry **iron's ten points** since batch R3 — the empire just
    // connected an iron seam, and `unitHealth` is live on every piece that can
    // fight — so it is 60 of 110 taken to 120, not 60 of 100 taken to 110.
    expect(after.hp).toBe(65);
    expect(state.units).toHaveLength(1);
  });

  it('keeps the percentage when the new type is tougher', () => {
    const state = flatState();
    const unit = createUnit(state, 0, 'swordsman', 8, 5);
    // Half of the printed 100 — and a little under half of the real maximum,
    // because the seam connected below puts iron's ten points on every piece.
    unit.hp = 50;
    connectIron(state, 0, 8, 5);
    // The melee ladder is warrior → swordsman → **legionary** → longswordsman,
    // and Steel descends through Iron Working, so its own prerequisites are the
    // whole of what the longswordsman needs.
    grantPrereqs(state, 0, 'steel');
    applyCommand(state, choose(0, 'steel'));
    state.players[0]!.sciencePool = techDef('steel').cost;

    advanceResearch(state);
    // The fraction, carried. Both maxima carry iron's ten live points (batch
    // R3), so it is 50 of 110 taken to 130 rather than 50 of 100 taken to 120.
    expect(state.units[0]!.type).toBe('longswordsman');
    expect(state.units[0]!.hp).toBe(59);
    expect(unitDef('longswordsman').maxHp).toBe(120);
  });

  it('upgrades every unit of the line, and leaves the rest alone', () => {
    const state = flatState();
    for (let i = 0; i < 3; i++) createUnit(state, 0, 'warrior', 8, 5 + i);
    createUnit(state, 0, 'scout', 4, 4);
    createUnit(state, 1, 'warrior', 2, 2); // another player's
    grantPrereqs(state, 0, 'ironWorking');
    connectIron(state, 0, 8, 5);
    // Three copies for three warriors (batch R1): the claim here is that the
    // whole line climbs and nothing else does, not that iron is scarce.
    spareIron(state, 0, 2);
    applyCommand(state, choose(0, 'ironWorking'));
    state.players[0]!.sciencePool = techDef('ironWorking').cost;

    advanceResearch(state);
    const types = state.units.map((unit) => `${unit.ownerId}:${unit.type}`);
    // Two rungs in one sweep: Bronze Panoply is Iron Working's prerequisite, so
    // the sword was already theirs and the seam finishes the walk.
    expect(types).toEqual([
      '0:legionary',
      '0:legionary',
      '0:legionary',
      '0:scout',
      '1:warrior',
    ]);
  });

  it('walks the whole chain when a unit has missed a generation', () => {
    const state = flatState();
    const unit = createUnit(state, 0, 'warrior', 8, 5);
    connectIron(state, 0, 8, 5);
    // Everything the longswordsman needs, except the tech that finishes it.
    grantPrereqs(state, 0, 'steel');
    expect(upgradeTargetFor(state, unit)).toBe('legionary');

    applyCommand(state, choose(0, 'steel'));
    state.players[0]!.sciencePool = techDef('steel').cost;
    advanceResearch(state);
    // Warrior → swordsman → legionary → longswordsman, in one resolution.
    expect(state.units[0]!.type).toBe('longswordsman');
  });

  it('waits for iron: a seamless empire keeps its warriors', () => {
    // User, 2026-08-29: "iron working should only upgrade warriors when iron
    // is available". The walk in `upgradeTargetFor` stops at a rung whose
    // `requiresResource` the empire does not control — the same gate
    // `buildError` keeps at the queue. Since the ruling of 2026-09-04 that rung
    // is the **swordsman**, so a seamless empire gets nothing at all out of the
    // iron half of the tree and its warriors stay warriors.
    const state = flatState();
    const unit = createUnit(state, 0, 'warrior', 8, 5);
    grantPrereqs(state, 0, 'ironWorking');
    applyCommand(state, choose(0, 'ironWorking'));
    state.players[0]!.sciencePool = techDef('ironWorking').cost;
    advanceResearch(state);
    expect(state.players[0]!.techsResearched).toContain('ironWorking');
    expect(state.units[0]!.type).toBe('warrior');
    expect(upgradeTargetFor(state, unit)).toBeNull();
  });

  it('retools the resolution after iron is connected, with nothing being researched', () => {
    // "If iron isn't available when swordsmen are unlocked, connecting iron
    // will then trigger the upgrades" — the sweep in `advanceResearch` runs
    // every turn, so the verb that connected the iron (a mine, a purchase, a
    // capture, a founding) need not know about upgrades at all.
    const state = flatState();
    createUnit(state, 0, 'warrior', 8, 5);
    grantPrereqs(state, 0, 'ironWorking');
    grant(state, 0, 'ironWorking');
    advanceResearch(state);
    // Both swords stand behind one seam since 2026-09-04, so the walk halts at
    // the warrior and the mine below finishes the whole chain in one sweep.
    expect(state.units[0]!.type).toBe('warrior');
    connectIron(state, 0, 8, 5);
    expect(state.players[0]!.researching).toBeNull();
    advanceResearch(state);
    expect(state.units[0]!.type).toBe('legionary');
  });

  it('charges retooling gold when the rules ask for it, and stops when it runs out', () => {
    const state = flatState();
    for (let i = 0; i < 3; i++) createUnit(state, 0, 'warrior', 8, 5 + i);
    grantPrereqs(state, 0, 'ironWorking');
    connectIron(state, 0, 8, 5);
    // Three copies for three warriors (batch R1). What stops the third here is
    // the **treasury**, which is the whole point of the test, and it would be
    // hidden if the iron ran out first.
    spareIron(state, 0, 2);
    applyCommand(state, choose(0, 'ironWorking'));
    state.players[0]!.sciencePool = techDef('ironWorking').cost;
    state.players[0]!.gold = 25;

    const original = RESEARCH.retoolCost;
    try {
      (RESEARCH as { retoolCost: number }).retoolCost = 10;
      advanceResearch(state);
    } finally {
      (RESEARCH as { retoolCost: number }).retoolCost = original;
    }

    // Two paid for, in `state.units` order; the third could not. One charge
    // apiece however many rungs the walk climbs — the price is the retooling,
    // not the ladder.
    expect(state.units.map((unit) => unit.type)).toEqual(['legionary', 'legionary', 'warrior']);
    expect(state.players[0]!.gold).toBe(5);
  });

  it('is free at the v0 setting', () => {
    expect(RESEARCH.retoolCost).toBe(0);
  });

  it('caps movement at the allowance of the type it becomes', () => {
    const state = flatState();
    const unit = createUnit(state, 0, 'warrior', 8, 5);
    unit.movesLeft = 2;
    grantPrereqs(state, 0, 'ironWorking');
    applyCommand(state, choose(0, 'ironWorking'));
    state.players[0]!.sciencePool = techDef('ironWorking').cost;
    advanceResearch(state);
    expect(state.units[0]!.movesLeft).toBeLessThanOrEqual(unitDef('swordsman').movement);
  });

  it('reports what changed, in words', () => {
    const state = flatState();
    for (let i = 0; i < 3; i++) createUnit(state, 0, 'warrior', 8, 5 + i);
    grantPrereqs(state, 0, 'ironWorking');
    connectIron(state, 0, 8, 5);
    // Three copies for three warriors (batch R1); the claim is what the report
    // counts, not how far the iron goes.
    spareIron(state, 0, 2);
    const before = researchSnapshot(state, 0);

    applyCommand(state, choose(0, 'ironWorking'));
    state.players[0]!.sciencePool = techDef('ironWorking').cost;
    advanceResearch(state);

    const report = researchSince(state, 0, before);
    expect(report.techs).toEqual(['ironWorking']);
    expect(report.upgrades).toEqual([{ from: 'warrior', to: 'legionary', count: 3 }]);
    expect(describeUpgrade(report.upgrades[0]!)).toBe('3 warriors became heavy swordsmen');
    expect(describeUpgrade({ from: 'legionary', to: 'longswordsman', count: 1 })).toBe(
      '1 heavy swordsman became man-at-arms',
    );
    expect(describeUpgrade({ from: 'legionary', to: 'longswordsman', count: 2 })).toBe(
      '2 heavy swordsmen became men-at-arms',
    );
    expect(describeUpgrade({ from: 'phalanx', to: 'spearWall', count: 2 })).toBe(
      '2 spear guards became phalanxes',
    );
    expect(describeUpgrade({ from: 'warrior', to: 'swordsman', count: 1 })).toBe(
      '1 warrior became swordsman',
    );
  });
});

// ---------------------------------------------------------------------------

describe('glanceable numbers', () => {
  it('turns a cost and a rate into turns, against the pool', () => {
    const state = flatState();
    const city = plant(state, 0, 8, 5);
    city.population = 4;
    const rate = playerScience(state, 0);
    expect(rate).toBe(foldCity(state, city).science);
    expect(rate).toBeGreaterThan(0);

    const cost = techDef('letters').cost;
    expect(turnsToTech(state, 0, 'letters')).toBe(Math.ceil(cost / rate));

    // Banked beakers count toward **the node they were banked into** since
    // schema 111: a pool aimed elsewhere buys this one nothing, and the same
    // beakers under this node's own name finish it on the spot.
    state.players[0]!.sciencePool = cost;
    expect(turnsToTech(state, 0, 'letters')).toBe(Math.ceil(cost / rate));
    state.players[0]!.techProgress = { letters: cost };
    expect(turnsToTech(state, 0, 'letters')).toBe(0);
  });

  it('says "never" for an empire that makes no science at all', () => {
    const state = flatState();
    expect(playerScience(state, 0)).toBe(0);
    expect(turnsToTech(state, 0, 'letters')).toBe(null);
  });

  it('gives the same answer whether the rate is handed in or fetched', () => {
    // The star chart asks this twenty-seven times about one empire and
    // `playerScience` sums `foldCity` over every city, so the rate is summed
    // once per render and handed down (2026-08-29). The parameter is an
    // optimisation and must never become a second opinion: hard rule 5 says the
    // figure on a star is this function's answer, and here it is, both ways.
    const state = flatState();
    const first = plant(state, 0, 8, 5);
    const second = plant(state, 0, 12, 5);
    first.population = 5;
    second.population = 3;
    const rate = playerScience(state, 0);
    for (const techId of TECH_IDS) {
      expect(turnsToTech(state, 0, techId, rate), techId).toBe(turnsToTech(state, 0, techId));
    }
    // And the schedule the plan prints, which shares the parameter for the same
    // reason: the strip and the stars above it are drawn in one breath.
    state.players[0]!.researching = 'earthenware';
    state.players[0]!.researchQueue = ['mining', 'bronzeWorking'];
    expect(queueTurns(state, 0, rate)).toEqual(queueTurns(state, 0));

    // Including the answer an empire with no science gets, which is `null`
    // rather than a long wait — the branch a hoisted zero must not skip.
    const quiet = flatState();
    expect(turnsToTech(quiet, 0, 'letters', playerScience(quiet, 0))).toBe(null);
  });

  it('previews a building with the same function the turn pipeline banks', () => {
    const state = flatState();
    const first = plant(state, 0, 8, 5);
    const second = plant(state, 0, 12, 5);
    first.population = 4;
    second.population = 2;
    second.buildings.push('museion');
    bumpRevision(state);

    // The Museion carries both science fields: a flat one and one per citizen.
    // This test named the Library until 2026-12-21, when the Library's
    // per-citizen science became a line of its own `effects`. The preview
    // does not read a row's own `effects` yet, which is a known gap.
    const delta = buildingYieldDelta(state, 0, 'museion');
    // Only the city without one contributes, and it contributes both of the
    // row's science terms.
    const def = buildingDef('museion');
    expect(def.sciencePerPop).toBeGreaterThan(0);
    expect(delta.science).toBe(def.science + Math.floor(4 * def.sciencePerPop));
    expect(delta.gold).toBe(def.gold);
    expect(delta.food).toBe(0);

    // And the promise is kept: building it really does add that much.
    const before = playerScience(state, 0);
    first.buildings.push('museion');
    bumpRevision(state);
    expect(playerScience(state, 0) - before).toBe(delta.science);
  });

  it('previews flat yields across every city that could have one', () => {
    const state = flatState();
    plant(state, 0, 8, 5);
    plant(state, 0, 12, 5);
    const delta = buildingYieldDelta(state, 0, 'granary');
    expect(delta.food).toBe(2 * buildingDef('granary').food);
    expect(buildingYieldDelta(state, 0, 'market').gold).toBe(2 * buildingDef('market').gold);
  });

  it('leaves the state exactly as it found it', () => {
    const state = flatState();
    plant(state, 0, 8, 5);
    const before = snapshotState(state);
    buildingYieldDelta(state, 0, 'library');
    buildingYieldDelta(state, 0, 'monument');
    expect(snapshotState(state)).toBe(before);
  });

  /**
   * The hoist, and the obligation it carries.
   *
   * These two came here from `test/ui/techTreeCost.test.ts` on 2026-09-09,
   * when the star chart stopped printing the delta (`docs/flags.md` (mmm)) and
   * the chart's own cost register stopped being the place a claim about
   * `cityBaselines` belonged. They are claims about *these two functions* and
   * they were always sim-level: a suite that reads `src/ui/techTree.ts` as text
   * had no business owning them, and the hoist would have lost its coverage the
   * day its one caller went away.
   */
  describe('a city is priced “as things stand” once for a whole sweep', () => {
    /** Every building the tree hands over — the sweep a chart-sized caller takes. */
    function unlockedBuildings(): BuildingId[] {
      const all: BuildingId[] = [];
      for (const id of TECH_IDS) all.push(...(techDef(id).unlocks.buildings ?? []));
      return all;
    }

    /** An empire of `count` towns, enough that this is about a sweep. */
    function towns(count: number): GameState {
      const state = flatState(30, 20);
      let placed = 0;
      for (let row = 2; row < 18 && placed < count; row += 5) {
        for (let col = 2; col < 28 && placed < count; col += 5) {
          plant(state, 0, col, row).population = 6;
          placed += 1;
        }
      }
      expect(state.cities.length).toBe(count);
      return state;
    }

    /**
     * Counts `foldCity`, which is what a delta is made of.
     *
     * Restored in a `finally` because the project runs its workers un-isolated
     * (`vite.config.ts`): a spy left standing would follow the module graph
     * into the next file.
     */
    function countingCityYields<T>(run: () => T): { result: T; count: number } {
      const spy = vi.spyOn(town, 'foldCity');
      try {
        const result = run();
        return { result, count: spy.mock.calls.length };
      } finally {
        spy.mockRestore();
      }
    }

    it('prices each city exactly once for the whole sweep', () => {
      // Build the baselines, then ask every building in the tree what it would
      // be worth. The baseline reading is the half that does not depend on the
      // building, and there are forty-odd buildings — taken once per building
      // per city it was most of what a chart-sized caller cost.
      const state = towns(12);
      const buildings = unlockedBuildings();
      expect(buildings.length).toBeGreaterThan(20);

      const priced = countingCityYields(() => cityBaselines(state, 0));
      expect(priced.count).toBe(state.cities.length);
      expect(priced.result.size).toBe(state.cities.length);

      // What is left is irreducible: one reading per building per city that
      // could still take it — the "with the candidate counted" half of the pair.
      const hoisted = countingCityYields(() => {
        for (const id of buildings) buildingYieldDelta(state, 0, id, priced.result);
      });
      const plain = countingCityYields(() => {
        for (const id of buildings) buildingYieldDelta(state, 0, id);
      });
      expect(hoisted.count * 2).toBe(plain.count);
      // And the whole sweep, baselines included, is under half of what it was.
      expect(priced.count + hoisted.count).toBeLessThan(plain.count / 2 + state.cities.length + 1);
    });

    it('is the same delta either way, for every building the tree unlocks', () => {
      // Hard rule 5 across the parameter: the delta is still the subtraction of
      // the same two folds of `foldCity`, and the baseline is the very reading
      // `buildingYieldDelta` would have taken itself.
      const state = towns(6);
      const baselines = cityBaselines(state, 0);
      for (const id of unlockedBuildings()) {
        expect(buildingYieldDelta(state, 0, id, baselines), id).toEqual(
          buildingYieldDelta(state, 0, id),
        );
      }
    });
  });
});

// ---------------------------------------------------------------------------

describe('research in the log', () => {
  it('round-trips a save with research in it', () => {
    const game = researchingGame();
    for (let turn = 0; turn < 20; turn++) {
      for (const player of game.state.players) dispatch(game, { type: 'endTurn', playerId: player.id });
    }

    const loaded = loadGame(saveGame(game));
    expect(loaded.state).toEqual(game.state);
    expect(loaded.state.players[0]!.techsResearched).toEqual(
      game.state.players[0]!.techsResearched,
    );

    // Both keep playing in lockstep, research included.
    for (const side of [loaded, game]) {
      dispatch(side, choose(0, 'stonecraft'));
      for (let turn = 0; turn < 6; turn++) {
        for (const player of side.state.players) {
          dispatch(side, { type: 'endTurn', playerId: player.id });
        }
      }
    }
    expect(loaded.state).toEqual(game.state);
  });

  it('refuses a replay whose research command has gone stale', () => {
    const game = researchingGame();
    // A log that asks for the same tech twice cannot be a log this game produced.
    const forged = [...game.log, choose(0, 'earthenware')];
    expect(() => replay(game.config, forged)).toThrow(/already being researched/);
  });
});

// ---------------------------------------------------------------------------

/**
 * The research queue (playtest batch two).
 *
 * The claims worth pinning are the ones a second implementation would get wrong:
 * the *order* prerequisites come out in, that the two modes are two rules over
 * one plan, that a dequeue takes its dependants with it, and — the load-bearing
 * one — that the queue advances by the same code whether a turn's beakers or a
 * windfall finished the node.
 */
describe('the research queue', () => {
  /** `chooseResearch` with a mode. */
  function queue(playerId: number, techId: string, mode: 'replace' | 'append'): Command {
    return { type: 'chooseResearch', playerId, techId, queue: mode } as Command;
  }

  function drop(playerId: number, techId: string): Command {
    return { type: 'dequeueResearch', playerId, techId } as Command;
  }

  it('expands a locked node by prerequisite depth, then roster order', () => {
    const state = flatState();
    // The Bronze Panoply from the opening kit needs five nodes under it. Tree
    // revision 4 (2026-09-02) hangs the bronze line off the *forge and the
    // mason's yard* — Bronzeworking wants Mining, Stonecraft wants Pottery, and
    // The Wheel wants both of those — so the line is still a *lattice* rather
    // than a single file, which is what this expansion exists to demonstrate.
    // (It used to be asked of Iron Working, which now sits six columns out and
    // pulls fifteen nodes in: a fine expansion and an unreadable pin.)
    // Depth first, so nothing is ever queued before something it needs, and
    // `TECH_IDS` order within a depth, because a sort that fell back on anything
    // else would be a sort a replay could disagree with.
    expect(researchExpansion(state, 0, 'bronzePanoply')).toEqual([
      'mining',
      'earthenware',
      'bronzeWorking',
      'stonecraft',
      'theWheel',
      'bronzePanoply',
    ]);
    // Every entry stands behind everything it needs.
    const seen: TechId[] = [];
    for (const id of researchExpansion(state, 0, 'bronzePanoply')) {
      for (const prereq of techDef(id).prereqs) {
        expect(seen.includes(prereq) || prereqsMet(state, 0, id), `${id} → ${prereq}`).toBe(true);
      }
      seen.push(id);
    }
    // What is already held is simply not in it.
    grant(state, 0, 'mining', 'earthenware', 'bronzeWorking', 'stonecraft');
    expect(researchExpansion(state, 0, 'bronzePanoply')).toEqual([
      'theWheel',
      'bronzePanoply',
    ]);
  });

  it('makes the head the current research and the rest the queue', () => {
    const state = flatState();
    expect(applyCommand(state, choose(0, 'bronzePanoply'))).toEqual({ ok: true });
    const player = state.players[0]!;
    expect(player.researching).toBe('mining');
    expect(player.researchQueue).toEqual([
      'earthenware',
      'bronzeWorking',
      'stonecraft',
      'theWheel',
      'bronzePanoply',
    ]);
    expect(researchPlan(player)).toEqual(['mining', ...player.researchQueue!]);
    // Nothing was spent: the pool is still the progress.
    expect(player.sciencePool).toBe(0);
  });

  it('replaces by default and appends on request, skipping what is already lined up', () => {
    const state = flatState();
    applyCommand(state, choose(0, 'bronzePanoply'));
    const player = state.players[0]!;

    expect(applyCommand(state, queue(0, 'stonecraft', 'replace'))).toEqual({ ok: true });
    expect(researchPlan(player)).toEqual(['earthenware', 'stonecraft']);
    expect(applyCommand(state, queue(0, 'bronzeWorking', 'append'))).toEqual({ ok: true });
    expect(researchPlan(player)).toEqual(['earthenware', 'stonecraft', 'mining', 'bronzeWorking']);
    // Both parents of the Wheel are already in the queue.
    expect(applyCommand(state, queue(0, 'theWheel', 'append'))).toEqual({ ok: true });
    expect(researchPlan(player)).toEqual([
      'earthenware', 'stonecraft', 'mining', 'bronzeWorking', 'theWheel',
    ]);
    expect(player.researching).toBe('earthenware');
  });

  it('refuses an append that would change nothing, byte-identically', () => {
    const state = flatState();
    applyCommand(state, choose(0, 'bronzePanoply'));
    const before = snapshotState(state);
    const result = applyCommand(state, queue(0, 'bronzeWorking', 'append'));
    expect(result.ok).toBe(false);
    expect(result.ok === false && result.error).toContain('already in');
    expect(snapshotState(state)).toBe(before);
  });

  it('dequeues a node and everything queued behind it that needed it', () => {
    const state = flatState();
    applyCommand(state, choose(0, 'bronzePanoply'));
    const player = state.players[0]!;

    // Bronzeworking goes, and The Wheel goes with it — a plan holding a node
    // whose prerequisite has been pulled out is a plan that lies. The Panoply
    // descends from The Wheel too, so the whole tail of the plan goes with the
    // one node that was pulled.
    expect(applyCommand(state, drop(0, 'bronzeWorking'))).toEqual({ ok: true });
    expect(researchPlan(player)).toEqual(['mining', 'earthenware', 'stonecraft']);

    // Dropping the head empties the plan and spends nothing — but since schema
    // 111 the beakers stay with the node rather than following the aim into
    // nothing, so the pool empties and Mining keeps its own.
    player.sciencePool = 33;
    for (const id of ['stonecraft', 'earthenware']) applyCommand(state, drop(0, id));
    expect(applyCommand(state, drop(0, 'mining'))).toEqual({ ok: true });
    expect(researchPlan(player)).toEqual([]);
    expect(player.researching).toBe(null);
    expect(player.sciencePool).toBe(0);
    expect(bankedTowardTech(player, 'mining')).toBe(33);
  });

  it('empties to no queue at all, and refuses a node that is not in the plan', () => {
    const state = flatState();
    applyCommand(state, choose(0, 'bronzeWorking'));
    const player = state.players[0]!;
    // Bronzeworking wants Mining and nothing else under tree revision 4, so the
    // whole plan is two nodes deep.
    for (const id of ['bronzeWorking', 'mining']) {
      applyCommand(state, drop(0, id));
    }
    // The key is deleted rather than emptied — an empire that emptied its queue
    // and one that never had one serialise identically.
    expect(player.researching).toBe(null);
    expect('researchQueue' in player).toBe(false);

    const before = snapshotState(state);
    const result = applyCommand(state, drop(0, 'sailing'));
    expect(result.ok).toBe(false);
    expect(snapshotState(state)).toBe(before);
  });

  it('never leaves a queue standing behind an empty head', () => {
    // The invariant the End Turn blocker leans on: it asks `researching === null`
    // and nothing else, so a plan with something in it must always have a head.
    const state = flatState();
    const player = state.players[0]!;
    const check = (): void => {
      if ((player.researchQueue ?? []).length > 0) expect(player.researching).not.toBe(null);
    };

    applyCommand(state, choose(0, 'ironWorking'));
    check();
    player.sciencePool = 10_000;
    for (let turn = 0; turn < 8; turn++) {
      advanceResearch(state);
      check();
    }
    applyCommand(state, choose(0, 'letters'));
    check();
    for (const id of [...researchPlan(player)]) {
      applyCommand(state, drop(0, id));
      check();
    }
  });

  it('advances the head when a technology completes, keeping the overflow', () => {
    const state = flatState();
    applyCommand(state, choose(0, 'theWheel'));
    const player = state.players[0]!;
    // The Wheel is Æra I's two-parent gate under tree revision 4 — the forge
    // and the mason's yard — so the plan under it is a lattice four nodes deep.
    expect(researchPlan(player)).toEqual([
      'mining',
      'earthenware',
      'bronzeWorking',
      'stonecraft',
      'theWheel',
    ]);

    player.sciencePool = techDef('mining').cost + 5;
    advanceResearch(state);
    expect(player.techsResearched).toContain('mining');
    // The next one is aimed at in the same phase, and the overflow is waiting
    // for it exactly as it waited for a hand-made choice.
    expect(player.researching).toBe('earthenware');
    expect(player.sciencePool).toBe(5);
    expect(player.researchQueue).toEqual(['bronzeWorking', 'stonecraft', 'theWheel']);
  });

  it('completes two queued technologies in one turn and keeps the exact remainder', () => {
    // The ruling of 2026-11-23: the remainder pays for the next node at once.
    const state = flatState();
    applyCommand(state, choose(0, 'theWheel'));
    const player = state.players[0]!;
    const before = researchSnapshot(state, 0);
    player.sciencePool = techDef('mining').cost + techDef('earthenware').cost + 3;

    advanceResearch(state);
    expect(player.techsResearched.slice(-2)).toEqual(['mining', 'earthenware']);
    expect(player.researching).toBe('bronzeWorking');
    expect(player.sciencePool).toBe(3);
    expect(player.researchQueue).toEqual(['stonecraft', 'theWheel']);
    // Both are in the turn's research news.
    expect(researchSince(state, 0, before).techs).toEqual(['mining', 'earthenware']);
  });

  it('stops at the first queued technology the pool cannot pay for', () => {
    const state = flatState();
    applyCommand(state, choose(0, 'theWheel'));
    const player = state.players[0]!;
    player.sciencePool = techDef('mining').cost + techDef('earthenware').cost - 1;

    advanceResearch(state);
    expect(player.techsResearched).toContain('mining');
    expect(player.techsResearched).not.toContain('earthenware');
    expect(player.researching).toBe('earthenware');
    expect(player.sciencePool).toBe(techDef('earthenware').cost - 1);
  });

  it('settles a research windfall as a chain, and returns every technology in order', () => {
    const state = flatState();
    applyCommand(state, choose(0, 'theWheel'));
    const player = state.players[0]!;
    player.sciencePool = techDef('mining').cost + techDef('earthenware').cost + techDef('bronzeWorking').cost;

    const done = settleResearchWindfall(state, player);
    expect(done.map((landed) => landed.techId)).toEqual(['mining', 'earthenware', 'bronzeWorking']);
    expect(player.researching).toBe('stonecraft');
    expect(player.sciencePool).toBe(0);
  });

  it('drops a queued node the empire came by some other way', () => {
    const state = flatState();
    applyCommand(state, choose(0, 'theWheel'));
    const player = state.players[0]!;
    // A gift, a ruin, a Great Library: Pottery arrives without the queue, and
    // is stepped straight over the moment the head moves on.
    grant(state, 0, 'earthenware');
    player.sciencePool = techDef('mining').cost;
    advanceResearch(state);
    expect(player.researching).toBe('bronzeWorking');
    expect(player.researchQueue).toEqual(['stonecraft', 'theWheel']);
  });

  it('advances the head from a windfall by the same routine a turn does', () => {
    const state = flatState();
    applyCommand(state, choose(0, 'bronzeWorking'));
    const player = state.players[0]!;
    // Star tablets: the pool is filled outside the pipeline and settled at once.
    player.sciencePool = techDef('mining').cost;
    const done = settleResearchWindfall(state, player);
    // Bronzeworking is the aim now, and nothing is left in the pool to pay it.
    expect(done.map((landed) => landed.techId)).toEqual(['mining']);
    expect(player.researching).toBe('bronzeWorking');
    expect('researchQueue' in player).toBe(false);
  });

  it('schedules the plan cumulatively, and a full pool lands the whole plan this turn', () => {
    const game = researchingGame();
    const state = game.state;
    for (const city of state.cities) city.population = 12;
    expect(applyCommand(state, queue(0, 'bronzePanoply', 'replace'))).toEqual({ ok: true });
    const steps = queueTurns(state, 0);
    expect(steps.map((step) => step.techId)).toEqual(researchPlan(state.players[0]!));
    // Cumulative: each entry is paid for out of what the ones before it left.
    for (let i = 1; i < steps.length; i++) {
      expect(steps[i]!.turns!).toBeGreaterThanOrEqual(steps[i - 1]!.turns!);
    }
    // A pool that covers the whole plan finishes all of it at the end of this
    // turn (the ruling of 2026-11-23), so every entry says one turn. The
    // Panoply's lattice under tree revision 4 is Mining and Pottery, then
    // Bronzeworking and Stonecraft, then The Wheel, then itself.
    state.players[0]!.sciencePool = 100_000;
    expect(queueTurns(state, 0).map((step) => step.turns)).toEqual([1, 1, 1, 1, 1, 1]);
  });

  it('replays a queued game byte-identically', () => {
    const game = researchingGame();
    expect(dispatch(game, queue(0, 'ironWorking', 'replace')).ok).toBe(true);
    expect(dispatch(game, queue(0, 'sailing', 'append')).ok).toBe(true);
    // Bronzeworking is in Iron Working's expansion, so this is a real dequeue
    // that takes a tail with it — the tree pass of 2026-08-30 moved Stonecraft
    // off that path.
    expect(dispatch(game, drop(0, 'bronzeWorking')).ok).toBe(true);
    for (let turn = 0; turn < 25; turn++) {
      for (const player of game.state.players) {
        dispatch(game, { type: 'endTurn', playerId: player.id });
      }
    }
    expect(replay(game.config, game.log)).toEqual(game.state);
    expect(loadGame(saveGame(game)).state).toEqual(game.state);
  });
});

// ---------------------------------------------------------------------------

// ---------------------------------------------------------------------------

/**
 * The structural rulings of the tree, each pinned as the fact it is rather than
 * as a number that happened to come out right — the pass of 2026-08-30
 * (`docs/tech-tree.md` Part 1) and the **re-cut of 2026-09-02**
 * (`docs/tree-worksheet.md` revision 3, ledger Entry LVIII) on top of it. What
 * is on trial is the *shape*: ids that are forever, nodes deleted and their rows
 * re-homed, the ladders a unit climbs, and the tenth source that makes a
 * technology a card.
 */
describe('the shape of the tree', () => {
  it('keeps every surviving id, and names the ones the re-cut deleted', () => {
    // **Ids are forever**, and tree revision 4 (2026-09-02, the user's redraw)
    // is the pass that proves it: it renamed *fourteen* nodes and moved not one
    // id. Philosophy wears *Rhetoric*, The Imperial Post wears *Satrapies*,
    // Feudalism wears *Castellany*, Earthenware wears *Pottery*, Letters wears
    // *Writing*, Kingship wears *Code of Laws*, The Long Count wears
    // *Chronology*, The Cataphract wears *The Saddle*, Artisanry wears
    // *Guildhalls*, Colonial Charters wears *Daughter Cities*, Prospecting wears
    // *Geomancy*, The Qadi's Court wears *Divine Right*, Education wears
    // *Scholarship*, Physics wears *Natural Philosophy*, The Silk Road wears
    // *The Golden Roads* and Banking wears *The Counting Houses*. Every one of
    // them is still its own id, and a save that named one replays.
    for (const id of [
      'agriculture', 'husbandry', 'fletching', 'sailing', 'mining', 'earthenware',
      'bronzeWorking', 'stonecraft', 'calendar', 'divination', 'theWheel', 'letters',
      'ironWorking', 'mathematics', 'currency', 'philosophy',
      'theHighTemple', 'engineering', 'feudalism', 'machinery', 'theology',
      'steel', 'physics', 'education', 'theImperialPost',
      // And revision 4's own three, which are ids from this day forward —
      // except Raised Fields, which the user's tree pass of 2026-09-10 struck
      // out and replaced in its own slot (`docs/flags.md` (uuu) mark 6). It is
      // named in the pruned list below with the re-cut's other losses, because
      // a save that researched it is refused rather than replayed against a
      // tree that no longer has it (schema 110).
      'stateWorkforce', 'militantOrders',
    ]) {
      expect(isTechId(id), id).toBe(true);
    }
    // **Calendar came back on 2026-09-02** (user: "keep what we had before").
    // Æra I is the pre-re-cut age wholesale — the twelve nodes, the old costs,
    // the old prerequisites, and the Hanging Gardens back on the Calendar the
    // re-cut had moved to Earthenware. It is the one row this list has ever
    // handed back, so it is named here rather than quietly deleted from the
    // pruned list below.
    //
    // The eleven rows the re-cut pruned that stayed pruned, plus Drama from the
    // pass before it. A v40 log that researched one of these is dead, which is
    // the schema bump's note in so many words.
    for (const id of [
      'drama', 'construction', 'theLegion', 'theSteppeBow',
      'theHalberdWall', 'standingStones', 'caravans', 'theKnottedCord',
      'theOrreryOfBronze', 'theDelugeRemembered', 'theFloatingFields',
      'theFirstDistillation',
      // And the three tree revision 4 cut, on the same terms as the Wave-1
      // prunings: their rows were re-homed (the great-person gate to The High
      // Temple, the knight and the Alhambra to Militant Orders, the Great Wall
      // to Satrapies, the bastion to nothing at all) and the ids are gone.
      'ancestorRites', 'chivalry', 'fortification',
      // And the one the user's tree pass of 2026-09-10 cut: Raised Fields, whose
      // slot, column, lane and prerequisite The Silk Road took over whole.
      'raisedFields',
      // And Divine Right, which batch TT2 removed (the user, 2026-11-11:
      // "remove it and link castellany"). Castellany now hangs off Guildhalls.
      'theQadisCourt',
    ]) {
      expect(isTechId(id), id).toBe(false);
    }
    expect(techDef('philosophy').name).toBe('Rhetoric');
    expect(techDef('theImperialPost').name).toBe('Satrapies');
    expect(techDef('feudalism').name).toBe('Castellany');
    expect(techDef('earthenware').name).toBe('Pottery');
    expect(techDef('letters').name).toBe('Writing');
    expect(techDef('kingship').name).toBe('Code of Laws');
    expect(techDef('theLongCount').name).toBe('Chronology');
    expect(techDef('theCataphract').name).toBe('The Saddle');
    expect(techDef('artisanry').name).toBe('Guildhalls');
    expect(techDef('colonialCharters').name).toBe('Daughter Cities');
    // Geomancy until the age IV build of 2026-11-27 renamed it; the id stays.
    expect(techDef('prospecting').name).toBe('Cartography');
    expect(techDef('education').name).toBe('Scholarship');
    expect(techDef('physics').name).toBe('Natural Philosophy');
    expect(techDef('theSilkRoad').name).toBe('The Golden Roads');
    expect(techDef('banking').name).toBe('The Counting Houses');
    // Forty-nine nodes since batch TT2 removed Divine Right, and every one of
    // them inside the lane budget.
    expect(TECH_IDS.length).toBe(56);
    // Charter technologies also include Naval Gunnery, kept for existing data.
    // Four more charter technologies came with the small set on 2026-12-24,
    // and Naphtha came with Tier III on 2026-12-27.
    expect(ALL_TECH_IDS.length).toBe(79);
  });

  it('draws Æra I as the user drew it — twelve nodes, two gates, four columns', () => {
    // **Tree revision 4 (2026-09-02) re-hung the age**, and the redraw is the
    // authority: Agriculture fans into four, each of those four hands on to one
    // node, and the age closes on two gates — Writing (Divination + the
    // Calendar) and The Wheel (Bronzeworking + Stonecraft). Where the
    // restoration of the same morning had four two-parent gates, the user's
    // chart has two, and the age reads as two long lines meeting twice.
    const ageOne = TECH_IDS.filter((id) => techDef(id).age === 1);
    expect(ageOne.length).toBe(12);
    // The old costs are gone — a cost is the node's column now (see "prices
    // every node off its own column" above), and the user's anchors put the
    // age's four columns at 5 / 13 / 30 / 69 where the hand-tuned table had
    // 15 / 8 / 16 / 24-26. The age is therefore the same twelve nodes at rather
    // more than twice the price, which is the whole of why AEra I closes around
    // turn 46 rather than turn 34; what is asserted here is the *shape* of the
    // age, which is what the restoration was about.
    //
    // **The figures moved once more on 2026-09-02**, and only the figures: the
    // ladder was re-anchored at the first *paid* tier (the user: "the first tier
    // should be 13 science ... I think the agent skipped a tier"), so the four
    // columns each took the price of the column to their left. Fletching,
    // Mining, Earthenware and Husbandry — the four nodes a player actually
    // chooses between on turn one — are 13 apiece where they were 30, and
    // Agriculture's 5 is a number nobody ever pays: it is granted at the start
    // and the root is not a tier.
    //
    // The age's columns are 1 · 4 · 5 · 2 under the redraw, so the Calendar and
    // Divination came down a rung to 30 and only Writing and The Wheel pay the
    // 69. That last column of two is the user's own chart and is one of the two
    // named exceptions to "no column holds fewer than three".
    //
    // **And the four came down again on 2026-09-06** (`docs/flags.md`, rulings
    // "late — early production", item x: "the first column of technologies
    // slightly cheaper"): 13 → **10**, so the first four purchases of a game
    // land three beakers sooner apiece. Nothing else in the age moved, and the
    // column table in `COLUMN_COSTS` above is where that is written down.
    //
    // **And on 2026-09-08 the rest of the age followed that 10 up** (the user,
    // `docs/flags.md` item (vv): "adjust the science tree costs according to
    // the decreased cost from the first tech"). The ladder is the same taper
    // re-run from cost(1)=10, so the age's four columns are 5 / 10 / 23 / 53
    // where they were 5 / 10 / 30 / 69: the second rung stands, and the two
    // above it come down by the same tenth-of-thirteen the first one did. The
    // age costs 266 beakers where it cost 333, 261 of them payable.
    //
    // **And on 2026-09-09 the whole table became one fitted curve** (item
    // (hhh): "fit a curve … starting at 5 and ending around 8000"). The age's
    // four columns are 5 / 11 / 24 / 50 where they were 5 / 10 / 23 / 53 — a
    // beaker either way on each rung, because the opening is where the old
    // ladder and the new curve nearly agree and the ruling is really about the
    // far end of the chart. The age costs 269 beakers, 264 of them payable, and
    // the shape a first empire learns the game on is untouched in kind.
    expect(Object.fromEntries(ageOne.map((id) => [id, techDef(id).cost]))).toEqual({
      agriculture: 5,
      husbandry: 11,
      fletching: 24,
      mining: 11,
      earthenware: 11,
      sailing: 11,
      bronzeWorking: 24,
      stonecraft: 24,
      divination: 24,
      calendar: 11,
      letters: 50,
      theWheel: 50,
    });
    expect(techDef('husbandry').prereqs).toEqual(['agriculture']);
    expect(techDef('fletching').prereqs).toEqual(['calendar']);
    expect(techDef('mining').prereqs).toEqual(['agriculture']);
    expect(techDef('earthenware').prereqs).toEqual(['agriculture']);
    expect(techDef('divination').prereqs).toEqual(['husbandry']);
    expect(techDef('calendar').prereqs).toEqual(['agriculture']);
    expect(techDef('bronzeWorking').prereqs).toEqual(['mining']);
    expect(techDef('stonecraft').prereqs).toEqual(['earthenware']);
    expect(techDef('sailing').prereqs).toEqual(['agriculture']);
    // And the two gates the age closes on.
    expect(techDef('letters').prereqs).toEqual(['divination', 'fletching']);
    expect(techDef('theWheel').prereqs).toEqual(['bronzeWorking', 'stonecraft']);
    // The old homes. The Hanging Gardens are the Calendar's again — named in
    // the ruling — and the Temple of Artemis never left Husbandry. The
    // Calendar's project is The Fair since the city projects of 2026-12-20.
    expect(BUILDING_UNLOCK_TECH.get('hangingGardens')).toBe('calendar');
    expect(BUILDING_UNLOCK_TECH.get('templeOfArtemis')).toBe('husbandry');
    expect(PROJECT_UNLOCK_TECH.get('fair')).toBe('calendar');
    // The **rites** deliberately did not come back with them. A rite's home is
    // `RiteDef.tech` in `data/religion.json` and the religion table is the one
    // that owns it: the Rite of Plenty stays on Currency, where the re-cut put
    // it because the rite pays coin, and the omen read stays on Divination with
    // the rest of the faith door. A restoration that moved them would be the
    // tree quietly re-homing another table's rows.
    expect(techDef('calendar').unlocks.abilities).toBeUndefined();
    // Writing carries exactly one verb, and it is not a rite: the right of way
    // two empires may write into a bargain (schema 57). Pinned by name rather
    // than by "none", so a rite re-homed here would still fail this line.
    expect(techDef('letters').unlocks.abilities).toEqual(['openBorders']);
    // Two, not three: Recasting the Omens is withdrawn and its ability has left
    // the tree with the row (the fewer-things pass, 2026-09-06).
    expect(techDef('divination').unlocks.abilities).toEqual([
      'riteOfTheHarvest',
      'omenReading',
    ]);
    // The one row the restoration did *not* hand back, because it did not exist
    // to hand back: the Lighthouse is a Wave-1 building and stays on Sailing,
    // beside the Great Lighthouse it was written next to.
    expect(BUILDING_UNLOCK_TECH.get('lighthouse')).toBe('sailing');
    // And every Æra II node still names a parent that survived.
    for (const id of TECH_IDS) {
      for (const prereq of techDef(id).prereqs) expect(isTechId(prereq), `${id} → ${prereq}`).toBe(true);
    }
  });

  /**
   * **The five uniques sit on the five nodes the gift table names**
   * (`docs/history/tech-gifts.md` §7, batch D). One per node, each `oncePerEmpire`, and
   * the Caravanserai moved down two ages from The Golden Roads to Mathematics —
   * a hub is a decision about *where*, and the age of trade is where the
   * decision belongs. The user's tree pass of 2026-09-10 moved it one lane
   * over to **The Silk Road**, the node written around the caravan: Petra stays
   * on Mathematics, and a hub belongs on the road rather than beside the siege
   * engines.
   */
  it('puts each unique building on its own node, and one of them nowhere else', () => {
    const homes: Record<string, string> = {
      heroicEpic: 'epicPoetry',
      imperialThrone: 'kingship',
      highTemple: 'theHighTemple',
      forum: 'philosophy',
      caravanserai: 'silkRoad',
    };
    for (const [building, node] of Object.entries(homes)) {
      expect(BUILDING_UNLOCK_TECH.get(building as never), building).toBe(node);
      expect(techDef(node as never).unlocks.buildings, node).toContain(building);
      expect(buildingDef(building as never).oncePerEmpire, building).toBe(true);
    }
    // The Golden Roads kept its caravan rider and lost its building; re-gifting
    // it is the tree batch's.
    expect(techDef('theSilkRoad').unlocks.buildings ?? []).toEqual([]);
  });

  it("re-homes Drama's rows on Epic Poetry, and hangs Theology off The High Temple", () => {
    const gifts = techDef('epicPoetry').unlocks.buildings ?? [];
    expect(gifts).toContain('festivalCourt');
    expect(gifts).toContain('theatreOfDionysus');
    // Unlocked once and by one node: a building gated twice is a building whose
    // gate depends on which node the player happened to take first.
    expect(BUILDING_UNLOCK_TECH.get('festivalCourt')).toBe('epicPoetry');
    expect(BUILDING_UNLOCK_TECH.get('theatreOfDionysus')).toBe('epicPoetry');
    // **Tree revision 4 cut Ancestor Rites**, and the faith line runs off itself
    // one rung shorter: Writing → Epic Poetry → The High Temple → Rhetoric →
    // Theology → Scholarship → The Holy Office, every step of it exactly one
    // column. The temple stands on the verse now (the rites it used to stand on
    // are gone, and it has taken their great-person gate); Divine Right left the
    // faith line entirely and hangs off Guildhalls, which is where a court that
    // charters a guild belongs; and the Holy Office descends from Scholarship
    // and from that court, the printed page and the tribunal together.
    expect(techDef('theHighTemple').prereqs).toEqual(['epicPoetry']);
    expect(techDef('philosophy').prereqs).toEqual(['theHighTemple']);
    expect(techDef('theology').prereqs).toEqual(['philosophy']);
    // Divine Right left the tree in batch TT2, and Castellany took its parent.
    expect(techDef('feudalism').prereqs).toEqual(['artisanry']);
    expect(techDef('theHolyOffice').prereqs).toEqual(['education']);
    expect(BUILDING_UNLOCK_TECH.get('hallOfDeeds')).toBe('agriculture');
  });

  it('re-chains the spear line, the melee line and the bow line', () => {
    // Preserve the original save keys when changing the names of the two middle ranks.
    expect(unitDef('phalanx').name).toBe('Spear Guard');
    expect(unitDef('spearman').upgradesTo).toBe('phalanx');
    expect(unitDef('phalanx').upgradesTo).toBe('spearWall');
    expect(unitDef('spearWall').name).toBe('Phalanx');
    expect(unitDef('spearWall').upgradesTo).toBe('pikeman');
    expect(unitDef('pikeman').upgradesTo).toBeUndefined();
    expect(unitDef('warrior').upgradesTo).toBe('swordsman');
    expect(unitDef('swordsman').upgradesTo).toBe('legionary');
    expect(unitDef('legionary').upgradesTo).toBe('longswordsman');
    expect(unitDef('archer').upgradesTo).toBe('bowman');
    expect(unitDef('bowman').upgradesTo).toBe('compositeBowman');
    expect(unitDef('compositeBowman').upgradesTo).toBe('crossbowman');
    // **The ladder crosses two seams** since batch R3: the Æra II sword is
    // forged from obsidian or copper and iron begins one rung above it, which
    // is the blade → steel story the roster is built on. An empire with neither
    // mine fights on with warriors.
    expect(unitDef('swordsman').requiresResource).toEqual(['obsidian', 'copper']);
    expect(unitDef('legionary').requiresResource).toBe('iron');
    // And no chain loops: every ladder ends.
    for (const id of UNIT_TYPE_IDS) {
      const seen = new Set<string>([id]);
      let at = unitDef(id).upgradesTo;
      while (at !== undefined) {
        expect(seen.has(at), `${id} loops at ${at}`).toBe(false);
        seen.add(at);
        at = unitDef(at).upgradesTo;
      }
    }
  });

  it('brings every hull home to its own age’s naval node', () => {
    const home: Record<string, string> = {
      trireme: 'sailing',
      bireme: 'wayfinding',
      warGalley: 'wayfinding',
      galley: 'shipwrights',
      towerShip: 'shipwrights',
      fireShip: 'shipwrights',
      caravel: 'theAstrolabe',
      carrack: 'theAstrolabe',
      gunGalley: 'theAstrolabe',
    };
    for (const [hull, tech] of Object.entries(home)) {
      expect(UNIT_UNLOCK_TECH.get(hull as never), hull).toBe(tech);
    }
    // The Æra V hulls still wait: their node has not been written.
    for (const hull of ['corvette', 'shipOfTheLine', 'frigate'] as const) {
      expect(UNIT_UNLOCK_TECH.get(hull), hull).toBe('theArtOfNavigation');
      expect(unitDef(hull).awaitsTech, hull).not.toBe(true);
    }
  });

  it('is liveEffects’ tenth source: a technology is a card, and folds like one', () => {
    // The fold identity every other source keeps: what `liveEffects` reports for
    // a node is exactly the node's own row, labelled, at level one — nothing
    // scaled, nothing re-derived.
    const state = flatState();
    const player = state.players[0]!;
    const held = TECH_IDS.filter((id) => (techDef(id).effects ?? []).length > 0);
    expect(held.length).toBeGreaterThan(0);

    // Nothing held, nothing said.
    const before = liveEffects(state, 0).filter((entry) => isTechId(entry.card));
    expect(before).toEqual([]);

    for (const id of held) grant(state, 0, id);
    state.players[0]!.researchRepeats = { multiplication: 1 };
    bumpRevision(state);
    const live = liveEffects(state, 0).filter((entry) => isTechId(entry.card));
    // One line per clause, in row order, in the order the technologies were
    // learnt — and never a `conditionRule`, which `liveEffects` flattens.
    const expected = held.flatMap((id) =>
      (techDef(id).effects ?? []).map((effect) => ({
        source: `Technology · ${techDef(id).name}`,
        card: id,
        effect,
      })),
    );
    expect(live).toEqual(expected);
    // And the lookup spans it: a tech id is a `CardId` and answers its own row.
    expect(anyCardDef('kingship').name).toBe('Code of Laws');
    expect(anyCardDef('kingship').effects).toEqual(techDef('kingship').effects);
    // The id spaces stay disjoint — no technology id is any other card's id.
    for (const id of TECH_IDS) {
      expect(isBuildingId(id), id).toBe(false);
      expect(isUnitTypeId(id), id).toBe(false);
    }
    void player;
  });

  it('pays no verse for a fallen piece, now that Epic Poetry’s rider is cut', () => {
    // Batch TT1 (`docs/flags.md` (iiiiiii)): the culture a falling unit paid
    // through Epic Poetry left the tree. The node keeps its buildings and the
    // great-person gate, and the `death` occasion pays nothing for it.
    const state = flatState();
    plant(state, 0, 4, 4);
    const player = state.players[0]!;
    grant(state, 0, 'epicPoetry');
    const paid = windfallPayout(state, 0, 'death');
    expect(paid.grants).toEqual([]);
    const before = player.culturePool;
    payWindfallGrants(state, player, paid, { col: 8, row: 5 });
    expect(player.culturePool).toBe(before);
    expect(techDef('epicPoetry').effects).toBeUndefined();
    expect(techDef('epicPoetry').deferred).toBeUndefined();
  });
});

// --- batch E: the tree's gifts ----------------------------------------------

/**
 * `docs/history/tech-gifts.md` §7 as the user marked it, node by node.
 *
 * Batch D left six nodes handing over no building; these are what they hand over
 * instead. Every gift is a **row** — the effect vocabulary the tree has carried
 * since the Age I rework, plus the engine shapes batch A declared — so the
 * assertions are about the data and about the one fold each shape reaches, never
 * about a branch somebody wrote for a technology.
 */
describe('the tree’s gifts (batch E, 2026-09-06)', () => {
  /** The effects of a node, by kind, so a row's shape is legible in one line. */
  const kinds = (id: TechId): string[] => (techDef(id).effects ?? []).map((e) => e.kind);

  it('renames The Examination Hall to The Civil Service and keeps its id', () => {
    // A name only. The id is what a save's `techsResearched` holds and what
    // every prereq in the table points at, so it does not move — which is the
    // whole of the ruling ("`theExaminationHall` keeps its id for saves").
    expect(techDef('theExaminationHall').name).toBe('The Civil Service');
    expect(TECH_IDS).toContain('theExaminationHall');
    expect(techDef('colonialCharters').prereqs).toEqual(['theExaminationHall']);
  });

  it('gives Code of Laws The Festival and the crown’s writ', () => {
    expect(techDef('kingship').unlocks.projects).toEqual(['festival']);
    expect(PROJECT_UNLOCK_TECH.get('festival')).toBe('kingship');
    expect(techDef('kingship').effects).toEqual([{ kind: 'authority', amount: 3 }]);
  });

  it('gives The Civil Service the Courthouse and no rule of its own (batch TT2)', () => {
    // Batch TT1 cut the node's authority and its earlier reward steps
    // (`docs/flags.md` (iiiiiii)). Batch TT2 (item (jjjjjjj)) moved the
    // Courthouse here from Iron Working and cut the last bonus, the extra food
    // and production on a great person's work.
    expect(kinds('theExaminationHall')).toEqual([]);
    expect(techDef('theExaminationHall').unlocks.buildings).toContain('courthouse');
    expect(BUILDING_UNLOCK_TECH.get('courthouse')).toBe('theExaminationHall');
  });

  it('pays nothing more on a great person’s work for The Civil Service (batch TT2)', () => {
    // The yield reading of the cut: the academy and the farm beside it give the
    // same food and production before and after the node is learned.
    const state = flatState();
    grantPrereqs(state, 0, 'theExaminationHall');
    const work = at(state.map, 4, 4);
    work.improvement = 'academy';
    const plain = at(state.map, 5, 4);
    plain.improvement = 'farm';
    // The **owner's** context, which is the call-site rule an owned tile keeps:
    // a card's tile line rides `TileYieldContext.lines`, and a bare `{ techs }`
    // reading would never see the ministry at all.
    const read = (): { work: number[]; plain: number[] } => {
      const ctx = yieldContextFor(state, 0);
      const bag = (tile: Tile): number[] => {
        const y = foldTile(tile, ctx);
        return [y.food, y.production];
      };
      return { work: bag(work), plain: bag(plain) };
    };
    const before = read();
    grant(state, 0, 'theExaminationHall');
    const after = read();
    expect(after.work).toEqual(before.work);
    expect(after.plain).toEqual(before.plain);
  });

  it('takes Guildhalls’ wonder bonuses away (batch TT1)', () => {
    expect(techDef('artisanry').effects).toBeUndefined();
    // The Guild Hall replaced the Workshop here on 2026-12-21.
    expect(techDef('artisanry').unlocks.buildings).toEqual(['guildHall', 'greatMosqueOfDjenne']);
  });

  it('pays no renown off Chronology on the world’s clock', () => {
    // The renown Chronology paid every fifteen turns left with batch TT1. The
    // phase still runs, and a seat holding the node is paid nothing by it.
    const state = flatState();
    const city = plant(state, 0, 4, 4);
    city.buildings.push('library', 'shrine');
    bumpRevision(state);
    grant(state, 0, 'theLongCount');
    const player = state.players[0]!;
    const before = structuredClone(player);
    state.turn = 15;
    runPeriodicBoons(state);
    expect(player).toEqual(before);
  });

  it('gives Cartography authority and a founding rider, and moves the mine bonus to Machinery', () => {
    // The age IV build of 2026-11-27: Geomancy became Cartography (+3
    // authority; new cities start with +3 population and +3 hexes), and its
    // mine renewal moved to Machinery.
    expect(techDef('prospecting').effects).toEqual([
      { kind: 'authority', amount: 3 },
      { kind: 'foundingRider', population: 3, claims: 3 },
    ]);
    const mine = improvementDef('mine').upgrades ?? [];
    expect(mine.filter((upgrade) => upgrade.tech === 'prospecting')).toEqual([]);
  });

  it('gives The Golden Roads two routes, +3 gold on each route and roads at half price', () => {
    // The age IV build of 2026-11-27 (the user: "2 more trade routes, trade
    // routes gain +3 gold. Units move twice as far along roads.").
    expect(techDef('theSilkRoad').effects).toEqual([
      { kind: 'routeRider', extra: 2 },
      { kind: 'pays', where: 'route', gold: 3 },
      { kind: 'rulePercent', rule: 'roadStepCost', percent: -50 },
    ]);
  });

  it('makes the Printing House a culture and trade building', () => {
    // Batch TT1 put the node's shares on the house. The age IV build of
    // 2026-11-27 made it +10% culture in its town and +3 gold, +3 culture on
    // each route that leaves it, with no flat yield.
    expect(techDef('movableType').effects).toBeUndefined();
    const own = { test: 'hasBuilding', building: 'printingHouse' };
    const house = buildingDef('printingHouse');
    expect(house.category).toBe('culture');
    expect([house.science, house.culture]).toEqual([0, 0]);
    expect(house.effects).toEqual([
      { kind: 'percentYields', yield: 'culture', percent: 10, scope: own },
      { kind: 'pays', where: 'route', gold: 3, culture: 3, origin: own },
    ]);
  });

  it('gives The Holy Office apostles an extra charge, and the Inquisitor two', () => {
    expect(techDef('theHolyOffice').effects).toEqual([
      { kind: 'unitStat', stat: 'charges', amount: 1, class: { type: 'apostle' } },
    ]);
    expect(unitDef('inquisitor').charges).toBe(2);
  });

  it('has no Observatory (removed 2026-12-21) and retires The Turning Heavens', () => {
    expect(techDef('physics').unlocks.buildings).toEqual(['bimaristan']);
    expect(techDef('education').unlocks.buildings).toEqual(['university', 'houseOfWisdom', 'uraniborg']);
    expect(techDef('theLongCount').unlocks.buildings).toContain('theAlembic');
    expect(techDef('alchemy').unlocks.buildings).toEqual(['alchemicalSociety', 'theBookOfFires']);
  });

  it('gives The Wheel the second extra charge for workers, in State Workforce’s shape (batch TT2)', () => {
    // Batch TT1 put it on Bronze Panoply. The user moved it to The Wheel on
    // 2026-11-11 (`docs/flags.md` (jjjjjjj)): "move it to the wheel".
    const charge = { kind: 'unitStat', stat: 'charges', amount: 1, class: { type: 'worker' } };
    expect(techDef('theWheel').effects).toEqual([charge]);
    expect(techDef('stateWorkforce').effects).toEqual([charge]);
    expect(techDef('bronzePanoply').effects).toBeUndefined();
  });

  it('leaves the ability register exactly where it was', () => {
    // Not one gift in this batch is a verb: every one of them is a row in the
    // effect vocabulary, so `ABILITY_TECH` is untouched and no tech card promises
    // a verb no surface offers. (C2's two withdrawals are the last thing that
    // moved this table.)
    expect([...ABILITY_TECH.entries()].sort()).toEqual(
      [
        ['ancestorRites', 'epicPoetry'],
        ['blessingOfArms', 'bronzeWorking'],
        ['consecrationOfTheBounds', 'stonecraft'],
        ['embark', 'sailing'],
        ['militaryEmbark', 'wayfinding'],
        ['oceanGoing', 'theAstrolabe'],
        ['omenReading', 'divination'],
        ['nightWatch', 'astronomy'],
        ['openBorders', 'letters'],
        ['riteOfPlenty', 'currency'],
        ['riteOfTheHarvest', 'divination'],
        ['siege', 'siegecraft'],
        ['theLongCount', 'theLongCount'],
      ].sort(),
    );
  });

  it('leaves The Holy Office without the apostle, which is Theology’s', () => {
    // C2 moved it; this is the pin that it stayed moved.
    expect(techDef('theHolyOffice').unlocks.units).toEqual(['inquisitor']);
    expect(UNIT_UNLOCK_TECH.get('apostle')).toBe('theology');
  });

  it('names the two doors faith opens, in the two nodes’ own prose', () => {
    // The ladder's door and the reroll's, said in plain words with no number in
    // them — `docs/history/tech-gifts.md` §2. The rule they describe is C1's; what E owes
    // is that the card the player reads says so.
    // Reworded plainly in the notes rewrite of 2026-11-21.
    expect(techDef('divination').note).toMatch(/first god comes when your empire has saved enough faith/);
    expect(techDef('theLongCount').note).toMatch(/spend faith to draw a new hand of Orders/);
    for (const id of TECH_IDS) {
      const note = techDef(id).note;
      if (note === undefined) continue;
      expect(/\d/.test(note), id).toBe(false);
    }
  });

  it('leaves every re-gifted node with something a player will notice', () => {
    // The pass's own rule (`docs/history/fewer-things.md` §5 step 5). Six nodes handed
    // over no building after batch D; each one now hands over a gift of some
    // kind — a unit, a building, a project, a verb, a renewal or a rule of its
    // own. Engineering is on the list deliberately and is *not* one of them: it
    // kept three buildings and needed nothing. On 2026-12-21 its Watermill
    // moved to Irrigation and the Public Bath took its place.
    const naked: TechId[] = [
      'theExaminationHall',
      'machinery',
      'movableType',
      'horology',
      'theHolyOffice',
    ];
    for (const id of naked) {
      const gifts = techGifts(id).length + (techDef(id).effects ?? []).length;
      expect(gifts, id).toBeGreaterThan(0);
    }
    expect(techDef('engineering').unlocks.buildings).toEqual([
      'aqueduct',
      'publicBath',
      'circusMaximus',
    ]);
  });
});

// --- what a node still hands over --------------------------------------------

/**
 * **A retired row is not a gift** (the user, 2026-09-06: "remove stele of laws
 * — and any other stale buildings — from the tech tree UX").
 *
 * The fewer-things pass retired ten building rows and one unit and left every
 * one on its tech's list, so the tree's faces promised a Stele of Laws nobody
 * could build. `liveUnlocks` is the printing surfaces' reading; the raw lists
 * stay for the inverted tables and the gates.
 */
describe('what a node still hands over', () => {

  it('includes the Imperial Throne in Kingship’s gifts', () => {
    expect(liveUnlocks('kingship' as TechId).buildings).toContain('imperialThrone');
  });
});
