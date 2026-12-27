/**
 * **Caravans and Roads**: the route book beside the chart (layout C of the
 * second pass, chosen by the user on 2026-11-26).
 *
 * This suite has no DOM (see `controls.test.ts`), so what is covered is the
 * pure half of the screen, where every decision is a function, and the wiring
 * that spans files, read off the source. What it defends:
 *
 *   1. **Five kinds, several candidates each**, ranked for the reasons each
 *      kind claims, from one origin or from every town.
 *   2. **An end that gets nothing is not printed** (the user: "gets nothing
 *      should just be omitted").
 *   3. **What is under way counts as done**: a road a running route will lay
 *      counts as laid, and "Connects a town" never recommends a town whose
 *      trading post a running route is opening.
 *   4. **Send** re-uses an idle caravan before it hires one, and a hire is one
 *      command whose price is on the button only.
 *   5. **An origin lights the towns it can reach** on the chart, and the rest
 *      fade, with a note of how many are out of reach.
 *   6. **What the user took out stays out**: no Deals in force, no route totals
 *      in the head, no price line beside the button.
 *   7. The roads strip reads `explainEmpireGold`'s own line.
 *   8. The screen asks one reading a revision, builds on the modal shell, and
 *      leaves no raw keyword ref and no listener behind.
 */

import { describe, expect, it } from 'vitest';

import { foundCityAt } from '../../src/sim/cities';
import { type City, type GameState, type Unit, bumpRevision, createUnit } from '../../src/sim/state';
import {
  cancelRouteError,
  empireGold,
  explainEmpireGold,
  explainRouteYieldBetween,
  routeSlots,
  routeStartable,
  startRouteAt,
  usedRouteSlots,
} from '../../src/sim/trade';
import { readRouteNetwork, readRoutes } from '../../src/sim/readings';
import { tileIndex } from '../../src/sim/map';
import { EXPLORED, HIDDEN, VISIBLE } from '../../src/sim/visibility';
import { layRoad } from '../../src/sim/roads';
import { applyCommand } from '../../src/sim/commands';
import { NO_ROUTE_CAPACITY, routeFigures } from '../../src/ui/tradeLines';
import { figure } from '../../src/ui/figures';
import { chartTowns } from '../../src/ui/caravanChart';
import {
  type TradeContext,
  BOOK_LINES,
  ROUTE_KINDS,
  bestMode,
  NAMED_LINES,
  bookLines,
  buyCommandFor,
  chartFocus,
  chooseRoute,
  connectedGoldAtSize,
  chartScene,
  homeCells,
  freshHexes,
  legOf,
  pairIsRunning,
  roadSentence,
  roadsStrip,
  routeCandidates,
  routeEnds,
  routeLedgerTitle,
  routeModeTotal,
  runningRoutes,
  sendCommandFor,
  sendWords,
  tradeContext,
  tradeLedger,
} from '../../src/ui/tradeScreen';
import { at, bareState } from '../sim/improvementHelpers';
import { uiSource } from './sourceHelpers';

/** The pair's row out of the context, or a thrown error naming it. */
function rowFor(ctx: TradeContext, from: City, to: City) {
  const row = ctx.rows.find((entry) => entry.from.id === from.id && entry.to.id === to.id);
  if (row === undefined) throw new Error(`no row ${from.name} → ${to.name}`);
  return row;
}

/**
 * Three towns of seat 0 in a row, two markets in the first (two route slots),
 * and a purse that can pay for a route.
 */
function tradeWorld(): { state: GameState; home: City; near: City; far: City } {
  const state = bareState(24, 9);
  const home = foundCityAt(state, 0, at(state, 3, 4));
  const near = foundCityAt(state, 0, at(state, 9, 4));
  const far = foundCityAt(state, 0, at(state, 15, 4));
  home.buildings.push('market', 'market');
  state.players[0]!.gold = 5000;
  return { state, home, near, far };
}

/** Writes a hex onto a seat's chart, seen now. The idiom every fog test uses. */
function seeHex(state: GameState, seat: number, col: number, row: number, level = VISIBLE): void {
  state.visibility[seat]![tileIndex(state.map, col, row)] = level;
}

/**
 * Seat 0 with four towns and three markets, seat 1 with three towns at peace,
 * met and in sight. Big enough that every kind has several candidates.
 */
