import { endPactsOf } from './pacts';
import { addGreatWorkPoints } from './greatWorkLedger';
export { addGreatWorkPoints } from './greatWorkLedger';
import { bumpEconomy } from './slate';
import { spendableGold, cardGreatWorkBonuses, cardOpusInterdictBy, cardPurchaseRiders, townShelf } from './statecraft/evaluator';
import { buildingPurchaseDiscount } from './buildingEffects';
import { purchaseDiscountLines, type PurchaseModifier } from './purchaseDiscount';
import { recordScalingOccasion } from './statecraft/draft';
/** Great Work funding and choices. Commands validate before calling these writers. */
import { type City, type GameState, type Player, type QueueItem, buyWithGold, buyWithFaith, capitalCityOf, cityById, playerById, realPlayers } from './state';
import { type CityYields, bestMeleeFor, bestOfClassFor, refreshCityDerived, spawnTileFor, payImmediateGrants } from './cities';
import type { Tile } from './map';
import { awardBeadGrant, closeTheGreatWork } from './beads';
import { projectDef } from './projectData';
import { GREAT_WORK, WORK_BOONS, boonForElement, type GreatWorkEvent, type GreatWorkProgress, type WorkCurrency, type WorkElement, type WorkYield } from './greatWorkData';
import { greatWorkOpen } from './greatWorkGate';
import { techDef } from './techData';

export { greatWorkOpen } from './greatWorkGate';

export function greatWorkProgress(state: GameState, playerId: number) {
  const player = playerById(state, playerId);
  const points = player?.work?.points ?? 0;
  const stages = Math.min(GREAT_WORK.stages.length, Math.floor(points / GREAT_WORK.stagePoints));
  const boons = player?.work?.boons ?? [];
  return {
    open: greatWorkOpen(state), points, stages,
    stagePoints: GREAT_WORK.stagePoints,
    totalPoints: GREAT_WORK.stagePoints * GREAT_WORK.stages.length,
    pendingBoons: stages - boons.length,
    boons: boons.map(boon => ({ ...boon })),
    beads: player?.beads.length ?? 0,
    projection: player?.work?.projection ? { ...player.work.projection } : null,
  };
}

function workOf(player: Player): GreatWorkProgress {
  return player.work ??= { points: 0, boons: [] };
}

export function greatWorkYield(item: QueueItem | null | undefined): WorkYield | undefined {
  return item?.kind === 'project' && projectDef(item.id).greatWork === true
    ? item.workYield ?? 'production' : undefined;
}

/**
 * What a seat's beads add to the Great Work points it makes: a percentage for
 * each bead it holds (`pointsPercentPerBead`, the user's ruling of 2026-12-15).
 * It joins the same lists as a card's bonus, for a town's contribution and for
 * a purchase, so the two cannot disagree. No beads gives no line.
 */
export function beadWorkBonus(state: GameState, playerId: number): { source: string; percent: number }[] {
  const beads = playerById(state, playerId)?.beads.length ?? 0;
  const percent = beads * GREAT_WORK.pointsPercentPerBead;
  return percent > 0 ? [{ source: `Beads · ${beads}`, percent }] : [];
}

export interface WorkContributionLine {
  source: string;
  yield: WorkYield;
  amount: number;
  points: number;
}

/** The selected yield is spent once. All production stops, even when another yield is selected. */
export function explainGreatWorkContribution(
  state: GameState, city: City, yields: CityYields, toward: QueueItem | null | undefined,
): WorkContributionLine[] {
  const selected = greatWorkYield(toward);
  if (selected === undefined || !greatWorkOpen(state)) return [];
  const lines: WorkContributionLine[] = [];
  const interdict = cardOpusInterdictBy(state, city);
  const base = Math.max(0, yields[selected]);
  if (base > 0) {
    lines.push({ source: 'The Great Work', yield: selected, amount: base, points: base });
    if (interdict) {
      lines.push({ source: interdict.source, yield: selected, amount: 0, points: -base });
    } else {
      let percent = 0;
      let running = base;
      for (const bonus of [...beadWorkBonus(state, city.ownerId), ...cardGreatWorkBonuses(state, city, undefined, selected)]) {
        percent += bonus.percent;
        const total = Math.max(0, Math.floor(base * (100 + percent) / 100));
        lines.push({ source: bonus.source, yield: selected, amount: 0, points: total - running });
        running = total;
      }
    }
  }
  if (selected !== 'production' && yields.production > 0) {
    lines.push({ source: 'Production paused for the Great Work', yield: 'production', amount: yields.production, points: 0 });
  }
  return lines;
}

