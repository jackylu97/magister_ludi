/** Controlled effect inputs for current mechanics. */
import { useCardEffectFixtures } from './cardEffectFixtures';
export function useFixtures(): void {
  useCardEffectFixtures({
  "commerceOpenMarket": {
    "name": "Rule input 1",
    "effects": [
      {
        "kind": "rulePercent",
        "rule": "charterTechCost",
        "percent": -15
      }
    ]
  },
  "commerceSaltTithes": {
    "name": "Rule input 2",
    "effects": []
  }
});
}
