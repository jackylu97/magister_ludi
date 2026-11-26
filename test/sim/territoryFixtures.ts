/** Controlled effect inputs for current mechanics. */
import { useCardEffectFixtures } from './cardEffectFixtures';
export function useFixtures(): void {
  useCardEffectFixtures({
  "commerceOpenMarket": {
    "name": "Rule input 1",
    "effects": [
      {
        "kind": "windfallRider",
        "occasion": "tilePurchase",
        "grant": {
          "yield": "science",
          "amount": 5
        }
      },
      {
        "kind": "rulePercent",
        "rule": "tilePurchase",
        "percent": -15
      }
    ],
    "type": "economic"
  },
  "commerceSaltTithes": {
    "name": "Rule input 2",
    "effects": [
      {
        "kind": "rulePercent",
        "rule": "borderCulture",
        "percent": 50
      },
      {
        "kind": "rulePercent",
        "rule": "tilePurchase",
        "percent": -25
      }
    ],
    "type": "economic"
  }
});
}
