/** Free technology choices preserve the existing research plan and its stored science. */
import { type GameState, type Player } from './state';
import { ALL_TECH_IDS, techDef, type TechAge } from './techData';
import type { CardId } from './statecraftData';
import { grantCapturedTechnology } from './tech';
import { bumpEconomy } from './slate';

export function grantTechnologyChoice(state: GameState, player: Player, source: CardId, age: TechAge): void {
  const options = ALL_TECH_IDS.filter(id => techDef(id).age === age && techDef(id).repeatCostMultiplier === undefined && !player.techsResearched.includes(id));
  if (options.length === 0) return;
  (player.techOffers ??= []).push({ source, options });
  bumpEconomy(state);
}

export function technologyOfferError(player: Player, optionIndex: unknown): string | null {
  const offer = player.techOffers?.[0];
  if (!offer) return 'There is no technology offer to choose from.';
  if (typeof optionIndex !== 'number' || !Number.isInteger(optionIndex) || optionIndex < 0 || optionIndex >= offer.options.length) return 'Choose a technology from this offer.';
  const id = offer.options[optionIndex]!;
  if (player.techsResearched.includes(id) && techDef(id).repeatCostMultiplier === undefined) return 'You already know this technology. Choose another technology from the offer.';
  return null;
}

export function chooseTechnologyOffer(state: GameState, player: Player, optionIndex: number): void {
  const offer = player.techOffers!.shift()!;
  if (player.techOffers!.length === 0) delete player.techOffers;
  grantCapturedTechnology(state, player, offer.options[optionIndex]!);
  bumpEconomy(state);
}
