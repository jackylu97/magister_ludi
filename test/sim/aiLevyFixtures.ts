/** Controlled effect inputs for current mechanics. */
import { useCardEffectFixtures } from './cardEffectFixtures';
export function useFixtures(): void {
  useCardEffectFixtures({
  "commerceOpenMarket": {
    "name": "Rule input 1",
    "effects": [
      {
        "kind": "levy",
        "after": {
          "turns": 10,
          "every": 10,
          "effects": [
            {
              "kind": "pays",
              "where": "city",
              "food": 3
            }
          ]
        }
      }
    ],
    "needsLevy": true
  },
  "commerceSaltTithes": {
    "name": "Rule input 2",
    "effects": [
      {
        "kind": "levy",
        "after": {
          "turns": 10,
          "every": 10,
          "effects": [
            {
              "kind": "pays",
              "where": "city",
              "basis": "count",
              "count": "workedUnimprovedTiles",
              "to": "culture",
              "amount": 1
            }
          ]
        }
      }
    ],
    "needsLevy": true
  },
  "travellersLetters": {
    "name": "Rule input 3",
    "effects": [
      {
        "kind": "pays",
        "where": "empire",
        "basis": "count",
        "to": "production",
        "percent": 1,
        "stage": "empire",
        "count": "citizensLevied",
        "per": 2,
        "max": 30
      },
      {
        "kind": "pays",
        "where": "empire",
        "basis": "count",
        "to": "food",
        "percent": 1,
        "stage": "empire",
        "count": "citizensLevied",
        "per": 2,
        "max": 30
      }
    ],
    "needsLevy": true
  },
  "thePathfindersCompany": {
    "name": "Rule input 4",
    "effects": [
      {
        "kind": "levy",
        "noWaitEvery": 20
      }
    ],
    "needsLevy": true
  },
  "theMineralTrade": {
    "name": "Rule input 5",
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
  "landSpeculation": {
    "name": "Rule input 6",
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
  }
});
}
