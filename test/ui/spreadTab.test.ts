import { badgeClassFor, unitBadgeUri } from '../../src/art/unitBadges';
/**
 * The Faith sheet's Spread tab (`src/ui/spreadTab.ts`), asked on a real board:
 * the chart's towns under the fog rule, the lines of pressure and their parts,
 * the world's religions, the rail of religious units and the call, the card,
 * and the drawing.
 *
 * The spec is the ruling "Faith sheet, final design: approved with changes
 * (2026-11-26)" in `docs/flags.md`. It replaces the Religion & followers tab;
 * the facts that tab printed (who follows, rival faiths on your towns, the
 * world's religions, the clergy's prices and refusals) are asked here.
 *
 * The world is `faithTabsWorld` (`faithTabHelpers.ts`), shared with the
 * Bonuses suite. The drawing is built in a stand-in document.
 */

import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { applyCommand } from '../../src/sim/commands';
import { hasMetSeat } from '../../src/sim/diplomacy';
import { foundCityAt } from '../../src/sim/cities';
import { getTileAt, tileIndex } from '../../src/sim/map';
import { explainPurchaseCost, purchaseError } from '../../src/sim/purchase';
import { explainPressureBySource, foldPressureBySource, holySites } from '../../src/sim/religion';
import { type City, type GameState, bumpRevision, playerById } from '../../src/sim/state';
import { UNIT_TYPE_IDS, unitDef } from '../../src/sim/unitData';
import { EXPLORED, HIDDEN, VISIBLE } from '../../src/sim/visibility';
import { cityDisplayName } from '../../src/ui/cityDisplay';
import { readableInk, religionInk } from '../../src/ui/faithWorld';
import {
  SPREAD_WORDS,
  type SpreadSideHandlers,
  citizensWords,
  type SpreadView,
  drawSpreadSide,
  drawTownMark,
  freshSpreadView,
  partWords,
  railTypes,
  spreadGates,
  spreadScene,
  spreadWorld,
  unitBadge,
  unitItem,
} from '../../src/ui/spreadTab';
import { type FakeNode, all, byClass, byKey, faithTabsWorld, fire, installFakeDocument, textOf } from './faithTabHelpers';
import { sourceOf } from './faithHelpers';

/** The tab's stylesheet, as text. */
const SPREAD_CSS = Object.values(
  import.meta.glob('../../src/ui/spreadTab.css', { eager: true, query: '?raw', import: 'default' }) as Record<string, string>,
)[0]!;

/** Sets how well seat 0 knows one hex. */
function see(state: GameState, col: number, row: number, level: number): void {
  state.visibility[0]![tileIndex(state.map, col, row)] = level as never;
}

/** Lagash seen now by seat 0. */
function lagashInSight(state: GameState, lagash: City): void {
  see(state, lagash.col, lagash.row, VISIBLE);
  bumpRevision(state);
}

/**
 * Lagash out of seat 0's sight on ground it has explored, with no sighting of
 * it at all: a town founded after the seat last looked.
 */
function lagashOutOfSight(state: GameState, lagash: City): void {
  see(state, lagash.col, lagash.row, EXPLORED);
  state.citySightings[0] = (state.citySightings[0] ?? []).filter((one) => one.cityId !== lagash.id);
  bumpRevision(state);
}

/** Seat 1's religion presses from a holy site on Lagash's own hex. */
function theirSiteOnLagash(state: GameState, lagash: City, theirs: { holySite?: { col: number; row: number } }): void {
  getTileAt(state.map, lagash.col, lagash.row)!.improvement = 'holySite';
  state.tileOwner[tileIndex(state.map, lagash.col, lagash.row)] = lagash.id;
  theirs.holySite = { col: lagash.col, row: lagash.row };
  bumpRevision(state);
}

function scene(state: GameState, view: SpreadView = freshSpreadView()) {
  const world = spreadWorld(state, 0);
  return { world, scene: spreadScene(state, 0, world, view, spreadGates(state, 0)) };
}