export function foldGreatWorkContribution(lines: readonly WorkContributionLine[]): number {
  return lines.reduce((sum, line) => sum + line.points, 0);
}

export function greatWorkProjectError(state: GameState, playerId: number): string | null {
  if (!greatWorkOpen(state)) return 'The fifth age has not opened.';
  if (greatWorkProgress(state, playerId).stages === GREAT_WORK.stages.length) return 'Your Great Work stages are complete.';
  return null;
}

export interface WorkPurchaseLine { source: string; amount: number }

function workPurchaseModifiers(currency: WorkCurrency, state?: GameState, playerId?: number): PurchaseModifier[] {
  const capital = state && playerId !== undefined ? capitalCityOf(state, playerId) : undefined;
  if (!state || !capital) return [];
  return [
    ...cardPurchaseRiders(state, capital.ownerId, 'greatWork', undefined, capital, undefined, currency),
    ...[...beadWorkBonus(state, capital.ownerId), ...cardGreatWorkBonuses(state, capital, currency)].map(line => ({ source: line.source, extraBuyingPower: line.percent / 100 })),
    ...(currency === 'gold' ? buildingPurchaseDiscount(townShelf(state, capital)).map(line => ({ source: line.source, percent: line.amount })) : []),
  ];
}

function workPurchaseLines(points: number, currency: WorkCurrency, modifiers: readonly PurchaseModifier[]): WorkPurchaseLine[] {
  const rate = currency === 'gold' ? GREAT_WORK.pointsPerGold : GREAT_WORK.pointsPerFaith;
  const base = points / rate;
  return [{ source: 'Great Work points', amount: Math.ceil(base) }, ...purchaseDiscountLines(base, modifiers)];
}

export function explainGreatWorkPurchase(points: number, currency: WorkCurrency, state?: GameState, playerId?: number): WorkPurchaseLine[] {
  return workPurchaseLines(points, currency, workPurchaseModifiers(currency, state, playerId));
}

/** Use the price ledger for affordability. Read card and building modifiers once per search. */
export function affordableGreatWorkPoints(state: GameState, playerId: number, currency: WorkCurrency, budget: number): number {
  const progress = greatWorkProgress(state, playerId);
  const modifiers = workPurchaseModifiers(currency, state, playerId);
  let low = 0;
  let high = Math.floor(progress.totalPoints - progress.points);
  while (low < high) {
    const points = Math.ceil((low + high) / 2);
    if (foldGreatWorkPurchase(workPurchaseLines(points, currency, modifiers)) <= budget) low = points;
    else high = points - 1;
  }
  return low;
}

export function foldGreatWorkPurchase(lines: readonly WorkPurchaseLine[]): number {
  return lines.reduce((sum, line) => sum + line.amount, 0);
}

export function greatWorkPurchaseError(state: GameState, playerId: number, cityId: number, points: unknown, currency: unknown): string | null {
  const player = playerById(state, playerId);
  if (!player) return 'This player does not exist.';
  if (currency !== 'gold' && currency !== 'faith') return 'Choose gold or faith.';
  if (typeof points !== 'number' || !Number.isFinite(points) || points <= 0) return 'Choose a positive number of points.';
  const blocked = greatWorkProjectError(state, playerId);
  if (blocked) return blocked;
  const city = cityById(state, cityId);
  if (!city || city.ownerId !== playerId || capitalCityOf(state, playerId)?.id !== cityId) return 'Buy Great Work points in your capital.';
  const progress = greatWorkProgress(state, playerId);
  if (points > progress.totalPoints - progress.points) return 'This purchase exceeds the points still needed.';
  const cost = foldGreatWorkPurchase(explainGreatWorkPurchase(points, currency, state, playerId));
  if (!Number.isFinite(cost) || cost <= 0) return 'The purchase cost is invalid.';
  if ((currency === 'gold' ? spendableGold(state, playerId) : player.faithPool) < cost) return `You do not have enough ${currency}.`;
  return null;
}

