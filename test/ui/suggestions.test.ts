import { mapRange, offsetToAxial } from '../../src/sim/map';
import { buildingDef } from '../../src/sim/buildingData';
import { cityScopeAdmits } from '../../src/sim/statecraft';
/**
 * The suggestions for what to research and what to build (`src/ui/suggestions.ts`;
 * the user's rulings of 2026-11-26 in `docs/flags.md`).
 *
 * The claims:
 *   1. Each reason states a fact that is true in the state it was read from.
 *   2. A reason reads only what the seat can see: no resource it cannot name,
 *      no enemy it cannot see, even when the bots' ranking favours them.
 *   3. The caps hold: three on the chart, two in a town, one of each target.
 *   4. With no ranking the order is fixed (Arms first). With a ranking the
 *      bots' score orders the list and the show rule drops what ranks low, a
 *      resource fact included.
 *   5. Nothing shows when nothing passes, and the same state gives the same
 *      suggestions.
 */

import { describe, expect, it } from 'vitest';

import { type SeatRanking, readSeatRanking } from '../../src/ai/advisor';
import { foundCityAt } from '../../src/sim/cities';
import { type Tile, getTileAt, tileIndex } from '../../src/sim/map';
import { explainPurchaseCost } from '../../src/sim/purchase';
import { type City, type GameState, barbarianPlayer, bumpRevision, createUnit, playerById } from '../../src/sim/state';
import { ORDER_IDS, orderDef } from '../../src/sim/statecraftData';
import { researchExpansion } from '../../src/sim/tech';
import { type TechId, liveUnlocks, techDef } from '../../src/sim/techData';
import { unitDef } from '../../src/sim/unitData';
import { EXPLORED, VISIBLE } from '../../src/sim/visibility';
import type { BuildingPreviewLine } from '../../src/sim/yields/town';
import { charterTechOf } from '../../src/ui/charterTech';
import {
  SUGGESTIONS_KEY,
  SUGGESTION_KINDS,
  SUGGESTION_RULES,
  type TechSuggestion,
  rankingFor,
  rankingKey,
  readSuggestionsOn,
  reasonText,
  techSuggestions,
  townSuggestions,
  writeSuggestionsOn,
} from '../../src/ui/suggestions';
import { createGame } from '../sim/newGameHelpers';

const CONFIG = {
  seed: 11,
  sizeName: 'duel',
  barbarians: true,
  players: [
    { name: 'Ada', color: '#d4502e', isHuman: true },
    { name: 'Bors', color: '#3a7fe8' },
  ],
};

/** Seat 0's capital on the first turn, with its land cleared of resources and its own pieces sent home. */
function town(): { state: GameState; city: City } {
  const { state } = createGame(CONFIG);
  const settler = state.units.find((u) => u.ownerId === 0 && unitDef(u.type).foundsCity)!;
  const city = foundCityAt(state, 0, getTileAt(state.map, settler.col, settler.row)!);
  state.units = state.units.filter((u) => u.ownerId !== 0);
  for (const tile of land(state, city)) delete tile.resource;
  // The hexes in the town's reach that it does not own yet count too.
  for (const tile of mapRange(state.map, offsetToAxial(city.col, city.row), 3)) delete tile.resource;
  bumpRevision(state);
  return { state, city };
}

/** The town's own hexes, the centre left out, land only. */
function land(state: GameState, city: City): Tile[] {
  return state.map.tiles.filter(
    (tile) =>
      state.tileOwner[tileIndex(state.map, tile.col, tile.row)] === city.id &&
      !(tile.col === city.col && tile.row === city.row) &&
      !['ocean', 'coast', 'lake', 'mountain'].includes(tile.terrain),
  );
}

/** Puts a resource on one of the town's hexes, with nothing built there, and lets the seat see it. */
function plant(state: GameState, city: City, resource: string, at = 0): Tile {
  const tile = land(state, city)[at]!;
  tile.resource = resource as Tile['resource'];
  delete tile.improvement;
  state.visibility[0]![tileIndex(state.map, tile.col, tile.row)] = VISIBLE;
  bumpRevision(state);
  return tile;
}

