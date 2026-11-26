/** Controlled effect inputs for current mechanics. */
import { useCardEffectFixtures } from './cardEffectFixtures';
export function useFixtures(): void {
  useCardEffectFixtures({
  "commerceOpenMarket": {
    "name": "Rule input 1",
    "effects": [
      {
        "kind": "windfallRider",
        "occasion": "buildingCompletion",
        "buildingCategory": "culture",
        "grant": {
          "yield": "production",
          "amount": 30
        }
      }
    ]
  }
});
}