describe('the chart’s towns follow the fog rule', () => {
  it('draws every town of yours, in your banner’s colour, with what it holds', () => {
    const { state, uruk, eridu, ur, ours } = faithTabsWorld();
    const world = spreadWorld(state, 0);
    for (const city of [uruk, eridu, ur]) {
      const town = world.towns.find((one) => one.id === city.id)!;
      expect(town.mine).toBe(true);
      expect(town.ring).toBe(readableInk(state, 0));
      expect(town.population).toBe(city.population);
    }
    const holy = world.towns.find((one) => one.id === uruk.id)!;
    expect(holy.majority).toBe(ours.id);
    expect(holy.star).toBe(religionInk(state, ours));
    expect(holy.holyOf).toBe(ours.id);
    expect(holy.followers).toEqual([{ religion: ours.id, count: uruk.population }]);
  });

  it('shows a foreign town in sight as it is', () => {
    const { state, lagash, ours } = faithTabsWorld();
    lagashInSight(state, lagash);
    const town = spreadWorld(state, 0).towns.find((one) => one.id === lagash.id)!;
    expect(town.mine).toBe(false);
    expect(town.population).toBe(lagash.population);
    expect(town.majority).toBe(ours.id);
    expect(town.ring).toBe(readableInk(state, 1));
  });

  it('shows a town out of sight whole, never sighted or not: its citizens, its followers and every pressure on it', () => {
    // The user's ruling of 2026-11-27 (`docs/flags.md` part F): "The star chart
    // should show the relevant religion stats of rival cities, and their
    // religious pressure should just show on the chart even when they're not
    // visible. new cities should appear here too."
    const { state, lagash, ours, theirs } = faithTabsWorld();
    theirSiteOnLagash(state, lagash, theirs);
    lagash.followers = { [ours.id]: 1, [theirs.id]: 2 };
    lagashInSight(state, lagash);
    const inSight = spreadWorld(state, 0);
    lagashOutOfSight(state, lagash);
    const world = spreadWorld(state, 0);
    const town = world.towns.find((one) => one.id === lagash.id)!;
    expect(town.name).toBe(cityDisplayName(state, lagash));
    expect(town.population).toBe(lagash.population);
    expect(town.majority).toBe(theirs.id);
    expect(town.followers).toEqual([
      { religion: ours.id, count: 1 },
      { religion: theirs.id, count: 2 },
    ]);
    expect(town.label).not.toMatch(/last seen/i);
    // Every religion, every line, the town's own included: what it shows in sight.
    const rows = world.pressure.get(lagash.id)!;
    expect(rows.map((row) => row.religion)).toContain(theirs.id);
    expect(rows.find((row) => row.religion === theirs.id)!.following).toBe(2);
    expect(rows).toEqual(inSight.pressure.get(lagash.id));
    expect(world.towns.find((one) => one.id === lagash.id)).toEqual(inSight.towns.find((one) => one.id === lagash.id));
  });

  it('shows a town founded on explored ground out of sight, with its religion', () => {
    const { state, theirs } = faithTabsWorld();
    // Explored once, out of sight now, and empty when seat 0 last looked.
    see(state, 14, 2, EXPLORED);
    const nina = foundCityAt(state, 1, getTileAt(state.map, 14, 2)!);
    nina.population = 3;
    nina.followers = { [theirs.id]: 2 };
    bumpRevision(state);
    expect(state.citySightings[0]!.some((one) => one.cityId === nina.id)).toBe(false);
    const town = spreadWorld(state, 0).towns.find((one) => one.id === nina.id)!;
    expect(town).toBeDefined();
    expect(town.population).toBe(3);
    expect(town.majority).toBe(theirs.id);
    expect(town.star).toBe(religionInk(state, theirs));
  });

  it('leaves out a town on ground the seat has never explored', () => {
    const { state, lagash } = faithTabsWorld();
    see(state, lagash.col, lagash.row, HIDDEN);
    state.citySightings[0] = (state.citySightings[0] ?? []).filter((one) => one.cityId !== lagash.id);
    bumpRevision(state);
    const world = spreadWorld(state, 0);
    expect(world.towns.some((one) => one.id === lagash.id)).toBe(false);
    expect(world.lines.some((line) => line.from === lagash.id || line.to === lagash.id)).toBe(false);
  });
});

