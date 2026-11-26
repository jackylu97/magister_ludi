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
          "kind": "counted",
          "occasion": "hexClaimed",
          "count": 12
        }
      ],
      "reward": [
        {
          "lasting": [
            {
              "kind": "rulePercent",
              "rule": "borderCulture",
              "percent": 25
            }
          ]
        }
      ]
    }
  }
});
}
