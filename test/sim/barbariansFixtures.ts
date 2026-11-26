/** Controlled effect inputs for current mechanics. */
import { useCardEffectFixtures } from './cardEffectFixtures';
export function useFixtures(): void {
  useCardEffectFixtures({
  "commerceOpenMarket": {
    "name": "Rule input 1",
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
  "theApoikia": {
    "name": "Rule input 2",
    "effects": [
      {
        "kind": "rule",
        "rule": "barbarianKillsConvert"
      }
    ]
  }
});
}
