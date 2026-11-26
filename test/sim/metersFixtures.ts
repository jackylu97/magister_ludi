/** Controlled effect inputs for current mechanics. */
import { useCardEffectFixtures } from './cardEffectFixtures';
export function useFixtures(): void {
  useCardEffectFixtures({
  "theApoikia": {
    "name": "Rule input 1",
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
  "commerceOpenMarket": {
    "name": "Rule input 2",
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
  }
});
}