/** A ranking for seat 0 this turn: the given technologies in the given order. */
function ranking(state: GameState, techs: TechId[], extra: Partial<SeatRanking> = {}): SeatRanking {
  return {
    key: 'test',
    turn: state.turn,
    seat: 0,
    techs: techs.map((tech, index) => ({ tech, score: 100 - index })),
    towns: [],
    buys: [],
    ...extra,
  };
}

const texts = (list: readonly { reason: TechSuggestion['reason'] }[]): string[] => list.map((entry) => reasonText(entry.reason));

describe('each reason states a fact of the seat’s own empire', () => {
  it('names a resource in the town’s land and the technology that lets a Worker improve it', () => {
    const { state, city } = town();
    const tile = plant(state, city, 'olives');
    const found = techSuggestions(state, 0).find((entry) => entry.fact === 'resourceTech');
    expect(found).toBeDefined();
    expect(found!.tech).toBe('calendar');
    // A luxury is labelled by its largest yield, as any resource is.
    expect(found!.kind).toBe('economy');
    expect(reasonText(found!.reason)).toBe(`${city.name}'s land holds Olives. Calendar lets a Worker build a Plantation there.`);
    // The fact, read back: the hex is the town's, holds Olives, and Calendar is not known.
    expect(state.tileOwner[tileIndex(state.map, tile.col, tile.row)]).toBe(city.id);
    expect(playerById(state, 0)!.techsResearched).not.toContain('calendar');
    // The names are keyword refs, so a surface links them.
    expect(found!.reason.map((part) => ('text' in part ? part.text : '')).join('')).toContain('[[tech:calendar|Calendar]]');
  });

  it('names a stronger soldier than the best the seat can train now', () => {
    const { state } = town();
    const found = techSuggestions(state, 0).find((entry) => entry.fact === 'strongerSoldier');
    expect(found).toBeDefined();
    expect(found!.kind).toBe('arms');
    expect(reasonText(found!.reason)).toMatch(/a soldier stronger than your Warrior\.$/);
    const opened = liveUnlocks(found!.tech).units.map(unitDef);
    expect(opened.some((def) => def.combatStrength > unitDef('warrior').combatStrength)).toBe(true);
  });

  it('names a held charter and its technology, at the lower price', () => {
    const { state } = town();
    const player = playerById(state, 0)!;
    const order = ORDER_IDS.find((id) => orderDef(id).retired !== true && charterTechOf(id) !== null)!;
    const tech = charterTechOf(order)!;
    player.statecraft.orders.push(order);
    player.charteredTechs.push(tech);
    for (const id of researchExpansion(state, 0, tech)) if (id !== tech) player.techsResearched.push(id);
    bumpRevision(state);
    const found = techSuggestions(state, 0).find((entry) => entry.fact === 'charter');
    expect(found).toMatchObject({ tech, kind: 'learning' });
    expect(reasonText(found!.reason)).toBe(
      `You hold ${orderDef(order).name}. ${techDef(tech).name} is yours alone, and costs you half the usual price.`,
    );
  });

  it('names an undefended town and the enemy in sight, and offers the soldier to buy', () => {
    const { state, city } = town();
    const wild = barbarianPlayer(state)!;
    const spot = land(state, city)[0]!;
    createUnit(state, wild.id, 'warrior', spot.col, spot.row);
    state.visibility[0]![tileIndex(state.map, spot.col, spot.row)] = VISIBLE;
    playerById(state, 0)!.gold = 500;
    bumpRevision(state);
    const { builds, buy } = townSuggestions(state, 0, city);
    expect(builds[0]).toMatchObject({ kind: 'arms', fact: 'defence' });
    expect(reasonText(builds[0]!.reason)).toBe(`${city.name} has no defender, and a barbarian Warrior stands near it.`);
    expect(buy).not.toBeNull();
    const price = explainPurchaseCost(state, 0, city.id, buy!.item, 'gold')!.total;
    expect(buy!.price).toBe(price);
    // The figures are figures, drawn in the mono face; the words have none.
    expect(buy!.reason.filter((part) => 'figure' in part)).toEqual([{ figure: '500' }, { figure: String(price) }]);
    for (const part of buy!.reason) if ('text' in part) expect(part.text).not.toMatch(/\d/);
  });

  it('names a resource with no improvement when the seat has no Worker', () => {
    const { state, city } = town();
    plant(state, city, 'wheat');
    const found = townSuggestions(state, 0, city).builds.find((entry) => entry.fact === 'worker');
    expect(found).toMatchObject({ kind: 'growth', item: { kind: 'unit', id: 'worker' } });
    expect(reasonText(found!.reason)).toBe(`Wheat in ${city.name}'s land has no Farm, and you have no Worker to build one.`);
    // With a Worker in the field, the fact no longer holds.
    createUnit(state, 0, 'worker', city.col, city.row);
    bumpRevision(state);
    expect(townSuggestions(state, 0, city).builds.some((entry) => entry.fact === 'worker')).toBe(false);
  });

  it('names a seated Order that pays for a building the town has not built', () => {
    const { state, city } = town();
    const order = ORDER_IDS[0]!;
    const preview = (id: string): BuildingPreviewLine[] =>
      id === 'granary'
        ? [{ source: orderDef(order).name, card: order, food: 2, production: 0, gold: 0, science: 0, culture: 0, faith: 0 }]
        : [];
    const found = townSuggestions(state, 0, city, null, preview).builds.find((entry) => entry.fact === 'orderPays');
    expect(found).toMatchObject({ kind: 'growth', item: { kind: 'building', id: 'granary' } });
    // The words depend on whether the Order's own row names the building. An
    // Order that pays for something the building raises must not claim it
    // "adds food to a town with" it (the user, 2026-11-26, on The Kermis and a Stable).
    const names = JSON.stringify(orderDef(order).effects ?? []).includes('"granary"');
    expect(reasonText(found!.reason)).toBe(
      names
        ? `Your Order ${orderDef(order).name} adds food to a town with a Granary, and ${city.name} has none.`
        : `A Granary in ${city.name} would raise the food your Order ${orderDef(order).name} pays there.`,
    );
  });
});

