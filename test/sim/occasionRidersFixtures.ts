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
        "science": 3,
        "culture": 3
      },
      {
        "kind": "pays",
        "where": "empire",
        "basis": "count",
        "to": "science",
        "amount": 3,
        "count": "tally",
        "tally": "unitKilled"
      },
      {
        "kind": "pays",
        "where": "empire",
        "basis": "count",
        "to": "culture",
        "amount": 3,
        "count": "tally",
        "tally": "unitKilled"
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
        "to": "culture",
        "amount": 2,
        "count": "tally",
        "tally": "barbarianKill"
      }
    ],
    "type": "wildcard"
  },
  "travellersLetters": {
    "name": "Rule input 3",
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
  },
  "thePathfindersCompany": {
    "name": "Rule input 4",
    "effects": [
      {
        "kind": "windfallRider",
        "occasion": "unitCompletion",
        "grant": {
          "yield": "science",
          "amount": 0.75,
          "fromOccasion": "strength"
        }
      }
    ]
  },
  "theMineralTrade": {
    "name": "Rule input 5",
    "effects": [
      {
        "kind": "windfallRider",
        "occasion": "capture",
        "grant": {
          "yield": "culture",
          "amount": 15,
          "fromOccasion": "population"
        }
      }
    ]
  },
  "landSpeculation": {
    "name": "Rule input 6",
    "effects": [
      {
        "kind": "windfallRider",
        "occasion": "chop",
        "grant": {
          "yield": "faith",
          "amount": 0.2,
          "fromOccasion": "payout"
        }
      },
      {
        "kind": "windfallRider",
        "occasion": "chop",
        "grant": {
          "yield": "culture",
          "amount": 0.2,
          "fromOccasion": "payout"
        }
      }
    ]
  },
  "privatePatronage": {
    "name": "Rule input 7",
    "effects": [
      {
        "kind": "windfallRider",
        "occasion": "chop",
        "percent": 150
      }
    ]
  },
  "provisioningContracts": {
    "name": "Rule input 8",
    "effects": [
      {
        "kind": "windfallRider",
        "occasion": "buildingCompletion",
        "buildingCategory": "culture",
        "first": "buildingInCity",
        "grant": {
          "yield": "production",
          "amount": 38
        }
      },
      {
        "kind": "windfallRider",
        "occasion": "buildingCompletion",
        "buildingCategory": "culture",
        "first": "buildingInCity",
        "grant": {
          "yield": "gold",
          "amount": 30
        }
      }
    ]
  },
  "theCommonRoad": {
    "name": "Rule input 9",
    "effects": [
      {
        "kind": "windfallRider",
        "occasion": "buildingCompletion",
        "buildingCategory": "culture",
        "grant": {
          "yield": "production",
          "amount": 30
        }
      }
    ]
  },
  "theReturnLeg": {
    "name": "Rule input 10",
    "effects": [
      {
        "kind": "pays",
        "where": "empire",
        "basis": "count",
        "to": "science",
        "amount": 1,
        "count": "firstBuildingsInCity",
        "category": "culture",
        "max": 30
      },
      {
        "kind": "pays",
        "where": "empire",
        "basis": "count",
        "to": "gold",
        "amount": 1,
        "count": "firstBuildingsInCity",
        "category": "culture",
        "max": 30
      }
    ]
  },
  "theFactorsHouses": {
    "name": "Rule input 11",
    "effects": [
      {
        "kind": "windfallRider",
        "occasion": "tech",
        "first": "techWorld",
        "grant": {
          "yield": "culture",
          "amount": 30
        }
      },
      {
        "kind": "windfallRider",
        "occasion": "tech",
        "first": "techWorld",
        "grant": {
          "renown": 10
        }
      }
    ]
  }
});
}
