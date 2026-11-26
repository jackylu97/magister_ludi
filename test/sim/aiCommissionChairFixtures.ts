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
          "occasion": "techCompleted",
          "count": 1,
          "tech": "alchemy"
        }
      ],
      "reward": [
        {
          "yield": "production",
          "amount": 0.1,
          "fromFigure": "opusCost",
          "toOpus": true
        }
      ]
    }
  }
});
}
