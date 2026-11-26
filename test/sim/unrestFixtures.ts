/** Controlled effect inputs for current mechanics. */
import { useCardEffectFixtures } from './cardEffectFixtures';
export function useFixtures(): void {
  useCardEffectFixtures({
  "commerceOpenMarket": {
    "name": "Rule input 1",
    "effects": [
      {
        "kind": "rulePercent",
        "rule": "pacificationRate",
        "percent": 100,
        "scope": {
          "test": "garrisoned"
        }
      }
    ]
  }
});
}
