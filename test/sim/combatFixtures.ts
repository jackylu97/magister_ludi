/** Controlled effect inputs for current mechanics. */
import { useCardEffectFixtures } from './cardEffectFixtures';
export function useFixtures(): void {
  useCardEffectFixtures({
  "commerceOpenMarket": {
    "name": "Rule input 1",
    "effects": [
      {
        "kind": "combatLine",
        "amount": 4,
        "side": "defend",
        "when": {
          "test": "onHills"
        }
      },
      {
        "kind": "meterRule",
        "rule": "hillCityCost",
        "delta": -1
      }
    ],
    "type": "military"
  },
  "commerceSaltTithes": {
    "name": "Rule input 2",
    "effects": [
      {
        "kind": "unitStamp",
        "strength": 4
      }
    ],
    "type": "military"
  },
  "travellersLetters": {
    "name": "Rule input 3",
    "effects": [
      {
        "kind": "unitStamp",
        "hp": 10
      }
    ],
    "type": "military"
  },
  "thePathfindersCompany": {
    "name": "Rule input 4",
    "effects": [
      {
        "kind": "windfallRider",
        "occasion": "kill",
        "grant": {
          "heal": 15
        }
      }
    ],
    "type": "military"
  },
  "theMineralTrade": {
    "name": "Rule input 5",
    "effects": [
      {
        "kind": "unitStat",
        "stat": "movement",
        "amount": 1,
        "class": {
          "modelClass": "siege"
        }
      },
      {
        "kind": "combatLine",
        "amount": 12,
        "side": "attack",
        "when": {
          "test": "all",
          "of": [
            {
              "test": "vsCity"
            },
            {
              "test": "beside",
              "class": {
                "modelClass": "siege"
              }
            }
          ]
        }
      }
    ],
    "type": "military"
  }
});
}
