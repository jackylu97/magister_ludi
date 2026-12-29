/**
 * **What spreading this empire's religion is worth**: the price of a mission,
 * and of a purge. One reading for two callers. The want book (`wants.ts`) buys a
 * preacher by it, and the preacher's own arm (`missionChoice`, `bot.ts`) picks
 * the town by it, so a bot sends an apostle to the town it bought the apostle
 * for.
 *
 * The user, 2026-12-28: *"the bot should also have some intrinsic value for
 * spreading its religion."* That value is `religion.spreadValue`: points a turn
 * for each citizen won. It is separate from what a mission pays. Whether a town
 * converts, and when, is a forecast of the tide (`forecastTide`) and not a setting.
 */
import { type Appraisal, type ValueTerm, appraise, nest, round } from './decision';
import { envoyTerm } from './envoys';
import { explainYields, planTurns } from './prices';
import { type ValueContext, explainBooksGain, explainForecastCount } from './value';
import { type Tile, getTileAt, tileHex, wrappedDistance } from '../sim/map';
import { missionTownError } from '../sim/missionErrands';
import { missionIsOpen, missionOpenTurns, missionTurnsLeft, missionWage } from '../sim/missions';
import { chargesLeft } from '../sim/improvements';
import {
  type LaterPressure,
  type TideForecast,
  forecastTide,
  holySites,
  pressureTotals,
  purgeStripsAt,
  roadJoinedCities,
  roadStrength,
} from '../sim/religion';
import { RELIGION } from '../sim/religionData';
import { RULES } from '../sim/rulesData';
import { slateMemo } from '../sim/slate';
import { type City, type GameState, type Mission, type Player, cityReligion, followerCount, foundedReligion } from '../sim/state';
import { cardPressureRule } from '../sim/statecraft/evaluator';
import { isExploredBy } from '../sim/visibility';
import { unitDef } from '../sim/unitData';

/** One town that would take a mission. `worth` is set once a preacher's walk is known. */
export interface MissionProspect {
  city: City;
  /** Citizens who do not follow this religion yet. */
  citizens: number;
  worth: Appraisal;
}

/**
 * **What happens in one town with the mission and without it**, over the plan
 * (step 7 of `docs/plans/bot-decision-forecasts.md`). `opens` is the turns until
 * the mission opens. Both sides run the tide's own arithmetic (`forecastTide`)
 * from the pressure on the town now, the missions already placed there, and the
 * town's growth. So a town that would convert anyway earns the mission only the
 * turns it brings forward.
 */
interface MissionForecast {
  without: TideForecast;
  withIt: TideForecast;
}

function forecastMission(state: GameState, playerId: number, city: City, religion: number, opens: number, turns: number): MissionForecast {
  const later = laterMissions(state, city);
  const mission = pressuresOn(state, city, { religion, by: playerId, opensTurn: state.turn })[religion] ?? 0;
  const now = pressuresOn(state, city);
  const grows = turnsPerCitizen(state, city);
  // The first collection happens this turn. A wait of one starts at the second collection.
  const run = (more: readonly LaterPressure[], wait = 0): TideForecast =>
    forecastTide(city, religion, turns, now, more, grows, wait);
  return {
    without: tideMemo(state, `${city.id}:${religion}:${turns}:-`, () => run(later)),
    withIt: tideMemo(state, `${city.id}:${religion}:${turns}:${playerId}:${opens}`, () =>
      run([...later, { religion, amount: mission - (now[religion] ?? 0), from: opens + 1 }], opens),
    ),
  };
}

const tideMemo = (state: GameState, key: string, compute: () => TideForecast): TideForecast =>
  slateMemo(state, 'economy', 'botTide', key, compute);

/** The pressure of every religion on this town now, and with one more open mission when asked. */
function pressuresOn(state: GameState, city: City, extra?: Mission): readonly number[] {
  const key = extra === undefined ? String(city.id) : `${city.id}:${extra.religion}:${extra.by}`;
  return slateMemo(state, 'economy', 'botPressure', key, () => {
    const sites = slateMemo(state, 'economy', 'botHolySites', '', () => holySites(state));
    const town = extra === undefined ? city : { ...city, missions: [...(city.missions ?? []), extra] };
    return pressureTotals(state, town, sites);
  });
}

/** The missions already in the town that have not opened, whoever sent them. */
function laterMissions(state: GameState, city: City): LaterPressure[] {
  const now = pressuresOn(state, city);
  return (city.missions ?? [])
    .filter((mission) => !missionIsOpen(state, mission))
    .map((mission) => {
      const open = pressuresOn(state, city, { ...mission, opensTurn: state.turn });
      return {
        religion: mission.religion,
        amount: (open[mission.religion] ?? 0) - (now[mission.religion] ?? 0),
        from: missionTurnsLeft(state, mission) + 1,
      };
    });
}

/**
 * **The part of the plan's turns on which this town would follow the religion**
 * if nobody opens another mission there: nought to one.
 */
