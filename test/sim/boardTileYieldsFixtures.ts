/** Controlled effect inputs for current mechanics. */
import { useCardEffectFixtures } from './cardEffectFixtures';
export function useFixtures(): void {
  useCardEffectFixtures({
  "commerceOpenMarket": {
    "name": "Rule input 1",
    "effects": [
      {
        "kind": "pays",
        "where": "hex",
        "production": 1,
        "gold": 1,
        "on": {
          "test": "hasResource"
        },
        "scope": {
          "test": "garrisoned"
        }
      }
    ]
  }
});
}
