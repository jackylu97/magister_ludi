/** Controlled effect inputs for current mechanics. */
import { useCardEffectFixtures } from './cardEffectFixtures';
export function useFixtures(): void {
  useCardEffectFixtures({
  "theTemenos": {
    "name": "Rule input 1",
    "effects": [
      {
        "kind": "pays",
        "where": "empire",
        "basis": "count",
        "count": "bankedGold",
        "per": 200,
        "to": "happiness",
        "amount": 1,
        "max": 20
      },
      {
        "kind": "percentYields",
        "yield": "gold",
        "percent": -10
      }
    ]
  }
});
}
