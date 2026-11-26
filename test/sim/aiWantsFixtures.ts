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
        "production": 1,
        "on": {
          "test": "all",
          "of": [
            {
              "test": "unimproved"
            },
            {
              "test": "anyFeature",
              "features": [
                "forest",
                "jungle"
              ]
            }
          ]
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
        "where": "capital",
        "basis": "count",
        "to": "food",
        "amount": 1,
        "count": "buildingsInCity",
        "max": 3
      },
      {
        "kind": "pays",
        "where": "capital",
        "basis": "count",
        "to": "production",
        "amount": 1,
        "count": "buildingsInCity",
        "max": 3
      },
      {
        "kind": "pays",
        "where": "capital",
        "basis": "count",
        "to": "gold",
        "amount": 1,
        "count": "buildingsInCity",
        "max": 3
      },
      {
        "kind": "pays",
        "where": "capital",
        "basis": "count",
        "to": "science",
        "amount": 1,
        "count": "buildingsInCity",
        "max": 3
      },
      {
        "kind": "pays",
        "where": "capital",
        "basis": "count",
        "to": "culture",
        "amount": 1,
        "count": "buildingsInCity",
        "max": 3
      },
      {
        "kind": "pays",
        "where": "capital",
        "basis": "count",
        "to": "faith",
        "amount": 1,
        "count": "buildingsInCity",
        "max": 3
      }
    ],
    "type": "wildcard"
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
  "landSpeculation": {
    "name": "Rule input 6",
    "effects": [
      {
        "kind": "pays",
        "where": "city",
        "faith": 1,
        "scope": {
          "test": "capital"
        }
      },
      {
        "kind": "pays",
        "where": "empire",
        "basis": "count",
        "to": "faith",
        "amount": 1,
        "count": "slottedOrdersOfSlot",
        "slot": "wildcard"
      }
    ],
    "type": "wildcard"
  },
  "privatePatronage": {
    "name": "Rule input 7",
    "effects": [
      {
        "kind": "buildingYieldPercent",
        "pays": "science",
        "percent": 50
      }
    ],
    "type": "wildcard"
  },
  "civicReceipts": {
    "name": "Rule input 8",
    "effects": [
      {
        "kind": "effectAmplifier",
        "target": "routeYields",
        "percent": 100
      }
    ],
    "type": "economic"
  }
});
}