export function purchaseGreatWorkPoints(state: GameState, player: Player, points: number, currency: WorkCurrency): void {
  const cost = foldGreatWorkPurchase(explainGreatWorkPurchase(points, currency, state, player.id));
  if (currency === 'gold') {
    buyWithGold(state, player, cost);
    recordScalingOccasion(state, player.id, 'goldSpent', cost);
  }
  else buyWithFaith(state, player, cost);
  addGreatWorkPoints(state, player.id, points);
}

export function greatWorkBoonError(state: GameState, playerId: number, element: unknown): string | null {
  const boon = boonForElement(element);
  if (boon === undefined) return 'Choose one of the six Great Work elements.';
  if (greatWorkProgress(state, playerId).pendingBoons <= 0) return 'Complete a Great Work stage before choosing its boon.';
  if (element === 'water' && playerById(state, playerId)?.researching === null) return 'Choose a technology before taking the Water boon.';
  for (const grant of WORK_BOONS[boon].grants) {
    if (grant.grant !== 'unit') continue;
    const capital = capitalCityOf(state, playerId);
    const type = grant.unit === 'bestMelee' ? bestMeleeFor(state, playerId)
      : grant.unit === 'bestRanged' ? bestOfClassFor(state, playerId, 'ranged')
      : grant.unit;
    if (!capital || !type) return 'This boon needs a capital and a buildable unit.';
    const reserved: Tile[] = [];
    for (let n = 0; n < (grant.count ?? 1); n++) {
      const tile = spawnTileFor(state, capital, type, { reserved });
      if (!tile) return 'Make room for all the units before choosing this boon.';
      reserved.push(tile);
    }
  }
  return null;
}

export function chooseGreatWorkBoon(state: GameState, player: Player, element: WorkElement): void {
  const id = boonForElement(element)!;
  const work = workOf(player);
  work.boons.push({ element, turn: state.turn });
  bumpEconomy(state);
  payImmediateGrants(state, player, id, WORK_BOONS[id].grants);
  (state.greatWorkEvents ??= []).push({ kind: 'stageComplete', playerId: player.id,
    turn: state.turn, stage: work.boons.length, element });
}

export function projectionError(state: GameState, playerId: number, cityId: number): string | null {
  const player = playerById(state, playerId);
  if (!player) return 'This player does not exist.';
  if (!greatWorkOpen(state)) return 'The fifth age has not opened.';
  const progress = greatWorkProgress(state, playerId);
  if (progress.stages < GREAT_WORK.stages.length) return 'Complete all Great Work stages before beginning Projection.';
  if (progress.pendingBoons > 0) return 'Choose each completed stage\'s boon before beginning Projection.';
  if (player.work?.projection) return 'You already have a Projection in progress.';
  const book = state.closedBook;
  if (book && book.playerId !== playerId && state.turn < book.until && !player.techsResearched.includes(GREAT_WORK.openingTech)) {
    return 'The Closed Book prevents Projection until you learn Alchemy or its restriction expires.';
  }
  const city = cityById(state, cityId);
  if (!city || city.ownerId !== playerId) return 'Begin Projection in a city you own.';
  return null;
}

/**
 * Begins the Projection. Every friendship of this empire ends, so that no friend
 * is bound to stand by while it wins.
 */
