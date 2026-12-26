/**
 * The road, and the two occasions that write one.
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
 * Which towns are connected is not a question about roads (the user's ruling of
 * 2026-12-26). A connected town is a town that holds its owner's trading post:
 * see `connectedCities` in `routes.ts`.
 */

import type { Tile } from './map';
import type { Unit } from './state';
import { isWaterTerrain } from './terrainData';
import { trades, unitDef } from './unitData';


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
