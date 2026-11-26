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
        "basis": "count",
        "to": "happiness",
        "amount": 1,
        "count": "garrison",
        "class": {
          "fieldSoldier": true
        }
      },
      {
        "kind": "pays",
        "where": "empire",
        "basis": "count",
        "to": "happiness",
        "amount": 1,
        "count": "defensiveBuildings"
      }
    ],
    "type": "military"
  },
  "commerceSaltTithes": {
    "name": "Rule input 2",
    "effects": [
      {
        "kind": "rule",
        "rule": "freshwater"
      }
    ],
    "type": "economic"
  },
  "travellersLetters": {
    "name": "Rule input 3",
    "effects": [
      {
        "kind": "rule",
        "rule": "doubleOverflow"
      }
    ],
    "type": "economic"
  },
  "thePathfindersCompany": {
    "name": "Rule input 4",
    "effects": [
      {
        "kind": "unitStat",
        "stat": "movement",
        "amount": 1,
        "class": {
          "modelClass": "melee"
        }
      },
      {
        "kind": "combatLine",
        "amount": 2,
        "side": "both",
        "when": {
          "test": "always"
        },
        "class": {
          "modelClass": "melee"
        }
      },
      {
        "kind": "productionBonus",
        "category": "unit",
        "percent": 15,
        "modelClass": "melee"
      }
    ],
    "type": "military"
  },
  "theApoikia": {
    "name": "Rule input 5",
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
  "theMineralTrade": {
    "name": "Rule input 6",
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
  }
});
}
