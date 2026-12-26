/**
 * The empire's own coin: what a treasury gains and loses every turn **beyond
 * what its cities bank**.
 *
 * `routeYields.ts`' sibling and the second half of the same extraction
 * (2026-08-28). `collectYields` banks this figure once per player after every
 * town has collected, so `cities.ts` has to be able to ask for it — and while it
 * lived in `trade.ts`, which reads `cities.ts` for the capital and the tile
 * owner, asking for it closed a load-time cycle between the two largest modules
 * in the simulation. Nothing here imports `cities.ts` or `trade.ts`.
 *
 * Two of the four lines are trade's and two are maintenance's, which is exactly
 * why the fold belongs to neither: `upkeep.ts` answers what an army and a set of
 * institutions cost and this module answers what the roads between the towns are
 * worth, and `explainEmpireGold` is the one list the per-turn figure is the fold
 * of. `trade.ts` re-exports these names, so a screen that reads the ledger and
 * the routes together still has one import site.
 *
 * Which towns are connected is `connectedCities` (`routes.ts`): the towns that
 * hold this empire's established trading post (the user's ruling of 2026-12-26).
 * It lives in that leaf because the card evaluator asks it too, and this module
 * imports the evaluator. It is re-exported from here.
 */

import { type Tile, getTileAt, neighborTiles, tileHex, tileIndex } from './map';
import { RULES } from './rulesData';
import { type GameState, capitalCityOf } from './state';
// The connected towns are re-exported below, so a screen that reads the ledger and
// the connections together still has one import site.
import { type ConnectedCity, connectedCities, postGold } from './routes';
// The treaty side of the ledger (schema 57): a tribute is a recurring line, so
// it joins this fold rather than opening a second one (CLAUDE.md's rule for
// exactly this). `deals.ts` is a leaf, like `roads.ts` beside it.
import { tributeLines } from './deals';
// The luxury side of the connections line — spices' Æra III share. Read through
// the one evaluator like every other signature; this module already imports
// `statecraft.ts`, which reads `cities.ts`, so the import adds no shape of cycle
// the file did not already have and nothing here is called at load.
import type { ResourceId } from './resourceData';
import { foldRulePercent, resourceConnectionPercent } from './resourceEffects';
import { cardAmplifier, cardAmplifierFlat, cardBehaviorRule, cardBuildingUpkeepRebateLines } from './statecraft/evaluator';
import type { CardId } from './statecraftData';
import {
  explainBuildingUpkeep,
  explainUnitUpkeep,
  explainUnitUpkeepRebate,
  explainUnitUpkeepSurcharge,
} from './upkeep';

export { type ConnectedCity, connectedCities };

const TRADE = RULES.trade;

/**
 * How many road hexes this empire laid **and pays for** — the count maintenance
 * is charged on.
 *
 * `Tile.roadFree` is skipped, which is The Founders' Road's third clause (the
 * user's ruling of 2026-08-28: *"the roads are maintenance-free"*). It is
 * subtracted **here**, in the count, rather than as a credit line in
 * `explainEmpireGold`, because the ledger's road line prints the number it is
 * charging on ("Road maintenance · 12 hexes") and a count that included hexes
 * nobody is billed for would be a line whose own figure did not explain it.
 * Free hexes are roads in every other respect: `stepCost` prices them the same.
 *
 * An **index sweep** over `map.tiles` rather than a walk of anything with
 * coordinates, for `tileOwnerField`'s stated reason: this runs once per empire
 * per turn over four thousand hexes, and a coordinate lookup per hex is the
 * shape that turned a forty-city resolution into a profile.
 */
