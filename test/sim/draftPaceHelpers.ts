/**
 * The hands and Reforms a seat's culture buys over the bots' horizon, written out
 * by hand from the rule in `docs/plans/draft-reform-2026-12-23.md` section 5, so
 * that a test can hold `draftsAhead` (`src/ai/value.ts`) to it.
 */
import { planAt } from './planTurnsHelpers';
import { AI } from '../../src/ai/aiConfig';
import { foldEmpireRates } from '../../src/sim/yields/empire';
import type { GameState, Player } from '../../src/sim/state';
import type { Band } from '../../src/sim/statecraftData';
import { deckUpgradeOf, deckUpgradePrice, draftCostFor } from '../../src/sim/statecraft';

export interface PaceAhead {
  /** Hands the seat takes a card from. */
  drafts: number;
  /** The tiers it Reforms into. */
  tiers: number[];
  /** Hands and Reforms together: each one is a draft paid for. */
  buys: number;
}

export function paceAheadOf(state: GameState, player: Player): PaceAhead {
  const horizon = planAt(state.turn);
  const income = Math.max(0, foldEmpireRates(state, player.id).culturePerTurn ?? 0);
  let budget = Math.max(0, player.culturePool) + income * horizon;
  let tier: number = player.statecraft.tier;
  let picks = player.statecraft.tierPicks;
  const pace: PaceAhead = { drafts: 0, tiers: [], buys: 0 };
  const underWay = deckUpgradeOf(state, player);
  if (underWay !== null) {
    budget -= underWay.cost;
    if (budget >= 0) {
      tier = underWay.tier;
      picks = 0;
      if (tier <= 4) pace.tiers.push(tier);
    }
  }
  while (pace.buys < horizon) {
    const price = draftCostFor(state, player, tier, picks);
    if (price > budget) break;
    budget -= price;
    pace.buys += 1;
    if (picks >= AI.reform.cardsPerTier && tier < 4) {
      budget -= deckUpgradePrice((tier + 1) as Band);
      if (budget < 0) break;
      tier += 1;
      picks = 0;
      pace.tiers.push(tier);
    } else {
      picks += 1;
      pace.drafts += 1;
    }
  }
  return pace;
}