describe('only what the seat can see', () => {
  it('never names a resource the seat cannot name, whatever the ranking favours', () => {
    const { state, city } = town();
    plant(state, city, 'iron');
    expect(playerById(state, 0)!.techsResearched).not.toContain('bronzePanoply');
    const plain = texts(techSuggestions(state, 0));
    const ranked = texts(techSuggestions(state, 0, ranking(state, ['bronzePanoply', 'theWheel', 'mining'])));
    for (const text of [...plain, ...ranked]) expect(text).not.toContain('Iron');
  });

  it('never names an enemy the seat cannot see', () => {
    const { state, city } = town();
    const wild = barbarianPlayer(state)!;
    const spot = land(state, city)[0]!;
    createUnit(state, wild.id, 'warrior', spot.col, spot.row);
    state.visibility[0]![tileIndex(state.map, spot.col, spot.row)] = EXPLORED;
    playerById(state, 0)!.gold = 500;
    bumpRevision(state);
    const rows = { cityId: city.id, builds: [{ item: { kind: 'unit' as const, id: 'warrior' as const }, score: 9 }] };
    for (const advice of [townSuggestions(state, 0, city), townSuggestions(state, 0, city, ranking(state, [], { towns: [rows] }))]) {
      expect(advice.builds.some((entry) => entry.fact === 'defence')).toBe(false);
      for (const entry of advice.builds) expect(reasonText(entry.reason)).not.toContain('stands near');
    }
  });
});

describe('the bots’ own reading cannot leak into the words', () => {
  it('reads the board whole, and still no reason names a hidden resource or an unseen enemy', () => {
    // The bots see the Iron the seat cannot name and the soldier it cannot
    // see, and their scores move for both. The words come from the seat's eyes.
    const { state, city } = town();
    plant(state, city, 'iron');
    const wild = barbarianPlayer(state)!;
    const spot = land(state, city)[1] ?? land(state, city)[0]!;
    createUnit(state, wild.id, 'warrior', spot.col, spot.row);
    state.visibility[0]![tileIndex(state.map, spot.col, spot.row)] = EXPLORED;
    playerById(state, 0)!.gold = 500;
    bumpRevision(state);
    const read = readSeatRanking(state, 0, rankingKey(state, 0));
    const words = [...texts(techSuggestions(state, 0, read)), ...texts(townSuggestions(state, 0, city, read).builds)];
    const offer = townSuggestions(state, 0, city, read).buy;
    if (offer !== null) words.push(reasonText(offer.reason));
    for (const text of words) {
      expect(text).not.toContain('Iron');
      expect(text).not.toContain('stands near');
    }
    expect(townSuggestions(state, 0, city, read).builds.some((entry) => entry.fact === 'defence')).toBe(false);
  });
});

