/** Controlled effect inputs for current mechanics. */
import { useCardEffectFixtures } from './cardEffectFixtures';
export function useFixtures(): void {
  useCardEffectFixtures({
  "commerceOpenMarket": {
    "name": "Rule input 1",
    "effects": [
      {
        "kind": "rule",
        "rule": "farmChainsWater"
      }
    ]
  },
  "commerceSaltTithes": {
    "name": "Rule input 2",
    "effects": [
      {
        "kind": "pays",
        "where": "hex",
        "production": 2,
        "on": {
          "test": "tended"
        }
      }
    ]
  },
  "travellersLetters": {
    "name": "City yield input",
    "effects": [
      {
        "kind": "pays",
        "where": "city",
        "basis": "count",
        "count": "tilesInBorders",
        "within": "city",
        "tile": {
          "test": "improved"
        },
        "to": "production",
        "amount": 1,
        "per": 2
      }
    ]
  }
});
}