function wideWorld(): { state: GameState; mine: City[]; theirs: City[] } {
  // Wide, because the map wraps: a town far away has to be far round both ways.
  const state = bareState(80, 12);
  state.wars = [];
  const mine = [
    foundCityAt(state, 0, at(state, 3, 3)),
    foundCityAt(state, 0, at(state, 8, 3)),
    foundCityAt(state, 0, at(state, 3, 8)),
    foundCityAt(state, 0, at(state, 8, 8)),
  ];
  const theirs = [
    foundCityAt(state, 1, at(state, 14, 3)),
    foundCityAt(state, 1, at(state, 14, 8)),
    foundCityAt(state, 1, at(state, 19, 5)),
  ];
  // Four buildings that feed a caravan's food, so a route carries some.
  mine[0]!.buildings.push('market', 'market', 'market', 'granary', 'library', 'monument', 'festivalCourt', 'barracks');
  mine[0]!.population = 9;
  for (const town of theirs) {
    town.population = 6;
    seeHex(state, 0, town.col, town.row);
  }
  // Met by the clause that needs no paper: a piece of theirs in sight.
  createUnit(state, 1, 'worker', 4, 4);
  state.players[0]!.gold = 5000;
  bumpRevision(state);
  return { state, mine, theirs };
}

// --- 1. the five kinds ----------------------------------------------------------

describe('the five kinds of route', () => {
  it('are the user’s five, in the order of the chips', () => {
    expect(ROUTE_KINDS.map((kind) => kind.label)).toEqual([
      'Richest',
      'Feeds a town',
      'Connects a town',
      'Science and culture',
      'Foreign partners',
      // The sixth, added on 2026-12-14 with the trading post displays.
      'New posts',
    ]);
  });

  it('each hold several candidates on a board that has them, ranked best first', () => {
    const { state, mine } = wideWorld();
    const ctx = tradeContext(state, 0);
    for (const kind of ROUTE_KINDS) {
      const list = routeCandidates(ctx, kind.id, mine[0]!.id);
      expect(list.length, kind.label).toBeGreaterThanOrEqual(2);
      for (let at = 1; at < list.length; at += 1) {
        expect(list[at - 1]!.score, kind.label).toBeGreaterThanOrEqual(list[at]!.score);
      }
      for (const entry of list) {
        expect(entry.row.from.id).toBe(mine[0]!.id);
        expect(entry.row.modes).toContain(entry.mode);
        expect(entry.fact.length).toBeGreaterThan(0);
        expect(entry.fact).not.toContain('[[');
      }
    }
  });

  it('ranks Richest by everything the seat takes, in the way that pays most', () => {
    const { state, mine } = wideWorld();
    const ctx = tradeContext(state, 0);
    const list = routeCandidates(ctx, 'richest', mine[0]!.id);
    for (const entry of list) expect(entry.mode).toBe(bestMode(entry.row));
    const totals = list.map((entry) => routeModeTotal(entry.row, entry.mode));
    expect([...totals].sort((a, b) => b - a)).toEqual(totals);
  });

  it('keeps Science and culture and Foreign partners abroad, and the rest where they claim', () => {
    const { state, mine } = wideWorld();
    const ctx = tradeContext(state, 0);
    for (const entry of routeCandidates(ctx, 'learning', null)) expect(entry.row.to.ownerId).not.toBe(0);
    for (const entry of routeCandidates(ctx, 'partners', null)) expect(entry.row.to.ownerId).not.toBe(0);
    for (const entry of routeCandidates(ctx, 'feeds', null)) expect(entry.row.to.ownerId).toBe(0);
    for (const entry of routeCandidates(ctx, 'connects', mine[0]!.id)) {
      expect(entry.row.to.ownerId).toBe(0);
      expect(entry.fact).toMatch(/^connects .+ gold a turn$/);
    }
  });

  it('drops an empire from Foreign partners once a route runs to it', () => {
    const { state, mine, theirs } = wideWorld();
    const cart = createUnit(state, 0, 'trader', mine[0]!.col, mine[0]!.row);
    startRouteAt(state, cart, mine[0]!, theirs[0]!, 'land');
    bumpRevision(state);
    expect(routeCandidates(tradeContext(state, 0), 'partners', null)).toEqual([]);
  });

  it('lists the best route to each far town first when no origin is chosen', () => {
    const { state } = wideWorld();
    const ctx = tradeContext(state, 0);
    const lines = bookLines(ctx, 'richest', null);
    expect(lines.length).toBeLessThanOrEqual(BOOK_LINES);
    const towns = lines.map((entry) => entry.row.to.id);
    const firstRepeat = towns.findIndex((id, index) => towns.indexOf(id) !== index);
    const distinct = new Set(towns).size;
    if (firstRepeat >= 0) expect(firstRepeat).toBe(distinct);
  });
});

// --- 2. the ends of a route -------------------------------------------------------

