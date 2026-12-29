import type { AiConfig } from './aiConfig';
import { appraise, type Appraisal, type ValueTerm } from './decision';
import { deficitLossAtTable, turnsLeft, yieldWeight } from './prices';
import { availableCopies, unitProductionCost } from '../sim/cities';
import { loanedCopies, type DealTerms } from '../sim/deals';
import { authorityOf, happinessOf } from '../sim/meters';
import { cityResourceYields, empireResourceYields, foldResourceYields } from '../sim/resourceEffects';
import { type ResourceId, resourceDef, resourceIsVisibleTo } from '../sim/resourceData';
import { RULES } from '../sim/rulesData';
import { type City, type GameState, citiesOf, playerById } from '../sim/state';
import { buildError } from '../sim/tech';
import { highestAge } from '../sim/techData';
import { slateMemo } from '../sim/slate';
import { pacificationTurnsLeft } from '../sim/unrest';
import { foldEmpireRates } from '../sim/yields/empire';
import { foldCity } from '../sim/yields/town';
import { UNIT_TYPE_IDS, requiredResourcesOf, unitDef } from '../sim/unitData';

/** Deferred income is discounted independently of any resource's price. */
export function dealIncomeValue(ai: AiConfig): number {
  return RULES.war.dealTurns * ai.war.dealIncomeShare;
}

const TOWN_VOICES = ['food', 'production', 'gold', 'science', 'culture', 'faith'] as const;

/**
 * **What a town is worth to one seat, in gold** (step 5 of
 * `docs/plans/bot-decision-forecasts.md`): to the seat that would give it up, or to a
 * seat that would take it. It replaced one price for everybody, 400 gold and 100 for
 * each citizen, with the full cost of every building on top.
 *
 * The simulation reads the seat's empire with the town and without it, so the seat's
 * own cards, its meters and its first copy of a luxury are all in the answer. A town
 * taken arrives as a puppet, and the seat may annex it, so the better of the two
 * counts. The income is counted for the turns the game has left, less the turns the
 * town still sits in unrest, at this seat's price for income to come.
 *
 * To a taker a town is worth nothing at worst, because it can be razed. Its owner
 * never prices it under the Settler that would found another.
 *
 * Not counted: the growth of the town, and the danger it stands in.
 */
export function tradeCityValue(state: GameState, playerId: number, city: City, ai: AiConfig): Appraisal {
  return slateMemo(state, 'revision', 'botTownPrice', `${playerId}/${city.id}`, () => {
    const player = playerById(state, playerId)!;
    const age = highestAge(player.techsResearched);
    const ours = city.ownerId === playerId;
    // Unrest ends, so the town is read without it and pays for fewer turns.
    const calm: City = { ...city };
    delete calm.unrest;
    if (!ours) {
      Object.assign(calm, { ownerId: playerId, captured: true, puppet: true, queue: [], hammerBasket: 0, lockedTiles: [] });
      delete calm.focus;
      delete calm.avoidGrowth;
    }
    const free: City = { ...calm };
    delete free.puppet;
    const withTown = (town: City): GameState => ({
      ...state, cities: state.cities.map((one) => (one.id === city.id ? town : one)),
    });
    const without: GameState = ours
      ? { ...state, cities: state.cities.filter((one) => one.id !== city.id) }
      : state;
    const base = readSeat(without, playerId);
    const goldWeight = Math.max(Number.EPSILON, yieldWeight(ai, 'gold', age));
    const turns = Math.max(0, turnsLeft(ai, state.turn) - (city.unrest === undefined ? 0 : pacificationTurnsLeft(state, city) ?? Infinity));
    const price = (town: City): Appraisal => {
      const world = withTown(town);
      const has = readSeat(world, playerId);
      const makes = foldCity(world, town);
      const change = {
        food: makes.food,
        production: makes.production,
        gold: has.rates.goldPerTurn - base.rates.goldPerTurn,
        science: has.rates.sciencePerTurn - base.rates.sciencePerTurn,
        culture: has.rates.culturePerTurn - base.rates.culturePerTurn,
        faith: has.rates.faithPerTurn - base.rates.faithPerTurn,
      };
      const worthOf = (bag: Record<(typeof TOWN_VOICES)[number], number>): number =>
        TOWN_VOICES.reduce((sum, voice) => sum + bag[voice] * yieldWeight(ai, voice, age), 0) / goldWeight;
      const lost = (['authority', 'happiness'] as const).reduce(
        (sum, meter) => sum + deficitLossAtTable(state, playerId, ai, age, meter, base[meter], has[meter])
          - deficitLossAtTable(state, playerId, ai, age, meter, has[meter], base[meter]), 0) / goldWeight;
      const terms: ValueTerm[] = [
        { label: 'what the empire makes with it, over what it makes without it', value: worthOf(change) },
        { label: 'what its authority and happiness cost', value: -lost },
      ];
      if (town.puppet !== true && calm.puppet === true) {
        terms.push({ label: 'what our own choice of builds adds', value: ai.war.annexShare * worthOf(makes) });
      }
      return appraise([
        ...terms,
        { label: `× ${turns} turns left to earn it`, value: turns, op: 'mul' },
        { label: '× this seat’s price for income to come', value: ai.war.dealIncomeShare, op: 'mul' },
      ]);
    };
    const kept = price(calm);
    const annexed = calm.puppet === true ? price(free) : kept;
    const best = annexed.total > kept.total ? annexed : kept;
    const settler = UNIT_TYPE_IDS.find((id) => unitDef(id).foundsCity === true);
    const floor = ours && settler !== undefined
      ? unitProductionCost(state, playerId, settler) * RULES.production.goldPerHammer
      : 0;
    if (best.total >= floor) return best;
    return appraise([{ label: ours ? 'the Settler that would found another town' : 'nothing: it could be razed', value: floor }]);
  });
}