describe('the caps', () => {
  it('shows at most three on the chart, the strongest first, and may repeat a kind', () => {
    const { state, city } = town();
    // As many as the town's land holds, of three kinds: Growth, Arms, Economy.
    (['olives', 'copper', 'stone'] as const).slice(0, land(state, city).length).forEach((resource, at) => plant(state, city, resource, at));
    for (const list of [techSuggestions(state, 0), techSuggestions(state, 0, ranking(state, ['calendar', 'mining', 'stonecraft', 'bronzeWorking', 'sailing']))]) {
      expect(list.length).toBeLessThanOrEqual(SUGGESTION_RULES.chartLimit);
      expect(new Set(list.map((entry) => entry.tech)).size).toBe(list.length);
    }
    expect(SUGGESTION_RULES.chartLimit).toBe(3);
  });

  it('shows at most two builds in a town and one offer to buy', () => {
    const { state, city } = town();
    plant(state, city, 'wheat');
    const wild = barbarianPlayer(state)!;
    const spot = land(state, city)[0]!;
    createUnit(state, wild.id, 'warrior', spot.col, spot.row);
    state.visibility[0]![tileIndex(state.map, spot.col, spot.row)] = VISIBLE;
    bumpRevision(state);
    const order = ORDER_IDS[0]!;
    const preview = (id: string): BuildingPreviewLine[] =>
      id === 'granary' ? [{ source: 'x', card: order, food: 0, production: 0, gold: 0, science: 2, culture: 0, faith: 0 }] : [];
    const advice = townSuggestions(state, 0, city, null, preview);
    expect(advice.builds.length).toBe(SUGGESTION_RULES.townLimit);
    expect(advice.builds.map((entry) => entry.kind)).toEqual(['arms', 'growth']);
  });
});

