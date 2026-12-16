import { countedLuxuries } from './cities';
import { foldLedgerClass, ledgerBagOfEmpire } from './ledgerFold';
import { readEmpire, readWagerMetric } from './readings';
import { CITY_YIELD_KEYS } from './resourceData';
import { cityReturnLegYields, explainRouteYield, explainRouteSenderYield, liveRouteCities, routeIsInternational, foldRouteYield, type RouteYieldLine } from './routeYields';
import { explainScore, foldScore, standingArmyStrength, rivalUnitsAndCampsDefeated } from './score';
import { nextInt } from './rng';
import { citiesOf, realPlayers, tileOwnerField, type GameState } from './state';
import { currentWagerAge, currentWagerSeat, wagerMetricText, WAGER_METRICS, WAGER_GROUPS, MILESTONE_RULES,
  type WagerMetric, type WagerAge, type WagerMark, type WagerMarks } from './wagerMilestoneData';

export function openMilestoneAge(state: GameState, age: number): void {
  const book = state.wagerBook;
  if (!book || state.winnerId !== null || age < 1 || age > 4 || currentWagerAge(state)?.age === age) return;
  const previous = currentWagerAge(state);
  if (previous && previous.closed === undefined) closeMilestoneAge(state);
  const dealt: WagerMetric[] = [];
  if (age > 1 && book.setup.mode === 'calibrated') {
    const groups = Object.values(WAGER_GROUPS).map((group) =>
      group.filter((id) => !previous?.dealt.includes(id as WagerMetric)));
    while (dealt.length < 2) {
      const pool = groups.splice(nextInt(state.rng, 0, groups.length), 1)[0]!;
      dealt.push(pool[nextInt(state.rng, 0, pool.length)] as WagerMetric);
    }
  }
  book.ages.push({ age: age as WagerAge, opened: state.turn, dealt,
    seats: realPlayers(state).map((player) => ({
      playerId: player.id, reached: [], scienceCulture: 0, faithGold: 0, purchases: 0, buildings: 0,
    })),
  });
  for (const seat of currentWagerAge(state)!.seats) seat.opening = wagerMetricSnapshot(state, seat.playerId);
}

function wagerMetricSnapshot(state: GameState, playerId: number): Record<WagerMetric, number> {
  return Object.fromEntries(WAGER_METRICS.map((key) =>
    [key, wagerMetricNow(state, playerId, key)])) as Record<WagerMetric, number>;
}

export function wagerMetricNow(state: GameState, playerId: number, metric: WagerMetric): number {
  const seat = currentWagerSeat(state, playerId);
  switch (metric) {
    case 'score': {
      const setup = state.wagerBook?.setup;
      return foldScore(explainScore(state, playerId, setup?.mode === 'calibrated' ? setup.calibration.weights : undefined));
    }
    case 'scienceCulture': case 'faithGold': case 'purchases': case 'buildings':
      return seat?.[metric] ?? 0;
    case 'sixYields': {
      const totals = readEmpire(state, playerId).totals;
      return CITY_YIELD_KEYS.reduce((sum, key) => sum + totals[key], 0);
    }
    case 'population': return citiesOf(state, playerId).reduce((n, city) => n + city.population, 0);
    case 'cityProduction': return readEmpire(state, playerId).towns.reduce((n, town) => Math.max(n, town.total.production), 0);
    case 'improvements': {
      const owner = tileOwnerField(state);
      return state.map.tiles.reduce((n, tile, index) => n + Number(tile.improvement !== undefined && owner.at(index) === playerId), 0);
    }
    case 'luxuries': return countedLuxuries(state, playerId).length;
    case 'routeYields': {
      const sum = routeYieldSum(state, playerId);
      return CITY_YIELD_KEYS.reduce((n, key) => n + sum[key], 0);
    }
    case 'peopleYields': return foldLedgerClass(ledgerBagOfEmpire(state, playerId), 'people');
    case 'armyStrength': return standingArmyStrength(state, playerId);
  }
}
/**
 * What a seat's trade routes pay it this turn, one figure for each yield. The
 * route wager is the sum of this bag, and the wager pages show it by yield.
 */
export function routeYieldSum(state: GameState, playerId: number): ReturnType<typeof foldRouteYield> {
  const lines: RouteYieldLine[] = [];
  for (const unit of state.units) {
    if (unit.ownerId !== playerId || !unit.trade) continue;
    const pair = liveRouteCities(state, unit);
    if (!pair) continue;
    lines.push(...(routeIsInternational(pair.from, pair.to)
      ? explainRouteSenderYield(state, unit) : explainRouteYield(state, unit)));
  }
  for (const city of citiesOf(state, playerId)) lines.push(...cityReturnLegYields(state, city));
  return foldRouteYield(lines);
}

/**
 * One seat's claim in the current age: the track it chose, the next mark it
 * has not reached on that track, and where it stands now. Since 2026-12-15 a
 * seat chooses a track only, and each mark it reaches pays one bead.
 */
export interface WagerClaim {
  playerId: number;
  metric: WagerMetric;
  /** The claimed wager's place in the age's offer (the score is last). */
  index: number;
  /** The next mark the seat has not reached, or the highest mark when it has reached all three. */
  mark: WagerMark;
  /** That mark's figure, from the seat's own marks (a human's can be higher). */
  figure: number;
  /** The seat's three marks on the track. */
  marks: WagerMarks;
  /** How many of the three marks the seat has reached. Each one paid a bead. */
  reached: number;
  /** The seat's reading of the wager now, or at the close once the age has closed. */
  now: number;
  /** The turn the seat reached its third mark, or null while it has not. */
  reachedTurn: number | null;
}