describe('what each end of a route gets', () => {
  it('leaves out an end that gets nothing', () => {
    const { state, home, near } = tradeWorld();
    home.buildings.push('granary', 'library', 'barracks');
    home.population = 8;
    bumpRevision(state);
    // Inside the empire the far town banks the route; with no card paying the
    // origin, the origin's end is not printed at all.
    const ends = routeEnds(state, home, near, 'land');
    expect(ends.map((end) => end.who)).toEqual([`${near.name} gets`]);
    expect(ends[0]!.figures).toBe(routeFigures(foldOf(explainRouteYieldBetween(state, home, near, 'land'))));
    for (const end of ends) expect(end.figures).not.toBe('nothing yet');
  });

  it('names the seat and the far people for a route abroad', () => {
    const { state, mine, theirs } = wideWorld();
    const ends = routeEnds(state, mine[0]!, theirs[0]!, 'land');
    expect(ends[0]!.who).toBe('You get');
    for (const end of ends) expect(end.figures).not.toBe('nothing yet');
    if (ends.length > 1) expect(ends[1]!.who).toMatch(/^The .+ get$/);
  });

  it('is printed by the book only through `routeEnds`, and never with a "nothing" line', () => {
    const screen = uiSource('tradeScreen.ts');
    expect(screen).not.toContain("'nothing'");
    expect(screen).toContain('if (paysNothing(fold)) continue;');
  });
});

function foldOf(lines: readonly { food: number; production: number; gold: number; science: number; culture: number; faith: number }[]) {
  const total = { food: 0, production: 0, gold: 0, science: 0, culture: 0, faith: 0 };
  for (const line of lines) {
    total.food += line.food;
    total.production += line.production;
    total.gold += line.gold;
    total.science += line.science;
    total.culture += line.culture;
    total.faith += line.faith;
  }
  return total;
}

// --- 3. the paving rule ----------------------------------------------------------

describe('what a running route is doing counts as done', () => {
  it('never recommends connecting a town that a running route is connecting', () => {
    const { state, home, near, far } = tradeWorld();
    // Before: no town holds a trading post, so a route from the capital connects
    // the town it goes to, and the fact names it.
    const before = tradeContext(state, 0);
    const offered = routeCandidates(before, 'connects', home.id);
    expect(offered.map((entry) => entry.row.to.id).sort()).toEqual([near.id, far.id].sort());
    expect(offered.find((entry) => entry.row.to.id === near.id)!.fact).toBe(
      `connects ${near.name}, +${connectedGoldAtSize(near)} gold a turn`,
    );
    // From the middle town, a route to the capital connects the middle town
    // itself, and a route to the far town connects both.
    const middle = routeCandidates(before, 'connects', near.id);
    expect(middle[0]!.row.to.id).toBe(far.id);
    expect(middle[0]!.connects).toBe(`${near.name} and ${far.name}`);
    expect(middle[1]!.connects).toBe(near.name);

    // A caravan runs home → far along the row; its road passes near and is not
    // laid yet, so every hex of it is still to pave.
    const bought = applyCommand(state, {
      type: 'buyRoute',
      playerId: 0,
      fromCityId: home.id,
      toCityId: far.id,
      mode: 'land',
    });
    expect(bought.ok, bought.ok ? '' : bought.error).toBe(true);
    const network = readRouteNetwork(state, 0);
    expect(network.legs).toHaveLength(1);
    expect(network.legs[0]!.unpaved).toBeGreaterThan(0);
    expect(network.paving.size).toBe(network.legs[0]!.unpaved);
    expect(network.connected).toEqual([]);
    expect(network.connecting).toEqual([far.id]);

    const after = tradeContext(state, 0);
    // The far town is being connected by the running route, so the list has only
    // the middle town left, though the running route's road passes through it.
    for (const origin of [home.id, near.id, far.id, null]) {
      for (const entry of routeCandidates(after, 'connects', origin)) expect(entry.connects).toBe(near.name);
    }
    expect(routeCandidates(after, 'connects', home.id).map((entry) => entry.row.to.id)).toEqual([near.id]);
    // And the near → far road is on the running route, so it paves nothing new.
    const row = rowFor(after, near, far);
    const leg = legOf(row, 'land')!;
    expect(row.roadHexes).toBeGreaterThan(0);
    expect(freshHexes(after, leg.path)).toBe(0);
    expect(roadSentence(after, row, 'land')).toEqual(['A running route already paves this road.']);
  });

  it('offers a sea route that connects a town, where no land route can', () => {
    const { state, home, near, far } = tradeWorld();
    // Three islands: every hex is water but the towns' own.
    for (const tile of state.map.tiles) {
      if (![home, near, far].some((city) => city.col === tile.col && city.row === tile.row)) tile.terrain = 'coast';
    }
    bumpRevision(state);
    const list = routeCandidates(tradeContext(state, 0), 'connects', null);
    const sea = list.filter((entry) => entry.mode === 'sea');
    expect(sea.length).toBeGreaterThan(0);
    for (const entry of sea) expect(entry.connects).toBeDefined();
  });

  it('counts only the hexes no road and no running route will cover', () => {
    const { state, near, far } = tradeWorld();
    const ctx = tradeContext(state, 0);
    const row = rowFor(ctx, near, far);
    const leg = legOf(row, 'land')!;
    // No road anywhere: every hex walked counts but the far town's centre,
    // which is a junction already.
    expect(leg.path[leg.path.length - 1]).toEqual({ col: far.col, row: far.row });
    const all = leg.path.length - 1;
    expect(freshHexes(ctx, leg.path)).toBe(all);
    // A road laid on one hex of the leg takes that hex off the count.
    const step = leg.path[2]!;
    layRoad(at(state, step.col, step.row), 0);
    bumpRevision(state);
    const laid = tradeContext(state, 0);
    expect(freshHexes(laid, legOf(rowFor(laid, near, far), 'land')!.path)).toBe(all - 1);
  });

  it('is a reading, not a rule: no road is laid and no command is sent', () => {
    const screen = uiSource('tradeScreen.ts');
    expect(screen).not.toContain('layRoad');
    expect(source('readings.ts')).not.toContain('layRoad(');
  });
});

