/**
 * The Faith sheet's Rites tab (`src/ui/ritesTab.ts`), asked on real boards:
 * the rail of known rites, the towns in a line or a ring, a held rite's
 * figures and the three best towns, a start and a refusal, "Light the best N",
 * the great rite's altar, the geometry of the ring, the drawing and the drag.
 *
 * The tab is three layers (its docblock): the conversation (`RitesView` and the
 * pure functions that change it), the model (`ritesTabModel`), and the drawing.
 * This suite has no document (`vite.config.ts`), so the first two are run here
 * against real game states, a start is a real `performRite` command through
 * `applyCommand`, the drawing is built in a stand-in document, and the sheet's
 * wiring is read as source.
 *
 * The spec is the approved mock-up of 2026-11-25 and the user's comments of
 * 2026-11-26 (`docs/flags.md`, "Rites tab and Standings: the user's comments on
 * the final mock-ups").
 */

import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { type CardImpactLine, explainRitePreview, foldCardImpact, riteVoicesByGain } from '../../src/sim/cardImpact';
import { foundCityAt } from '../../src/sim/cities';
import { type Command, applyCommand } from '../../src/sim/commands';
import { getTileAt } from '../../src/sim/map';
import { isPassable } from '../../src/sim/pathfind';
import { religionLinesOfCity } from '../../src/sim/ledgerFold';
import {
  availableRites,
  cityRites,
  explainGreatRiteCost,
  foldGreatRiteCost,
  foundReligion,
  riteCostFor,
  riteError,
  ritesDisplacedBy,
} from '../../src/sim/religion';
import { LIVE_RITE_IDS, type RiteId } from '../../src/sim/religionData';
import { type City, type GameState, bumpRevision, playerById } from '../../src/sim/state';
import { isWaterTerrain } from '../../src/sim/terrainData';
import { BELIEF_PICTURES_PATH } from '../../src/ui/beliefPictures';
import { cityDisplayName } from '../../src/ui/cityDisplay';
import { RITE_ALTAR, RITE_EMBLEMS, RITE_PAINTINGS_PATH, riteEmblem } from '../../src/ui/riteEmblems';
import {
  type RitesReadings,
  type RitesTabHandlers,
  type RitesView,
  DEFAULT_BEST_COUNT,
  RING_FROM,
  RITE_DRAG_THRESHOLD,
  createRiteDrag,
  createRiteReadingCache,
  drawRitesTab,
  escapeRites,
  freshRitesView,
  greatRiteNews,
  holdRite,
  letGoRite,
  lightBest,
  linePlan,
  newsKey,
  noteNews,
  plateHand,
  refusedNews,
  riteChipVoice,
  ritePaysNow,
  ritesBankElement,
  ritesCount,
  ritesTabModel,
  ringPlan,
  settleNews,
  startedNews,
  stepBestCount,
} from '../../src/ui/ritesTab';
import { braceBody, uiSource } from './sourceHelpers';
import { createGame } from '../sim/newGameHelpers';

// --- the board -------------------------------------------------------------------

/** Land tiles at least `apart` columns or rows from each other, in reading order. */
function landSites(state: GameState, count: number, apart: number): { col: number; row: number }[] {
  const sites: { col: number; row: number }[] = [];
  for (let row = 3; row < state.map.height - 3 && sites.length < count; row += 1) {
    for (let col = 3; col < state.map.width - 3 && sites.length < count; col += 1) {
      const tile = getTileAt(state.map, col, row);
      if (!tile || isWaterTerrain(tile.terrain) || !isPassable(tile)) continue;
      if (state.tileOwner[row * state.map.width + col] !== null) continue;
      if (sites.some((site) => Math.max(Math.abs(site.col - col), Math.abs(site.row - row)) < apart)) continue;
      sites.push({ col, row });
    }
  }
  return sites;
}

/**
 * `count` towns of seat 0's on a duel board, in founding order, each with a
 * different shelf of buildings so Omen Reading (a beaker per building) adds a
 * different amount in each. With four: the second most, the fourth next, then
 * the first and the third alike, which is a tie the ranking keeps in founding
 * order. Seat 0 knows the five rites the tree teaches up to Currency.
 */
function world(count = 4): { state: GameState; towns: City[] } {
  const g = createGame({
    seed: 7,
    sizeName: 'duel',
    players: [
      { name: 'Ada', color: '#d4502e', isHuman: true },
      { name: 'Bors', color: '#3a7fe8' },
    ],
  });
  const state = g.state;
  const player = playerById(state, 0)!;
  for (const tech of ['divination', 'stonecraft', 'mining', 'bronzeWorking', 'currency']) {
    player.techsResearched.push(tech as never);
  }
  const sites = landSites(state, count, 5);
  expect(sites).toHaveLength(count);
  const towns = sites.map((site) => foundCityAt(state, 0, getTileAt(state.map, site.col, site.row)!));
  const shelves = [['granary'], ['granary', 'monument', 'shrine', 'palisade'], ['monument'], ['granary', 'monument']];
  towns.forEach((town, index) => town.buildings.push(...((shelves[index % shelves.length] ?? []) as never[])));
  player.faithPool = 1000;
  bumpRevision(state);
  return { state, towns };
}

/** The readings straight from the simulation, with no cache in front. */
function plainReadings(state: GameState): RitesReadings {
  const preview = (cityId: number, rite: RiteId): readonly CardImpactLine[] =>
    explainRitePreview(state, 0, cityId, rite);
  return { preview, voice: (rite) => riteChipVoice(state, 0, rite, preview) };
}

function model(state: GameState, view: RitesView) {
  return ritesTabModel(state, 0, view, plainReadings(state));
}

/** Starts a rite through the reducer, as `controls.performRite` does. True when the town keeps it. */
function start(state: GameState, cityId: number, rite: RiteId): boolean {
  applyCommand(state, { type: 'performRite', playerId: 0, cityId, rite } as Command);
  const city = state.cities.find((one) => one.id === cityId)!;
  return cityRites(state, city).includes(rite);
}

/** Seat 0 founds a religion with its holy site in its first town, so it holds the holy city the great rite needs. */
function holdHolyCity(state: GameState): void {
  const religion = foundReligion(state, playerById(state, 0)!);
  const first = state.cities.find((city) => city.ownerId === 0)!;
  religion.holySite = { col: first.col, row: first.row };
  bumpRevision(state);
}

const OMEN: RiteId = 'omenReading';
const held = (rite: RiteId): RitesView => holdRite(freshRitesView(), rite);

// --- the rail ---------------------------------------------------------------------