describe('the order, and the bots’ ranking', () => {
  it('uses the fixed order of kinds with no ranking, Arms first', () => {
    const { state, city } = town();
    plant(state, city, 'olives');
    const kinds = techSuggestions(state, 0).map((entry) => entry.kind);
    expect(kinds).toEqual([...kinds].sort((a, b) => SUGGESTION_KINDS.indexOf(a) - SUGGESTION_KINDS.indexOf(b)));
    expect(kinds[0]).toBe('arms');
  });

  it('orders by the bots’ score when a ranking is in hand', () => {
    const { state, city } = town();
    plant(state, city, 'olives');
    const arms = techSuggestions(state, 0).find((entry) => entry.kind === 'arms')!.tech;
    const list = techSuggestions(state, 0, ranking(state, ['calendar', arms]));
    expect(list.map((entry) => entry.tech)).toEqual(['calendar', arms]);
  });

  it('drops a fact whose target ranks below the show rule, a resource fact as well', () => {
    // The bots price the improvements a technology opens on the seat's land
    // themselves, so a resource fact has no show rule of its own (the user's
    // ruling of 2026-11-26, "The bots' technology valuation").
    const { state, city } = town();
    plant(state, city, 'olives');
    const arms = techSuggestions(state, 0).find((entry) => entry.kind === 'arms')!.tech;
    const filler = (['mining', 'sailing', 'husbandry', 'earthenware', 'stonecraft', 'theWheel', 'fletching', 'divination', 'bronzeworking'] as TechId[])
      .filter((tech) => tech !== arms && tech !== 'calendar')
      .slice(0, SUGGESTION_RULES.showRule.techTop);
    const list = techSuggestions(state, 0, ranking(state, [...filler, arms, 'calendar']));
    expect(list.some((entry) => entry.tech === arms)).toBe(false);
    expect(list.some((entry) => entry.tech === 'calendar')).toBe(false);
    // Ranked inside the rule, both show.
    const inside = techSuggestions(state, 0, ranking(state, ['calendar', arms, ...filler]));
    expect(inside.map((entry) => entry.tech)).toEqual(['calendar', arms]);
  });

  it('finds a general fact for the bots’ first choice when no hand-written one covers it', () => {
    const { state } = town();
    // Pottery opens the Kiln (since 2026-12-21) and no soldier, and no
    // resource waits on it. The Kiln is a production building, so the fact is
    // filed under the economy.
    const list = techSuggestions(state, 0, ranking(state, ['earthenware']));
    expect(list).toHaveLength(1);
    expect(list[0]).toMatchObject({ tech: 'earthenware', fact: 'newBuilding', kind: 'economy' });
    expect(reasonText(list[0]!.reason)).toBe('Pottery lets your towns build a Kiln. None of them has one yet.');
  });

  it('reads a resource in the town\'s reach that it does not own yet', () => {
    // The user's game, 2026-11-26: plantations and a mine near the capital,
    // outside its first ring of borders, drew no suggestion.
    const { state, city } = town();
    const tile = mapRange(state.map, offsetToAxial(city.col, city.row), 3).find(
      (each) =>
        state.tileOwner[tileIndex(state.map, each.col, each.row)] === null &&
        !['ocean', 'coast', 'lake', 'mountain'].includes(each.terrain),
    )!;
    tile.resource = 'olives' as Tile['resource'];
    delete tile.improvement;
    state.visibility[0]![tileIndex(state.map, tile.col, tile.row)] = VISIBLE;
    bumpRevision(state);
    const plain = techSuggestions(state, 0);
    expect(plain.map((entry) => entry.tech)).toContain('calendar');
    expect(reasonText(plain.find((entry) => entry.tech === 'calendar')!.reason)).toBe(
      `${city.name} has Olives within reach. Calendar lets a Worker build a Plantation there.`,
    );
    // With a ranking it shows only where the bots rank Calendar inside the rule.
    const filler = (['mining', 'sailing', 'husbandry', 'earthenware', 'stonecraft', 'theWheel', 'fletching', 'divination'] as TechId[])
      .slice(0, SUGGESTION_RULES.showRule.techTop);
    expect(techSuggestions(state, 0, ranking(state, [...filler, 'calendar'])).some((entry) => entry.tech === 'calendar')).toBe(false);
    expect(techSuggestions(state, 0, ranking(state, ['calendar', ...filler])).map((entry) => entry.tech)).toContain('calendar');
  });

  it('orders the resource facts by the bots’ score, not by the land they open', () => {
    // The user's game, 2026-11-26: several Camp resources and one Plantation
    // hex. The bots' own valuation decides which comes first
    // (`test/sim/aiTechValuation.test.ts` checks that it puts Husbandry first).
    const { state, city } = town();
    plant(state, city, 'olives', 0);
    plant(state, city, 'deer', 1);
    plant(state, city, 'furs', 2);
    plant(state, city, 'ivory', 3);
    for (const order of [['calendar', 'husbandry'], ['husbandry', 'calendar']] as TechId[][]) {
      const resources = techSuggestions(state, 0, ranking(state, order))
        .filter((entry) => entry.fact === 'resourceTech')
        .map((entry) => entry.tech);
      expect(resources).toEqual(order);
    }
  });

  it('follows the real ranking of the bots', () => {
    const { state, city } = town();
    plant(state, city, 'olives', 0);
    plant(state, city, 'deer', 1);
    plant(state, city, 'furs', 2);
    plant(state, city, 'ivory', 3);
    const read = readSeatRanking(state, 0, rankingKey(state, 0));
    const place = (tech: TechId): number => read.techs.findIndex((row) => row.tech === tech);
    const shown = techSuggestions(state, 0, read).map((entry) => entry.tech);
    // The suggestions follow the bots: Husbandry, which has the Camps to name,
    // shows exactly when the bots rank it inside the rule. Since the city
    // projects of 2026-12-20, Calendar's Fair lifts Calendar and the roads
    // through it above Husbandry on this board, and Calendar shows.
    expect(shown.includes('husbandry')).toBe(place('husbandry') < SUGGESTION_RULES.showRule.techTop);
    expect(shown).toContain('calendar');
    // Each suggestion is a row inside the show rule, best first.
    for (const tech of shown) expect(place(tech)).toBeLessThan(SUGGESTION_RULES.showRule.techTop);
    expect(shown.map(place)).toEqual([...shown.map(place)].sort((a, b) => a - b));
  });

  it('does not give a building as a reason when no town could stand it', () => {
    // The user's game, 2026-11-26: an inland empire was told to learn Sailing
    // because none of its towns had a Lighthouse, which needs a coast.
    const { state, city } = town();
    const coastal = cityScopeAdmits(state, city, buildingDef('lighthouse').requiresSite!);
    const list = techSuggestions(state, 0, ranking(state, ['sailing']));
    const lighthouse = list.some((entry) => entry.fact === 'newBuilding' && reasonText(entry.reason).includes('Lighthouse'));
    expect(lighthouse).toBe(coastal);
    expect(coastal).toBe(false);
  });

  it('shows nothing when nothing passes', () => {
    const { state } = town();
    expect(techSuggestions(state, 0, ranking(state, ['agriculture']))).toEqual([]);
    const { state: quiet, city } = town();
    expect(townSuggestions(quiet, 0, city)).toEqual({ builds: [], buy: null });
  });

  it('falls back to the fixed order while no ranking for this turn is in hand', () => {
    const { state, city } = town();
    plant(state, city, 'olives');
    const stale = { ...ranking(state, ['calendar']), turn: state.turn - 1 };
    expect(rankingFor(stale, state, 0)).toBeNull();
    expect(rankingFor({ ...stale, turn: state.turn, seat: 1 }, state, 0)).toBeNull();
    expect(techSuggestions(state, 0, stale)).toEqual(techSuggestions(state, 0, null));
  });
});