describe('the lines of pressure', () => {
  it('draws a line for each source town, and its total is the fold of that town’s parts', () => {
    const { state, uruk, eridu, ours } = faithTabsWorld();
    const world = spreadWorld(state, 0);
    const line = world.lines.find((one) => one.from === uruk.id && one.to === eridu.id && one.religion === ours.id);
    expect(line).toBeDefined();
    const parts = explainPressureBySource(state, eridu, holySites(state)).filter((part) => part.fromCityId === uruk.id);
    expect(line!.total).toBe(foldPressureBySource(parts, ours.id));
    expect(line!.parts).toEqual([{ source: 'Holy site', amount: parts[0]!.amount }]);
    expect(line!.ink).toBe(religionInk(state, ours));
    // Every line, every town: the lines into a town never add up to more than the tide banks.
    for (const town of world.towns) {
      const city = state.cities.find((one) => one.id === town.id)!;
      for (const religion of state.religions) {
        const drawn = world.lines.filter((one) => one.to === town.id && one.religion === religion.id);
        const sum = drawn.reduce((total, one) => total + one.total, 0);
        const all = explainPressureBySource(state, city).filter((part) => part.fromCityId !== null);
        expect(sum).toBeLessThanOrEqual(foldPressureBySource(all, religion.id));
      }
    }
  });

  it('draws a rival’s line out of sight, and none from a town on ground never explored', () => {
    const { state, lagash, uruk, theirs } = faithTabsWorld();
    theirSiteOnLagash(state, lagash, theirs);
    const rival = (world: ReturnType<typeof spreadWorld>): boolean =>
      world.lines.some((one) => one.from === lagash.id && one.to === uruk.id && one.religion === theirs.id);
    lagashInSight(state, lagash);
    expect(rival(spreadWorld(state, 0))).toBe(true);
    // Out of sight: the line stays (the ruling of 2026-11-27).
    lagashOutOfSight(state, lagash);
    expect(rival(spreadWorld(state, 0))).toBe(true);
    // Never explored: Lagash is off the chart, so there is no line, and Uruk's
    // card still says what presses it, from a town not seen.
    see(state, lagash.col, lagash.row, HIDDEN);
    bumpRevision(state);
    const hidden = spreadWorld(state, 0);
    expect(hidden.lines.some((one) => one.from === lagash.id)).toBe(false);
    const row = hidden.pressure.get(uruk.id)!.find((one) => one.religion === theirs.id)!;
    expect(row.sources.map((one) => one.from)).toEqual([SPREAD_WORDS.unseenTown]);
    for (const line of hidden.lines) {
      expect(hidden.towns.some((one) => one.id === line.from)).toBe(true);
      expect(hidden.towns.some((one) => one.id === line.to)).toBe(true);
    }
  });

  it('says one citizen, not one citizens', () => {
    expect(citizensWords(1)).toBe('1 citizen');
    expect(citizensWords(9)).toBe('9 citizens');
  });

  it('says a line’s parts in the rule’s own names', () => {
    expect(partWords([{ source: 'Holy site', amount: 6 }, { source: 'Trade route', amount: 3 }])).toBe(
      'Holy site +6 · Trade route +3',
    );
  });
});

describe('the world’s religions', () => {
  it('lists the religions the seat has met, its own first, with what each presses on its towns', () => {
    const { state, uruk, ours, theirs } = faithTabsWorld();
    const world = spreadWorld(state, 0);
    expect(world.table.map((row) => row.religion)).toEqual([ours.id, theirs.id]);
    expect(world.table[0]!.holyCity).toBe(world.towns.find((one) => one.id === uruk.id)!.name);
    expect(world.table[1]!.holyCity).toBe(SPREAD_WORDS.noSite);
    const onYou = state.cities
      .filter((city) => city.ownerId === 0)
      .reduce((sum, city) => sum + foldPressureBySource(explainPressureBySource(state, city), ours.id), 0);
    expect(world.table[0]!.onYou).toBe(onYou);
    expect(world.founded).toBe(2);
    expect(world.unmet).toBe(0);
  });

  it('names no religion the seat has not met, and counts it', () => {
    const { state, eridu, theirs } = faithTabsWorld();
    // Seat 0 has never met seat 1, and no town it sees follows seat 1's faith.
    eridu.followers = {};
    playerById(state, 0)!.metSeats = [];
    state.citySightings[0] = [];
    for (let index = 0; index < state.map.tiles.length; index += 1) {
      if (state.tileOwner[index] !== null && state.cities.find((city) => city.id === state.tileOwner[index])?.ownerId === 1) {
        state.visibility[0]![index] = HIDDEN as never;
      }
    }
    for (const city of state.cities.filter((one) => one.ownerId === 1)) see(state, city.col, city.row, HIDDEN);
    bumpRevision(state);
    expect(hasMetSeat(state, 0, 1)).toBe(false);
    const world = spreadWorld(state, 0);
    expect(world.table.some((row) => row.religion === theirs.id)).toBe(false);
    expect(world.unmet).toBe(1);
  });
});

