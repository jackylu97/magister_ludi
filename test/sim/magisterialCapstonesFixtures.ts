/** Controlled effect inputs for current mechanics. */
import { useCardEffectFixtures } from './cardEffectFixtures';
export function useFixtures(): void {
  useCardEffectFixtures({
  "commerceOpenMarket": {
    "name": "Rule input 1",
    "effects": [
      {
        "kind": "productionBonus",
        "category": "unit",
        "percent": 20
      },
      {
        "kind": "pays",
        "where": "city",
        "gold": -2,
        "scope": {
          "test": "queueHolds",
          "category": "unit"
        }
      }
    ]
  },
  "commerceSaltTithes": {
    "name": "Rule input 2",
    "effects": [
      {
        "kind": "pays",
        "where": "hex",
        "culture": 1,
        "on": {
          "test": "greatWork"
        },
        "perNeighbour": {
          "test": "any",
          "of": [
            {
              "test": "hills"
            },
            {
              "test": "terrain",
              "terrain": "mountain"
            },
            {
              "test": "feature",
              "feature": "forest"
            },
            {
              "test": "water"
            }
          ]
        },
        "max": 3
      }
    ]
  },
  "travellersLetters": {
    "name": "Rule input 3",
    "effects": [
      {
        "kind": "pays",
        "where": "hex",
        "on": {
          "test": "improvement",
          "improvement": "mine"
        },
        "perNeighbour": {
          "test": "improvement",
          "improvement": "mine"
        },
        "per": 2,
        "gold": 2,
        "science": 2
      }
    ]
  }
});
}
