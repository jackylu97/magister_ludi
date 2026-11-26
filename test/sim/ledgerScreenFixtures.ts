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
        "kind": "pays",
        "where": "hex",
        "food": 2,
        "on": {
          "test": "all",
          "of": [
            {
              "test": "improvement",
              "improvement": "farm"
            },
            {
              "test": "hills"
            }
          ]
        }
      }
    ],
    "type": "economic"
  },
  "theMineralTrade": {
    "name": "Rule input 5",
    "effects": [
      {
        "kind": "pays",
        "where": "capital",
        "basis": "count",
        "to": "faith",
        "amount": 1,
        "count": "cities"
      }
    ],
    "type": "wildcard"
  },
  "theApoikia": {
    "name": "Rule input 6",
    "effects": [
      {
        "kind": "pays",
        "where": "city",
        "basis": "count",
        "to": "science",
        "amount": 1,
        "count": "buildingsInCity"
      },
      {
        "kind": "productionBonus",
        "category": "building",
        "percent": 50,
        "buildingCategory": "science"
      }
    ]
  },
  "theLaurionLeases": {
    "name": "Rule input 7",
    "effects": [
      {
        "kind": "pays",
        "where": "empire",
        "basis": "rate",
        "to": "gold",
        "amount": 1,
        "fromRate": "faithPerTurn",
        "per": 1
      }
    ]
  },
  "theDelianLeague": {
    "name": "Rule input 8",
    "effects": [
      {
        "kind": "pays",
        "where": "empire",
        "basis": "count",
        "to": "authority",
        "amount": 1,
        "count": "unitsInField",
        "per": 5
      },
      {
        "kind": "happiness",
        "amount": -1,
        "per": "city"
      },
      {
        "kind": "rulePercent",
        "rule": "unitUpkeep",
        "percent": -100
      }
    ]
  }
});
}