describe('the rail and the call', () => {
  it('lists every unit row faith buys, read off the roster, with its board badge', () => {
    const want = UNIT_TYPE_IDS.filter((type) => {
      const def = unitDef(type);
      return def.purchase?.currency === 'faith' && def.retired !== true && def.greatWork !== true;
    });
    expect(railTypes()).toEqual(want);
    expect(railTypes()).toContain('prophet');
    expect(new Set(railTypes().map(unitBadge)).size).toBe(railTypes().length);
    for (const type of railTypes()) {
      expect(unitBadge(type), type).toBe(unitBadgeUri(badgeClassFor(type)));
    }
  });

  it('only shows Knights Templar after Holy Order, even when the faith bank is empty', () => {
    const { state, ours } = faithTabsWorld();
    const player = playerById(state, 0)!;
    player.techsResearched.push('theWheel');
    bumpRevision(state);
    const templars = () => scene(state).scene.rail.find((unit) => unit.type === 'knightsTemplar');
    expect(templars()).toBeUndefined();

    ours.enhancer.push('holyOrder');
    bumpRevision(state);
    expect(templars()).toMatchObject({ shut: null, short: false });
    player.faithPool = 0;
    bumpRevision(state);
    expect(templars()?.price).toBeGreaterThan(0);
  });

  it('prices each portrait in the capital, and shuts one no town can call with the gate’s sentence', () => {
    const { state, uruk } = faithTabsWorld();
    const { scene: shown } = scene(state);
    const prophet = shown.rail.find((one) => one.type === 'prophet')!;
    expect(prophet.price).toBe(explainPurchaseCost(state, 0, uruk.id, unitItem('prophet'), 'faith')!.total);
    expect(prophet.shut).toBeNull();
    const inquisitor = shown.rail.find((one) => one.type === 'inquisitor')!;
    expect(inquisitor.shut).toBe(purchaseError(state, 0, uruk.id, unitItem('inquisitor'), 'faith'));
    expect(inquisitor.shut).toBe('Inquisitors need The Holy Office');
  });

  it('opens every town of yours to a held unit, each with its own gate, and no foreign town', () => {
    const { state, lagash } = faithTabsWorld();
    lagashInSight(state, lagash);
    const { scene: shown } = scene(state, { ...freshSpreadView(), held: 'prophet' });
    const ours = state.cities.filter((city) => city.ownerId === 0);
    expect([...shown.open!.keys()].sort()).toEqual(ours.map((city) => city.id).sort());
    for (const city of ours) {
      expect(shown.open!.get(city.id), city.name).toBe(purchaseError(state, 0, city.id, unitItem('prophet'), 'faith'));
    }
    expect(shown.open!.has(lagash.id)).toBe(false);
    expect(shown.card.kind).toBe('held');
  });

  it('takes the call as the ordinary purchase, and the town then says it has bought a unit this turn', () => {
    const { state, uruk } = faithTabsWorld();
    const before = playerById(state, 0)!.faithPool;
    const price = explainPurchaseCost(state, 0, uruk.id, unitItem('prophet'), 'faith')!.total;
    const result = applyCommand(state, { type: 'purchaseItem', playerId: 0, cityId: uruk.id, item: unitItem('prophet'), currency: 'faith' });
    expect(result.ok).toBe(true);
    expect(playerById(state, 0)!.faithPool).toBe(before - price);
    const { scene: shown } = scene(state, { ...freshSpreadView(), held: 'prophet' });
    const refusal = shown.open!.get(uruk.id);
    expect(refusal).toBe(purchaseError(state, 0, uruk.id, unitItem('prophet'), 'faith'));
    expect(refusal).toContain('has already bought a unit this turn');
  });

  it('says each refusal in the gate’s own words: the bank, the ended turn', () => {
    const { state, uruk } = faithTabsWorld();
    playerById(state, 0)!.faithPool = 5;
    bumpRevision(state);
    const short = scene(state, { ...freshSpreadView(), held: 'prophet' }).scene;
    expect(short.open!.get(uruk.id)).toBe(purchaseError(state, 0, uruk.id, unitItem('prophet'), 'faith'));
    expect(short.open!.get(uruk.id)).toMatch(/^Prophet costs \d+ faith; Azure has 5$/);
    expect(short.rail.find((one) => one.type === 'prophet')!.short).toBe(true);
    expect(short.rail.find((one) => one.type === 'prophet')!.shut).toBeNull();
    playerById(state, 0)!.faithPool = 1000;
    state.turnEnded[0] = true;
    bumpRevision(state);
    const paused = scene(state, { ...freshSpreadView(), held: 'prophet' }).scene;
    expect(paused.open!.get(uruk.id)).toBe(`You have ended turn ${state.turn}`);
  });

  it('asks the gate again at the press, and sends the purchase only when it takes it', () => {
    const sheet = sourceOf('religionScreen.ts');
    const call = sheet.slice(sheet.indexOf('function callUnit('), sheet.indexOf('/** The Spread tab: the kept chart'));
    const gate = call.indexOf("purchaseError(state, seat, cityId, item, 'faith')");
    const send = call.indexOf("options.buy(cityId, item, 'faith')");
    expect(gate).toBeGreaterThan(-1);
    expect(send).toBeGreaterThan(gate);
    expect(call).toContain('pausedWords(state, seat)');
    // A press on a foreign town with a unit held calls nothing.
    const press = sheet.slice(sheet.indexOf('function pressTown('), sheet.indexOf('function callUnit('));
    expect(press).toContain('town.mine');
    expect(press).toContain("'A unit is called in a town of yours.'");
  });
});