export function roadsBuiltBy(state: GameState, playerId: number): number {
  // **The Imperial Post** (the tree pass of 2026-08-30): roads near a town cost
  // nothing to keep. A clause on the *count* rather than on the price, which is
  // what keeps `explainEmpireGold` four lines — and it is hoisted once per
  // sweep, `zocField`'s bargain, because the alternative is a walk of the city
  // list per hex over four thousand hexes.
  const posted = cardBehaviorRule(state, playerId, 'freeCityRoads')
    ? postedHexes(state, playerId)
    : null;
  // A city is already a road junction. A trader's older road mark there must
  // not charge upkeep for paving the city already supplies.
  const cityCells = new Set(state.cities.map(city => tileIndex(state.map, city.col, city.row)));
  let count = 0;
  for (let index = 0; index < state.map.tiles.length; index++) {
    const tile = state.map.tiles[index];
    if (tile.road !== playerId || tile.roadFree === true) continue;
    if (cityCells.has(index)) continue;
    if (posted?.has(index) === true) continue;
    count += 1;
  }
  return count;
}

/**
 * The hexes within `rules.trade.postRange` of one of this empire's own cities,
 * by tile index — the ground The Imperial Post keeps for nothing.
 *
 * By index because `roadsBuiltBy` is an index sweep and already holds the
 * address, `tileOwnerField`'s reading exactly. Built from the city list rather
 * than from the borders on purpose: what the Post pays for is the *road home*,
 * and a town's third ring is not always its own.
 *
 * Its lifetime is one sweep, for `tileOwnerField`'s reason — a set that outlived
 * its loop would answer with a city list the state has moved past.
 */
function postedHexes(state: GameState, playerId: number): ReadonlySet<number> {
  const { map } = state;
  const near = new Set<number>();
  const range = Math.max(0, Math.floor(TRADE.postRange));
  // A ring walk **out of each town** rather than a distance test per hex: the
  // reach is three, so this is forty hexes a city, where the other reading is
  // four thousand hexes times the city list — the shape the 2026-08-28 profile
  // pass took out of `hasResource`. `mapNeighbors` is the same walk every other
  // ring in the game uses, so a road across the east–west seam is posted too.
  for (const city of state.cities) {
    if (city.ownerId !== playerId) continue;
    const start = getTileAt(map, city.col, city.row);
    if (!start) continue;
    let ring: Tile[] = [start];
    near.add(tileIndex(map, start.col, start.row));
    for (let step = 0; step < range; step++) {
      const next: Tile[] = [];
      for (const tile of ring) {
        for (const neighbour of neighborTiles(map, tileHex(tile))) {
          const index = tileIndex(map, neighbour.col, neighbour.row);
          if (near.has(index)) continue;
          near.add(index);
          next.push(neighbour);
        }
      }
      ring = next;
    }
  }
  return near;
}

/**
 * Which half of the treasury a line is — **an income or a bill** (the empire
 * stage ruling, `docs/flags.md` oo, 2026-09-07).
 *
 * The empire's additive lines take the empire stage before they are banked, and
 * the ruling drew the line at what the empire *makes*: an income is a yield and
 * is multiplied with every other empire-scale yield, a bill is a **cost** and is
 * charged at the figure it is charged at. A contented empire earns more from its
 * roads; it does not pay its soldiers less.
 *
 * It is a field rather than a reading of the sign, because the sign does not
 * answer the question in two of the eight lines: a payroll **rebate** is a
 * positive figure that belongs to the bill it forgives (a happy empire may not
 * be paid a dividend on wages it never paid), and a **tribute** is signed both
 * ways. So every push site below declares which half it is, and a ninth line
 * cannot be added without deciding.
 */
type TradeGoldKind = 'income' | 'bill';

/** One labelled line of empire-scale gold. See `explainEmpireGold`. */
export interface TradeGoldLine {
  /** The named payments inside a road or payroll line keep its Ledger class. */
  cardPayments?: { card: CardId; gold: number }[];
  resource?: ResourceId;
  /** "Connected towns · 4 towns", "Unit maintenance · 7 units". */
  source: string;
  card?: CardId;
  /** Signed: connections pay, maintenance costs. */
  gold: number;
  /** Whether the empire stage reaches it. See `TradeGoldKind`. */
  kind: TradeGoldKind;
}