// --- 4. Send --------------------------------------------------------------------

describe('Send', () => {
  function withIdleCart(): { state: GameState; home: City; near: City; cart: Unit } {
    const { state, home, near } = tradeWorld();
    const cart = createUnit(state, 0, 'trader', home.col, home.row);
    bumpRevision(state);
    return { state, home, near, cart };
  }

  it('sends the idle caravan rather than hiring, and says so on the button', () => {
    const { state, home, near, cart } = withIdleCart();
    const ctx = tradeContext(state, 0);
    expect(ctx.idleCarts).toEqual([cart.id]);
    const row = rowFor(ctx, home, near);
    const mode = bestMode(row)!;
    expect(sendCommandFor(ctx, row, mode)).toEqual({
      kind: 'send',
      unitId: cart.id,
      fromCityId: home.id,
      toCityId: near.id,
      mode,
    });
    expect(sendWords(ctx)).toEqual({ verb: 'Send', small: 'the idle caravan' });
  });

  it('hires and sends in one command when no caravan is idle, with the price on the button only', () => {
    const { state, home, near } = tradeWorld();
    const ctx = tradeContext(state, 0);
    const row = rowFor(ctx, home, near);
    const mode = bestMode(row)!;
    expect(sendCommandFor(ctx, row, mode)).toEqual({ kind: 'hire', fromCityId: home.id, toCityId: near.id, mode });
    expect(sendWords(ctx)).toEqual({ verb: 'Hire and send', small: `${figure(ctx.reading.price)} gold` });
    // One command: the reducer mints the caravan with the route on it.
    const result = applyCommand(state, { type: 'buyRoute', playerId: 0, ...buyCommandFor(ctx, row, mode)! });
    expect(result.ok, result.ok ? '' : result.error).toBe(true);
    expect(pairIsRunning(state, 0, home.id, near.id)).toBe(true);
    // The price is printed by `sendWords` and nowhere else on the screen.
    const screen = uiSource('tradeScreen.ts');
    expect(screen).not.toMatch(/a hire costs/i);
    expect(screen).not.toContain('Next hire');
  });

  it('refuses a hire the purse cannot pay, and still sends an idle caravan', () => {
    const { state, home, near, cart } = withIdleCart();
    state.players[0]!.gold = 0;
    bumpRevision(state);
    const ctx = tradeContext(state, 0);
    const row = rowFor(ctx, home, near);
    const mode = bestMode(row)!;
    expect(buyCommandFor(ctx, row, mode)).toBeNull();
    expect(sendCommandFor(ctx, row, mode)).toMatchObject({ kind: 'send', unitId: cart.id });
  });

  it('says there is no route free when every slot is in use', () => {
    const { state, home, near, far } = tradeWorld();
    // Two Markets and Currency's route (the ruling of 2026-11-27): three slots.
    for (const [from, to] of [[home, near], [home, far], [near, far]] as const) {
      const result = applyCommand(state, { type: 'buyRoute', playerId: 0, fromCityId: from.id, toCityId: to.id, mode: 'land' });
      expect(result.ok, result.ok ? '' : result.error).toBe(true);
    }
    const ctx = tradeContext(state, 0);
    expect(ctx.slotFree).toBe(false);
    expect(sendWords(ctx).small).toBe('no route free');
    expect(uiSource('tradeScreen.ts')).toContain('NO_ROUTE_CAPACITY');
    expect(NO_ROUTE_CAPACITY).toMatch(/markets and lighthouses/);
  });

  it('dispatches the command it named, through the two options main.ts wires to controls', () => {
    const screen = uiSource('tradeScreen.ts');
    expect(screen).toContain('options.startRoute(command.unitId, command.fromCityId, command.toCityId, command.mode);');
    expect(screen).toContain('options.buyRoute(command.fromCityId, command.toCityId, command.mode, command.currency);');
    // The screen stays open after a send (the user, 2026-11-18).
    const send = between(screen, '  function send(): void {', '  function cancel(');
    expect(send).toContain('draw();');
    expect(send).not.toContain('close()');
    expect(uiSource('main.ts')).toContain('controls.buyRouteOf(fromCityId, toCityId, mode, currency);');
    expect(uiSource('main.ts')).toContain('controls.startRouteFrom(unitId, fromCityId, toCityId, mode);');
  });
});