export function followShare(state: GameState, ctx: ValueContext, city: City, religion: number): number {
  const turns = Math.max(1, Math.round(planTurns(ctx)));
  const held = tideMemo(state, `${city.id}:${religion}:${turns}:-`, () =>
    forecastTide(city, religion, turns, pressuresOn(state, city), laterMissions(state, city), turnsPerCitizen(state, city)),
  ).turnsHeld;
  return held / turns;
}

/**
 * How many turns this town takes to gain a citizen, at the pace it has grown
 * since it was founded, or `null` for a town that has not grown. A reading of
 * what every empire can see, so it is the same for a town of ours and a rival's.
 */
function turnsPerCitizen(state: GameState, city: City): number | null {
  const born = city.population - 1;
  return born <= 0 ? null : Math.max(1, (state.turn - city.foundedTurn) / born);
}

/**
 * **What a mission that opens in `opens` turns is worth**, a turn over the plan:
 *
 *   - `religion.spreadValue` for each citizen it adds to the religion;
 *   - what one more following town brings the founder, for the turns it adds;
 *   - in a town of ours, what the religion's beliefs pay there, read off the
 *     empire's books with the town converted (`explainBooksGain`);
 *   - in another empire's town, what the mission itself pays while the town
 *     follows, and the envoy of an independent town.
 */
function explainMission(state: GameState, ctx: ValueContext, city: City, religion: number, opens: number): Appraisal {
  const turns = Math.max(1, Math.round(planTurns(ctx)));
  const { without, withIt } = forecastMission(state, ctx.playerId, city, religion, Math.max(1, Math.ceil(opens)), turns);
  const terms: ValueTerm[] = [];
  const won = withIt.citizens - without.citizens;
  const each = ctx.ai.religion.spreadValue;
  if (won > 0 && each > 0) {
    terms.push({
      label: `${round(won)} more citizens of ${city.name} on average, at ${round(each)} each`,
      value: won * each,
    });
  }
  const sooner = Math.max(0, withIt.turnsHeld - without.turnsHeld);
  const share = (held: number, words: string): ValueTerm => ({ label: `× ${round(held / turns)}: ${words}`, value: held / turns, op: 'mul' });
  if (city.ownerId === ctx.playerId) {
    if (sooner > 0) {
      const gain = explainBooksGain(
        ctx,
        `follows:${city.id}:${religion}`,
        () => (cityReligion(city) === religion ? withFollowers(state, city, {}) : state),
        () => withFollowers(state, city, { [religion]: city.population }),
      );
      terms.push(
        nest('what the religion pays there', appraise([...gain.terms, share(sooner, `${sooner} more turns with a majority`)])),
      );
    }
    return appraise(terms);
  }
  if (sooner > 0) {
    const brings: ValueTerm[] = [
      nest('the founder\u2019s trickle', explainForecastCount(RELIGION.founderTrickle, 1, 'one more town that follows', ctx)),
    ];
    const envoy = envoyTerm(state, ctx, city, 'religion');
    if (envoy !== null) brings.push(envoy);
    terms.push(nest('what a following town brings', appraise([...brings, share(sooner, `${sooner} more turns with a majority`)])));
  }
  // The mission is paid on every turn the town follows, whatever converted it.
  const paid = withIt.turnsHeldAfterWait;
  if (paid > 0) {
    terms.push(
      nest(
        'what the mission pays',
        appraise([
          ...explainYields({ ...missionWage(state, ctx.playerId, city) }, ctx).terms,
          share(paid, `${paid} of ${turns} turns open in a town that follows`),
        ]),
      ),
    );
  }
  return appraise(terms);
}

/** The board on which this town's citizens follow these religions. */
function withFollowers(state: GameState, city: City, followers: Record<number, number>): GameState {
  return { ...state, cities: state.cities.map((one) => (one.id === city.id ? { ...one, followers } : one)) };
}

/**
 * Every town that would gain by a mission of this empire, in `state.cities`
 * order, priced as if a preacher stood beside it.
 *
 * `unitId` is the preacher that asks. Its own errand does not close a town to it.
 */
export function missionProspects(
  state: GameState,
  player: Player,
  ctx: ValueContext,
  unitId?: number,
): MissionProspect[] {
  const religion = foundedReligion(state, player.id);
  if (religion === undefined) return [];
  const wait = missionOpenTurns(state, player.id);
  const found: MissionProspect[] = [];
  for (const city of state.cities) {
    if (missionTownError(state, player.id, city, unitId) !== null) continue;
    const citizens = Math.max(0, city.population - followerCount(city, religion.id));
    const worth = explainMission(state, ctx, city, religion.id, wait);
    if (worth.total > 0) found.push({ city, citizens, worth });
  }
  return found;
}

