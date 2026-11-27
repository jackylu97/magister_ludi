/**
 * The bench `improvements.test.ts` and `improvements.slow.test.ts` share.
 *
 * The split between those two is cost: the core file asks what the rules refuse
 * on one hand-built board, and the slow one asks the chop's protection rule of
 * **every row in the resource table**, which is forty-odd fresh states. Both
 * start from the same blank grassland rectangle and the same worker standing in
 * a wood, so those three lines live here rather than in either test file —
 * importing a `.test.ts` from a `.test.ts` re-registers its tests and the suite
 * would count them twice.
 */
import { foundCityAt } from '../../src/sim/cities';
import { type Tile, createMap, getTileAt } from '../../src/sim/map';
import {
  type City,
  type GameState,
  type Unit,
  bumpRevision,
  createUnit,
} from '../../src/sim/state';
import { ABILITY_TECH, TECH_IDS, type TechId, techDef } from '../../src/sim/techData';
import { openWar } from '../../src/sim/wars';
import { computeFreshwater } from '../../src/sim/water';
import { resetVisibility } from '../../src/sim/visibility';
import { newGame } from './newGameHelpers';

/**
 * A blank grassland rectangle, two seats, every technology known.
 *
 * `wild` seats the barbarians as a third player — off by default, because a
 * third seat in `realPlayers` moves nothing these files ask about and every
 * existing fixture is built on two. It is on for the one claim that needs a
 * piece the wild owns: a stolen worker is refused another empire's ground by the
 * borders clause, the wild having none of its own (`removeImprovementError`).
 */
export function bareState(width = 12, height = 10, wild = false): GameState {
  const state = newGame({
    seed: 1,
    sizeName: 'duel',
    players: [
      { name: 'A', color: '#a00', isHuman: true },
      { name: 'B', color: '#00a', isHuman: true },
    ],
    barbarians: wild,
  });
  state.map = createMap({ width, height, terrain: 'grassland' });
  resetVisibility(state);
  state.tileOwner = new Array<number | null>(state.map.tiles.length).fill(null);
  state.units = [];
  state.cities = [];
  state.nextEntityId = 1;
  // **Every technology whose gift is a *thing***, and deliberately not the ones
  // whose gift is a *rule* (`TechDef.effects`, the tree pass of 2026-08-30).
  //
  // What every file sharing this fixture means by it is "nothing is gated" —
  // Currency is held so the roster question never comes up, Sailing is held so
  // the water is not the subject. What none of them means is "and seven rules of
  // the world have been rewritten": The Imperial Post keeps a town's roads for
  // nothing, Colonial Charters founds every city with a granary, The Floating
  // Fields pay every worked water hex a further food. Those belong in tests
  // about *those* nodes, and each has one.
  //
  // Derived rather than listed, so the eighth such node joins the exclusion by
  // being written rather than by somebody remembering this line.
  // The node that **opens the ocean** is left out for the same reason and by
  // the same kind of derivation: half the fixtures in these files are built out
  // of walls of ocean, and a seat holding The Astrolabe walks through them.
  const ruleNodes = new Set<TechId>(
    TECH_IDS.filter((id) => (techDef(id).effects ?? []).length > 0 || techDef(id).age === 5 || id === 'alchemy'),
  );
  const ocean = ABILITY_TECH.get('oceanGoing');
  if (ocean !== undefined) ruleNodes.add(ocean);
  // **Currency stays held**, although it carries a rule since 2026-11-27 (one
  // more trade route, `docs/flags.md` part G). It opens the trader, the Market
  // and the Rite of Plenty, which these files need. A file that counts route
  // slots counts Currency's route too.
  ruleNodes.delete('currency');
  for (const player of state.players) {
    player.techsResearched = TECH_IDS.filter((id) => !ruleNodes.has(id));
  }
  computeFreshwater(state.map);
  // **The two seats are at war** (schema 56). Raiding is the second half of
  // what this file is about and since the war ruling a raid on another empire's
  // ground at peace is refused, so a bench that did not declare would be
  // testing the refusal rather than the torch. Written into the register rather
  // than issued as a command: this file's subject is what a raid *does*, and
  // `test/sim/war.test.ts` owns the verb.
  openWar(state, 0, 1);
  // The bench built the board by hand; the revision says so (batch E3a).
  bumpRevision(state);
  return state;
}

export function at(state: GameState, col: number, row: number): Tile {
  const tile = getTileAt(state.map, col, row);
  if (!tile) throw new Error(`No tile at (${col}, ${row})`);
  return tile;
}

/** A player-0 city at (5, 5) and a worker standing in a wood at (5, 4). */
export function woodedWorker(): { state: GameState; worker: Unit; tile: Tile; city: City } {
  const state = bareState();
  const city = foundCityAt(state, 0, at(state, 5, 5));
  const tile = at(state, 5, 4);
  tile.feature = 'forest';
  const worker = createUnit(state, 0, 'worker', 5, 4);
  bumpRevision(state);
  return { state, worker, tile, city };
}
