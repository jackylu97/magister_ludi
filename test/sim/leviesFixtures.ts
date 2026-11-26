/** Controlled effect inputs for current mechanics. */
import { useCardEffectFixtures } from './cardEffectFixtures';
export function useFixtures(): void {
  useCardEffectFixtures({
  "commerceOpenMarket": {
    "name": "Rule input 1",
    "effects": [
      {
        "kind": "windfallRider",
        "occasion": "unitCompletion",
        "grant": {
          "yield": "faith",
          "amount": 8
        }
      },
      {
        "kind": "windfallRider",
        "occasion": "unitCompletion",
        "grant": {
          "yield": "food",
          "amount": 8
        }
      }
    ]
  },
  "commerceSaltTithes": {
    "name": "Rule input 2",
    "effects": [
      {
        "kind": "pays",
        "where": "empire",
        "basis": "count",
        "to": "science",
        "amount": 1,
        "count": "tally",
        "tally": "unitTrained"
      },
      {
        "kind": "pays",
        "where": "empire",
        "basis": "count",
        "to": "culture",
        "amount": 1,
        "count": "tally",
        "tally": "unitTrained"
      }
    ]
  }
});
}
