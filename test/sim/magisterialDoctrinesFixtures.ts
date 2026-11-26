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
        "where": "empire",
        "basis": "count",
        "count": "postCitizens",
        "perTown": 4,
        "to": "science",
        "amount": 1
      },
      {
        "kind": "pays",
        "where": "empire",
        "basis": "count",
        "count": "postCitizens",
        "perTown": 4,
        "to": "culture",
        "amount": 1
      },
      {
        "kind": "pays",
        "where": "city",
        "payee": "host",
        "gold": 2
      }
    ]
  }
});
}
