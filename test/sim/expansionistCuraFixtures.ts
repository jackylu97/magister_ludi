/** Controlled effect inputs for current mechanics. */
import { useCardEffectFixtures } from './cardEffectFixtures';
export function useFixtures(): void {
  useCardEffectFixtures({
  "commerceOpenMarket": {
    "name": "Rule input 1",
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
  "commerceSaltTithes": {
    "name": "Rule input 2",
    "effects": []
  }
});
}