export function beginProjection(state: GameState, player: Player, cityId: number): void {
  const endsTurn = state.turn + GREAT_WORK.projectionTurns;
  workOf(player).projection = { cityId, startedTurn: state.turn, endsTurn };
  const parted = endPactsOf(state, player.id);
  (state.greatWorkEvents ??= []).push({ kind: 'projectionBegun', playerId: player.id, turn: state.turn, cityId, endsTurn });
  bumpEconomy(state);
  // An alliance paid both sides (The Concert of Europe among others), so every
  // town of an empire that lost one is re-seated, as when a pact runs out.
  const seats = new Set(parted.flatMap((pact) => [pact.a, pact.b]));
  for (const city of state.cities) if (seats.has(city.ownerId)) refreshCityDerived(state, city);
}

/** An ownership change ends Projection immediately, including a change followed by recapture. */
export function breakProjection(state: GameState, cityId: number, captorId: number | null, rewardCapture: boolean): void {
  for (const player of realPlayers(state)) {
    if (player.work?.projection?.cityId !== cityId) continue;
    delete player.work.projection;
    bumpEconomy(state);
    (state.greatWorkEvents ??= []).push({ kind: 'projectionBroken', playerId: player.id, turn: state.turn, cityId, captorId });
    if (rewardCapture && captorId !== null && captorId !== player.id) {
      const beads = state.players[captorId]!.techsResearched.reduce((count, tech) => Math.max(count, techDef(tech).projectionCaptureBeads ?? 0), GREAT_WORK.captureBeads);
      for (let i = 0; i < beads; i++) awardBeadGrant(state, captorId, 'brokenProjection');
    }
  }
}

/** Run after combat and standing movement. The caller passes the turn now reached. */
export function settleProjections(state: GameState, turn: number): void {
  for (const player of realPlayers(state)) {
    const projection = player.work?.projection;
    if (!projection) continue;
    const city = cityById(state, projection.cityId);
    if (!city || city.ownerId !== player.id) {
      breakProjection(state, projection.cityId, city?.ownerId ?? null, false);
    } else if (turn >= projection.endsTurn && state.winnerId === null) {
      closeTheGreatWork(state, city);
    }
  }
}

export function greatWorkEventsSince(state: GameState, mark: number): GreatWorkEvent[] {
  return (state.greatWorkEvents ?? []).slice(mark);
}

/** Queue knowledge does not change map visibility or expose nearby units. */
export function canSeeCityQueue(state: GameState, playerId: number, city: City): boolean {
  return city.ownerId === playerId || (playerById(state, playerId)?.techsResearched.some(id => techDef(id).revealsCityQueues === true) ?? false);
}

/**
 * **Aqua Regia's beads for taking towns** (`TechDef.captureBeads`). Called by
 * `captureCity` (`combat.ts`) for a town taken by force, after it changes hands.
 *
 * Two payments, asked in this order, and both may pay on one capture:
 *
 *   - the first city the captor takes after learning the technology. The row
 *     is paid once for each empire, so a later capture is refused by the beads
 *     system and pays nothing;
 *   - another empire's original capital (`City.originalCapitalOf`), once for
 *     each town. The town's id goes on the claim, so a capital taken, lost and
 *     taken again pays once, and a captor taking back its own first town is
 *     not paid for a rival's.
 *
 * The walk is the
 * captor's `techsResearched`, which is an array, so a replay pays the same
 * beads in the same order.
 */
export function settleCaptureBeads(state: GameState, city: City, captorId: number): void {
  const captor = playerById(state, captorId);
  if (!captor || captor.barbarian) return;
  for (const tech of captor.techsResearched) {
    const beads = techDef(tech).captureBeads;
    if (!beads) continue;
    awardBeadGrant(state, captorId, beads.firstCity);
    const rival = city.originalCapitalOf;
    if (rival !== undefined && rival !== captorId) awardBeadGrant(state, captorId, beads.rivalCapital, city.id);
  }
}

/** A researched milestone can pay once, even when a city already meets it. */
export function settleGreatWorkMilestones(state: GameState): void {
  for (const player of realPlayers(state)) {
    for (const tech of player.techsResearched) {
      const milestone = techDef(tech).populationBead;
      if (milestone && state.cities.some(city => city.ownerId === player.id && city.population >= milestone.population)) {
        awardBeadGrant(state, player.id, milestone.bead);
      }
    }
  }
}
