/**
 * **A trading post established at once**, and the payment for a post being
 * established. A route's own posts are opened and closed in `trade.ts`.
 *
 * These two functions are apart from `trade.ts` because `foundCityAt`
 * (`cities.ts`) writes a post for The Road Home, and `cities.ts` may not import
 * `trade.ts`. `trade.ts` re-exports `writeEstablishedPost` by name.
 *
 * `cities.ts` and this file import each other. That is a function-level cycle:
 * nothing here reads a value from `cities.ts` while the modules load
 * (`test/mapgen/moduleCycles.test.ts`).
 */

import { payOccasionRiders } from './cities';
import { postTermTurns } from './routes';
import { bumpEconomy } from './slate';
import { type City, type GameState, playerById } from './state';
import { cardRangedRule } from './statecraft/evaluator';
import { recomputeVisibility } from './visibility';

/**
 * **The third writer of `City.posts`**: puts down this empire's post in this
 * town, established at once. Three rewards call it: The World's Fair (Commerce
 * batch T4, the triage's reading 11) through `commissions.ts`, The Road Home
 * (the user's ruling of 2026-12-26) through `foundCityAt`, and The Levant
 * Company through `greatPersonActAt`. Returns whether a post
 * was written. The three writers are `openPost` and `closePost` (`trade.ts`), and
 * this function.
 *
 * The record is dated one turn more than a full post term back
 * (`postTermTurns`), so `cityHoldsPost` is true from this turn on. `closePost`
 * never drops a record that old, so no route ending later can remove it.
 *
 *   · **A town that already holds this empire's established post** gains
 *     nothing, and nothing is paid.
 *   · **A record that has not yet ripened** (a route opened it less than a
 *     post term ago) is dated back in place. The empire keeps one record a town,
 *     and the post is established now rather than when its term is up.
 *   · **No record**: one is added.
 *
 * Each post written pays the moment a post is established once, through
 * `payPostEstablished`, so The Fondaci pays for it. The sweep
 * (`runPostEstablishments`) never pays it a second time: it pays a record
 * only on the turn that is exactly one term after its date, and this record is
 * already older than that. The extra turn is for a town founded by a command,
 * because the sweep of the same turn runs after it.
 *
 * The write is announced (`bumpEconomy`), because a post reaches the counts
 * and scopes the empire-wide walks read (`holdsPost`, `postCities`).
 */
export function writeEstablishedPost(state: GameState, city: City, playerId: number): boolean {
  const since = state.turn - postTermTurns() - 1;
  const posts = city.posts ?? [];
  const held = posts.find((post) => post.by === playerId);
  if (held !== undefined && state.turn - held.since >= postTermTurns()) return false;
  if (held !== undefined) held.since = since;
  else posts.push({ by: playerId, since });
  city.posts = posts;
  bumpEconomy(state);
  // The Merchant Newsletters sees from the post at once.
  if (cardRangedRule(state, playerId, 'postsSee') !== null) recomputeVisibility(state, playerId);
  payPostEstablished(state, city, playerId);
  return true;
}

/**
 * **Pays the moment one of this empire's posts is established**: the
 * `postEstablished` windfall occasion (Commerce batch T3, The Fondaci; the
 * triage's reading 12). Returns whether anything was paid.
 *
 * The one helper that fires the moment, so every way a post becomes
 * established pays the same riders. Its callers are the moment's seams:
 *
 *   · `runPostEstablishments` (`trade.ts`), the sweep of `City.posts` in the
 *     `roadJoinings` phase, for each post whose term ends on the turn that is
 *     resolving;
 *   · `writeEstablishedPost` above, which puts down a post already established
 *     and calls this itself. It dates its post so that the sweep never pays for
 *     it.
 *
 * The facts are the post's town (`townId`) and its citizens (`population`), so
 * a rider pays by the size of the town the post stands in. Food and
 * production land in this empire's town nearest to the post
 * (`payOccasionRiders`). A barbarian holds no post and is paid nothing.
 *
 * `byRoute` is true when a trade route made the post. Only the sweep passes it,
 * because a post this file writes comes from a reward.
 */
export function payPostEstablished(state: GameState, city: City, playerId: number, byRoute = false): boolean {
  const player = playerById(state, playerId);
  if (player === undefined || player.eliminated === true) return false;
  return payOccasionRiders(
    state,
    player,
    'postEstablished',
    { col: city.col, row: city.row },
    { townId: city.id, population: city.population, ...(byRoute ? { byRoute: true as const } : {}) },
  );
}
