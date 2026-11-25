/**
 * Growth, founding and settlers share the cost of adding or removing a citizen.
 * Tile purchases do not use this cost because they leave population unchanged.
 */

import { type ValueTerm } from './decision';
import { round } from './decision';
import type { ValueContext } from './value';
import { meterWeight, meterWords } from './prices';

import { type CityYields, explainFoodCarried, growthSurplus, growthThreshold } from '../sim/cities';
import { happinessDemand, happinessOf } from '../sim/meters';
import { readCity } from '../sim/readings';
import { type City, type GameState, citiesOf } from '../sim/state';
import { foldCity } from '../sim/yields/town';

/**
 * **The happiness left after the growth due this turn** (the user's ruling of
 * 2026-11-25, `docs/flags.md`, "After the three-state bot comparison": "the
 * cities should de-prioritize food when there isn't spare happiness").
 *
 * `due` lists the seat's towns whose food basket reaches the next citizen at
 * the end of this turn, as the town stands now. A town held back from growth
 * has had its surplus trimmed (`City.avoidGrowth`), so it is not due unless
 * the trim could not reach it. `room` is the meter less what those citizens
 * will demand. A room of one citizen's demand or more is spare happiness. A
 * room below nought means this turn's growth puts the meter below zero.
 *
 * `citizen` is what one more citizen demands, `happinessDemand` asked twice
 * at nought and one: the curve is linear, so it is the same for every town.
 */
export interface HappinessRoom {
  happiness: number;
  due: City[];
  room: number;
  citizen: number;
}

export function happinessRoom(state: GameState, playerId: number): HappinessRoom {
  const read = (town: City): CityYields => foldCity(state, town, [], null, readCity(state, town));
  const due: City[] = [];
  let demand = 0;
  for (const town of citiesOf(state, playerId)) {
    const surplus = growthSurplus(state, town, read(town), explainFoodCarried(state, town, read));
    if (surplus <= 0 || town.foodBasket + surplus < growthThreshold(town.population)) continue;
    due.push(town);
    demand += happinessDemand(town.population + 1) - happinessDemand(town.population);
  }
  const happiness = happinessOf(state, playerId);
  return { happiness, due, room: happiness - demand, citizen: happinessDemand(1) - happinessDemand(0) };
}

/** True when the room left after this turn's growth holds one more citizen. */
export function hasSpareHappiness(room: HappinessRoom): boolean {
  return room.room >= room.citizen;
}

/**
 * **What one more citizen asks the empire for its keep**, as one negative term —
 * or `null` when the curve asks for nothing, which is a rule change away rather
 * than a case the table has today.
 *
 * The magnitude is the **marginal** demand: the simulation's own curve asked
 * twice and subtracted, never re-derived — flat today, since a town's demand is
 * linear in its citizens (2026-09-09, `docs/flags.md` item (kkk)), and still
 * asked twice so the day the curve bends again this bends with it. The price is
 * the
 * one the context already carries — `meterWeight`'s, the very `PricedMeter` a
 * building's `happiness` line is paid at — so a seat riding the band's ceiling
 * charges a citizen three times what a seat at the table's own figure does.
 *
 * **Why `population` is a parameter and never a town.** The callers disagree
 * about *which* citizen they are talking about and must agree about the figure.
 * What they share is the town's **current** population — `0` for the town the
 * expansion chain is about, which has none yet — and the ruling is that all callers
 * read it there: a citizen arrives by growth and never by a command, so no order
 * a seat can give moves the number this charges, and an appraisal that cannot be
 * moved by acting on it cannot flip a town back and forth (`growthTerm`'s
 * standing argument).
 */
export function citizenKeepTerm(ctx: ValueContext, population: number): ValueTerm | null {
  const demand = happinessDemand(population + 1) - happinessDemand(population);
  if (demand <= 0) return null;
  return {
    label: `the happiness one more citizen demands — ${round(demand)} × ${meterWords(ctx, 'happiness')}`,
    value: -demand * meterWeight(ctx, 'happiness'),
  };
}
