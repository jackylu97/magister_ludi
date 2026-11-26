/** Controlled effect inputs for current mechanics. */
import { useCardEffectFixtures } from './cardEffectFixtures';
export function useFixtures(): void {
  useCardEffectFixtures({
  "commerceOpenMarket": {
    "name": "Rule input 1",
    "effects": [
      {
        "kind": "windfallRider",
        "occasion": "cardDrafted",
        "grant": {
          "renown": 15
        }
      }
    ]
  },
  "commerceSaltTithes": {
    "name": "Rule input 2", "decks": ["dominion"], "band": 1, "rarity": "common",
    "effects": [],
    "onDraft": [
      {
        "grant": "unit",
        "unit": "bestMelee"
      }
    ]
  }
});
}