// --- 5. the chart's scene --------------------------------------------------------

describe('an origin on the chart', () => {
  it('lights the towns it can reach and fades the rest, with a note of both', () => {
    const { state, mine, theirs } = wideWorld();
    // One more town of theirs, far beyond any caravan's march, in sight.
    const away = foundCityAt(state, 1, at(state, 45, 10));
    away.population = 2;
    seeHex(state, 0, away.col, away.row);
    bumpRevision(state);
    const ctx = tradeContext(state, 0);
    const towns = chartTowns(state, 0);
    const origin = mine[0]!.id;
    const list = bookLines(ctx, 'richest', origin);
    const scene = chartScene(ctx, { origin, chosen: null, lit: null }, towns, list);
    const reach = new Set(ctx.rows.filter((row) => row.from.id === origin && row.available).map((row) => row.to.id));
    expect(reach.has(theirs[0]!.id)).toBe(true);
    expect(reach.has(away.id)).toBe(false);
    let lit = 0;
    let dim = 0;
    for (const town of towns) {
      const shown = scene.towns.get(town.id)!;
      if (town.id === origin) {
        expect(shown.origin).toBe(true);
        continue;
      }
      expect(shown.lit === true, town.name).toBe(reach.has(town.id));
      expect(shown.dim === true, town.name).toBe(!reach.has(town.id));
      if (shown.lit) lit += 1;
      if (shown.dim) dim += 1;
    }
    expect(scene.towns.get(away.id)!.say).toMatch(/Cannot be reached/);
    expect(scene.note).toBe(`${figure(lit)} towns in reach · ${figure(dim)} out of reach`);
    expect(scene.focused).toBe(true);
    // Spokes, numbers and names go to the few lines that lead the list only.
    const top = list.slice(0, NAMED_LINES).map((entry) => entry.row.to.id);
    expect(scene.lines.filter((line) => line.kind === 'spoke')).toHaveLength(top.length);
    expect(scene.towns.get(list[0]!.row.to.id)!.rank).toBe(1);
    for (const town of towns) {
      const shown = scene.towns.get(town.id)!;
      const named = town.id === origin || top.includes(town.id);
      expect(shown.named === true, town.name).toBe(named);
      if (!named) expect(shown.rank).toBeUndefined();
    }
  });

  it('names nothing at rest but the capital, and a chosen route’s two towns', () => {
    const { state, mine, theirs } = wideWorld();
    const ctx = tradeContext(state, 0);
    const towns = chartTowns(state, 0);
    const named = (scene: ReturnType<typeof chartScene>): number[] =>
      towns.filter((town) => scene.towns.get(town.id)!.named === true).map((town) => town.id);
    const rest = chartScene(ctx, { origin: null, chosen: null, lit: null }, towns, []);
    expect(named(rest)).toEqual([mine[0]!.id]);
    const chosen = chartScene(
      ctx,
      { origin: null, chosen: { from: mine[1]!.id, to: theirs[0]!.id, mode: 'land' }, lit: null },
      towns,
      [],
    );
    expect(named(chosen).sort()).toEqual([mine[1]!.id, theirs[0]!.id].sort());
  });

  it('draws the chosen route and the hexes it would newly pave, and no spokes', () => {
    const { state, home, far } = tradeWorld();
    const ctx = tradeContext(state, 0);
    const scene = chartScene(
      ctx,
      { origin: home.id, chosen: { from: home.id, to: far.id, mode: 'land' }, lit: null },
      chartTowns(state, 0),
      bookLines(ctx, 'richest', home.id),
    );
    expect(scene.lines.some((line) => line.kind === 'pick')).toBe(true);
    expect(scene.lines.some((line) => line.kind === 'pick-pave')).toBe(true);
    expect(scene.lines.some((line) => line.kind === 'spoke')).toBe(false);
    expect(scene.towns.get(far.id)!.dest).toBe(true);
  });

  it('draws a running route laid, still paving, and lit over the rest', () => {
    const { state, home, far } = tradeWorld();
    applyCommand(state, { type: 'buyRoute', playerId: 0, fromCityId: home.id, toCityId: far.id, mode: 'land' });
    const ctx = tradeContext(state, 0);
    const unitId = ctx.network.legs[0]!.unitId;
    const scene = chartScene(ctx, { origin: null, chosen: null, lit: unitId }, chartTowns(state, 0), []);
    const kinds = scene.lines.map((line) => line.kind);
    expect(kinds).toContain('paving');
    // The lit route is drawn last, so a shared road shows it.
    expect(scene.lines[scene.lines.length - 1]!.lit).toBe(true);
  });
});

