/** Controlled effect inputs for current mechanics. */
import { useCardEffectFixtures } from './cardEffectFixtures';
export function useFixtures(): void {
  useCardEffectFixtures({
  "theApoikia": {
    "name": "Rule input 1",
    "effects": [
      {
        "kind": "combatLine",
        "amount": 3,
        "side": "attack",
        "when": {
          "test": "always"
        },
        "scaled": {
          "count": "attacksOnTarget",
          "per": 1,
          "max": 12
        }
      },
      {
        "kind": "rule",
        "rule": "noFortify"
      }
    ]
  },
  "commerceOpenMarket": {
    "name": "Rule input 2",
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
  "commerceSaltTithes": {
    "name": "Rule input 3",
    "effects": [
      {
        "kind": "combatLine",
        "amount": 1,
        "side": "both",
        "when": {
          "test": "always"
        },
        "class": {
          "category": "military"
        },
        "scaled": {
          "count": "bankedGold",
          "per": 150,
          "max": 5
        }
      }
    ]
  }
});
}