/**
 * What this empire's treasury gains and loses every turn **beyond what its
 * cities bank**, as the ordered list the figure is the fold of (rule 5).
 *
 * **Four** lines since the maintenance ruling (the user, 2026-08-28), and a
 * fifth, **Trading posts abroad**, since 2026-12-14: one income line after the
 * connected towns for the gold the posts in foreign towns pay (`postGold`,
 * `routes.ts`). The shape of each of the four is a ruling of its own:
 *
 *   · **Connected towns**, as *one* line for the total rather than one per town
 *     ("Connected towns · 4 towns +11💰"). It holds two things since the user's
 *     ruling of 2026-12-26: the connection gold, and the gold of this empire's
 *     posts in its own towns, the capital's included. The per-city figures are
 *     still `connectedCities`' answer, for a hover that wants them. A card or a
 *     luxury that raises connection gold raises that part only, never the gold of
 *     a post. A luxury that takes a
 *     share of it (spices' Æra III, `connectionPercent`) adds its own positive
 *     line **after** it, the way the payroll's rebates do;
 *   · **Road maintenance**, one negative line, charged only on the roads this
 *     empire's own caravans laid (`Tile.road` carries the builder's seat);
 *   · **Unit maintenance**, one negative line for the whole army, the fold of
 *     `explainUnitUpkeep` (`upkeep.ts`) which is the per-piece list a hover
 *     prints — and what the law does to that payroll rides *beside* it rather
 *     than inside it: `explainUnitUpkeepSurcharge` for the levy that made it
 *     dearer, `explainUnitUpkeepRebate` for the charter that forgives some of
 *     it, one labelled line each and both in this same fold;
 *   · **Building maintenance**, the same one grade over, folding
 *     `explainBuildingUpkeep`.
 *
 * It was called `explainTradeGold` until the last two arrived — the alias is
 * gone now that the interface has caught up — and the rename is the note that
 * function carried: *"buildings and units are the obvious next
 * two, and they join this fold rather than opening a second one."* They did, and
 * once they had, "trade" was no longer the name of what this answers. The rename
 * is why the *file* followed a fortnight later: two of the four lines are
 * trade's and two are maintenance's, so the fold belongs to neither module and
 * has one of its own. `upkeep.ts` is a leaf this imports rather than a second
 * ledger, and this file is a leaf `cities.ts` imports for the same reason.
 *
 * Banked once per player by `collectYields`, after every city has collected —
 * the same seam `empireResourceYields` lands on, and for the same reason: none
 * of it belongs to a town. The two maintenance lines in particular are
 * deliberately **not** city yields: a garrison is not the town it is standing
 * in, and charging it there would put an army inside Entry XVII's staging, where
 * a happy empire would pay less for the same soldiers.
 *
 * **Every line says which half it is** (`TradeGoldKind`, the ruling of
 * 2026-09-07): the connections and a luxury's share of them are **income** and
 * join the empire's additive fold, where the empire stage multiplies them once
 * with every other empire-scale yield; the road, unit and building bills, the
 * levy's surcharge, the charter's rebate and the treaties are **bills** and are
 * charged flat. The list is still one fold — nothing here multiplies, and
 * `explainEmpireLines` (`cities.ts`) is where the stage is applied to the sum of
 * the income lines.
 *
 * The wild is charged nothing, which `explainUnitUpkeep` refuses at the seat
 * (see `seatPays`) rather than this function checking twice.
 */