describe('where the chart looks (the user: "Maybe the zoom can focus on a route once it\u2019s selected?")', () => {
  it('frames a chosen route by its two towns and its path, an origin by the towns it reaches, else home', () => {
    const { state, mine, theirs } = wideWorld();
    const ctx = tradeContext(state, 0);
    const towns = chartTowns(state, 0);
    const route = chartFocus(ctx, { origin: mine[0]!.id, chosen: { from: mine[0]!.id, to: theirs[0]!.id, mode: 'land' }, lit: null }, towns, false);
    expect(route.key).toBe(`route:${mine[0]!.id}:${theirs[0]!.id}:land`);
    const leg = legOf(rowFor(ctx, mine[0]!, theirs[0]!), 'land')!;
    expect(route.cells[0]).toEqual({ col: mine[0]!.col, row: mine[0]!.row });
    expect(route.cells).toContainEqual({ col: theirs[0]!.col, row: theirs[0]!.row });
    for (const cell of leg.path) expect(route.cells).toContainEqual({ col: cell.col, row: cell.row });

    const origin = chartFocus(ctx, { origin: mine[0]!.id, chosen: null, lit: null }, towns, false);
    expect(origin.key).toBe(`origin:${mine[0]!.id}`);
    const reach = ctx.rows.filter((row) => row.from.id === mine[0]!.id && row.available);
    expect(origin.cells).toHaveLength(reach.length + 1);

    // The route the screen picked for an idle caravan is not the player's
    // choice, so the chart stays at home until the player picks.
    const picked = chartFocus(ctx, { origin: null, chosen: { from: mine[0]!.id, to: theirs[0]!.id, mode: 'land' }, lit: null }, towns, true);
    expect(picked.key).toBe('home');
    expect(picked.cells).toEqual(homeCells(state, towns));
  });

  it('reselecting a candidate returns the chart to the prior origin or the whole map', () => {
    const { state, mine, theirs } = wideWorld();
    const ctx = tradeContext(state, 0);
    const towns = chartTowns(state, 0);
    const row = rowFor(ctx, mine[0]!, theirs[0]!);
    for (const origin of [null, mine[0]!.id]) {
      const start = { origin, chosen: null, lit: null };
      const preview = chooseRoute(start, row, 'land', true);
      expect(chartFocus(ctx, preview, towns, false).key).toMatch(/^route:/);
      expect(chooseRoute(preview, row, 'land', false)).toEqual(preview);
      const released = chooseRoute(preview, row, 'land', true);
      expect(released).toEqual(start);
      expect(chartFocus(ctx, released, towns, false)).toEqual(chartFocus(ctx, start, towns, false));
    }
  });

  it('takes the seat’s own towns and the known towns near them as home', () => {
    const { state, mine, theirs } = wideWorld();
    const far = foundCityAt(state, 1, at(state, 45, 10));
    seeHex(state, 0, far.col, far.row);
    bumpRevision(state);
    const home = homeCells(state, chartTowns(state, 0));
    for (const town of mine) expect(home).toContainEqual({ col: town.col, row: town.row });
    expect(home).toContainEqual({ col: theirs[0]!.col, row: theirs[0]!.row });
    expect(home).not.toContainEqual({ col: far.col, row: far.row });
  });

  it('moves only when the choice moves, so the player’s own zoom stands until then', () => {
    const screen = uiSource('tradeScreen.ts');
    expect(screen).toContain('if (focus.key !== framedKey) {');
    expect(screen).toContain('chart.frame(focus.cells, framedKey !== null);');
  });
});

// --- 6. what the user took out ----------------------------------------------------

describe('what the second pass took out', () => {
  const screen = uiSource('tradeScreen.ts');

  it('has no Deals in force door on this screen', () => {
    expect(screen).not.toMatch(/Deals in force/);
    expect(uiSource('caravanChart.ts')).not.toMatch(/Deals in force/);
  });

  it('prints no route totals in the head', () => {
    expect(screen).not.toContain('Your routes pay each turn');
    const head = between(screen, '  function drawFacts(ctx: TradeContext): void {', '  // --- the book');
    expect(head).not.toContain('tradeLedger(');
    expect(head).not.toContain('routeFigures(');
  });

  it('puts no caravan badge on the chart', () => {
    const chart = uiSource('caravanChart.ts');
    expect(chart).not.toContain('idle');
    expect(chart).not.toMatch(/u_trader|tradeMark/);
  });
});

// --- 7. the roads strip ------------------------------------------------------------