describe('the rail', () => {
  it('shows only the rites the empire knows, in the emblem order, with keys from 1', () => {
    const { state } = world();
    const rail = model(state, freshRitesView()).rail;
    const known = new Set(availableRites(state, 0));
    // The user, 2026-11-26: "lets just hide every unavailable rite".
    expect(rail.every((tablet) => known.has(tablet.rite))).toBe(true);
    expect(rail.map((tablet) => tablet.rite)).toEqual([
      'riteOfTheHarvest',
      'omenReading',
      'consecrationOfTheBounds',
      'blessingOfArms',
      'riteOfPlenty',
    ]);
    expect(rail.map((tablet) => tablet.key)).toEqual([1, 2, 3, 4, 5]);
    // A card-taught rite the seat has not been taught is not on the rail at all.
    expect(rail.some((tablet) => tablet.rite === 'riteOfFasting')).toBe(false);
  });

  it('gains a tablet when a rite is learnt', () => {
    const { state } = world();
    expect(model(state, freshRitesView()).rail.some((tablet) => tablet.rite === 'nightWatch')).toBe(false);
    playerById(state, 0)!.techsResearched.push('astronomy' as never);
    bumpRevision(state);
    const rail = model(state, freshRitesView()).rail;
    expect(rail.map((tablet) => tablet.rite)).toContain('nightWatch');
    // The Night Watch stands after Rite of Plenty, as on the mock-up.
    expect(rail.findIndex((tablet) => tablet.rite === 'nightWatch')).toBeGreaterThan(
      rail.findIndex((tablet) => tablet.rite === 'riteOfPlenty'),
    );
  });

  it('marks each tablet with its yield and how many towns keep it', () => {
    const { state, towns } = world();
    applyCommand(state, { type: 'performRite', playerId: 0, cityId: towns[1]!.id, rite: OMEN } as Command);
    const rail = model(state, freshRitesView()).rail;
    const tablet = (rite: RiteId) => rail.find((one) => one.rite === rite)!;
    expect(tablet(OMEN).voice).toBe('science');
    expect(tablet(OMEN).keptIn).toBe(1);
    expect(tablet('riteOfTheHarvest').voice).toBe('food');
    expect(tablet('riteOfTheHarvest').keptIn).toBe(0);
    // Blessing of Arms adds no yield, so its foot wears its seal.
    expect(tablet('blessingOfArms').voice).toBeNull();
    // Its sentence is the rite's name and clauses, keyword marks kept for the drawing.
    expect(tablet(OMEN).say.lead).toBe('Omen Reading.');
    expect(tablet(OMEN).say.parts[0]?.kind).toBe('clauses');
  });

  it('has one emblem for each live rite, and each rite has its own painting', () => {
    expect(RITE_EMBLEMS.map((row) => row.rite).sort()).toEqual([...LIVE_RITE_IDS].sort());
    expect(new Set(RITE_EMBLEMS.map((row) => row.rite)).size).toBe(RITE_EMBLEMS.length);
    for (const row of RITE_EMBLEMS) {
      expect(row.picture, row.rite).toBe(`${RITE_PAINTINGS_PATH}${row.rite}.jpg`);
      expect(row.standIn, row.rite).toBe(false);
      expect(row.ink).toMatch(/^#[0-9a-f]{6}$/);
      expect(row.seal().startsWith('data:image/svg+xml'), row.rite).toBe(true);
    }
    const files = Object.keys(import.meta.glob('../../public/art/splash/rites/*.jpg', { query: '?url' }));
    expect(files.map((path) => path.split('/').pop()!.replace('.jpg', '')).sort()).toEqual([...LIVE_RITE_IDS].sort());
    expect(RITE_ALTAR.picture!.startsWith(BELIEF_PICTURES_PATH)).toBe(true);
    expect(riteEmblem(OMEN).ink).toBe('#2757b8');
  });
});

// --- the towns ----------------------------------------------------------------------

describe('the towns', () => {
  it('stand in founding order, free until they keep a rite', () => {
    const { state, towns } = world();
    applyCommand(state, { type: 'performRite', playerId: 0, cityId: towns[2]!.id, rite: OMEN } as Command);
    const shown = model(state, freshRitesView());
    expect(shown.towns.map((town) => town.cityId)).toEqual(towns.map((town) => town.id));
    expect(shown.towns.map((town) => town.free)).toEqual([true, true, false, true]);
    const kept = shown.towns[2]!;
    expect(kept.kept).toHaveLength(1);
    expect(kept.kept[0]).toMatchObject({ rite: OMEN, name: 'Omen Reading' });
    expect(kept.kept[0]!.turnsLeft).toBeGreaterThan(0);
    expect(kept.kept[0]!.turnsTotal).toBeGreaterThanOrEqual(kept.kept[0]!.turnsLeft);
    expect(shown.count).toBe('1 kept · 3 free');
    expect(ritesCount(state, 0)).toBe('1 kept · 3 free');
  });

  it('show nothing on a free town until a rite is held', () => {
    const { state } = world();
    for (const town of model(state, freshRitesView()).towns) {
      expect(town.figure).toBeNull();
      expect(town.best).toBe(false);
      expect(town.rank).toBeNull();
      expect(town.say.parts.map((part) => ('text' in part ? part.text : '')).join('')).toBe(' keeps no rite.');
    }
  });

  it('make a line with three towns or fewer, and a ring from four (the user, 2026-11-26)', () => {
    expect(RING_FROM).toBe(4);
    const three = world(3);
    expect(model(three.state, freshRitesView()).layout).toBe('line');
    const four = world(4);
    expect(model(four.state, freshRitesView()).layout).toBe('ring');
  });

  it('say what a kept rite pays now from the Ledger’s line for the town', () => {
    const { state, towns } = world();
    applyCommand(state, { type: 'performRite', playerId: 0, cityId: towns[1]!.id, rite: OMEN } as Command);
    const line = religionLinesOfCity(state, towns[1]!).find((one) => one.card === OMEN)!;
    expect(line.paid.science).toBeGreaterThan(0);
    expect(ritePaysNow(state, towns[1]!, OMEN)).toEqual(line.paid);
    const say = model(state, freshRitesView()).towns[1]!.say;
    const figure = say.parts.find((part) => part.kind === 'num' && part.voice === 'science');
    expect(figure).toMatchObject({ text: `+${line.paid.science}` });
  });

  it('mark the holy city of a religion the seat holds', () => {
    const { state } = world();
    expect(model(state, freshRitesView()).towns.some((town) => town.holy)).toBe(false);
    holdHolyCity(state);
    expect(model(state, freshRitesView()).towns.filter((town) => town.holy)).toHaveLength(1);
  });
});

// --- a held rite ----------------------------------------------------------------------

describe('a held rite', () => {
  it('puts one figure on each free town, from the game’s own preview', () => {
    const { state, towns } = world();
    const shown = model(state, held(OMEN));
    const previews = towns.map((town) => explainRitePreview(state, 0, town.id, OMEN));
    const main = riteVoicesByGain(previews)[0]!;
    expect(main).toBe('science');
    shown.towns.forEach((town, index) => {
      expect(town.figure).toEqual({ voice: main, amount: foldCardImpact(previews[index]!)[main] });
    });
    expect(shown.held).toEqual({ rite: OMEN, name: 'Omen Reading' });
    expect(shown.rail.find((tablet) => tablet.rite === OMEN)!.held).toBe(true);
  });

  it('marks the three best free towns, ties in founding order', () => {
    const { state, towns } = world();
    const shown = model(state, held(OMEN));
    const gain = (cityId: number): number => foldCardImpact(explainRitePreview(state, 0, cityId, OMEN)).science;
    const ranked = [...towns].sort((a, b) => gain(b.id) - gain(a.id)).map((town) => town.id);
    const best = shown.towns.filter((town) => town.best).map((town) => town.cityId);
    expect(best).toHaveLength(3);
    expect(new Set(best)).toEqual(new Set(ranked.slice(0, 3)));
    // The four-building town leads; the two one-building towns tie and keep founding order.
    expect(shown.towns.find((town) => town.rank === 1)!.cityId).toBe(towns[1]!.id);
    expect(gain(towns[0]!.id)).toBe(gain(towns[2]!.id));
    const rank = (id: number) => shown.towns.find((town) => town.cityId === id)!.rank!;
    expect(rank(towns[0]!.id)).toBeLessThan(rank(towns[2]!.id));
  });

  it('marks no town when the rite adds the same in every town, and lets its seal stand for it', () => {
    const { state } = world();
    const shown = model(state, held('blessingOfArms'));
    expect(shown.towns.every((town) => !town.best && town.rank === null)).toBe(true);
    expect(shown.towns.every((town) => town.noYield && town.figure === null)).toBe(true);
    // Its sentence is the rite's own clauses for that town.
    expect(shown.towns[0]!.say.parts[0]?.kind).toBe('clauses');
  });

  it('is let go by pressing it again or by Escape, which then leaves the key to the sheet', () => {
    const on = holdRite(freshRitesView(), OMEN);
    expect(on.held).toBe(OMEN);
    expect(holdRite(on, OMEN).held).toBeNull();
    expect(holdRite(on, 'riteOfTheHarvest').held).toBe('riteOfTheHarvest');
    expect(escapeRites(on)?.held).toBeNull();
    expect(escapeRites(freshRitesView())).toBeNull();
    expect(letGoRite(on).held).toBeNull();
    // A fresh hold starts the stepper again.
    expect(holdRite({ ...on, bestCount: 1 }, 'riteOfPlenty').bestCount).toBe(DEFAULT_BEST_COUNT);
  });

  it('says the rite and its turns while nothing else is named', () => {
    const { state } = world();
    const shown = model(state, held(OMEN));
    expect(shown.say.lead).toBe('Omen Reading.');
    const clauses = shown.say.parts.find((part) => part.kind === 'clauses');
    expect(clauses && 'text' in clauses ? clauses.text : '').toContain('Kept for 10 turns');
  });
});

// --- starting a rite ----------------------------------------------------------------------

describe('starting a rite', () => {
  it('records the news: the town, its turns, the price paid, and the stamp', () => {
    const { state, towns } = world();
    const before = playerById(state, 0)!.faithPool;
    const price = riteCostFor(state, 0);
    expect(start(state, towns[0]!.id, OMEN)).toBe(true);
    const news = startedNews(state, 0, OMEN, [towns[0]!.id], before, playerById(state, 0)!.faithPool);
    expect(news.spent).toBe(price);
    expect(news.stamped).toEqual([towns[0]!.id]);
    // The capital wears its star in every name the game prints (`cityDisplayName`).
    expect(news.say.lead).toBe(cityDisplayName(state, towns[0]!));
    expect(news.say.parts.map((part) => ('text' in part ? part.text : '')).join('')).toBe(' keeps Omen Reading for 10 turns.');
    const view = noteNews(held(OMEN), news);
    const shown = model(state, view);
    expect(shown.news?.fresh).toBe(true);
    expect(shown.say).toEqual(news.say);
    expect(shown.bank).toBe(before - price);
    // The rite stays held after a press, so the next town is one more press.
    expect(shown.held?.rite).toBe(OMEN);
    // The stamp moves once.
    expect(model(state, settleNews(view)).news?.fresh).toBe(false);
    expect(newsKey(news)).toBe(`town:${towns[0]!.id}`);
  });

  it('refuses a town that keeps a rite in the rule’s own words, unless The Double Feast gives it room', () => {
    const { state, towns } = world();
    start(state, towns[1]!.id, OMEN);
    const refusal = riteError(state, 0, towns[1]!.id, 'riteOfTheHarvest');
    expect(refusal).toBe(`${towns[1]!.name} is already keeping Omen Reading`);
    const news = refusedNews(state, refusal!, towns[1]!.id);
    expect(news.say.wanting).toBe(true);
    expect(news.say.parts[0]).toEqual({ kind: 'text', text: `${refusal}.` });
    expect(newsKey(news)).toBe(`town:${towns[1]!.id}`);
    // While a rite is held, the kept town has no figure and is not a free town.
    const town = model(state, held('riteOfTheHarvest')).towns[1]!;
    expect(town.free).toBe(false);
    expect(town.figure).toBeNull();
  });

  it('is said over every town by the great rite’s news, with the turns the towns were stamped with', () => {
    const { state, towns } = world();
    holdHolyCity(state);
    const before = playerById(state, 0)!.faithPool;
    expect(applyCommand(state, { type: 'greatRite', playerId: 0, rite: OMEN } as Command).ok).toBe(true);
    const news = greatRiteNews(state, 0, OMEN, towns.map((town) => town.id), before, playerById(state, 0)!.faithPool);
    expect(news.realm).toBe(true);
    expect(news.spent).toBe(foldGreatRiteCost(explainGreatRiteCost(state, 0)));
    expect(news.say.parts.map((part) => ('text' in part ? part.text : '')).join('')).toBe('Every town keeps Omen Reading for 10 turns.');
    expect(newsKey(news)).toBe('altar');
  });

  it('forgets news from an earlier turn', () => {
    const { state, towns } = world();
    const view = noteNews(held(OMEN), refusedNews(state, 'No', towns[0]!.id));
    expect(model(state, view).news).not.toBeNull();
    state.turn += 1;
    expect(model(state, view).news).toBeNull();
  });

  it('pauses every start once the seat has ended its turn', () => {
    const { state } = world();
    state.turnEnded[0] = true;
    const shown = model(state, held(OMEN));
    expect(shown.paused).toBe(`You have ended turn ${state.turn}. Rites can start again next turn.`);
    expect(shown.best?.enabled).toBe(false);
  });
});

// --- "Light the best N" ----------------------------------------------------------------------

describe('Light the best N', () => {
  it('starts at three, the best free towns in rank order, and prints their total price', () => {
    const { state } = world();
    const shown = model(state, held(OMEN));
    const best = shown.best!;
    const order = [...shown.towns].filter((town) => town.rank !== null).sort((a, b) => a.rank! - b.rank!);
    expect(best.count).toBe(DEFAULT_BEST_COUNT);
    expect(best.cityIds).toEqual(order.slice(0, 3).map((town) => town.cityId));
    expect(best.total).toBe(3 * riteCostFor(state, 0));
    expect(best.enabled).toBe(true);
    const total = best.say.parts.find((part) => part.kind === 'num');
    expect(total).toMatchObject({ text: String(best.total), voice: 'faith' });
  });

  it('reaches only as far as the bank pays, and the stepper stays inside it', () => {
    const { state } = world();
    const price = riteCostFor(state, 0);
    playerById(state, 0)!.faithPool = price * 2 + 1;
    bumpRevision(state);
    const best = model(state, held(OMEN)).best!;
    expect(best.max).toBe(2);
    expect(best.count).toBe(2);
    expect(best.total).toBe(price * 2);
    const view = stepBestCount(held(OMEN), -1, best.max);
    expect(model(state, view).best!.count).toBe(1);
    expect(stepBestCount(view, 5, best.max).bestCount).toBe(2);
    // Short of one rite: the control is drawn, and greyed.
    playerById(state, 0)!.faithPool = price - 1;
    bumpRevision(state);
    expect(model(state, held(OMEN)).best).toMatchObject({ count: 1, enabled: false });
  });

  it('sends one ordinary command for each town in rank order, and stops at the first refusal', () => {
    const { state } = world();
    const price = riteCostFor(state, 0);
    const plan = model(state, held(OMEN)).best!;
    expect(plan.cityIds).toHaveLength(3);
    // The bank pays for two now: the third start is refused, and nothing after it is sent.
    playerById(state, 0)!.faithPool = price * 2;
    const sent: number[] = [];
    const started = lightBest(plan.cityIds, (cityId) => {
      sent.push(cityId);
      return start(state, cityId, OMEN);
    });
    expect(sent).toEqual(plan.cityIds);
    expect(started).toEqual(plan.cityIds.slice(0, 2));
    expect(playerById(state, 0)!.faithPool).toBe(0);
    const stopped: number[] = [];
    expect(lightBest([1, 2, 3], (cityId) => (stopped.push(cityId), cityId !== 2))).toEqual([1]);
    expect(stopped).toEqual([1, 2]);
  });
});

// --- the great rite's altar --------------------------------------------------------------

describe('the great rite’s altar', () => {
  it('says the empire holds no holy city, in the rule’s own words', () => {
    const { state } = world();
    const altar = model(state, held(OMEN)).altar;
    expect(altar.closed).toBe('Ada holds no holy city');
    expect(altar.held).toBeNull();
    expect(altar.say).toMatchObject({ wanting: true });
    expect(altar.say.parts[0]).toEqual({ kind: 'text', text: ' Ada holds no holy city.' });
  });

  it('shows the price, the kept rites it replaces and the total gain before the drop', () => {
    const { state, towns } = world();
    holdHolyCity(state);
    start(state, towns[1]!.id, 'riteOfTheHarvest');
    const shown = model(state, held(OMEN));
    const altar = shown.altar;
    const price = foldGreatRiteCost(explainGreatRiteCost(state, 0));
    expect(altar.price).toBe(price);
    // Four towns at half a rite's price each: twice a rite's price.
    expect(price).toBe(riteCostFor(state, 0) * 2);
    const replaces = towns.reduce((sum, town) => sum + ritesDisplacedBy(state, town, OMEN).length, 0);
    expect(replaces).toBe(1);
    const gain = towns.reduce((sum, town) => sum + foldCardImpact(explainRitePreview(state, 0, town.id, OMEN)).science, 0);
    expect(altar.held).toMatchObject({ rite: OMEN, replaces, towns: towns.length, gain: { voice: 'science', amount: gain } });
    expect(altar.held!.look).toEqual({ look: 'buy', bank: 'faith', price });
  });

  it('says how much faith is missing when the bank is all that stops it', () => {
    const { state } = world();
    holdHolyCity(state);
    const price = foldGreatRiteCost(explainGreatRiteCost(state, 0));
    playerById(state, 0)!.faithPool = price - 9;
    bumpRevision(state);
    const altar = model(state, held(OMEN)).altar;
    expect(altar.held!.look).toEqual({ look: 'short', bank: 'faith', price, need: 9 });
    expect(altar.say).toEqual({
      lead: null,
      parts: [{ kind: 'text', text: `The great rite asks ${price} faith and Ada has ${price - 9}.` }],
      wanting: true,
    });
  });
});

// --- the price on the plate (the user, 2026-11-27, docs/flags.md part D) ---------------

describe('the price on the altar’s plate', () => {
  it('says what the bank lacks for one rite, and nothing when it holds enough', () => {
    const { state } = world();
    const cost = riteCostFor(state, 0);
    expect(model(state, freshRitesView()).costShortfall).toBeNull();
    playerById(state, 0)!.faithPool = cost;
    bumpRevision(state);
    expect(model(state, freshRitesView()).costShortfall).toBeNull();
    playerById(state, 0)!.faithPool = cost - 7;
    bumpRevision(state);
    expect(model(state, freshRitesView()).costShortfall).toBe(7);
  });

  it('shows one rite’s price while a rite is in hand, and the great rite’s while a held rite is over the altar', () => {
    const { state, towns } = world();
    holdHolyCity(state);
    const rest = model(state, freshRitesView());
    // Nothing in hand: the sun and the moon, whatever the pointer is on but a tablet.
    expect(plateHand(rest, null)).toBe('rest');
    expect(plateHand(rest, 'altar')).toBe('rest');
    expect(plateHand(rest, `town:${towns[0]!.id}`)).toBe('rest');
    // A tablet under the pointer puts its rite in hand.
    expect(plateHand(rest, `rite:${OMEN}`)).toBe('rite');
    const holding = model(state, held(OMEN));
    expect(plateHand(holding, null)).toBe('rite');
    expect(plateHand(holding, `town:${towns[0]!.id}`)).toBe('rite');
    expect(plateHand(holding, 'best')).toBe('rite');
    expect(plateHand(holding, 'altar')).toBe('great');
  });

  it('never puts a closed great rite in hand', () => {
    const { state } = world();
    const holding = model(state, held(OMEN));
    expect(holding.altar.closed).not.toBeNull();
    expect(plateHand(holding, 'altar')).toBe('rite');
  });
});

// --- the geometry -----------------------------------------------------------------------

/** A town's token box: its name's room, from the disc's top to the name's foot. */
function tokenBox(point: { x: number; y: number }, plan: ReturnType<typeof ringPlan>, index: number) {
  const w = plan.names[index]!;
  return { left: point.x - w / 2, right: point.x + w / 2, top: point.y - plan.token.disc / 2, bottom: point.y - plan.token.disc / 2 + plan.token.height };
}

type Box = { left: number; right: number; top: number; bottom: number };
const overlaps = (a: Box, b: Box): boolean => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;

/** The altar's two parts: the ribbon across, and the painting in the middle. */
function altarBoxes(plan: ReturnType<typeof ringPlan>, unit: number): Box[] {
  const { x, y, width } = plan.altar;
  return [
    { left: x - width / 2, right: x + width / 2, top: y - 42 * unit, bottom: y + 42 * unit },
    { left: x - 74 * unit, right: x + 74 * unit, top: y - 85 * unit, bottom: y + 85 * unit },
  ];
}

describe('the geometry', () => {
  // The field of a 1280 by 720 window: the window less the head (60), the line
  // of words (36) and the rail with its margin (198).
  const FIELD = { width: 1280, height: 720 - 60 - 36 - 198 };

  it('holds 4 to 24 towns in a ring at 1280 by 720 with no two tokens touching, clear of the altar', () => {
    for (let count = RING_FROM; count <= 24; count += 1) {
      const plan = ringPlan(count, FIELD.width, FIELD.height, 1);
      expect(plan.points).toHaveLength(count);
      const boxes = plan.points.map((point, index) => tokenBox(point, plan, index));
      for (let a = 0; a < boxes.length; a += 1) {
        const box = boxes[a]!;
        expect(box.left, `${count} towns, town ${a}`).toBeGreaterThanOrEqual(0);
        expect(box.right, `${count} towns, town ${a}`).toBeLessThanOrEqual(FIELD.width);
        expect(box.top, `${count} towns, town ${a}`).toBeGreaterThanOrEqual(0);
        expect(box.bottom, `${count} towns, town ${a}`).toBeLessThanOrEqual(FIELD.height);
        for (let b = a + 1; b < boxes.length; b += 1) {
          expect(overlaps(box, boxes[b]!), `${count} towns: ${a} and ${b}`).toBe(false);
        }
        for (const part of altarBoxes(plan, 1)) expect(overlaps(box, part), `${count} towns: ${a} and the altar`).toBe(false);
      }
    }
  });

  it('starts the ring at the top and walks it clockwise, in founding order', () => {
    const plan = ringPlan(8, FIELD.width, FIELD.height, 1);
    const first = plan.points[0]!;
    expect(first.x).toBeCloseTo(FIELD.width / 2, 0);
    expect(first.y).toBeLessThan(plan.altar.y);
    // The second town is to the right of the first: clockwise.
    expect(plan.points[1]!.x).toBeGreaterThan(first.x);
  });

  it('draws smaller tokens only when the ring is crowded', () => {
    expect(ringPlan(17, FIELD.width, FIELD.height, 1).token.disc).toBe(62);
    expect(ringPlan(24, FIELD.width, FIELD.height, 1).token.disc).toBeLessThan(62);
  });

  it('stands one to three towns in a line under the altar', () => {
    for (let count = 1; count < RING_FROM; count += 1) {
      const plan = linePlan(count, FIELD.width, FIELD.height, 1);
      expect(plan.orbit).toBeNull();
      const boxes = plan.points.map((point, index) => tokenBox(point, plan, index));
      for (const box of boxes) {
        expect(box.top).toBeGreaterThan(plan.altar.y + plan.altar.height / 2);
        expect(box.bottom).toBeLessThanOrEqual(FIELD.height);
      }
      for (let a = 1; a < boxes.length; a += 1) expect(overlaps(boxes[a - 1]!, boxes[a]!)).toBe(false);
      // Centred under the altar.
      const xs = plan.points.map((point) => point.x);
      expect((Math.min(...xs) + Math.max(...xs)) / 2).toBeCloseTo(plan.altar.x, 5);
    }
  });
});

// --- the drawing, in a stand-in document -------------------------------------------------------

/**
 * Just enough of a document to build the tab and press its controls: elements
 * with classes, attributes, data, style, text, children and listeners. Not a
 * layout engine; the geometry is checked above as numbers.
 */
interface FakeNode {
  tagName: string;
  className: string;
  dataset: Record<string, string>;
  attributes: Record<string, string>;
  children: FakeNode[];
  listeners: Record<string, ((event: unknown) => void)[]>;
  ownText: string;
  disabled?: boolean;
  type?: string;
  tabIndex?: number;
}

function fakeNode(tag: string): FakeNode {
  const node: FakeNode = {
    tagName: tag.toUpperCase(),
    className: '',
    dataset: {},
    attributes: {},
    children: [],
    listeners: {},
    ownText: '',
  };
  const api = node as unknown as Record<string, unknown>;
  api.ownerDocument = globalThis.document;
  const adopt = (items: FakeNode[]): FakeNode[] =>
    items.flatMap((item) => (item.tagName === '#FRAGMENT' ? item.children : [item]));
  const classes = (): string[] => node.className.split(' ').filter(Boolean);
  api.append = (...items: FakeNode[]): void => {
    node.children.push(...adopt(items));
  };
  api.replaceChildren = (...items: FakeNode[]): void => {
    node.ownText = '';
    node.children = adopt(items);
  };
  api.setAttribute = (name: string, value: string): void => {
    node.attributes[name] = value;
  };
  api.addEventListener = (name: string, handler: (event: unknown) => void): void => {
    (node.listeners[name] ??= []).push(handler);
  };
  api.removeEventListener = (name: string, handler: (event: unknown) => void): void => {
    node.listeners[name] = (node.listeners[name] ?? []).filter((one) => one !== handler);
  };
  api.classList = {
    add: (...names: string[]): void => {
      node.className = [...classes(), ...names.filter((name) => !classes().includes(name))].join(' ');
    },
    remove: (...names: string[]): void => {
      node.className = classes().filter((name) => !names.includes(name)).join(' ');
    },
    toggle: (name: string, on?: boolean): boolean => {
      const want = on ?? !classes().includes(name);
      node.className = want ? [...classes().filter((one) => one !== name), name].join(' ') : classes().filter((one) => one !== name).join(' ');
      return want;
    },
    contains: (name: string): boolean => classes().includes(name),
  };
  api.style = { setProperty: (): void => {}, width: '', backgroundImage: '', transform: '' };
  api.querySelector = (): null => null;
  api.contains = (): boolean => true;
  api.remove = (): void => {};
  Object.defineProperty(api, 'textContent', {
    get: (): string => node.ownText + node.children.map((child) => (child as unknown as { textContent: string }).textContent).join(''),
    set: (text: string): void => {
      node.ownText = text;
      node.children = [];
    },
  });
  return node;
}

function textOf(node: FakeNode): string {
  return (node as unknown as { textContent: string }).textContent;
}

function all(node: FakeNode): FakeNode[] {
  return [node, ...node.children.flatMap(all)];
}

function byClass(root: FakeNode, name: string): FakeNode[] {
  return all(root).filter((node) => node.className.split(' ').includes(name));
}

function byKey(root: FakeNode, key: string): FakeNode | undefined {
  return all(root).find((node) => node.dataset.key === key);
}

function press(node: FakeNode): void {
  for (const handler of node.listeners.click ?? []) handler({ preventDefault() {}, stopPropagation() {}, target: node });
}

const realDocument = (globalThis as { document?: unknown }).document;

/** A stand-in document whose `elementFromPoint` answers what a test sets. */
function installDocument(): { under: { node: unknown } } {
  const under = { node: null as unknown };
  (globalThis as { document?: unknown }).document = {
    addEventListener() {},
    removeEventListener() {},
    createElement: (tag: string) => fakeNode(tag),
    createTextNode: (text: string) => {
      const node = fakeNode('#text');
      node.ownText = text;
      return node;
    },
    createDocumentFragment: () => fakeNode('#fragment'),
    elementFromPoint: () => under.node,
  };
  return { under };
}

describe('the drawing', () => {
  beforeEach(() => {
    installDocument();
  });

  afterEach(() => {
    (globalThis as { document?: unknown }).document = realDocument;
  });

  /** The handlers, recording what each was asked to do. */
  function recorder(): { handlers: RitesTabHandlers; calls: string[] } {
    const calls: string[] = [];
    return {
      calls,
      handlers: {
        hold: (rite) => calls.push(`hold ${rite}`),
        letGo: () => calls.push('let go'),
        startIn: (cityId) => calls.push(`start ${cityId}`),
        startBest: () => calls.push('best'),
        stepBest: (delta) => calls.push(`step ${delta}`),
        greatRite: () => calls.push('great rite'),
      },
    };
  }

  function draw(state: GameState, view: RitesView, handlers: RitesTabHandlers): FakeNode {
    return drawRitesTab(model(state, view), handlers).element as unknown as FakeNode;
  }

  it('draws a tablet for each known rite and nothing for the rest; a press holds it', () => {
    const { state } = world();
    const { handlers, calls } = recorder();
    const tab = draw(state, freshRitesView(), handlers);
    const tablets = byClass(tab, 'rt-tablet');
    expect(tablets.map((node) => node.dataset.rite)).toEqual(model(state, freshRitesView()).rail.map((tablet) => tablet.rite));
    expect(tablets.every((node) => node.tagName === 'BUTTON')).toBe(true);
    expect(textOf(tab)).not.toContain('Rite of Fasting');
    const omen = byKey(tab, `rite:${OMEN}`)!;
    expect(omen.attributes['aria-pressed']).toBe('false');
    expect(omen.attributes['aria-keyshortcuts']).toBe('2');
    press(omen);
    expect(calls).toEqual([`hold ${OMEN}`]);
  });

  it('draws a held rite’s figure on each free town, the best three ringed, and a press starts it there', () => {
    const { state, towns } = world();
    const { handlers, calls } = recorder();
    const shown = model(state, held(OMEN));
    const tab = draw(state, held(OMEN), handlers);
    const figures = byClass(tab, 'rt-fig').filter((node) => node.dataset.voice === 'science');
    expect(figures.length).toBeGreaterThanOrEqual(towns.length);
    expect(byClass(tab, 'is-best')).toHaveLength(3);
    expect(byKey(tab, `rite:${OMEN}`)!.attributes['aria-pressed']).toBe('true');
    const town = byKey(tab, `town:${towns[1]!.id}`)!;
    expect(textOf(town)).toContain(`+${shown.towns[1]!.figure!.amount}`);
    press(town);
    expect(calls).toEqual([`start ${towns[1]!.id}`]);
  });

  it('does nothing on a town pressed with no rite held', () => {
    const { state, towns } = world();
    const { handlers, calls } = recorder();
    press(byKey(draw(state, freshRitesView(), handlers), `town:${towns[0]!.id}`)!);
    expect(calls).toEqual([]);
  });

  it('draws "Light the best N" with its total, and the stepper round it', () => {
    const { state } = world();
    const { handlers, calls } = recorder();
    const tab = draw(state, held(OMEN), handlers);
    const best = byKey(tab, 'best')!;
    const total = model(state, held(OMEN)).best!.total;
    expect(textOf(best)).toContain('Light the best 3');
    expect(textOf(best)).toContain(String(total));
    press(best);
    press(byKey(tab, 'step:-1')!);
    expect(byKey(tab, 'step:1')!.disabled).toBe(false);
    expect(calls).toEqual(['best', 'step -1']);
  });

  it('sends the great rite from the altar only when it is open and a rite is held', () => {
    const { state } = world();
    const closed = recorder();
    const shut = draw(state, held(OMEN), closed.handlers);
    expect(textOf(byKey(shut, 'altar')!)).toContain('Ada holds no holy city');
    press(byKey(shut, 'altar')!);
    expect(closed.calls).toEqual([]);
    holdHolyCity(state);
    const open = recorder();
    press(byKey(draw(state, held(OMEN), open.handlers), 'altar')!);
    expect(open.calls).toEqual(['great rite']);
    const idle = recorder();
    press(byKey(draw(state, freshRitesView(), idle.handlers), 'altar')!);
    expect(idle.calls).toEqual([]);
  });

  it('stamps the started town and shows the price over it, once', () => {
    const { state, towns } = world();
    const before = playerById(state, 0)!.faithPool;
    start(state, towns[0]!.id, OMEN);
    const view = noteNews(held(OMEN), startedNews(state, 0, OMEN, [towns[0]!.id], before, playerById(state, 0)!.faithPool));
    const tab = draw(state, view, recorder().handlers);
    const town = byKey(tab, `town:${towns[0]!.id}`)!;
    expect(town.className).toContain('is-stamped');
    expect(textOf(byClass(town, 'rt-spent')[0]!)).toBe(`−${riteCostFor(state, 0)}`);
    const later = draw(state, settleNews(view), recorder().handlers);
    expect(byClass(later, 'rt-spent')).toEqual([]);
  });

  it('prints the price of a rite on the plate, large in the faith ink, and not in the head', () => {
    const { state } = world();
    holdHolyCity(state);
    const cost = riteCostFor(state, 0);
    const great = foldGreatRiteCost(explainGreatRiteCost(state, 0));
    // The head keeps the faith held and what comes in a turn, and no price.
    const head = ritesBankElement(model(state, held(OMEN))) as unknown as FakeNode;
    expect(byClass(head, 'rt-bank-price')).toEqual([]);
    expect(byClass(head, 'rt-wax')).toEqual([]);
    // At rest the plate has no price on it.
    const rest = byKey(draw(state, freshRitesView(), recorder().handlers), 'altar')!;
    expect(byClass(rest, 'rt-al-cost')).toEqual([]);
    expect(byClass(rest, 'is-sun')).toHaveLength(1);
    // A rite held: the price of one rite, in the faith ink, for one town.
    const drawing = drawRitesTab(model(state, held(OMEN)), recorder().handlers);
    const altar = byKey(drawing.element as unknown as FakeNode, 'altar')!;
    const one = byClass(altar, 'rt-al-cost');
    expect(one).toHaveLength(1);
    expect(textOf(one[0]!)).toBe(`${cost}for one town`);
    expect(byClass(one[0]!, 'rt-fig')[0]!.dataset.voice).toBe('faith');
    expect(byClass(one[0]!, 'is-lit')).toHaveLength(1);
    // Over the altar: the great rite's price the same way, and the kept rites it replaces.
    const onAltar = { closest: () => altar } as unknown as Element;
    drawing.sayFor(onAltar);
    const both = byClass(altar, 'rt-al-cost');
    expect(both).toHaveLength(1);
    expect(textOf(both[0]!)).toBe(`${great}replaces none`);
    expect(altar.dataset.hand).toBe('great');
    // Off the altar again: one rite's price.
    drawing.sayFor(null);
    expect(textOf(byClass(altar, 'rt-al-cost')[0]!)).toBe(`${cost}for one town`);
  });

  it('prints what the bank lacks beside the price, in the wanting ink', () => {
    const { state } = world();
    const cost = riteCostFor(state, 0);
    playerById(state, 0)!.faithPool = cost - 7;
    bumpRevision(state);
    const altar = byKey(draw(state, held(OMEN), recorder().handlers), 'altar')!;
    const price = byClass(altar, 'rt-al-cost')[0]!;
    expect(textOf(price)).toBe(`${cost}need 7 faith`);
    expect(byClass(price, 'wanting')).toHaveLength(1);
  });

  it('shows the missing faith, not the full price, when pointing at the great rite', () => {
    const { state } = world();
    holdHolyCity(state);
    const price = foldGreatRiteCost(explainGreatRiteCost(state, 0));
    playerById(state, 0)!.faithPool = price - 9;
    bumpRevision(state);
    const drawing = drawRitesTab(model(state, held(OMEN)), recorder().handlers);
    const altar = byKey(drawing.element as unknown as FakeNode, 'altar')!;
    drawing.sayFor({ closest: () => altar } as unknown as Element);
    expect(textOf(byClass(altar, 'wanting')[0]!)).toBe('need 9 faith');
  });

  it('names the price of a rite on each tablet for the keyboard', () => {
    const { state } = world();
    const tab = draw(state, freshRitesView(), recorder().handlers);
    expect(byKey(tab, `rite:${OMEN}`)!.attributes['aria-label']).toBe(`Omen Reading, ${riteCostFor(state, 0)} faith for one town`);
  });

  it('prints no raw keyword mark anywhere on the tab', () => {
    const { state, towns } = world();
    holdHolyCity(state);
    const views: RitesView[] = [freshRitesView(), ...LIVE_RITE_IDS.map(held)];
    views.push(noteNews(held(OMEN), refusedNews(state, riteError(state, 0, towns[0]!.id, 'riteOfFasting')!, towns[0]!.id)));
    for (const view of views) {
      const tab = draw(state, view, recorder().handlers);
      expect(textOf(tab)).not.toContain('[[');
    }
  });
});

// --- the drag ---------------------------------------------------------------------------------

describe('the drag', () => {
  const realWindow = (globalThis as { window?: unknown }).window;
  let windowListeners: Record<string, ((event: unknown) => void)[]>;
  let under: { node: unknown };

  beforeEach(() => {
    under = installDocument().under;
    windowListeners = {};
    (globalThis as { window?: unknown }).window = {
      addEventListener: (name: string, handler: (event: unknown) => void) => {
        (windowListeners[name] ??= []).push(handler);
      },
      removeEventListener: (name: string, handler: (event: unknown) => void) => {
        windowListeners[name] = (windowListeners[name] ?? []).filter((one) => one !== handler);
      },
    };
  });

  afterEach(() => {
    (globalThis as { document?: unknown }).document = realDocument;
    (globalThis as { window?: unknown }).window = realWindow;
  });

  /** A stand-in element that answers `closest` with itself for its own selector. */
  function target(selector: string, dataset: Record<string, string>): FakeNode {
    const node = fakeNode('button');
    Object.assign(node.dataset, dataset);
    (node as unknown as { closest: (s: string) => unknown }).closest = (s: string) => (s === selector ? node : null);
    return node;
  }

  const fire = (name: string, event: Record<string, unknown>): void => {
    for (const handler of windowListeners[name] ?? []) handler({ preventDefault() {}, ...event });
  };

  it('picks a rite up past the threshold and drops it on the town under the pointer', () => {
    const root = fakeNode('div');
    const layer = fakeNode('div');
    const calls: string[] = [];
    const drag = createRiteDrag(root as unknown as HTMLElement, layer as unknown as HTMLElement, {
      pickUp: (rite) => calls.push(`pick ${rite}`),
      over: (to) => calls.push(`over ${to === null ? 'nothing' : to.kind}`),
      drop: (rite, to) => calls.push(`drop ${rite} ${to === null ? 'nothing' : to.kind === 'town' ? to.cityId : 'altar'}`),
      cancel: () => calls.push('cancel'),
    });
    const tablet = target('.rt-tablet', { rite: OMEN });
    for (const handler of root.listeners.pointerdown ?? []) handler({ button: 0, target: tablet, pointerId: 1, clientX: 100, clientY: 600 });
    // Under the threshold it is still a press.
    fire('pointermove', { pointerId: 1, clientX: 100 + RITE_DRAG_THRESHOLD - 1, clientY: 600 });
    expect(calls).toEqual([]);
    under.node = target('[data-drop]', { drop: 'town', city: '12' });
    fire('pointermove', { pointerId: 1, clientX: 300, clientY: 200 });
    expect(calls).toEqual([`pick ${OMEN}`, 'over town']);
    expect(drag.dragging).toBe(true);
    fire('pointerup', { pointerId: 1, clientX: 300, clientY: 200, type: 'pointerup' });
    expect(calls[calls.length - 1]).toBe(`drop ${OMEN} 12`);
    expect(drag.dragging).toBe(false);
  });

  it('unbinds every listener it bound when the sheet is disposed', () => {
    const root = fakeNode('div');
    const drag = createRiteDrag(root as unknown as HTMLElement, fakeNode('div') as unknown as HTMLElement, {
      pickUp() {},
      over() {},
      drop() {},
      cancel() {},
    });
    const bound = Object.values(windowListeners).flat().length + Object.values(root.listeners).flat().length;
    expect(bound).toBe(5);
    drag.dispose();
    expect(Object.values(windowListeners).flat()).toHaveLength(0);
    expect(Object.values(root.listeners).flat()).toHaveLength(0);
  });
});

// --- the sheet's wiring ------------------------------------------------------------------------

describe('the sheet’s wiring', () => {
  const screen = (): string => uiSource('religionScreen.ts');

  it('sends each start as one performRite through the page, after asking the gate again', () => {
    const send = braceBody(screen(), '  function sendRite(cityId: number, rite: RiteId, replace?: readonly RiteId[]): boolean {');
    expect(send).toContain('const refusal = riteError(state, seat, cityId, rite, replace);');
    expect(send).toContain('refuse(refusal, cityId);');
    expect(send).toContain('send(cityId, rite);');
    // Taken only when the board shows the town keeping the rite, among the
    // rites it keeps (two under The Double Feast, Devotion batch DV8).
    expect(send).toContain('cityRites(after, city).includes(rite)');
    expect(uiSource('main.ts')).toContain('performRite: (cityId, rite) => controls.performRite(cityId, rite),');
  });

  it('lights the best towns with N ordinary commands, and sends the great rite after its own gate', () => {
    expect(braceBody(screen(), '  function startBest(): void {')).toContain(
      'const started = lightBest(best.cityIds, (cityId) => sendRite(cityId, best.rite));',
    );
    const realm = braceBody(screen(), '  function sayOverRealm(): void {');
    expect(realm).toContain('const refusal = greatRiteError(state, seat, rite);');
    expect(realm).toContain('send(rite);');
  });

  it('gives the tab its keys through the shell, and lets Escape go to the sheet when nothing is held', () => {
    const shell = braceBody(screen(), 'const shell = createModalShell(');
    // Spread has its own keys (`spreadKey`); any other tab but Rites has none.
    expect(shell).toContain("if (tab === 'spread') return spreadKey(event, claim);");
    expect(shell).toContain("if (tab !== 'rites') return false;");
    expect(shell).toContain('const next = escapeRites(ritesView);');
    expect(shell).toContain('if (next === null) return false;');
    expect(shell).toContain('/^[1-9]$/.test(event.key)');
    expect(shell).toContain("(event.key === 'b' || event.key === 'B') && ritesView.held !== null");
    // Claimed, so the board does not hear it and the shell does not close.
    expect(shell).toContain('event.stopPropagation();');
  });

  it('disposes the drag and the drawing’s observer with the sheet', () => {
    const shell = braceBody(screen(), 'const shell = createModalShell(');
    expect(shell).toContain('drag.dispose();');
    expect(shell).toContain('ritesDrawing?.dispose();');
    // Each paint stops the last drawing's observer before it draws again.
    expect(braceBody(screen(), '  function paint(): void {')).toContain('ritesDrawing?.dispose();');
  });

  it('opens on the Rites tab with the keyboard on a town, and no other state for it', () => {
    const text = screen();
    expect(text).toContain('openRitesFor(cityId: number): void;');
    const entry = braceBody(text, '    openRitesFor(cityId: number): void {');
    expect(entry).toContain("chooseFaithTab(seat, 'rites');");
    expect(entry).toContain('pendingTown = cityId;');
    expect(entry).toContain('focusPendingTown();');
  });

  it('marks the dark table on the overlay for every tab, and gives each tab its bank', () => {
    // Every tab is the dark table since the Faith sheet's final design
    // (2026-11-26): full screen, the same head and tabs.
    const paint = braceBody(screen(), '  function paint(): void {');
    expect(paint).toContain('overlay.dataset.faithTab = tab;');
    const head = braceBody(screen(), '  function drawHead(');
    expect(head).toContain('if (rites !== null) head.append(ritesBankElement(rites));');
    expect(head).toContain('faithBankElement(state, seat');
    expect(uiSource('ritesTab.css')).toContain('#religion-overlay[data-faith-tab] .statecraft-sheet {');
    expect(uiSource('ritesTab.css')).not.toContain("[data-faith-tab='rites'] .statecraft-sheet");
  });

  it('prints every rite clause through the descriptor writer, and sizes text with the role tokens', () => {
    const tab = uiSource('ritesTab.ts');
    expect(tab).toContain('setDescriptorText(span, part.text);');
    const css = uiSource('ritesTab.css').replace(/\/\*[\s\S]*?\*\//g, '');
    for (const size of css.matchAll(/font-size:\s*([^;]+);/g)) {
      // A role token, or a share of the size of the line it sits in.
      expect(size[1], size[0]).toMatch(/^(?:var\(--(?:size|rt-size)-[a-z]+\)|[0-9.]+em)$/);
    }
    expect(css).not.toMatch(/text-transform/);
  });
});

// --- the readings the sheet keeps -----------------------------------------------------------

describe('the readings the sheet keeps', () => {
  it('keeps a preview while the board is unchanged, and reads it again once it moves', () => {
    const { state, towns } = world();
    const cache = createRiteReadingCache();
    const first = cache.readings(state, 0).preview(towns[0]!.id, OMEN);
    expect(cache.readings(state, 0).preview(towns[0]!.id, OMEN)).toBe(first);
    bumpRevision(state);
    const again = cache.readings(state, 0).preview(towns[0]!.id, OMEN);
    expect(again).not.toBe(first);
    expect(again).toEqual(first);
  });

  it('gives the same model as the plain readings', () => {
    const { state } = world();
    const cached = ritesTabModel(state, 0, held(OMEN), createRiteReadingCache().readings(state, 0));
    expect(cached).toEqual(model(state, held(OMEN)));
  });
});

// --- a card on the price (batch DT8) -----------------------------------------------

describe('under The Capitulary of Herstal', () => {
  it('quotes the halved price on the plate, on "Light the best" and on the gate’s look', () => {
    const { state } = world();
    const player = playerById(state, 0)!;
    const plain = riteCostFor(state, 0);
    player.statecraft.doctrines.push('theCapitularyOfHerstal');
    bumpRevision(state);
    const cost = riteCostFor(state, 0);
    expect(cost).toBe(Math.floor(plain / 2));
    const shown = model(state, held(OMEN));
    expect(shown.cost).toBe(cost);
    expect(shown.best!.total).toBe(cost * DEFAULT_BEST_COUNT);
    expect(shown.towns[0]!.look).toEqual({ look: 'buy', bank: 'faith', price: cost });
    player.faithPool = cost - 3;
    bumpRevision(state);
    expect(model(state, held(OMEN)).towns[0]!.look).toEqual({ look: 'short', bank: 'faith', price: cost, need: 3 });
  });
});
