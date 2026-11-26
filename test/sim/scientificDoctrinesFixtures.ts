/** Controlled effect inputs for current mechanics. */
import { useCardEffectFixtures } from './cardEffectFixtures';
export function useFixtures(): void {
  useCardEffectFixtures({
  "commerceOpenMarket": {
    "name": "Rule input 1",
    "effects": [
      {
        "kind": "pays",
        "where": "city",
        "food": 1,
        "scope": {
          "test": "capital"
        }
      }
    ]
  },
  "commerceSaltTithes": {
    "name": "Rule input 2",
    "effects": [
      {
        "kind": "productionBonus",
        "category": "building",
        "empireBuilding": true,
        "percent": 3,
        "count": "cities",
        "max": 12
      }
    ]
  }
});
}
