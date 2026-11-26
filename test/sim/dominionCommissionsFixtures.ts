/** Controlled effect inputs for current mechanics. */
import { useCardEffectFixtures } from './cardEffectFixtures';
export function useFixtures(): void {
  useCardEffectFixtures({
  "commerceOpenMarket": {
    "name": "Rule input 1",
    "effects": [],
    "commission": {
      "goals": [
        {
          "kind": "reached",
          "figure": "garrisonedTowns",
          "count": 3
        }
      ],
      "reward": [
        {
          "eachTown": true,
          "scope": {
            "test": "garrisoned"
          },
          "yield": "production",
          "amount": 30
        }
      ]
    }
  }
});
}