/** What a seat's empire makes a turn, and where its two meters stand. */
function readSeat(state: GameState, playerId: number) {
  return {
    rates: foldEmpireRates(state, playerId),
    authority: authorityOf(state, playerId),
    happiness: happinessOf(state, playerId),
  };
}

/**
 * Build these prices once per trade decision. Resource effects are evaluated
 * by the simulation on a separate state with one hypothetical loan. Nothing
 * writes to the live state, its random generator or its cached readings.
 *
 * This is a bounded estimate: it counts flat resource yields, happiness and
 * usable strategic copies. It does not forecast future buildings or armies.
 */
export function tradeResourcePrices(state: GameState, playerId: number, ai: AiConfig) {
  const player = playerById(state, playerId)!;
  const age = highestAge(player.techsResearched);
  const weight = (voice: 'food' | 'production' | 'gold' | 'science' | 'culture' | 'faith') =>
    yieldWeight(ai, voice, age);
  const goldWeight = Math.max(Number.EPSILON, weight('gold'));
  const cities = citiesOf(state, playerId);
  const memo = new Map<string, Appraisal>();
  // These states already belong to this decision's transfer list. Keep the
  // cache local too; it is not persistent bot memory. Discard the quote
  // function when the board changes.
  const economies = new Map<GameState, { happiness: number; yields: number }>();
  const transferWorlds = new Map<string, GameState>();
  function economy(world: GameState) {
    const cached = economies.get(world);
    if (cached !== undefined) return cached;
    const yields = foldResourceYields([
      ...empireResourceYields(world, playerId),
      ...cities.flatMap((city) => cityResourceYields(world, city)),
    ]);
    let worth = 0;
    for (const voice of ['food', 'production', 'gold', 'science', 'culture', 'faith'] as const) {
      worth += yields[voice] * weight(voice) / goldWeight;
    }
    const result = { happiness: happinessOf(world, playerId), yields: worth };
    economies.set(world, result);
    return result;
  }
  const loan = (before: GameState, give: DealTerms, take: DealTerms): GameState => ({
    ...before, deals: [...before.deals, {
      id: -(before.deals.length + 1), a: playerId, b: -1,
      terms: { a: give, b: take }, untilTurn: before.turn + RULES.war.dealTurns,
    }],
  });
  return (id: ResourceId, copies: number, outgoing: boolean,
    given: DealTerms = {}, received: DealTerms = {}): Appraisal => {
    const giving = loanedCopies(given);
    const taking = loanedCopies(received);
    const transferKey = JSON.stringify([giving, taking]);
    const key = `${id}:${copies}:${outgoing}:${transferKey}`;
    const cached = memo.get(key);
    if (cached !== undefined) return cached;
    if (!resourceIsVisibleTo(id, player.techsResearched)) return appraise([]);
    const def = resourceDef(id);
    const terms: DealTerms = def.kind === 'strategic'
      ? { strategics: [{ id, copies }] } : { luxuries: [id] };
    // Only resource and happiness readers see this loan. The other party has
    // no role in those calculations; no new-partner reward is priced here.
    let before = state;
    if (giving.length + taking.length > 0) {
      const found = transferWorlds.get(transferKey);
      before = found ?? loan(state,
        { luxuries: given.luxuries, strategics: given.strategics },
        { luxuries: received.luxuries, strategics: received.strategics });
      if (found === undefined) transferWorlds.set(transferKey, before);
    }
    const world = loan(before, outgoing ? terms : {}, outgoing ? {} : terms);
    const base = economy(before);
    const next = economy(world);
    const direction = outgoing ? -1 : 1;
    const happiness = Math.max(0, direction * (next.happiness - base.happiness));
    // **The points below zero are also priced at the loss they cause** (the
    // user's ruling of 2026-11-25, "After the three-state bot comparison").
    // Each point of happiness below zero takes a share of the empire's gold,
    // science, culture and faith every turn, so a luxury that keeps the meter
    // above zero, or that puts it below zero when lent away, is worth that
    // loss for the turns of the deal (`deficitLossAtTable`, `prices.ts`). The
    // comfort reading stays on every point: it stands for what the loss does
    // not count, such as the slower growth below zero.
    const higher = Math.max(base.happiness, next.happiness);
    const lower = Math.min(base.happiness, next.happiness);
    const deep = happiness > 0 ? Math.max(0, -lower) - Math.max(0, -higher) : 0;
    const comfort = Math.max(1, ai.war.luxuryComfort);
    const urgency = base.happiness < 0 ? 1 - base.happiness / comfort : 1 / (1 + base.happiness / comfort);
    const loss = deep <= 0 ? 0 :
      deficitLossAtTable(state, playerId, ai, age, 'happiness', higher, lower) / goldWeight;
    const parts = [{
      label: `${def.name}: value of spare copies`,
      value: copies * (def.kind === 'strategic' ? ai.war.strategicReserveGold :
        ai.war.luxuryGoldBaseline * ai.war.luxuryDuplicateShare),
    }, {
      label: `${def.name}: happiness at the current empire balance`,
      value: happiness * ai.war.happinessGoldValue * urgency,
    }, {
      label: `${def.name}: the yields lost below zero over the deal, ${Math.round(deep * 10) / 10} happiness`,
      value: loss * dealIncomeValue(ai),
    }, {
      label: `${def.name}: change in flat resource yields over the deal`,
      value: Math.max(0, direction * (next.yields - base.yields)) * dealIncomeValue(ai),
    }];
    if (def.kind === 'strategic') {
      const supplied = outgoing ? before : world;
      let best = 0;
      const reserve = Math.max(1, ai.war.strategicReserveCopies);
      for (const type of UNIT_TYPE_IDS) {
        const accepted = requiredResourcesOf(unitDef(type));
        if (!accepted.includes(id)) continue;
        if (!cities.some((city) => buildError(supplied, playerId, 'unit', type, city) === null)) continue;
        // Interchangeable resources supply the same recruits. Spare horses
        // reduce the need for camels, just as spare camels do.
        const spare = accepted.reduce((sum, resource) => sum + Math.max(0,
          availableCopies(before, playerId, resource) - (outgoing && resource === id ? copies : 0)), 0);
        let useful = 0;
        for (let copy = 0; copy < copies; copy++) useful += reserve / (reserve + spare + copy);
        best = Math.max(best, useful * unitProductionCost(state, playerId, type));
      }
      parts.push({ label: `${def.name}: available recruits, reduced by spare supply`,
        value: best * RULES.production.goldPerHammer * ai.war.strategicUnitShare });
    }
    const result = appraise(parts);
    memo.set(key, result);
    return result;
  };
}
