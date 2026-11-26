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
        "gold": 1
      }
    ],
    "type": "economic"
  },
  "commerceSaltTithes": {
    "name": "Rule input 2",
    "effects": [
      {
        "kind": "buildingYieldPercent",
        "pays": "science",
        "percent": 50
      }
    ],
    "type": "wildcard"
  },
  "travellersLetters": {
    "name": "Rule input 3",
    "effects": [
      {
        "kind": "percentYields",
        "yield": "science",
        "percent": 25,
        "scope": {
          "test": "capital"
        }
      }
    ],
    "type": "wildcard"
  },
  "thePathfindersCompany": {
    "name": "Rule input 4",
    "effects": [
      {
        "kind": "productionBonus",
        "category": "unit",
        "percent": 50
      },
      {
        "kind": "rulePercent",
        "rule": "unitUpkeep",
        "percent": 50
      }
    ],
    "type": "military"
  }
});
}