describe('the roads strip', () => {
  it('reads the road bill off `explainEmpireGold`, and says nothing about connected towns', () => {
    const { state, home, near, far } = tradeWorld();
    for (let col = home.col + 1; col < near.col; col += 1) layRoad(at(state, col, 4), 0);
    for (let col = near.col + 1; col < far.col; col += 1) layRoad(at(state, col, 4), 0);
    bumpRevision(state);
    const empire = explainEmpireGold(state, 0);
    const road = empire.find((line) => line.source.startsWith('Road maintenance'))!;
    expect(road.gold).toBeLessThan(0);
    expect(roadsStrip(tradeContext(state, 0), empire)).toEqual({
      laid: 10,
      upkeep: road.gold,
      upkeepSource: road.source,
    });
  });

  it('prints no "Roads each turn": it was only the connections less the bill (the user, 2026-11-26)', () => {
    expect(uiSource('tradeScreen.ts')).not.toContain('Roads each turn');
    expect(Object.keys(roadsStrip(tradeContext(tradeWorld().state, 0), []))).not.toContain('net');
  });
});

// --- 8. the running half, the ledger, the reading -----------------------------------

describe('the running routes', () => {
  it('lists each with what it pays, the turns it has run, and Cancel greyed by the reducer', () => {
    const { state, home, near } = tradeWorld();
    applyCommand(state, { type: 'buyRoute', playerId: 0, fromCityId: home.id, toCityId: near.id, mode: 'land' });
    const cart = state.units.find((unit) => unit.trade !== undefined)!;
    state.turn += 7;
    bumpRevision(state);
    const [route] = runningRoutes(state, 0);
    expect(route!.unitId).toBe(cart.id);
    expect(route!.age).toBe(7);
    expect(route!.cancelBlock).toBe(cancelRouteError(state, 0, cart.id));
    cart.trade!.reached = true;
    bumpRevision(state);
    expect(runningRoutes(state, 0)[0]!.cancelBlock).toBeNull();
  });

  it('keeps the treasury’s ledger folding to the gold', () => {
    const { state, home, near } = tradeWorld();
    applyCommand(state, { type: 'buyRoute', playerId: 0, fromCityId: home.id, toCityId: near.id, mode: 'land' });
    const ledger = tradeLedger(state, 0);
    let routeGold = 0;
    for (const route of runningRoutes(state, 0)) routeGold += route.gold;
    expect(ledger.total).toBe(routeGold + empireGold(state, 0));
    expect(ledger.chip).toBe(`${usedRouteSlots(state, 0)} / ${routeSlots(state, 0)}`);
  });
});

describe('the one reading', () => {
  it('is one object a revision, and the network beside it too', () => {
    const { state } = tradeWorld();
    const first = readRoutes(state, 0);
    const network = readRouteNetwork(state, 0);
    for (let ask = 0; ask < 20; ask += 1) {
      expect(readRoutes(state, 0)).toBe(first);
      expect(readRouteNetwork(state, 0)).toBe(network);
    }
    expect(tradeContext(state, 0).reading).toBe(first);
  });

  it('prices a pair through the reading, and searches no path of its own', () => {
    const screen = uiSource('tradeScreen.ts');
    expect(screen).toContain('readRoutes(state, seat)');
    expect(screen).not.toContain('routeStartable(');
    expect(screen).not.toContain('routeModesAvailable');
    expect(screen).not.toContain('findPath');
    expect(screen).not.toContain('routeLegPath');
    expect(uiSource('caravanChart.ts')).not.toMatch(/findPath|routeLegPath|readRoutes/);
  });

  it('offers a route to a town on explored ground out of sight, and none to a town on ground never explored', () => {
    // The user's ruling of 2026-11-27 (`docs/flags.md` part F): "new cities
    // and city borders should appear there".
    const { state, theirs } = wideWorld();
    const far = theirs[2]!;
    // Explored and out of sight, with no sighting (founded after the seat last
    // looked): the town is on the chart, so the book offers it.
    seeHex(state, 0, far.col, far.row, EXPLORED);
    state.citySightings[0] = state.citySightings[0]!.filter((seen) => seen.cityId !== far.id);
    bumpRevision(state);
    let ctx = tradeContext(state, 0);
    expect(ctx.rows.some((row) => row.to.id === far.id)).toBe(true);
    expect(chartTowns(state, 0).some((town) => town.id === far.id)).toBe(true);
    // Never explored: off the chart, and the book offers nothing there.
    seeHex(state, 0, far.col, far.row, HIDDEN);
    bumpRevision(state);
    ctx = tradeContext(state, 0);
    expect(ctx.rows.some((row) => row.to.id === far.id)).toBe(false);
    expect(chartTowns(state, 0).some((town) => town.id === far.id)).toBe(false);
  });

  it('keeps a refused pair’s sentence for the chart to say', () => {
    const { state, mine, theirs } = wideWorld();
    state.players[0]!.statecraft.doctrines.push('theSeaBan' as never);
    bumpRevision(state);
    const ctx = tradeContext(state, 0);
    const row = rowFor(ctx, mine[0]!, theirs[0]!);
    expect(row.available).toBe(false);
    expect(row.refusal).toBe(routeStartable(state, 0, mine[0]!.id, theirs[0]!.id));
    const scene = chartScene(ctx, { origin: mine[0]!.id, chosen: null, lit: null }, chartTowns(state, 0), []);
    expect(scene.towns.get(theirs[0]!.id)!.say).toContain(row.refusal!);
  });
});

