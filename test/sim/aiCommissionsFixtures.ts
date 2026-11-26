/** Controlled effect inputs for current mechanics. */
import { useCardEffectFixtures } from './cardEffectFixtures';
export function useFixtures(): void {
  useCardEffectFixtures({
  "commerceOpenMarket": {
    "name": "Rule input 1",
    "effects": [],
    "commission": {
      "goals": [
        {
          "kind": "reached",
          "figure": "garrisonedTowns",
          "count": 3
        }
      ],
      "reward": [
        {
          "eachTown": true,
          "scope": {
            "test": "garrisoned"
          },
          "yield": "production",
          "amount": 30
        }
      ]
    }
  },
  "commerceSaltTithes": {
    "name": "Rule input 2",
    "effects": [],
    "commission": {
      "goals": [
        {
          "kind": "counted",
          "occasion": "unitKilled",
          "count": 6
        }
      ],
      "reward": [
        {
          "citizens": 2
        },
        {
          "unit": "bestMelee"
        }
      ]
    }
  },
  "travellersLetters": {
    "name": "Rule input 3",
    "effects": [
      {
        "kind": "pays",
        "where": "empire",
        "basis": "count",
        "to": "production",
        "percent": 4,
        "stage": "empire",
        "count": "commissionsMet",
        "max": 7
      },
      {
        "kind": "pays",
        "where": "empire",
        "basis": "count",
        "to": "culture",
        "percent": 4,
        "stage": "empire",
        "count": "commissionsMet",
        "max": 7
      }
    ]
  },
  "thePathfindersCompany": {
    "name": "Rule input 4",
    "effects": [
      {
        "kind": "rule",
        "rule": "rallyToGeneral",
        "range": 10,
        "class": {
          "category": "military"
        }
      }
    ]
  },
  "theMineralTrade": {
    "name": "Rule input 5",
    "effects": [
      {
        "kind": "rule",
        "rule": "shoreRaid"
      }
    ]
  },
  "landSpeculation": {
    "name": "Rule input 6",
    "effects": [
      {
        "kind": "unitStat",
        "stat": "movement",
        "amount": 2,
        "class": {
          "category": "military"
        },
        "where": "connectedTown"
      }
    ]
  }
});
}
