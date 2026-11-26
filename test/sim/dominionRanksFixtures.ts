/** Controlled effect inputs for current mechanics. */
import { useCardEffectFixtures } from './cardEffectFixtures';
export function useFixtures(): void {
  useCardEffectFixtures({
  "commerceOpenMarket": {
    "name": "Rule input 1",
    "effects": [
      {
        "kind": "pays",
        "where": "empire",
        "science": 3
      },
      {
        "kind": "pays",
        "where": "empire",
        "basis": "count",
        "to": "science",
        "amount": 3,
        "count": "tally",
        "tally": "rankEarned"
      }
    ]
  },
  "commerceSaltTithes": {
    "name": "Rule input 2",
    "effects": [
      {
        "kind": "drill",
        "experience": 1,
        "where": "garrison",
        "every": 3
      }
    ]
  }
});
}
