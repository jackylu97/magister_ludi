/** Controlled effect inputs for current mechanics. */
import { useCardEffectFixtures } from './cardEffectFixtures';
export function useFixtures(): void {
  useCardEffectFixtures({
  "commerceOpenMarket": {
    "name": "Rule input 1",
    "effects": [
      {
        "kind": "windfallRider",
        "occasion": "disband",
        "class": {
          "category": "military"
        },
        "inTown": {
          "test": "any",
          "of": [
            {
              "test": "producing",
              "category": "wonder"
            },
            {
              "test": "raisingOpus"
            }
          ]
        },
        "grant": {
          "yield": "production",
          "amount": 0.5,
          "fromOccasion": "unitCost"
        }
      }
    ]
  }
});
}
