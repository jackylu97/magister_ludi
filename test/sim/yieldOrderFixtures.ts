/** Controlled effect inputs for current mechanics. */
import { useCardEffectFixtures } from './cardEffectFixtures';
export function useFixtures(): void {
  useCardEffectFixtures({
  "commerceOpenMarket": {
    "name": "Rule input 1",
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
  "commerceSaltTithes": {
    "name": "Rule input 2",
    "effects": [
      {
        "kind": "cardYieldAmplifier",
        "yield": "food",
        "amount": 1
      }
    ],
    "type": "economic"
  },
  "travellersLetters": {
    "name": "Rule input 3",
    "effects": [
      {
        "kind": "pays",
        "where": "hex",
        "food": 1,
        "gold": 1,
        "on": {
          "test": "hasResource"
        }
      }
    ],
    "type": "economic"
  },
  "thePathfindersCompany": {
    "name": "Rule input 4",
    "effects": [
      {
        "kind": "pays",
        "where": "hex",
        "percent": 100,
        "on": {
          "test": "improvement",
          "improvement": "mine"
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
        "where": "hex",
        "basePercent": 100,
        "on": {
          "test": "unimproved"
        }
      }
    ],
    "type": "wildcard"
  },
  "landSpeculation": {
    "name": "Rule input 6",
    "effects": [
      {
        "kind": "pays",
        "where": "empire",
        "basis": "count",
        "to": "culture",
        "amount": 3,
        "count": "buildingsOfKind",
        "building": "library"
      },
      {
        "kind": "percentYields",
        "yield": "science",
        "percent": 10
      }
    ],
    "type": "economic"
  },
  "theApoikia": {
    "name": "Rule input 7",
    "effects": [
      {
        "kind": "percentYields",
        "yield": "all",
        "percent": -15,
        "scope": {
          "test": "capital"
        }
      },
      {
        "kind": "pays",
        "where": "city",
        "food": 3,
        "production": 3,
        "science": 3,
        "culture": 3,
        "faith": 3,
        "scope": {
          "test": "notCapital"
        }
      },
      {
        "kind": "happiness",
        "amount": 3,
        "per": "city",
        "scope": {
          "test": "notCapital"
        }
      }
    ]
  },
  "privatePatronage": {
    "name": "Rule input 8",
    "effects": [
      {
        "kind": "pays",
        "where": "city",
        "culture": 3,
        "scope": {
          "test": "hasBuilding",
          "building": "temple"
        }
      },
      {
        "kind": "happiness",
        "amount": 1,
        "per": "city",
        "scope": {
          "test": "hasBuilding",
          "building": "temple"
        }
      }
    ],
    "type": "wildcard"
  },
  "civicReceipts": {
    "name": "Rule input 9",
    "effects": [
      {
        "kind": "buildingYieldPercent",
        "pays": "faith",
        "percent": 50,
        "appliedLast": true
      }
    ],
    "type": "wildcard"
  },
  "provisioningContracts": {
    "name": "Rule input 10",
    "effects": [
      {
        "kind": "buildingYieldPercent",
        "pays": "gold",
        "percent": 50
      }
    ],
    "type": "economic"
  },
  "theCommonRoad": {
    "name": "Rule input 11",
    "effects": [
      {
        "kind": "buildingYieldPercent",
        "pays": "gold",
        "percent": 50,
        "appliedLast": true
      }
    ],
    "type": "economic"
  },
  "theReturnLeg": {
    "name": "Rule input 12",
    "effects": [
      {
        "kind": "pays",
        "where": "city",
        "basis": "share",
        "to": "science",
        "percent": 20,
        "from": "gold"
      }
    ],
    "type": "economic"
  },
  "theFactorsHouses": {
    "name": "Rule input 13",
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
  "theLaurionLeases": {
    "name": "Rule input 14",
    "effects": [
      {
        "kind": "percentYields",
        "yield": "culture",
        "percent": -10,
        "stage": "empire"
      },
      {
        "kind": "percentYields",
        "yield": "science",
        "percent": 20,
        "stage": "empire"
      },
      {
        "kind": "rule",
        "rule": "buyScholarDraftWithFaith"
      }
    ]
  },
  "theDelianLeague": {
    "name": "Rule input 15",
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
  }
});
}