/** The prospects as a preacher at `from` reads them, best first. Each opens after the walk and the wait. */
export function rankMissions(
  state: GameState,
  player: Player,
  ctx: ValueContext,
  prospects: readonly MissionProspect[],
  from: Tile,
  stride: number,
): MissionProspect[] {
  const religion = foundedReligion(state, player.id);
  if (religion === undefined) return [];
  const eye = tileHex(from);
  const wait = missionOpenTurns(state, player.id);
  const ranked: MissionProspect[] = [];
  for (const prospect of prospects) {
    const tile = getTileAt(state.map, prospect.city.col, prospect.city.row);
    if (!tile) continue;
    const walk = Math.ceil(wrappedDistance(state.map, eye, tileHex(tile)) / Math.max(1, stride));
    const worth = explainMission(state, ctx, prospect.city, religion.id, wait + walk);
    if (worth.total > 0) ranked.push({ ...prospect, worth });
  }
  // A stable sort, so ties keep `state.cities` order.
  return ranked.sort((a, b) => b.worth.total - a.worth.total);
}

/**
 * **The foreign towns a religion founded now would hold, on average over the
 * plan**: the count the founder's trickle is paid on. A new holy site stands
 * beside one town of ours, so each of our towns is tried and the best is taken.
 * A town in the site's reach feels the site, and a town joined by road feels a
 * following town of ours. Only towns this seat has explored are read.
 */
export function foundingReach(state: GameState, player: Player, ctx: ValueContext): number {
  const towns = state.cities.filter((city) => city.ownerId === player.id);
  if (towns.length === 0) return 0;
  const seen = (col: number, row: number): boolean => isExploredBy(state, player.id, col, row);
  const joined = new Set(roadJoinedCities(state, towns, (tile) => seen(tile.col, tile.row)).map((city) => city.id));
  const range = RULES.religion.siteRange + cardPressureRule(state, player.id, 'siteRange');
  const site = RULES.religion.siteStrength + cardPressureRule(state, player.id, 'siteStrength');
  const road = roadStrength(state, player.id);
  const turns = Math.max(1, Math.round(planTurns(ctx)));
  const next = state.religions.length;
  const share = (city: City, amount: number): number =>
    amount <= 0
      ? 0
      : tideMemo(state, `${city.id}:new:${turns}:${amount}`, () =>
          forecastTide(
            city,
            next,
            turns,
            pressuresOn(state, city),
            [...laterMissions(state, city), { religion: next, amount, from: 1 }],
            turnsPerCitizen(state, city),
          ),
        ).turnsHeld / turns;
  const held = new Array<number>(towns.length).fill(0);
  for (const city of state.cities) {
    if (city.ownerId === player.id || !seen(city.col, city.row)) continue;
    const tile = getTileAt(state.map, city.col, city.row);
    if (!tile) continue;
    const byRoad = joined.has(city.id) ? road : 0;
    towns.forEach((town, at) => {
      const seat = getTileAt(state.map, town.col, town.row);
      const near = seat !== undefined && wrappedDistance(state.map, tileHex(seat), tileHex(tile)) <= range;
      held[at]! += share(city, byRoad + (near ? site : 0));
    });
  }
  return Math.max(...held);
}

/**
 * How many missions the preachers this empire already has can still open, past
 * the ones on their way (`missionTownError` closes those towns already). A new
 * preacher is worth the towns after these.
 */
export function missionsInHand(state: GameState, playerId: number): number {
  let charges = 0;
  for (const unit of state.units) {
    if (unit.ownerId !== playerId) continue;
    const def = unitDef(unit.type);
    if (def.proclaims !== true && def.prophesies !== true) continue;
    charges += Math.max(0, chargesLeft(unit) - (unit.missionTo === undefined ? 0 : RULES.religion.missionCharges));
  }
  return Math.floor(charges / Math.max(1, RULES.religion.missionCharges));
}

/** One place an inquisitor could purge from, and what the purge is worth before any walk. */
interface PurgeProspect {
  city: City;
  stripped: number;
  worth: Appraisal;
}

/** The towns of this empire where a purge would turn somebody, best first. */
export function purgeProspects(state: GameState, player: Player, ctx: ValueContext): PurgeProspect[] {
  const found: PurgeProspect[] = [];
  for (const city of state.cities) {
    if (city.ownerId !== player.id) continue;
    const tile = getTileAt(state.map, city.col, city.row);
    if (!tile) continue;
    const stripped = strippedAt(state, player.id, tile);
    if (stripped <= 0) continue;
    const worth = appraise([
      {
        label: `${round(stripped)} citizens near ${city.name} who follow another faith, at ${round(ctx.ai.religion.spreadValue)} each`,
        value: stripped * ctx.ai.religion.spreadValue,
      },
    ]);
    if (worth.total > 0) found.push({ city, stripped, worth });
  }
  return found.sort((a, b) => b.worth.total - a.worth.total);
}

/** How many citizens a purge spoken on this hex would turn from other faiths. */
export function strippedAt(state: GameState, playerId: number, tile: Tile): number {
  let stripped = 0;
  for (const strip of purgeStripsAt(state, playerId, tile)) stripped += strip.unfollowed;
  return stripped;
}
