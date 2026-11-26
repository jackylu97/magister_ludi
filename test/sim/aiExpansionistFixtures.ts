/** Controlled effect inputs for current mechanics. */
import { useCardEffectFixtures } from './cardEffectFixtures';
export function useFixtures(): void {
  useCardEffectFixtures({
  "commerceOpenMarket": {
    "name": "Rule input 1",
    "effects": [
      {
        "kind": "rule",
        "rule": "fieldsTended",
        "improvements": [
          "farm",
          "mine",
          "lumbermill"
        ]
      }
    ]
  },
  "commerceSaltTithes": {
    "name": "Rule input 2",
    "effects": [
      {
        "kind": "pays",
        "where": "hex",
        "food": 2,
        "production": 1,
        "culture": 1,
        "on": {
          "test": "tended"
        }
      }
    ]
  },
  "travellersLetters": {
    "name": "Rule input 3",
    "effects": [
      {
        "kind": "rule",
        "rule": "holdsBuilding",
        "building": "aqueduct",
        "scope": {
          "test": "connected"
        }
      }
    ]
  },
  "thePathfindersCompany": {
    "name": "Rule input 4",
    "effects": [
      {
        "kind": "rulePercent",
        "rule": "guildInflow",
        "percent": 50,
        "scope": {
          "test": "populationAtLeast",
          "value": 12
        }
      }
    ]
  },
  "theMineralTrade": {
    "name": "Rule input 5",
    "effects": [
      {
        "kind": "windfallRider",
        "occasion": "improvementBuilt",
        "improvement": "mine",
        "grant": {
          "markBeside": "marl"
        }
      },
      {
        "kind": "windfallRider",
        "occasion": "improvementBuilt",
        "improvement": "quarry",
        "grant": {
          "markBeside": "marl"
        }
      }
    ]
  },
  "landSpeculation": {
    "name": "Rule input 6",
    "effects": [
      {
        "kind": "percentYields",
        "yield": "science",
        "percent": 15,
        "scope": {
          "test": "terrainInBorders",
          "terrain": "mountain",
          "atLeast": 2
        }
      },
      {
        "kind": "pays",
        "where": "hex",
        "science": 2,
        "on": {
          "test": "all",
          "of": [
            {
              "test": "anyImprovement",
              "improvements": [
                "mine",
                "quarry"
              ]
            },
            {
              "test": "adjacentMountain"
            }
          ]
        }
      }
    ]
  },
  "privatePatronage": {
    "name": "Rule input 7",
    "effects": [
      {
        "kind": "pays",
        "where": "empire",
        "basis": "count",
        "to": "science",
        "percent": 1,
        "stage": "empire",
        "count": "publicWorks",
        "max": 25
      },
      {
        "kind": "pays",
        "where": "empire",
        "basis": "count",
        "to": "culture",
        "percent": 1,
        "stage": "empire",
        "count": "publicWorks",
        "max": 25
      }
    ]
  },
  "civicReceipts": {
    "name": "Rule input 8",
    "effects": [
      {
        "kind": "combatLine",
        "amount": 5,
        "side": "both",
        "when": {
          "test": "ownTerritory"
        },
        "levied": true
      }
    ],
    "needsLevy": true
  },
  "provisioningContracts": {
    "name": "Rule input 9",
    "effects": [
      {
        "kind": "unitStamp",
        "rank": "veteran",
        "class": {
          "category": "military"
        },
        "levied": true
      }
    ],
    "needsLevy": true
  },
  "theCommonRoad": {
    "name": "Rule input 10",
    "effects": [],
    "commission": {
      "goals": [
        {
          "kind": "reached",
          "figure": "tendedTiles",
          "count": 6
        }
      ],
      "reward": [
        {
          "lasting": [
            {
              "kind": "pays",
              "where": "hex",
              "culture": 1,
              "on": {
                "test": "tended"
              }
            }
          ]
        }
      ]
    }
  },
  "theReturnLeg": {
    "name": "Rule input 11",
    "effects": [],
    "commission": {
      "goals": [
        {
          "kind": "counted",
          "occasion": "hexClaimed",
          "count": 12
        }
      ],
      "reward": [
        {
          "lasting": [
            {
              "kind": "rulePercent",
              "rule": "borderCulture",
              "percent": 25
            }
          ]
        }
      ]
    }
  },
  "theFactorsHouses": {
    "name": "Rule input 12",
    "effects": [],
    "commission": {
      "goals": [
        {
          "kind": "reached",
          "figure": "oneTownWorkedHexes",
          "count": 12,
          "hexYieldAtLeast": 5
        }
      ],
      "reward": [
        {
          "markTown": true
        },
        {
          "lasting": [
            {
              "kind": "meterRule",
              "rule": "cityCost",
              "value": 0,
              "scope": {
                "test": "markedBy",
                "card": "theFactorsHouses"
              }
            },
            {
              "kind": "happiness",
              "amount": 3,
              "per": "city",
              "scope": {
                "test": "markedBy",
                "card": "theFactorsHouses"
              }
            },
            {
              "kind": "percentYields",
              "yield": "food",
              "percent": 20,
              "scope": {
                "test": "markedBy",
                "card": "theFactorsHouses"
              }
            }
          ]
        }
      ]
    }
  },
  "thePlantersCharter": {
    "name": "Rule input 13",
    "effects": [
      {
        "kind": "pays",
        "where": "hex",
        "culture": 2,
        "on": {
          "test": "unimproved"
        }
      }
    ]
  }
});
}
