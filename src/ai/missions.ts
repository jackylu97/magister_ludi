/**
 * **What spreading this empire's religion is worth**: the price of a mission,
 * and of a purge. One reading for two callers. The want book (`wants.ts`) buys a
 * preacher by it, and the preacher's own arm (`missionChoice`, `bot.ts`) picks
 * the town by it, so a bot sends an apostle to the town it bought the apostle
 * for.
 *
 * The user, 2026-12-28: *"the bot should also have some intrinsic value for
 * spreading its religion."* That value is `religion.spreadValue`: points a turn
 * for each citizen won. It is separate from what a mission pays.
 */
import { type Appraisal, type ValueTerm, appraise, nest, round } from './decision';
import { envoyOutcome } from './envoys';
import { delayTerm, explainYields } from './prices';
import { type ValueContext, explainForecastCount } from './value';
import { INDEPENDENT_RULES, independentDef } from '../sim/independentData';
import { type Tile, getTileAt, tileHex, wrappedDistance } from '../sim/map';
import { missionTownError } from '../sim/missionErrands';
import { missionOpenTurns, missionPressure, missionWage } from '../sim/missions';
import { chargesLeft } from '../sim/improvements';
import { purgeStripsAt } from '../sim/religion';
import { RELIGION } from '../sim/religionData';
import { RULES } from '../sim/rulesData';
import { type City, type GameState, type Player, cityReligion, followerCount, foundedReligion } from '../sim/state';
import { unitDef } from '../sim/unitData';

/** One town that would take a mission, and what the mission is worth before any walk. */
export interface MissionProspect {
  city: City;
  /** Citizens who do not follow this religion yet. */
  citizens: number;
  worth: Appraisal;
}

/**
 * Every town that would take a mission of this empire, in `state.cities` order.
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
  const ai = ctx.ai;
  const wait = missionOpenTurns(state, player.id);
  const open = Math.max(0, ai.priorities.horizonTurns - wait);
  const found: MissionProspect[] = [];
  for (const city of state.cities) {
    if (missionTownError(state, player.id, city, unitId) !== null) continue;
    const citizens = Math.max(0, city.population - followerCount(city, religion.id));
    // The mission's own pressure sets how many citizens it can win in the horizon.
    const pressed = (missionPressure(state, player.id, city) * open) / Math.max(1, RULES.religion.pressurePerConvert);
    const won = Math.min(citizens, pressed);
    const terms: ValueTerm[] = [];
    if (won > 0 && ai.religion.spreadValue > 0) {
      terms.push({
        label: `${round(won)} citizens of ${city.name} to win, at ${round(ai.religion.spreadValue)} each`,
        value: won * ai.religion.spreadValue,
      });
    }
    if (city.ownerId !== player.id) {
      // A mission pays, and the town sends an envoy, only while the town follows.
      const follows = cityReligion(city) === religion.id;
      const paid: ValueTerm[] = [
        nest('what the mission pays each turn', explainYields({ ...missionWage(state, player.id, city) }, ctx)),
      ];
      if (!follows) {
        paid.push(
          nest('the founder’s trickle', explainForecastCount(RELIGION.founderTrickle, 1, 'one more town that follows', ctx)),
        );
      }
      const envoy = envoyOutcome(state, player.id, city, 'religion');
      if (envoy !== null) {
        const { name, yield: voice } = independentDef(envoy.town.row);
        paid.push(
          nest(`its envoys in ${name}`, explainYields({ [voice]: envoy.gain * INDEPENDENT_RULES.envoyYield }, ctx)),
        );
        if (envoy.patron) paid.push({ label: `the bonus of ${name}, as its patron`, value: ai.independents.patron });
      }
      if (!follows) {
        const share = Math.max(0, ai.religion.tideShare);
        paid.push({ label: `× ${round(share)}: the chance that the town comes to follow`, value: share, op: 'mul' });
      }
      terms.push(nest('what a following town brings', appraise(paid)));
    }
    const worth = appraise(terms);
    if (worth.total > 0) found.push({ city, citizens, worth });
  }
  return found;
}

/** The prospects as a preacher at `from` reads them, best first. Each waits for the walk and the opening. */
export function rankMissions(
  state: GameState,
  player: Player,
  ctx: ValueContext,
  prospects: readonly MissionProspect[],
  from: Tile,
  stride: number,
): MissionProspect[] {
  const eye = tileHex(from);
  const wait = missionOpenTurns(state, player.id);
  const ranked: MissionProspect[] = [];
  for (const prospect of prospects) {
    const tile = getTileAt(state.map, prospect.city.col, prospect.city.row);
    if (!tile) continue;
    const turns = wait + wrappedDistance(state.map, eye, tileHex(tile)) / Math.max(1, stride);
    const worth = appraise([
      nest(`a mission in ${prospect.city.name}`, prospect.worth),
      delayTerm(turns, ctx, 'the walk, and the turns before it opens'),
    ]);
    if (worth.total > 0) ranked.push({ ...prospect, worth });
  }
  // A stable sort, so ties keep `state.cities` order.
  return ranked.sort((a, b) => b.worth.total - a.worth.total);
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