describe('the card', () => {
  it('counts your towns that follow, are undecided, and follow a rival', () => {
    const { state } = faithTabsWorld();
    const { scene: shown } = scene(state);
    expect(shown.card).toEqual({ kind: 'rest', name: 'the Grain Cult', total: 3, follow: 1, undecided: 1, rival: 1 });
  });

  it('says how a religion is founded before one is, or why not', () => {
    const { state, ours } = faithTabsWorld();
    state.religions = state.religions.filter((one) => one.id !== ours.id);
    bumpRevision(state);
    const { scene: shown } = scene(state);
    expect(shown.card.kind).toBe('none');
    if (shown.card.kind === 'none') {
      expect(shown.card.say).toBe(SPREAD_WORDS.callProphet);
      expect(shown.card.wanting).toBe(false);
    }
  });

  it('gives a town of yours its pressure rows and a call for each unit with that town’s price and refusal', () => {
    const { state, eridu, ours, theirs } = faithTabsWorld();
    const { world, scene: shown } = scene(state, { ...freshSpreadView(), selected: eridu.id });
    expect(shown.card.kind).toBe('town');
    if (shown.card.kind !== 'town') return;
    expect(shown.card.pressure.map((row) => row.religion)).toEqual([ours.id, theirs.id]);
    expect(shown.card.pressure).toEqual(world.pressure.get(eridu.id));
    for (const call of shown.card.calls) {
      expect(call.price).toBe(explainPurchaseCost(state, 0, eridu.id, unitItem(call.type), 'faith')!.total);
      expect(call.refusal).toBe(purchaseError(state, 0, eridu.id, unitItem(call.type), 'faith'));
    }
    // A shut unit is not offered in a town's card.
    expect(shown.card.calls.some((call) => call.type === 'inquisitor')).toBe(false);
  });
});

// --- the drawing ---------------------------------------------------------------------------