describe('the same state gives the same suggestions', () => {
  it('reads nothing but the state and the ranking', () => {
    const { state, city } = town();
    plant(state, city, 'olives');
    plant(state, city, 'wheat', 1);
    const copy = structuredClone(state);
    const copyCity = copy.cities.find((each) => each.id === city.id)!;
    const given = ranking(state, ['calendar', 'bronzeWorking']);
    expect(techSuggestions(copy, 0)).toEqual(techSuggestions(state, 0));
    expect(techSuggestions(copy, 0, given)).toEqual(techSuggestions(state, 0, given));
    expect(townSuggestions(copy, 0, copyCity)).toEqual(townSuggestions(state, 0, city));
  });
});

describe('when the ranking is asked again', () => {
  it('moves the key for research, a queued build and the treasury, and not for a move', () => {
    const { state, city } = town();
    const base = rankingKey(state, 0);
    const wild = barbarianPlayer(state)!;
    const piece = createUnit(state, wild.id, 'warrior', city.col, city.row + 3);
    expect(rankingKey(state, 0)).toBe(base);
    piece.col += 1;
    expect(rankingKey(state, 0)).toBe(base);
    city.queue.push({ kind: 'building', id: 'granary' });
    const queued = rankingKey(state, 0);
    expect(queued).not.toBe(base);
    playerById(state, 0)!.researching = 'calendar';
    expect(rankingKey(state, 0)).not.toBe(queued);
    playerById(state, 0)!.gold += 50;
    expect(rankingKey(state, 0)).not.toBe(queued);
  });
});

describe('the switch', () => {
  it('is on for a new browser, remembers off, and reads on when storage fails', () => {
    const shelf = new Map<string, string>();
    const storage = { getItem: (key: string) => shelf.get(key) ?? null, setItem: (key: string, value: string) => void shelf.set(key, value) };
    expect(readSuggestionsOn(storage)).toBe(true);
    writeSuggestionsOn(storage, false);
    expect(shelf.get(SUGGESTIONS_KEY)).toBe('off');
    expect(readSuggestionsOn(storage)).toBe(false);
    writeSuggestionsOn(storage, true);
    expect(readSuggestionsOn(storage)).toBe(true);
    const broken = {
      getItem: (): string | null => {
        throw new Error('blocked');
      },
      setItem: (): void => {
        throw new Error('blocked');
      },
    };
    expect(readSuggestionsOn(broken)).toBe(true);
    expect(() => writeSuggestionsOn(broken, false)).not.toThrow();
  });
});