export function explainEmpireGold(state: GameState, playerId: number): TradeGoldLine[] {
  const lines: TradeGoldLine[] = [];

  const connected = connectedCities(state, playerId);
  // **Nanaivandak's road home**, folded into the line's own figure rather than
  // multiplied afterwards — rule 5 for a treasury, exactly as `routeYields` is
  // rule 5 for a caravan. The flat step is *per connected city* (that is what a
  // connection's gold is quoted in) and the share is taken of the total the flat
  // has already reached, which is `CardEffectAmplifierEffect`'s stated order.
  const flatSources: { card: CardId; amount: number }[] = [];
  const percentSources: { source: string; card?: CardId; percent: number }[] = [];
  const perCity = cardAmplifierFlat(state, playerId, 'connectionYields', flatSources);
  const share = cardAmplifier(state, playerId, 'connectionYields', undefined, undefined, percentSources);
  let connectionGold = 0;
  for (const entry of connected) connectionGold += entry.gold + perCity;
  // Exact since batch X — the share of a road's coin is a yield like any other.
  const payments = flatSources.map((line) => ({ card: line.card, gold: connected.length * line.amount }));
  for (const line of percentSources) {
    if (line.card !== undefined) payments.push({ card: line.card, gold: connectionGold * line.percent / 100 });
  }
  if (share !== 0) connectionGold = (connectionGold * (100 + share)) / 100;
  // **The posts**, split by whose town they stand in. A post at home joins the line
  // of the connected towns. A post abroad has its own line below. A post that a
  // war or a blockade has paused adds nothing here (`postGold`), and its town
  // stays in the count, because it is still connected.
  const capital = capitalCityOf(state, playerId);
  let homeGold = 0;
  let towns = connected.length;
  let posts = 0;
  let postsGold = 0;
  for (const city of state.cities) {
    const gold = postGold(state, city, playerId);
    if (gold === 0) continue;
    if (city.ownerId === playerId) {
      homeGold += gold;
      if (city.id === capital?.id) towns += 1;
    } else {
      posts += 1;
      postsGold += gold;
    }
  }
  if (connectionGold + homeGold !== 0) {
    lines.push({
      source: `Connected towns · ${towns} ${towns === 1 ? 'town' : 'towns'}`,
      gold: connectionGold + homeGold,
      ...(payments.length > 0 ? { cardPayments: payments } : {}),
      // An income, so the empire stage reaches it (ruling oo).
      kind: 'income',
    });
    // **A luxury's share of the connection gold** (never of a post's gold):
    // spices' Æra III, and the one shape in the luxury vocabulary whose consumer
    // is this ledger.
    //
    // Its **own line, after the charge it rides on**, exactly as the payroll's
    // rebate lines sit after the payroll: a player reads what the roads are
    // worth and then the reason it is more. It is deliberately *not* a
    // `percentYields` — a share of one empire-scale figure banked once has
    // nothing to do with Entry XVII's two city stages, and routing it through
    // them would have multiplied a town's markets into the price of a road.
    //
    // Percentages **sum before one multiplication**, then the product is shared
    // out in the lines' own order so the parts sum to it exactly —
    // `explainUnitUpkeepRebate`'s running-difference discipline, one ledger
    // over. Since batch X both halves are exact, so the last line's correction
    // is arithmetically a no-op; it is kept because the discipline is the rule
    // and a future integer-shaped share would need it again.
    const shares = resourceConnectionPercent(state, playerId);
    const sum = foldRulePercent(shares);
    const extra = (connectionGold * sum) / 100;
    if (extra !== 0) {
      let paid = 0;
      for (let i = 0; i < shares.length; i++) {
        const share = i === shares.length - 1 ? extra - paid : (extra * shares[i]!.percent) / sum;
        paid += share;
        if (share === 0) continue;
        // A share of an income is an income, and it rides the same stage the
        // charge it sits under does.
        lines.push({ source: shares[i]!.source, resource: shares[i]!.resource, gold: share, kind: 'income' });
      }
    }
  }

  // **Trading posts abroad.** One line for the total: each established post in a
  // foreign town that pays today gives `postGold` (`routes.ts`). Income, so the
  // empire stage reaches it as it reaches the connected towns.
  if (postsGold !== 0) {
    lines.push({
      source: `Trading posts abroad · ${posts} ${posts === 1 ? 'post' : 'posts'}`,
      gold: postsGold,
      kind: 'income',
    });
  }

  const roads = roadsBuiltBy(state, playerId);
  const per = Math.max(1, Math.floor(TRADE.roadsPerMaintenance));
  const upkeep = Math.floor(roads / per);
  if (upkeep > 0) {
    lines.push({ source: `Road maintenance · ${roads} hexes`, gold: -upkeep, kind: 'bill' });
  }

  // The two new lines, each a *count* and a total rather than a page of pieces —
  // the connections line's shape exactly, and for its reason: the per-item lists
  // are still `upkeep.ts`' answer for a hover that wants them.
  const units = explainUnitUpkeep(state, playerId);
  if (units.length > 0) {
    let gold = 0;
    for (const line of units) gold += line.gold;
    lines.push({
      source: `Unit maintenance · ${units.length} ${units.length === 1 ? 'unit' : 'units'}`,
      gold: -gold,
      kind: 'bill',
    });
  }

  // **What the law adds to that payroll** — The Reckless Levy's doubled wages —
  // immediately after the charge it rides on and *before* the give-backs, which
  // is the order the money is read in: here is the army's price, here is the
  // law that made it dearer, here is the law that forgives some of it. A
  // surcharge is a **charge**, so it is negated into this signed fold exactly as
  // the gross above it is; it is not a second fold, and it is not a discount
  // hidden inside the first line, for `explainUnitUpkeepRebate`'s reason
  // (`upkeep.ts`) — the ledger says what the army costs and then what the law
  // did to it.
  for (const surcharge of explainUnitUpkeepSurcharge(state, playerId)) {
    lines.push({
      source: surcharge.source, gold: -surcharge.gold, kind: 'bill',
      ...(surcharge.card && { cardPayments: [{ card: surcharge.card, gold: -surcharge.gold }] }),
    });
  }

  // What the law gives back on that payroll — Tyranny's, The Standing Army's.
  // Its **own lines**, right after the charge they reduce, so a player reads the
  // army's price and then the reason it is lower. Positive, because the fold is
  // signed and this one pays.
  //
  // A **bill** although it pays, which is the one classification in this list a
  // reader of the sign would get wrong: what the charter forgives is wages, so it
  // belongs to the payroll it reduces and not to what the empire earned. A
  // contented realm is not owed a dividend on soldiers it did not pay.
  for (const rebate of explainUnitUpkeepRebate(state, playerId)) {
    lines.push({
      source: rebate.source, gold: rebate.gold, kind: 'bill',
      ...(rebate.resource && { resource: rebate.resource }),
      ...(rebate.card && { cardPayments: [{ card: rebate.card, gold: rebate.gold }] }),
    });
  }

  const buildings = explainBuildingUpkeep(state, playerId);
  if (buildings.length > 0) {
    let gold = 0;
    for (const line of buildings) gold += line.gold;
    lines.push({
      source:
        `Building maintenance · ${buildings.length} ` +
        `${buildings.length === 1 ? 'building' : 'buildings'}`,
      gold: -gold,
      kind: 'bill',
    });
  }

  for (const { source, card, gold } of cardBuildingUpkeepRebateLines(state, playerId, buildings)) {
    lines.push({ source, card, gold, kind: 'bill' });
  }

  // **What the treaties cost and pay**, last, and one line per bargain per
  // direction rather than a fold ("Tribute to the Crimson Banner −4💰").
  //
  // At the foot rather than beside the connections, because a tribute is not
  // maintenance and not trade: it is neither what this empire built nor what it
  // keeps up, it is what it *agreed to*, and a player scanning for why the
  // treasury moved should find the promises together and at the end. Per deal
  // rather than per neighbour for the same reason the road line prints its own
  // hex count — a player who cannot see which bargain is charging them cannot
  // decide which one to let lapse.
  //
  // **Both directions are bills** under the empire stage ruling, and the reason
  // is conservation rather than sign: a tribute is a figure two empires *agreed*
  // on, and a stage on the receiving side would hand one treasury more coin than
  // the other one paid. What a promise is worth is what the promise says.
  for (const tribute of tributeLines(state, playerId)) {
    lines.push({ source: tribute.source, gold: tribute.gold, kind: 'bill' });
  }

  return lines;
}

/** The fold of `explainEmpireGold`, and the only sum of one. */
export function empireGold(state: GameState, playerId: number): number {
  let total = 0;
  for (const line of explainEmpireGold(state, playerId)) total += line.gold;
  return total;
}
