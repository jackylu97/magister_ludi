/**
 * The road, the two occasions that write one, and **what the roads join**.
 *
 * A **leaf**, and that is the whole reason the module exists (2026-08-28). A
 * road is one mark on one field of one tile — `Tile.road`, and its companion
 * `Tile.roadFree` — and answering "who may write it" needs nothing but the hex
 * and the roster. It used to live in `trade.ts` beside the caravan that wears
 * one, which was the right home for the *rule* and the wrong one for the
 * *layering*: `cities.ts` decrees a road at a founding (The Founders' Road) and
 * `trade.ts` already reads `cities.ts`, so the writer sat on the far side of a
 * cycle from one of its two callers. Extracting it costs nothing — this file
 * imports the map's types and the roster and nothing else, so it can never be
 * the far side of anything.
 *
 * **`layRoad` is still the only writer of `Tile.road`.** It simply lives here
 * now. Both occasions come through it, the refusal to repave is still one
 * comparison, and a third way to lay a road calls this function.
 *
 * The **connection fill** (`connectedCities`) moved down here on 2026-09-02 for
 * the same layering reason, one scale up. It answers "which of this empire's
 * towns does the road reach", which was `empireGold.ts`' question alone until
 * the tree re-cut gave Empire-Building a contentment for a joined city — and
 * that put the second reader in `statecraft.ts`, which `empireGold.ts` imports.
 * A helper two modules both need lives in a leaf; this is the leaf, and the
 * question is about roads. `empireGold.ts` re-exports it, so nothing that read
 * it there had to move.
 */

import {
  type GameMap,
  type Tile,
  NEIGHBOUR_SLOTS,
  getTileAt,
  neighbourTable,
  tileIndex,
} from './map';
import { RULES } from './rulesData';
import { slateMemo } from './slate';
import { type City, type GameState, type Unit, capitalCityOf, tileOwnerField } from './state';
import { isWaterTerrain } from './terrainData';
import { trades, unitDef } from './unitData';

const TRADE = RULES.trade;

/**
 * Writes `Tile.road`, and is the **only** thing that does.
 *
 * Two occasions reach it — a caravan wearing a highway into the ground
 * (`layRoadUnder`, below, called from `arriveOnTile`) and The Founders' Road
 * decreeing one between two towns (`layFoundingRoad`, `cities.ts`) — which is
 * exactly why the write is a function of its own rather than a line in each: a
 * road is one mark on one field, and the refusal to repave is the rule that
 * keeps maintenance stable whichever occasion asks.
 *
 * `free` writes the second mark, `Tile.roadFree` — *this hex costs its builder
 * nothing to keep* — and it is a **property of the occasion, not of the seat**:
 * a decreed road is free, a worn one is not, and the same empire owns both. Only
 * The Founders' Road passes it today (the user's ruling of 2026-08-28, *"the
 * roads are maintenance-free"*). It is a companion field rather than, say, a
 * sentinel owner id, because free or not a road still has to answer "whose is
 * this to keep" the day something else asks.
 *
 * The refusal to repave is what settles the interaction the ruling implies: a
 * caravan that later walks a decreed hex finds a road already there, returns
 * `false` and writes neither field — so a free road **stays** free, and a road
 * that was already worn does not become free because a doctrine drew a line
 * through it. Whichever mark got there first is the one that stands.
 *
 * **Nothing paves water** (the user's bug report, 2026-09-03: *"trade routes
 * shouldn't create roads over water"*). It is a refusal *here*, in the one
 * writer, rather than a clause in each occasion, because it is not a fact about
 * caravans or about doctrines — it is a fact about roads: there is no occasion
 * in this game on which a highway across the sea is the right mark, and a rule
 * stated once cannot be forgotten by the third way to lay a road. The Founders'
 * Road already surveyed with `embarks: false` and so never reached this, and a
 * sea route lays nothing at all (`layRoadUnder`); this is the floor under both.
 */
export function layRoad(tile: Tile, ownerId: number, free = false): boolean {
  if (isWaterTerrain(tile.terrain)) return false;
  if (tile.road !== undefined) return false;
  tile.road = ownerId;
  if (free) tile.roadFree = true;
  return true;
}

/**
 * Lays a road under a piece that has come to rest here, when the piece is a
 * **laden caravan** and not otherwise.
 *
 * Called from `arriveOnTile` — the one "a unit came to rest here" seam — on
 * every step of every march, which is why it refuses for itself rather than
 * making that seam ask two questions about a unit type it has no other business
 * with. Both clauses are the rule: a caravan is what wears a highway (`trades`,
 * the roster's own marker, so nothing here compares a type against a name), and
 * it wears one only while it is actually *carrying* a route (`Unit.trade`) — an
 * idle trader parked on a hill is not a trade road.
 *
 * **Only a route paves.** The Legionary used to as well (`UnitDef.laysRoad`,
 * the tree pass of 2026-08-30 — "the road is the army, laid down behind it"),
 * through this same seam; the user withdrew it on 2026-09-07 ("my legionaries
 * are creating roads wherever they walk"): every hex a legion rested on joined
 * the road maintenance bill, and an army's trail across the wild is not a
 * network. The marker is gone with it — a second kind of road-layer is a
 * design decision, and this docblock is where it would be argued.
 *
 * **A sea route lays nothing at all** (the user's ruling, 2026-09-03). A route
 * is entirely a land route or entirely a sea route, and the sea half wears no
 * highway — not on the water, which `layRoad` refuses outright, and not on the
 * two harbours either, which is the clause here. Read off the route the piece is
 * carrying (`TradeRoute.sea`), because that is where the choice was recorded and
 * the alternative — inferring it from the hex underfoot — would pave a harbour
 * and then stop, leaving two disconnected stubs a player would read as a road
 * that failed.
 */
