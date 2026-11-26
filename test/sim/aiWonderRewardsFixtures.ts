/** Controlled effect inputs for current mechanics. */
import { useCardEffectFixtures } from './cardEffectFixtures';
export function useFixtures(): void {
  useCardEffectFixtures({
  "commerceOpenMarket": {
    "name": "Rule input 1",
    "effects": [
      {
        "kind": "pays",
        "where": "city",
        "food": 1,
        "scope": {
          "test": "capital"
        }
      }
    ]
  },
  "commerceSaltTithes": {
    "name": "Rule input 2",
    "effects": [
      {
        "kind": "combatLine",
        "amount": 2,
        "side": "defend",
        "when": {
          "test": "ownTerritory"
        }
      }
    ]
  },
  "travellersLetters": {
    "name": "Rule input 3",
    "effects": [
      {
        "kind": "unitStat",
        "stat": "heal",
        "amount": 5
      }
    ]
  },
  "thePathfindersCompany": {
    "name": "Rule input 4",
    "effects": [
      {
        "kind": "pays",
        "where": "city",
        "gold": 2,
        "scope": {
          "test": "capital"
        }
      }
    ]
  }
});
}