/**
 * **Every seat's claim in the current age, open to all.** The user's ruling of
 * 2026-11-27 on the third pass of the victory page (`docs/flags.md`): "yes, you
 * should be able to see all milestones that rivals have claimed". The claims
 * were always in the state; before the ruling only the interface hid a rival's
 * pick. This is the one reading of them, for the wager pages and for the bots.
 *
 * Seats in roster order. Age I has no claims, since every seat has the score
 * bar there and chooses nothing. A seat that is out of the game is left out.
 * It reads the state and changes nothing.
 */
export function wagerClaims(state: GameState): WagerClaim[] {
  const age = currentWagerAge(state);
  if (!age || age.age === 1 || state.wagerBook?.setup.mode !== 'calibrated') return [];
  const claims: WagerClaim[] = [];
  for (const player of realPlayers(state)) {
    if (player.eliminated) continue;
    const seat = currentWagerSeat(state, player.id);
    const pick = seat?.pick;
    if (!seat || !pick) continue;
    const offer = milestoneOffer(state, player.id);
    const index = offer?.options.findIndex((option) => option.metric === pick.metric) ?? -1;
    const option = offer?.options[index];
    if (!offer || !option) continue;
    claims.push({
      playerId: player.id,
      metric: pick.metric,
      index,
      mark: Math.min(2, seat.reached.length) as WagerMark,
      figure: option.marks[Math.min(2, seat.reached.length) as WagerMark],
      marks: option.marks,
      reached: seat.reached.length,
      now: option.now,
      reachedTurn: seat.reached.find((entry) => entry.mark === 2)?.turn ?? null,
    });
  }
  return claims;
}

function marksFor(state: GameState, playerId: number, metric: WagerMetric): WagerMarks {
  const setup = state.wagerBook?.setup;
  const age = currentWagerAge(state)!.age;
  if (setup?.mode !== 'calibrated') throw new Error('Wager marks have not been calibrated.');
  const marks = age === 1 ? setup.calibration.marks[1].score : setup.calibration.marks[age][metric];
  const percent = setup.humanMarksPercent ?? ((state.tier ?? 0) >= MILESTONE_RULES.higherMarksTier ? MILESTONE_RULES.higherMarksPercent : 0);
  return marks.map((n) => state.players[playerId]?.isHuman ? n * (100 + percent) / 100 : n) as WagerMarks;
}
export function milestoneOffer(state: GameState, playerId: number) {
  const age = currentWagerAge(state);
  const seat = currentWagerSeat(state, playerId);
  if (!age || !seat || state.wagerBook?.setup.mode !== 'calibrated') return null;
  const metrics: WagerMetric[] = [...age.dealt, 'score'];
  return { age: age.age, opened: age.opened, closed: age.closed, pick: seat.pick && { ...seat.pick }, reached: seat.reached.map((entry) => ({ ...entry })),
    options: metrics.map((metric) => ({ metric, ...wagerMetricText(metric), now: seat.closing?.readings[metric] ?? readWagerMetric(state, playerId, metric), marks: marksFor(state, playerId, metric) })),
  };
}
export function milestonePickNeeded(state: GameState, playerId: number): boolean {
  const age = currentWagerAge(state);
  const seat = currentWagerSeat(state, playerId);
  return state.wagerBook?.setup.mode === 'calibrated' && !!age && age.closed === undefined && age.age > 1 && !!seat && !seat.pick;
}
export function pickMilestoneError(state: GameState, playerId: number, index: number, offeredAge?: number): string | null {
  if (!milestonePickNeeded(state, playerId)) return 'This seat has no wager to choose.';
  if (offeredAge !== currentWagerAge(state)?.age) return 'This wager offer has expired.';
  if (!Number.isInteger(index) || index < 0 || index > 2) return 'Choose one of the offered wagers.';
  return null;
}
export function pickMilestone(state: GameState, playerId: number, index: number): void {
  const age = currentWagerAge(state)!;
  currentWagerSeat(state, playerId)!.pick = { metric: age.dealt[index] ?? 'score' };
}
export function payMilestones(state: GameState, pay: (playerId: number, metric: WagerMetric, mark: WagerMark, beads: number) => void): void {
  const age = currentWagerAge(state);
  if (!age || age.closed !== undefined || state.wagerBook?.setup.mode !== 'calibrated') return;
  for (const player of realPlayers(state)) {
    if (player.eliminated) continue;
    const seat = currentWagerSeat(state, player.id)!;
    const metric = age.age === 1 ? 'score' : seat.pick?.metric;
    if (!metric || seat.reached.length === 3) continue;
    const value = wagerMetricNow(state, player.id, metric);
    const marks = marksFor(state, player.id, metric);
    for (const mark of [0, 1, 2] as const) {
      if (value < marks[mark] || seat.reached.some((entry) => entry.mark === mark)) continue;
      seat.reached.push({ mark, turn: state.turn });
      pay(player.id, metric, mark, 1);
    }
  }
}

export function closeMilestoneAge(state: GameState): void {
  const age = currentWagerAge(state);
  if (!age || age.closed !== undefined) return;
  for (const seat of age.seats) {
    const readings = wagerMetricSnapshot(state, seat.playerId);
    seat.closing = { readings, army: readings.armyStrength, defeats: rivalUnitsAndCampsDefeated(state, seat.playerId),
      scoreLines: explainScore(state, seat.playerId).map(({ label, count, value }) => ({ label, count, value })) };
  }
  age.closed = state.turn;
}