export function layRoadUnder(unit: Unit, tile: Tile): boolean {
  const def = unitDef(unit.type);
  if (!trades(def)) return false;
  if (unit.trade === undefined) return false;
  if (unit.trade.sea === true) return false;
  return layRoad(tile, unit.ownerId);
}

/** May the connection fill cross this hex? */
function fillAdmits(
  map: GameMap,
  owner: { at(index: number): number | null },
  cityCells: ReadonlySet<number>,
  playerId: number,
  tile: Tile,
  assumeRoad: ReadonlySet<number> | undefined,
): boolean {
  const index = tileIndex(map, tile.col, tile.row);
  // Never through another seat's ground. Your own, or nobody's.
  const holder = owner.at(index);
  if (holder !== null && holder !== playerId) return false;
  // A town is a junction: the fill crosses a city centre whether or not a
  // caravan has happened to wear a road across it. That is the honest reading of
  // "connected by road" — the road ends *at* the gates — and it is what stops a
  // route's own two endpoints reading as unconnected until a caravan comes home.
  if (cityCells.has(index)) return true;
  return tile.road !== undefined || assumeRoad?.has(index) === true;
}

/** What one connected city pays its empire. See `connectedCities`. */
export interface ConnectedCity {
  city: City;
  /** `floor(pop / rules.trade.connectionPerPop)`. */
  gold: number;
}

/**
 * Every non-capital city of this empire joined to its capital by road, with what
 * each pays.
 *
 * A **flood fill**, hoisted for one sweep and never stored — `tileOwnerField`'s
 * bargain, and for its reason: a stored connection graph would be a second thing
 * to keep in step with every road laid, every city founded and every border that
 * moved. It is a pure function of the board, so it is asked when it is wanted.
 *
 * The rules, and each is a decision:
 *
 *   · the root is `capitalCityOf` — the oldest city the empire *founded* — so a
 *     captured capital moves the graph's root with no code at all, which is the
 *     Civ rule;
 *   · the fill crosses hexes that are **this empire's or nobody's**, never
 *     another seat's: a highway through a rival's territory is a road you do not
 *     control;
 *   · a **city centre is a junction** (see `fillAdmits`), so the road has only to
 *     reach the gates;
 *   · the capital itself pays nothing — it is what the others are connected *to*.
 *
 * Neighbours come from `mapNeighbors`, so a connection may cross the east–west
 * seam exactly as a march may. Cities come back in `state.cities` order, which
 * is founding order, so the list is a fact about the state.
 *
 * `assumeRoad` is for a reading only. It names tile indices the fill treats as
 * road although no road is laid there yet. The Caravans screen passes the hexes
 * the running routes still have to pave (`readRouteNetwork`), to ask which towns
 * those routes will join. Every rule above still holds for those hexes. The
 * game's own callers pass nothing, so what a town is paid never changes.
 */
export function connectedCities(
  state: GameState,
  playerId: number,
  assumeRoad?: ReadonlySet<number>,
): ConnectedCity[] {
  const capital = capitalCityOf(state, playerId);
  if (!capital) return [];
  const { map } = state;

  const cityCells = new Set<number>();
  for (const city of state.cities) {
    if (city.ownerId !== playerId) continue;
    cityCells.add(tileIndex(map, city.col, city.row));
  }
  const owner = tileOwnerField(state);

  const start = getTileAt(map, capital.col, capital.row);
  if (!start) return [];
  const seen = new Uint8Array(map.tiles.length);
  const frontier: Tile[] = [start];
  seen[tileIndex(map, start.col, start.row)] = 1;
  const table = neighbourTable(map);
  while (frontier.length > 0) {
    const tile = frontier.pop()!;
    const first = tileIndex(map, tile.col, tile.row) * NEIGHBOUR_SLOTS;
    for (let slot = first; slot < first + NEIGHBOUR_SLOTS; slot++) {
      const index = table[slot]!;
      if (index < 0) break;
      if (seen[index] === 1) continue;
      const next = map.tiles[index];
      if (!next) continue;
      if (!fillAdmits(map, owner, cityCells, playerId, next, assumeRoad)) continue;
      seen[index] = 1;
      frontier.push(next);
    }
  }

  const per = Math.max(1, Math.floor(TRADE.connectionPerPop));
  const list: ConnectedCity[] = [];
  for (const city of state.cities) {
    if (city.ownerId !== playerId) continue;
    if (city.id === capital.id) continue;
    if (seen[tileIndex(map, city.col, city.row)] !== 1) continue;
    list.push({ city, gold: Math.floor(city.population / per) });
  }
  return list;
}

/**
 * The ids of the towns `connectedCities` lists, for a card's `connected` and
 * `notConnected` scopes, which ask about one town at a time and many times over.
 * The capital is not in the list, because it pays no connection gold. The
 * `connected` scope admits the capital before it asks this list (the user's
 * ruling of 2026-12-19).
 *
 * Remembered on the economy clock. The fill reads the roads, the owner array, the
 * towns and who holds them, and each of those is a row of the register of announced
 * writes (`test/sim/slateRegister.test.ts`). `connectedCities` itself has no memo,
 * because its other callers ask it once for a whole phase or a whole fold.
 */
export function connectedCityIds(state: GameState, playerId: number): readonly number[] {
  return slateMemo(state, 'ground', 'connectedCityIds', String(playerId), () =>
    connectedCities(state, playerId).map((entry) => entry.city.id),
  );
}
