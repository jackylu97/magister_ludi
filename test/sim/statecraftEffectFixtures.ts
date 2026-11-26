/** Minimal rule inputs for the engine tests. These are not game cards. */
import { useCardEffectFixtures } from './cardEffectFixtures';

const FIXTURES = {
  "dominionBloodedSpears": {
    "name": "Fixture 1",
    "effects": [
      {
        "kind": "combatLine",
        "amount": 2,
        "side": "both",
        "when": {
          "test": "always"
        }
      },
      {
        "kind": "combatLine",
        "amount": 4,
        "side": "both",
        "when": {
          "test": "vsBarbarians"
        }
      }
    ],
    "type": "military"
  },
  "commerceOpenMarket": {
    "name": "Fixture 2",
    "effects": [
      {
        "kind": "metaRule",
        "rule": "sealTurns",
        "value": 2
      }
    ],
    "type": "wildcard"
  },
  "commerceSaltTithes": {
    "name": "Fixture 3",
    "effects": [
      {
        "kind": "pays",
        "where": "hex",
        "food": 2,
        "on": {
          "test": "resourceKind",
          "kind": "luxury"
        }
      }
    ],
    "type": "economic"
  },
  "theHearthFire": {
    "name": "Fixture 4",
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
  "theFieldMass": {
    "name": "Fixture 5",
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
  "theApoikia": {
    "name": "Fixture 6",
    "effects": [
      {
        "kind": "percentYields",
        "yield": "food",
        "percent": 30,
        "scope": {
          "test": "freshwater"
        }
      },
      {
        "kind": "percentYields",
        "yield": "food",
        "percent": -10,
        "scope": {
          "test": "notFreshwater"
        }
      },
      {
        "kind": "percentYields",
        "yield": "production",
        "percent": -10,
        "scope": {
          "test": "notFreshwater"
        }
      }
    ]
  },
  "travellersLetters": {
    "name": "Fixture 7",
    "effects": [
      {
        "kind": "productionBonus",
        "category": "unit",
        "percent": 50
      },
      {
        "kind": "happiness",
        "amount": -2
      }
    ],
    "type": "military"
  },
  "thePathfindersCompany": {
    "name": "Fixture 8",
    "effects": [
      {
        "kind": "rulePercent",
        "rule": "tilePurchase",
        "percent": -25
      },
      {
        "kind": "rulePercent",
        "rule": "borderCulture",
        "percent": 40
      }
    ],
    "type": "economic"
  },
  "theTempleBaths": {
    "name": "Fixture 9",
    "effects": [
      {
        "kind": "happiness",
        "amount": 4,
        "per": "city",
        "scope": {
          "test": "capital"
        }
      },
      {
        "kind": "pays",
        "where": "city",
        "culture": 2
      }
    ],
    "type": "wildcard"
  },
  "theMineralTrade": {
    "name": "Fixture 10",
    "effects": [
      {
        "kind": "pays",
        "where": "empire",
        "basis": "count",
        "to": "authority",
        "amount": 1,
        "count": "slottedOrdersOfSlot",
        "max": 4,
        "slot": "economic"
      }
    ],
    "type": "economic"
  },
  "commonFarRunners": {
    "name": "Fixture 11",
    "effects": [
      {
        "kind": "unitStat",
        "stat": "sight",
        "amount": 1
      },
      {
        "kind": "windfallRider",
        "occasion": "discovery",
        "grant": {
          "yield": "culture",
          "amount": 10
        }
      }
    ],
    "type": "military"
  },
  "landSpeculation": {
    "name": "Fixture 12",
    "effects": [
      {
        "kind": "cityStat",
        "stat": "defense",
        "amount": 4
      },
      {
        "kind": "cityStat",
        "stat": "sight",
        "amount": 1
      }
    ],
    "type": "military"
  },
  "theCountryFair": {
    "name": "Fixture 13",
    "effects": [
      {
        "kind": "pays",
        "where": "empire",
        "basis": "count",
        "to": "gold",
        "amount": 3,
        "count": "uniqueLuxuries"
      }
    ],
    "type": "economic"
  },
  "theLaurionLeases": {
    "name": "Fixture 14",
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
    "name": "Fixture 15",
    "effects": [
      {
        "kind": "windfallRider",
        "occasion": "chop",
        "percent": 100
      },
      {
        "kind": "windfallRider",
        "occasion": "chop",
        "grant": {
          "yield": "culture",
          "amount": 10
        }
      }
    ]
  },
  "privatePatronage": {
    "name": "Fixture 16",
    "effects": [
      {
        "kind": "windfallRider",
        "occasion": "camp",
        "percent": 100
      }
    ],
    "type": "military"
  },
  "theGrandCanal": {
    "name": "Fixture 17",
    "effects": [
      {
        "kind": "rule",
        "rule": "freeChop"
      }
    ]
  },
  "civicReceipts": {
    "name": "Fixture 18",
    "effects": [
      {
        "kind": "foundingRider",
        "population": 1
      }
    ],
    "type": "economic"
  },
  "theSogdianColonies": {
    "name": "Fixture 19",
    "effects": [
      {
        "kind": "foundingRider",
        "roads": true
      },
      {
        "kind": "pays",
        "where": "city",
        "culture": 1
      }
    ]
  },
  "theForbiddenSilks": {
    "name": "Fixture 20",
    "effects": [
      {
        "kind": "conditionRule",
        "when": {
          "test": "cityCountAtMost",
          "value": 4
        },
        "then": [
          {
            "kind": "percentYields",
            "yield": "all",
            "percent": 30,
            "scope": {
              "test": "capital"
            }
          }
        ]
      }
    ]
  },
  "theFlyingMoney": {
    "name": "Fixture 21",
    "effects": [
      {
        "kind": "rule",
        "rule": "barbarianKillsConvert"
      }
    ]
  },
  "provisioningContracts": {
    "name": "Fixture 22",
    "effects": [
      {
        "kind": "rule",
        "rule": "freePillage",
        "class": {
          "modelClass": "mounted"
        }
      }
    ]
  },
  "theYearAndADay": {
    "name": "Fixture 23",
    "effects": [
      {
        "kind": "offerRider",
        "rule": "discoveryClaimAll"
      }
    ]
  },
  "theMuda": {
    "name": "Fixture 24",
    "effects": [
      {
        "kind": "meterRule",
        "rule": "capturedCityCost",
        "value": 1
      },
      {
        "kind": "windfallRider",
        "occasion": "capture",
        "grant": {
          "timed": {
            "turns": 10,
            "effects": [
              {
                "kind": "percentYields",
                "yield": "production",
                "percent": 5
              }
            ]
          }
        }
      }
    ]
  },
  "theTurnpikeTrusts": {
    "name": "Fixture 25",
    "effects": [
      {
        "kind": "unitStat",
        "stat": "movement",
        "amount": 1,
        "class": {
          "modelClass": "mounted"
        }
      },
      {
        "kind": "windfallRider",
        "occasion": "pillage",
        "percent": 100
      }
    ]
  },
  "theSeaBan": {
    "name": "Fixture 26",
    "effects": [
      {
        "kind": "pays",
        "where": "empire",
        "basis": "rate",
        "to": "culture",
        "amount": 1,
        "fromRate": "faithPerTurn",
        "per": 3
      }
    ]
  },
  "theMissiDominici": {
    "name": "Fixture 27",
    "effects": [
      {
        "kind": "pays",
        "where": "city",
        "gold": 1
      }
    ],
    "type": "economic"
  },
  "theCommonRoad": {
    "name": "Fixture 28",
    "effects": [
      {
        "kind": "pays",
        "where": "empire",
        "basis": "count",
        "to": "happiness",
        "amount": 1,
        "count": "capitalPopulation",
        "per": 2
      }
    ],
    "type": "economic"
  },
  "theReturnLeg": {
    "name": "Fixture 29",
    "effects": [
      {
        "kind": "pays",
        "where": "city",
        "food": 2,
        "scope": {
          "test": "holdingCategory",
          "category": "luxury"
        }
      }
    ],
    "type": "economic"
  },
  "theWagonTrains": {
    "name": "Fixture 30",
    "effects": [
      {
        "kind": "windfallRider",
        "occasion": "camp",
        "grant": {
          "yield": "food",
          "amount": 25
        }
      },
      {
        "kind": "windfallRider",
        "occasion": "camp",
        "grant": {
          "unit": "randomMilitary"
        }
      }
    ],
    "type": "military"
  },
  "theFactorsHouses": {
    "name": "Fixture 31",
    "effects": [
      {
        "kind": "windfallRider",
        "occasion": "pillage",
        "grant": {
          "heal": 25
        }
      },
      {
        "kind": "windfallRider",
        "occasion": "pillage",
        "grant": {
          "yield": "gold",
          "amount": 10
        }
      }
    ],
    "type": "military"
  },
  "thePlantersCharter": {
    "name": "Fixture 32",
    "effects": [
      {
        "kind": "windfallRider",
        "occasion": "growth",
        "grant": {
          "yield": "production",
          "amount": 10
        }
      }
    ],
    "type": "economic"
  },
  "theTreatyPorts": {
    "name": "Fixture 33",
    "effects": [
      {
        "kind": "rule",
        "rule": "doubleOverflow"
      }
    ],
    "type": "economic"
  },
  "thePeaceOfLodi": {
    "name": "Fixture 34",
    "effects": [
      {
        "kind": "effectAmplifier",
        "target": "luxuryHappiness",
        "percent": 50
      },
      {
        "kind": "effectAmplifier",
        "target": "luxuryDuplicates",
        "percent": 30
      },
      {
        "kind": "pays",
        "where": "empire",
        "basis": "count",
        "to": "gold",
        "amount": 2,
        "count": "uniqueLuxuries"
      }
    ]
  },
  "theMarketWrit": {
    "name": "Fixture 35",
    "effects": [
      {
        "kind": "conditionRule",
        "when": {
          "test": "atPeace"
        },
        "then": [
          {
            "kind": "upkeepRebate",
            "free": true,
            "where": "garrison"
          },
          {
            "kind": "percentYields",
            "yield": "culture",
            "percent": 25,
            "scope": {
              "test": "hasBuilding",
              "building": "barracks"
            }
          }
        ]
      }
    ]
  },
  "commercialEducation": {
    "name": "Fixture 36",
    "effects": [
      {
        "kind": "productionBonus",
        "category": "building",
        "building": "theMagnumOpus",
        "percent": 10,
        "count": "capturedCities",
        "max": 4
      }
    ]
  },
  "financedIndustry": {
    "name": "Fixture 37",
    "effects": [
      {
        "kind": "routeRider",
        "extra": 1,
        "count": "buildingsOfKind",
        "building": "shipyard",
        "per": 2,
        "max": 2
      },
      {
        "kind": "unitStat",
        "stat": "sight",
        "amount": 1,
        "class": {
          "category": "naval"
        }
      }
    ]
  },
  "theHomeMarket": {
    "name": "Fixture 38",
    "effects": [
      {
        "kind": "authority",
        "amount": 2,
        "per": "city",
        "max": 12,
        "scope": {
          "test": "buildingsOfCategory",
          "category": "culture",
          "atLeast": 3
        }
      },
      {
        "kind": "percentYields",
        "yield": "culture",
        "percent": 30,
        "scope": {
          "test": "buildingsOfCategory",
          "category": "culture",
          "atLeast": 3
        }
      }
    ]
  },
  "theMoneyLenders": {
    "name": "Fixture 39",
    "effects": [
      {
        "kind": "renown",
        "amount": 2,
        "per": "city",
        "scope": {
          "test": "all",
          "of": [
            {
              "test": "notCapital"
            },
            {
              "test": "buildingsOfCategory",
              "category": "culture",
              "atLeast": 2
            }
          ]
        }
      },
      {
        "kind": "pays",
        "where": "city",
        "scope": {
          "test": "all",
          "of": [
            {
              "test": "notCapital"
            },
            {
              "test": "buildingsOfCategory",
              "category": "culture",
              "atLeast": 2
            }
          ]
        },
        "food": 5
      }
    ]
  },
  "exportGuilds": {
    "name": "Fixture 40",
    "effects": [
      {
        "kind": "productionBonus",
        "category": "building",
        "empireBuilding": true,
        "percent": 25,
        "scope": {
          "test": "hasBuilding",
          "building": "library"
        }
      }
    ]
  },
  "theExchange": {
    "name": "Fixture 41",
    "effects": [
      {
        "kind": "meterRule",
        "rule": "cityCost",
        "delta": -1,
        "scope": {
          "test": "hasEmpireBuilding"
        }
      },
      {
        "kind": "rulePercent",
        "rule": "borderCulture",
        "percent": 50,
        "scope": {
          "test": "hasEmpireBuilding"
        }
      }
    ]
  },
  "theScholarsRoads": {
    "name": "Fixture 42",
    "effects": [
      {
        "kind": "rulePercent",
        "rule": "happinessDemand",
        "percent": -20,
        "scope": {
          "test": "buildingsOfCategory",
          "category": "culture",
          "atLeast": 3
        }
      },
      {
        "kind": "meterRule",
        "rule": "cityCost",
        "delta": -1,
        "scope": {
          "test": "buildingsOfCategory",
          "category": "culture",
          "atLeast": 3
        }
      }
    ]
  },
  "theCustomsHouses": {
    "name": "Fixture 43",
    "effects": [
      {
        "kind": "purchaseRider",
        "class": {
          "category": "military"
        },
        "scope": {
          "test": "hasBuilding",
          "building": "barracks"
        },
        "percent": -25
      },
      {
        "kind": "unitStamp",
        "hp": 10,
        "bought": "gold",
        "class": {
          "category": "military"
        }
      }
    ]
  },
  "theEndowment": {
    "name": "Fixture 44",
    "effects": [
      {
        "kind": "renown",
        "amount": 2,
        "per": "wonder"
      },
      {
        "kind": "purchaseRider",
        "class": {},
        "on": "building",
        "buildingCategory": "culture",
        "scope": {
          "test": "hasWonder"
        },
        "percent": -20
      }
    ]
  },
  "merchantPrinces": {
    "name": "Fixture 45",
    "effects": []
  }
} satisfies Parameters<typeof useCardEffectFixtures>[0];

export function useEngineEffectFixtures(ids: (keyof typeof FIXTURES)[]): void {
  useCardEffectFixtures(Object.fromEntries(ids.map(id => [id, FIXTURES[id]])));
}