// --- 9. the frame, the keys, the words ------------------------------------------------

describe('the frame, the keys and the words', () => {
  const screen = uiSource('tradeScreen.ts');

  it('builds on the modal shell and hands the chart’s listeners to its dispose', () => {
    expect(screen).toContain('createModalShell({');
    expect(screen).not.toContain("window.addEventListener('keydown'");
    expect(screen).toContain('onKey,');
    expect(between(screen, '    onDispose: () => {', '    },')).toContain('chart?.dispose();');
    expect(uiSource('main.ts')).toContain('gameDisposers.push(() => trade?.dispose());');
    // Every listener the chart adds, it removes in its dispose.
    const chart = uiSource('caravanChart.ts');
    const dispose = chart.slice(chart.indexOf('    dispose(): void {'));
    for (const match of chart.matchAll(/(\w+)\.addEventListener\('(\w+)', (\w+)/g)) {
      const [, target, type, handler] = match;
      if (target === 'mark') continue; // a mark's press goes with the mark, replaced on each build
      expect(dispose, `${target} ${type}`).toContain(`${target}.removeEventListener('${type}', ${handler!}`);
    }
    expect(dispose).toContain('resize?.disconnect();');
  });

  it('keeps every hotkey: E opens it, Escape lets go one thing at a time, then closes', () => {
    expect(uiSource('main.ts')).toContain("case 'e': if (!greyedDoorRefuses('routes')) trade?.open();");
    const keys = between(screen, '  function onKey(event: KeyboardEvent): boolean {', '  /**\n   * The frame');
    expect(keys).toContain("if (event.key === 'Escape') {");
    expect(keys).toContain('else return false;');
    expect(keys).toContain('chart?.handleKey(event)');
    expect(keys).toContain("event.key === 'ArrowDown' || event.key === 'ArrowUp'");
  });

  it('strips keyword refs from every hover ledger', () => {
    const title = routeLedgerTitle([
      { source: '[[order:theReturnLeg|The Return Leg]] · Caravan to Uruk', food: 1, production: 0, gold: 0, science: 0, culture: 0, faith: 0 },
    ] as never);
    expect(title).not.toContain('[[');
    expect(title).toContain('The Return Leg');
    expect(routeLedgerTitle([])).toBe('This route pays nothing yet');
  });

  it('prints no raw keyword ref in what the book and the chart say', () => {
    const { state, mine } = wideWorld();
    const ctx = tradeContext(state, 0);
    for (const kind of ROUTE_KINDS) {
      for (const entry of routeCandidates(ctx, kind.id, null)) {
        expect(entry.fact).not.toContain('[[');
        for (const end of routeEnds(state, entry.row.from, entry.row.to, entry.mode)) {
          expect(end.who).not.toContain('[[');
          expect(routeLedgerTitle(end.lines)).not.toContain('[[');
        }
      }
    }
    const scene = chartScene(ctx, { origin: mine[0]!.id, chosen: null, lit: null }, chartTowns(state, 0), []);
    for (const shown of scene.towns.values()) expect(shown.say).not.toContain('[[');
  });

  it('sets its words in the type scale’s roles and keeps its focus rings', () => {
    const css = uiSource('tradeScreen.css');
    for (const match of css.matchAll(/font(?:-size)?:\s*([^;]+);/g)) {
      const value = match[1]!;
      if (/var\(--(size|scale)-/.test(value) || value === 'inherit') continue;
      throw new Error(`a font size outside the scale: ${value}`);
    }
    expect(css).toContain(':focus-visible');
    expect(css).toContain('@media (prefers-reduced-motion: reduce)');
  });
});

function source(name: 'readings.ts'): string {
  const all = import.meta.glob('../../src/sim/readings.ts', { eager: true, query: '?raw', import: 'default' }) as Record<string, string>;
  const text = Object.entries(all).find(([path]) => path.endsWith(`/${name}`))?.[1];
  if (typeof text !== 'string') throw new Error(`${name} not globbed`);
  return text;
}

function between(text: string, from: string, to: string): string {
  const start = text.indexOf(from);
  if (start < 0) throw new Error(`no landmark: ${from}`);
  const end = text.indexOf(to, start + from.length);
  return text.slice(start, end < 0 ? undefined : end);
}

void HIDDEN;