describe('the drawing', () => {
  let undo: () => void = () => undefined;
  beforeEach(() => {
    undo = installFakeDocument();
  });
  afterEach(() => undo());

  function handlers(calls: string[]): SpreadSideHandlers {
    return {
      pick: (type) => calls.push(`pick ${type}`),
      callHere: (cityId, type) => calls.push(`call ${cityId} ${type}`),
      filter: (religion) => calls.push(`filter ${religion}`),
    };
  }

  it('draws your town with a thick ring in your colour and a star in its religion’s, and a town out of sight the same way', () => {
    const { state, uruk, lagash } = faithTabsWorld();
    lagashOutOfSight(state, lagash);
    const world = spreadWorld(state, 0);
    const pressed: number[] = [];
    const own = drawTownMark(world.towns.find((one) => one.id === uruk.id)!, (id) => pressed.push(id)) as unknown as FakeNode;
    expect(own.className.split(' ')).toEqual(expect.arrayContaining(['sp-town', 'is-mine', 'is-holy']));
    expect(own.props['--ring']).toBe(readableInk(state, 0));
    expect(byClass(own, 'sp-star')).toHaveLength(2);
    expect(own.dataset.key).toBe(`town:${uruk.id}`);
    expect(own.attributes['aria-label']).toContain('yours');
    fire(own, 'click');
    expect(pressed).toEqual([uruk.id]);
    // Out of sight, Lagash is drawn as it would be in sight: no hollow ring,
    // and the star of the religion it follows.
    const far = drawTownMark(world.towns.find((one) => one.id === lagash.id)!, () => undefined) as unknown as FakeNode;
    expect(far.className).not.toContain('is-remembered');
    expect(byClass(far, 'sp-star')).toHaveLength(1);
    expect(byClass(far, 'sp-dot')).toHaveLength(0);
  });

  it('draws the rail as buttons, a shut one with its reason, and a held one pressed', () => {
    const { state } = faithTabsWorld();
    const calls: string[] = [];
    const view = { ...freshSpreadView(), held: 'prophet' as const };
    const { world, scene: shown } = scene(state, view);
    const side = drawSpreadSide(world, shown, view, handlers(calls)) as unknown as FakeNode;
    const prophet = byKey(side, 'unit:prophet')!;
    expect(prophet.tagName).toBe('BUTTON');
    expect(prophet.attributes['aria-pressed']).toBe('true');
    const inquisitor = byKey(side, 'unit:inquisitor')!;
    expect(inquisitor.className).toContain('is-shut');
    expect(inquisitor.title).toBe('Inquisitors need The Holy Office');
    expect(textOf(side)).toContain(SPREAD_WORDS.pressTown);
    fire(byKey(side, 'unit:apostle')!, 'click');
    expect(calls).toEqual(['pick apostle']);
    expect(textOf(side)).not.toContain('[[');
  });

  it('draws a town’s calls as chips, a refused one marked with its sentence, and the world table as buttons', () => {
    const { state, uruk } = faithTabsWorld();
    applyCommand(state, { type: 'purchaseItem', playerId: 0, cityId: uruk.id, item: unitItem('prophet'), currency: 'faith' });
    const calls: string[] = [];
    const view = { ...freshSpreadView(), selected: uruk.id };
    const { world, scene: shown } = scene(state, view);
    const side = drawSpreadSide(world, shown, view, handlers(calls)) as unknown as FakeNode;
    const chip = byKey(side, 'here:prophet')!;
    expect(chip.attributes['aria-disabled']).toBe('true');
    expect(chip.title).toContain('has already bought a unit this turn');
    fire(chip, 'click');
    const row = byKey(side, `religion:${world.table[0]!.religion}`)!;
    expect(row.tagName).toBe('BUTTON');
    fire(row, 'click');
    expect(calls).toEqual([`call ${uruk.id} prophet`, `filter ${world.table[0]!.religion}`]);
    // Every figure on the card is the world's.
    expect(all(side).some((node) => node.className.includes('sp-row-figure'))).toBe(true);
  });
});

describe('the cost of the page (the user: “pay attention to the performance”)', () => {
  it('has no filter, blur or endless animation over the chart, and no frame loop', () => {
    expect(SPREAD_CSS.length).toBeGreaterThan(0);
    const css = SPREAD_CSS.replace(/\/\*[\s\S]*?\*\//g, '');
    expect(css).not.toMatch(/(^|[\s;{])filter\s*:/);
    expect(css).not.toContain('blur(');
    expect(css).not.toContain('infinite');
    const tab = sourceOf('spreadTab.ts');
    expect(tab).not.toContain('requestAnimationFrame');
    expect(tab).not.toContain('setInterval');
    expect(tab).not.toContain('<filter');
  });

  it('builds the chart only when what it shows changed, and zooms by one transform', () => {
    const tab = sourceOf('spreadTab.ts');
    expect(tab).toContain('if (builtKey !== next.key) build(state, next);');
    expect(tab).toContain("layer.style.transform = `translate(");
    expect(tab).toContain("layer.style.setProperty('--k'");
    // The land comes from the cache while the explored ground and the towns are unchanged.
    expect(tab).toContain('if (landCache !== null && landCache.key === key)');
  });
});
